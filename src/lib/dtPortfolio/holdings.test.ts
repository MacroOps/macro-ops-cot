import { describe, expect, it } from "vitest";
import { cashPath, orNA, rebuildHoldings } from "../../../supabase/functions/_shared/dt-portfolio/holdings";
import type { DtBook } from "../../../supabase/functions/_shared/dt-portfolio/parse";

const book: DtBook = {
  openingDate: "2025-12-31",
  openingCash: 50635.36,
  skipped: 0,
  opening: [
    { symbol: "SPYM", description: "SPDR S&P 500", category: "ETF", sector: "Broad Market ETF", qty: 1649.73, price: 80.22, marketValue: 132341.69, costBasis: 120458.27, avgCost: 73.02 },
    { symbol: "STX", description: "SEAGATE", category: "Equity", sector: "Technology", qty: 43, price: 275.39, marketValue: 11841.77, costBasis: 4970.8, avgCost: 115.6 },
  ],
  transactions: [
    { date: "2026-01-09", action: "Sale", symbol: "STX", description: "SEAGATE", category: "Equity", sector: "Technology", qty: -13, qtyHeld: 30, price: 281.75, amount: 3662.75, costBasis: 3468, avgCost: 115.6, realizedUsd: 2159.95, realizedPct: 143.73 },
    { date: "2026-01-12", action: "Purchase", symbol: "SPYM", description: "SPDR S&P 500", category: "ETF", sector: "Broad Market ETF", qty: 100, qtyHeld: 1749.73, price: 81.4, amount: -8140, costBasis: 8140, avgCost: 80, realizedUsd: null, realizedPct: null },
    { date: "2026-01-13", action: "Purchase (Reinvested)", symbol: "SPYM", description: "", category: "", sector: "", qty: 3.5933, qtyHeld: 1753.32, price: 79.02, amount: -283.94, costBasis: 8423.94, avgCost: 80, realizedUsd: null, realizedPct: null },
    // 7 shares held, buys 3 more, then a 4-for-1 split: the running column says 40, not 10.
    { date: "2026-02-01", action: "Purchase", symbol: "CRWD", description: "CROWDSTRIKE", category: "Equity", sector: "Technology", qty: 7, qtyHeld: 7, price: 644.41, amount: -4510.84, costBasis: 4510.84, avgCost: 644.41, realizedUsd: null, realizedPct: null },
    { date: "2026-02-02", action: "Purchase", symbol: "CRWD", description: "", category: "", sector: "", qty: 3, qtyHeld: 40, price: 669.14, amount: -2007.42, costBasis: 6518.26, avgCost: 162.96, realizedUsd: null, realizedPct: null },
  ],
};

describe("rebuildHoldings", () => {
  const { holdings, mismatches, openingTotal } = rebuildHoldings(book);

  it("rolls the opening block forward, using the sheet's running quantity", () => {
    const spym = holdings.find((h) => h.symbol === "SPYM")!;
    expect(spym.qty).toBe(1753.32);
    expect(spym.avgCost).toBe(80);
    expect(spym.lastTradeDate).toBe("2026-01-13");

    expect(holdings.find((h) => h.symbol === "STX")!.qty).toBe(30);
  });

  it("keeps the opening description and sector when a later row leaves them blank", () => {
    const spym = holdings.find((h) => h.symbol === "SPYM")!;
    expect(spym.description).toBe("SPDR S&P 500");
    expect(spym.sector).toBe("Broad Market ETF");
  });

  it("flags a whole-number jump in the running column as a split and keeps the sheet's quantity", () => {
    expect(mismatches).toEqual([
      { date: "2026-02-02", symbol: "CRWD", action: "Purchase", expectedQty: 10, sheetQty: 40, kind: "split" },
    ]);
    expect(holdings.find((h) => h.symbol === "CRWD")!.qty).toBe(40);
  });

  it("drops a position once a sale after the split brings it to zero", () => {
    const sale = { ...book.transactions[4], date: "2026-09-03", action: "Sale" as const, qty: -40, qtyHeld: 0, amount: 8258.42 };
    const r = rebuildHoldings({ ...book, transactions: [...book.transactions, sale] });
    expect(r.holdings.some((h) => h.symbol === "CRWD")).toBe(false);
    expect(r.mismatches.map((m) => m.date)).toEqual(["2026-02-02"]);
  });

  it("flags a non-whole-number disagreement as a difference", () => {
    const off = { ...book.transactions[1], qtyHeld: 1760 }; // 1749.73 expected
    const r = rebuildHoldings({ ...book, transactions: [off] });
    expect(r.mismatches).toEqual([
      { date: "2026-01-12", symbol: "SPYM", action: "Purchase", expectedQty: 1749.73, sheetQty: 1760, kind: "difference" },
    ]);
    expect(r.holdings.find((h) => h.symbol === "SPYM")!.qty).toBe(1760);
  });

  it("tolerates sub-hundredth rounding in the sheet's running column", () => {
    // Rebuilt 1753.3233 vs sheet 1753.32: a 0.0033-share difference, under the 0.01 tolerance.
    const b: DtBook = {
      ...book,
      transactions: [book.transactions[1], { ...book.transactions[2], qtyHeld: 1753.32 }],
    };
    expect(rebuildHoldings(b).mismatches).toEqual([]);
  });

  it("leaves market price and value as null, so the UI shows N/A", () => {
    for (const h of holdings) {
      expect(h.marketPrice).toBeNull();
      expect(h.marketValue).toBeNull();
      expect(h.priceDate).toBeNull();
    }
  });

  it("opening total is the opening holdings plus opening cash", () => {
    expect(openingTotal).toBeCloseTo(132341.69 + 11841.77 + 50635.36, 2);
  });

  it("returns null for opening total when cash is missing", () => {
    expect(rebuildHoldings({ ...book, openingCash: null }).openingTotal).toBeNull();
  });
});

describe("cashPath", () => {
  it("adds each sheet amount to opening cash (buys negative, sales positive)", () => {
    const path = cashPath(book);
    expect(path[0]).toEqual({ date: "2026-01-09", cash: 50635.36 + 3662.75 });
    expect(path.at(-1)!.cash).toBeCloseTo(50635.36 + 3662.75 - 8140 - 283.94 - 4510.84 - 2007.42, 2);
  });

  it("is empty when opening cash is unknown", () => {
    expect(cashPath({ ...book, openingCash: null })).toEqual([]);
  });
});

describe("orNA", () => {
  it("shows the placeholder for missing values", () => {
    expect(orNA(null, (v: number) => v.toFixed(2))).toBe("N/A");
    expect(orNA(undefined, (v: number) => v.toFixed(2))).toBe("N/A");
    expect(orNA(1.5, (v) => v.toFixed(2))).toBe("1.50");
  });
});
