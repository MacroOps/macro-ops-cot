import { describe, expect, it } from "vitest";
import { NA, parseCsv, parseDtPortfolioSeries, parseDtTransactions, parseNumber, parseSheetDate } from "../../../supabase/functions/_shared/dt-portfolio/parse";

const q = (cells: string[]) => cells.map((c) => `"${c}"`).join(",");

const TX_HEADER = [
  "Date",
  "Action",
  "Symbol",
  "Description",
  "Category",
  "Sector",
  "Quantity (Txn)",
  "Qty Held (Running)",
  "Transaction Price/Share ($)",
  "Amount ($)",
  "Cost Basis ($)",
  "Running Avg Purchase Price/Share ($)",
  "Unrealized Gain/(Loss) (%)",
  "Realized Gain/(Loss) ($)",
  "Realized Gain/(Loss) (%)",
  "% of Acct",
  "Sold from Pre-2026 Lots (Shares, FIFO)",
];

describe("parseCsv", () => {
  it("handles quoted commas, escaped quotes and CRLF", () => {
    const rows = parseCsv('"a,b","say ""hi""",c\r\n"1,000",,x');
    expect(rows).toEqual([
      ["a,b", 'say "hi"', "c"],
      ["1,000", "", "x"],
    ]);
  });

  it("strips a BOM", () => {
    expect(parseCsv("\uFEFFDate,Value")[0]).toEqual(["Date", "Value"]);
  });
});

describe("parseNumber", () => {
  it("reads dollars, commas, percents and negatives", () => {
    expect(parseNumber("$132,341.69")).toBe(132341.69);
    expect(parseNumber("-$9,995.34")).toBe(-9995.34);
    expect(parseNumber("14665.68")).toBe(14665.68);
    expect(parseNumber("17.88%")).toBe(17.88);
  });

  it("returns null for blanks and N/A", () => {
    expect(parseNumber("")).toBeNull();
    expect(parseNumber(undefined)).toBeNull();
    expect(parseNumber("N/A")).toBeNull();
    expect(NA).toBe("N/A");
  });
});

describe("parseSheetDate", () => {
  it("reads padded and unpadded M/D/YYYY dates as ISO", () => {
    expect(parseSheetDate("12/31/2025")).toBe("2025-12-31");
    expect(parseSheetDate("4/1/2026")).toBe("2026-04-01");
  });

  it("returns null for anything else", () => {
    expect(parseSheetDate("Date")).toBeNull();
    expect(parseSheetDate("")).toBeNull();
  });
});

describe("parseDtPortfolioSeries", () => {
  it("reads value, S&P TR and cash %, and keeps missing cash as null", () => {
    const csv = [
      q(["Date", "DT Portfolio Value", "S&P 500 Total Return Index", "Portfolio Cash"]),
      q(["12/31/2025", "283,127.79", "15,220.45", "17.88"]),
      q(["4/1/2026", "291,689.02", "14665.68", "22.27"]),
      q(["11/20/2026", "335,492.96", "15,522.21", ""]),
    ].join("\n");

    const days = parseDtPortfolioSeries(csv);
    expect(days).toEqual([
      { date: "2025-12-31", value: 283127.79, spxTr: 15220.45, cashPct: 17.88 },
      { date: "2026-04-01", value: 291689.02, spxTr: 14665.68, cashPct: 22.27 },
      { date: "2026-11-20", value: 335492.96, spxTr: 15522.21, cashPct: null },
    ]);
  });
});

describe("parseDtTransactions", () => {
  const csv = [
    q(TX_HEADER),
    q(["12/31/2025", "Holding (Beginning Balance)", "SPYM", "STATE STREET SPDR", "ETF", "Broad Market ETF", "", "1,649.73", "$80.22", "$132,341.69", "$120,458.27", "$73.02", "9.87%", "", "", "46.74%", ""]),
    q(["12/31/2025", "Holding (Beginning Balance)", "STX", "SEAGATE", "Equity", "Technology", "", "43", "$275.39", "$11,841.77", "$4,970.80", "$115.60", "138.23%", "", "", "4.18%", ""]),
    q(["", "", "", "", "", "", "", "", "", "$144,183.46", "", "", "", "", "", "", ""]),
    q(["12/31/2025", "Holding (Beginning Balance)", "Bank Sweep", "Cash", "Cash", "Cash", "", "", "", "$50,635.36", "", "", "", "", "", "", ""]),
    q(TX_HEADER.map((h, i) => (i === 0 ? "" : i === 1 ? "Action" : i === 2 ? "Symbol" : ""))),
    q(["01/09/2026", "Sale", "STX", "SEAGATE", "Equity", "Technology", "-13", "30", "$281.75", "$3,662.75", "$3,468.00", "$115.60", "143.73%", "$2,159.95", "143.73%", "2.87%", "13"]),
    q(["01/12/2026", "Purchase", "SPYM", "STATE STREET SPDR", "ETF", "Broad Market ETF", "100", "1,749.73", "$81.40", "-$8,140.00", "$8,140.00", "$80.00", "", "", "", "", ""]),
    q(["01/13/2026", "Purchase (Reinvested)", "SPYM", "STATE STREET SPDR", "ETF", "Broad Market ETF", "3.5933", "1,753.32", "$79.02", "-$283.94", "$8,423.94", "$80.00", "", "", "", "", ""]),
    q(["", "", "", "", "", "", "", "", "", "$0.00", "", "", "", "", "", "", ""]),
  ].join("\n");

  it("reads the opening block and the cash row separately", () => {
    const book = parseDtTransactions(csv);
    expect(book.openingDate).toBe("2025-12-31");
    expect(book.openingCash).toBe(50635.36);
    expect(book.opening.map((o) => o.symbol)).toEqual(["SPYM", "STX"]);
    expect(book.opening[0]).toMatchObject({ qty: 1649.73, price: 80.22, marketValue: 132341.69, costBasis: 120458.27, avgCost: 73.02 });
  });

  it("reads transactions with signed quantities and ignores subtotal and header rows", () => {
    const book = parseDtTransactions(csv);
    expect(book.transactions.map((t) => [t.date, t.action, t.symbol, t.qty, t.qtyHeld])).toEqual([
      ["2026-01-09", "Sale", "STX", -13, 30],
      ["2026-01-12", "Purchase", "SPYM", 100, 1749.73],
      ["2026-01-13", "Purchase (Reinvested)", "SPYM", 3.5933, 1753.32],
    ]);
    expect(book.transactions[0]).toMatchObject({ amount: 3662.75, realizedUsd: 2159.95, realizedPct: 143.73, pctOfAcct: 2.87 });
    expect(book.transactions[1]).toMatchObject({ action: "Purchase", pctOfAcct: null });
    expect(book.skipped).toBe(0);
  });

  it("throws if the header row is missing", () => {
    expect(() => parseDtTransactions("a,b\n1,2")).toThrow(/header row not found/);
  });
});
