import { describe, expect, it } from "vitest";
import { NA, parseCsv, parseDtHoldingsTab, parseDtPortfolioSeries, parseDtTransactions, parseHoldingsDate, parseNumber, parseSheetDate } from "../../../supabase/functions/_shared/dt-portfolio/parse";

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

  it("reads two-digit years as 2000–2099", () => {
    expect(parseSheetDate("12/3/26")).toBe("2026-12-03");
    expect(parseSheetDate(" 12/22/26 ")).toBe("2026-12-22");
    expect(parseSheetDate("1/1/00")).toBe("2000-01-01");
    expect(parseSheetDate("12/31/99")).toBe("2099-12-31");
  });

  it("rejects unreadable and impossible dates", () => {
    expect(parseSheetDate("12/3/6")).toBeNull();
    expect(parseSheetDate("13/3/26")).toBeNull();
    expect(parseSheetDate("2/29/26")).toBeNull();
    expect(parseSheetDate("2/29/2028")).toBe("2028-02-29");
  });

  it("returns null for anything else", () => {
    expect(parseSheetDate("Date")).toBeNull();
    expect(parseSheetDate("")).toBeNull();
  });
});

describe("parseDtPortfolioSeries", () => {
  it("keeps daily values with mixed two- and four-digit years", () => {
    const days = parseDtPortfolioSeries("Date,Value,TR,Cash\n11/30/2026,100,200,20\n12/3/26,101,201,21\n12/22/26,102,202,22");
    expect(days.map((d) => d.date)).toEqual(["2026-11-30", "2026-12-03", "2026-12-22"]);
    expect(days[2]).toEqual({ date: "2026-12-22", value: 102, spxTr: 202, cashPct: 22 });
  });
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

  it("keeps mixed date formats, including trades after a blank row", () => {
    const book = parseDtTransactions([
      q(TX_HEADER),
      q(["11/30/2026", "Purchase", "SPYM"]),
      "",
      q(["12/3/26", "Purchase", "WCBR"]),
      q(["12/22/26", "Sale", "XLK"]),
    ].join("\n"));
    expect(book.transactions.map((t) => [t.date, t.symbol])).toEqual([
      ["2026-11-30", "SPYM"], ["2026-12-03", "WCBR"], ["2026-12-22", "XLK"],
    ]);
    expect(book.skipped).toBe(0);
  });

  it("counts only trades with unreadable dates, not expected blank fields or non-trade rows", () => {
    const book = parseDtTransactions([
      q(TX_HEADER),
      q(["12/22/26", "Sale", "XLK", "", "", "", "-104", "", "164.24", "17080.09"]),
      q(["TBD", "Purchase", "BUG"]),
      q(["", "Sale", "SPYM"]),
      q(["Subtotal", "", ""]),
      q(TX_HEADER),
    ].join("\n"));
    expect(book.skipped).toBe(2);
    expect(book.transactions).toHaveLength(1);
    expect(book.transactions[0]).toMatchObject({ category: "", qtyHeld: null, realizedUsd: null, realizedPct: null });
  });
});

describe("parseDtHoldingsTab", () => {
  const HEAD = "Symbol,Name,Weight,Sector,Sub-Industry,LT Status,ST Status";
  // The tab as Dean keeps it today (plain export, CRLF).
  const TAB = [
    HEAD,
    "XLK,S&P 500 Technology ETF,5.10%,Information Technology,Technology,Bearish,Bearish",
    "BUG,GLOBAL X CYBERSECURITY ETF,2.90%,Information Technology,Cybersecurity,Bullish,Bullish",
    "SPYM,S&P 500 ETF,54.94%,S&P 500,Core,,",
  ].join("\r\n");

  it("reads one position per row with its weight in percent", () => {
    const { rows, asOf } = parseDtHoldingsTab(TAB);
    expect(asOf).toBeNull();
    expect(rows).toHaveLength(3);
    expect(rows[0]).toEqual({
      symbol: "XLK", name: "S&P 500 Technology ETF", weightPct: 5.1, sector: "Information Technology",
      subIndustry: "Technology", ltStatus: "Bearish", stStatus: "Bearish",
    });
    expect(rows[2].weightPct).toBe(54.94);
  });

  it("returns a blank LT or ST Status as null", () => {
    const { rows } = parseDtHoldingsTab(TAB);
    expect(rows[2]).toMatchObject({ symbol: "SPYM", ltStatus: null, stStatus: null });
    const mixed = parseDtHoldingsTab(`${HEAD}\nXLE,Energy ETF,3%,Energy,Energy,bullish,`).rows[0];
    expect(mixed).toMatchObject({ ltStatus: "Bullish", stStatus: null });
  });

  it("keeps a status that is neither Bullish nor Bearish as written", () => {
    expect(parseDtHoldingsTab(`${HEAD}\nXLE,Energy ETF,3%,Energy,Energy,Neutral,BEARISH`).rows[0])
      .toMatchObject({ ltStatus: "Neutral", stStatus: "Bearish" });
  });

  it("picks up rows Dean adds", () => {
    const { rows } = parseDtHoldingsTab(`${TAB}\r\nXLE,Energy ETF,4.00%,Energy,Energy,Bullish,Bearish\r\nIBB,Biotech ETF,1.25%,Health Care,Biotech,,Bullish`);
    expect(rows.map((r) => r.symbol)).toEqual(["XLK", "BUG", "SPYM", "XLE", "IBB"]);
    expect(rows[4]).toMatchObject({ weightPct: 1.25, ltStatus: null, stStatus: "Bullish" });
  });

  it("stops at the first empty Symbol", () => {
    const { rows } = parseDtHoldingsTab(`${TAB}\r\n,,,,,,\r\nNOTE,not a position,9%,,,,`);
    expect(rows.map((r) => r.symbol)).toEqual(["XLK", "BUG", "SPYM"]);
  });

  it("reads the date to the right of As of, wherever the cell is", () => {
    const right = `${HEAD},,As of,12/21/2026\nXLK,Tech,5.10%,Information Technology,Technology,Bearish,Bearish`;
    expect(parseDtHoldingsTab(right)).toMatchObject({ asOf: "2026-12-21", rows: [{ symbol: "XLK" }] });

    const above = `As of:,12/21/2026\n\n${TAB}`;
    expect(parseDtHoldingsTab(above).asOf).toBe("2026-12-21");
    expect(parseDtHoldingsTab(above).rows).toHaveLength(3);

    const below = `${TAB}\n\nAs of,12/21/26`;
    expect(parseDtHoldingsTab(below).asOf).toBe("2026-12-21");
    expect(parseDtHoldingsTab(below).rows).toHaveLength(3);
  });

  it("reads H1 As of and H2 date without losing the first position or changing its fields", () => {
    const lines = TAB.split("\r\n");
    const tab = parseDtHoldingsTab([
      `${lines[0]},As of`,
      `${lines[1]},12/21/26`,
      `${lines[2]},`,
      `${lines[3]},`,
    ].join("\r\n"));
    expect(tab.asOf).toBe("2026-12-21");
    expect(tab.rows.map((r) => r.symbol)).toEqual(["XLK", "BUG", "SPYM"]);
    expect(tab.rows).toEqual(parseDtHoldingsTab(TAB).rows);
  });

  it("prefers the right-hand date when both right and below contain dates", () => {
    const tab = parseDtHoldingsTab(`${HEAD},As of,12/21/26\nXLK,Tech,5.10%,Information Technology,Technology,Bearish,Bearish,12/20/26`);
    expect(tab.asOf).toBe("2026-12-21");
    expect(tab.rows.map((r) => r.symbol)).toEqual(["XLK"]);
  });

  it("ignores a metadata column between position columns without shifting their mappings", () => {
    const tab = parseDtHoldingsTab("Symbol,As of,,Name,Weight,Sector,LT Status,ST Status\nXLK,12/21/26,,Tech,5.10%,Information Technology,Bearish,Bullish\nBUG,,,Cyber,2.90%,Information Technology,Bullish,Bullish");
    expect(tab.asOf).toBe("2026-12-21");
    expect(tab.rows).toEqual([
      { symbol: "XLK", name: "Tech", weightPct: 5.1, sector: "Information Technology", subIndustry: "", ltStatus: "Bearish", stStatus: "Bullish" },
      { symbol: "BUG", name: "Cyber", weightPct: 2.9, sector: "Information Technology", subIndustry: "", ltStatus: "Bullish", stStatus: "Bullish" },
    ]);
  });

  it("never filters a nonempty Symbol because its row contains an As of label", () => {
    const tab = parseDtHoldingsTab(`${HEAD},Notes,Date\nXLK,Tech,5.10%,Information Technology,Technology,Bearish,Bearish,As of,12/21/26\nAs of,Label,1%,Other,,,`);
    expect(tab.asOf).toBe("2026-12-21");
    expect(tab.rows.map((r) => r.symbol)).toEqual(["XLK", "As of"]);
  });

  it("does not fall back below a nonempty unreadable right-hand date", () => {
    const tab = parseDtHoldingsTab(`${HEAD},As of,last Friday\nXLK,Tech,5.10%,Information Technology,Technology,Bearish,Bearish,12/21/26`);
    expect(tab.asOf).toBeNull();
    expect(tab.rows.map((r) => r.symbol)).toEqual(["XLK"]);
  });

  it("has no date when As of is missing, has no date beside it, or the date is unreadable", () => {
    expect(parseDtHoldingsTab(TAB).asOf).toBeNull();
    expect(parseDtHoldingsTab(`${HEAD},,As of\nXLK,Tech,5%,,,,`).asOf).toBeNull();
    expect(parseDtHoldingsTab(`${HEAD},,As of,last Friday\nXLK,Tech,5%,,,,`).asOf).toBeNull();
    expect(parseDtHoldingsTab(`${HEAD},,As of,13/45/2026\nXLK,Tech,5%,,,,`).asOf).toBeNull();
  });

  it("finds columns by header name, in any order and capitalisation", () => {
    const { rows } = parseDtHoldingsTab("WEIGHT,st status,Symbol,Sector,Name,LT STATUS\n7.5%,Bearish,XLF,Financials,Financials ETF,Bullish");
    expect(rows).toEqual([{
      symbol: "XLF", name: "Financials ETF", weightPct: 7.5, sector: "Financials", subIndustry: "", ltStatus: "Bullish", stStatus: "Bearish",
    }]);
  });

  it("leaves a weight that is not a number as null", () => {
    expect(parseDtHoldingsTab(`${HEAD}\nXLK,Tech,TBD,Information Technology,,,`).rows[0].weightPct).toBeNull();
    expect(parseDtHoldingsTab(`${HEAD}\nXLK,Tech,,Information Technology,,,`).rows[0].weightPct).toBeNull();
  });

  it("has no rows for an empty tab, a header-only tab, or a tab without Symbol or Weight", () => {
    expect(parseDtHoldingsTab("")).toEqual({ asOf: null, rows: [] });
    expect(parseDtHoldingsTab(HEAD).rows).toEqual([]);
    expect(parseDtHoldingsTab("Ticker,Name,Weight\nXLK,Tech,5%").rows).toEqual([]);
    expect(parseDtHoldingsTab("Symbol,Name,Sector\nXLK,Tech,Information Technology").rows).toEqual([]);
  });
});

describe("parseHoldingsDate", () => {
  it("accepts M/D/YYYY, M/D/YY and YYYY-MM-DD", () => {
    expect(parseHoldingsDate("12/21/2026")).toBe("2026-12-21");
    expect(parseHoldingsDate("1/5/27")).toBe("2027-01-05");
    expect(parseHoldingsDate("2026-12-21")).toBe("2026-12-21");
    expect(parseHoldingsDate("Dec 21")).toBeNull();
    expect(parseHoldingsDate(undefined)).toBeNull();
  });
});
