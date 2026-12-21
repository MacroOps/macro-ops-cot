import { describe, expect, it } from "vitest";
import type { DtDay, DtTransaction } from "../../../supabase/functions/_shared/dt-portfolio/parse";
import type { DtHolding } from "../../../supabase/functions/_shared/dt-portfolio/holdings";
import { cashPoints, cashZone, holdingWeights, panePoints, portfolioTotal, realizedReturnPct, rebaseSeries, sectorWeights, sortHoldings, spxPricePoints } from "./view";

describe("cashZone", () => {
  it("puts exactly 20 in BULLISH and exactly 50 in BEARISH", () => {
    expect(cashZone(20)).toBe("BULLISH");
    expect(cashZone(50)).toBe("BEARISH");
  });

  it("is CAUTIOUS strictly between 20 and 50", () => {
    expect(cashZone(20.01)).toBe("CAUTIOUS");
    expect(cashZone(38.85)).toBe("CAUTIOUS");
    expect(cashZone(49.99)).toBe("CAUTIOUS");
  });

  it("is BULLISH below 20 and BEARISH above 50, with no gaps", () => {
    expect(cashZone(5.13)).toBe("BULLISH");
    expect(cashZone(0)).toBe("BULLISH");
    expect(cashZone(50.01)).toBe("BEARISH");
    expect(cashZone(100)).toBe("BEARISH");
  });
});

const dayCash = (date: string, cashPct: number | null): DtDay => ({ date, value: 100, spxTr: null, cashPct });

describe("cashPoints", () => {
  it("keeps only days that have a cash % and labels them", () => {
    const pts = cashPoints([dayCash("2026-01-02", 17.8), dayCash("2026-01-05", null), dayCash("2026-01-06", 17.6)]);
    expect(pts.map((p) => p.date)).toEqual(["2026-01-02", "2026-01-06"]);
    expect(pts[0]).toEqual({ date: "2026-01-02", label: "01/02/26", cashPct: 17.8 });
  });
});


const holding = (symbol: string, marketValue: number | null, costBasis: number | null = null): DtHolding => ({
  symbol, description: "", category: "", sector: "", qty: 1, avgCost: null, costBasis,
  lastTradeDate: "2026-10-29", lastTradePrice: null, marketPrice: null, marketValue, priceDate: null, priceSource: null,
});

describe("rebaseSeries", () => {
  it("rebases both series to 100 at their first value and drops days with no value", () => {
    const series: DtDay[] = [
      { date: "2025-12-31", value: 200, spxTr: 1000, cashPct: null },
      { date: "2026-01-02", value: null, spxTr: 1100, cashPct: null },
      { date: "2026-01-05", value: 250, spxTr: null, cashPct: null },
    ];
    const pts = rebaseSeries(series);
    expect(pts.map((p) => p.date)).toEqual(["2025-12-31", "2026-01-05"]);
    expect(pts[0]).toMatchObject({ label: "12/31/25", portfolio: 100, spx: 100 });
    expect(pts[1]).toMatchObject({ portfolio: 125, spx: null });
  });

  it("returns nothing for an empty series", () => {
    expect(rebaseSeries([])).toEqual([]);
  });
});

describe("spxPricePoints", () => {
  it("keeps raw S&P 500 closing prices without rebasing", () => {
    const pts = spxPricePoints([
      { date: "2025-12-31", close: 6845.49 },
      { date: "2026-01-02", close: 6858.48 },
    ]);
    expect(pts).toEqual([
      { date: "2025-12-31", label: "12/31/25", close: 6845.49 },
      { date: "2026-01-02", label: "01/02/26", close: 6858.48 },
    ]);
  });
});

describe("holdingWeights", () => {
  it("weights each priced holding by total portfolio value (priced + cash); with cash they sum to 100", () => {
    // Priced 8,000 with 20% cash -> total 10,000.
    const w = holdingWeights([holding("XLE", 5000), holding("IBB", 3000), holding("SPYM", null, 120000)], 20);
    expect(w.get("XLE")).toBeCloseTo(50);
    expect(w.get("IBB")).toBeCloseTo(30);
    expect(w.has("SPYM")).toBe(false);
    expect([...w.values()].reduce((s, v) => s + v, 0) + 20).toBeCloseTo(100);
  });

  it("with 0% cash the priced holdings sum to 100", () => {
    const w = holdingWeights([holding("XLE", 5000), holding("IBB", 3000)], 0);
    expect(w.get("XLE")).toBeCloseTo(62.5);
    expect(w.get("IBB")).toBeCloseTo(37.5);
  });

  it("is empty when nothing is priced or the cash % is unavailable", () => {
    expect(holdingWeights([holding("SPYM", null, 120000)], 20).size).toBe(0);
    expect(holdingWeights([holding("XLE", 5000)], null).size).toBe(0);
    expect(holdingWeights([holding("XLE", 5000)], 100).size).toBe(0);
  });
});

describe("portfolioTotal", () => {
  it("is priced value / (1 - cash %)", () => {
    expect(portfolioTotal(8000, 20)).toBeCloseTo(10000);
    expect(portfolioTotal(8000, null)).toBeNull();
    expect(portfolioTotal(0, 20)).toBeNull();
  });
});

describe("sectorWeights", () => {
  it("uses the same total portfolio value, so sectors plus cash sum to 100", () => {
    const rows = sectorWeights([{ sector: "Healthcare", usd: 6000 }, { sector: "Energy", usd: 2000 }], 20);
    expect(rows[0].pct).toBeCloseTo(60);
    expect(rows[1].pct).toBeCloseTo(20);
    expect(rows.reduce((s, r) => s + (r.pct ?? 0), 0) + 20).toBeCloseTo(100);
  });

  it("leaves percentages unavailable when the cash % is missing", () => {
    expect(sectorWeights([{ sector: "Energy", usd: 2000 }], null)[0].pct).toBeNull();
  });
});

const txn = (action: DtTransaction["action"], amount: number | null, realizedUsd: number | null): DtTransaction => ({
  date: "2026-01-09", action, symbol: "STX", description: "", category: "", sector: "", qty: 0, qtyHeld: null,
  price: null, amount, costBasis: null, avgCost: null, realizedUsd, realizedPct: null,
});

describe("realizedReturnPct", () => {
  it("is realized gain over the cost of the shares sold (proceeds minus gain)", () => {
    // Sale 1: cost 1,000, gain 100. Sale 2: cost 600, gain 0. 100 / 1,600 = 6.25%.
    expect(realizedReturnPct([txn("Sale", 1100, 100), txn("Sale", 600, 0)])).toBeCloseTo(6.25);
  });

  it("matches the sheet's per-sale figure (STX: 2,159.95 gain on 1,502.80 cost = 143.73%)", () => {
    expect(realizedReturnPct([txn("Sale", 3662.75, 2159.95)])).toBeCloseTo(143.73, 2);
  });

  it("ignores purchases and sales without a realized figure", () => {
    expect(realizedReturnPct([txn("Purchase", -8140, null), txn("Sale", 500, null), txn("Sale", 1100, 100)])).toBeCloseTo(10);
  });

  it("is null when there are no measurable sales", () => {
    expect(realizedReturnPct([txn("Purchase", -8140, null)])).toBeNull();
  });
});

describe("sortHoldings", () => {
  it("puts priced holdings first by value, then unpriced by cost", () => {
    const sorted = sortHoldings([
      holding("SPYM", null, 120000),
      holding("IBB", 3000),
      holding("XLE", 5000),
      holding("HNGE", null, 4000),
    ]).map((h) => h.symbol);
    expect(sorted).toEqual(["XLE", "IBB", "SPYM", "HNGE"]);
  });
});

describe("panePoints", () => {
  const d = (date: string, value: number | null, cashPct: number | null): DtDay => ({ date, value, spxTr: null, cashPct });

  it("calculates percentage returns and keeps S&P 500 close and cash on one row per date", () => {
    const rows = panePoints(
      [d("2025-12-31", 200, 10), d("2026-01-02", 250, 12)],
      [{ date: "2026-01-02", close: 6900 }, { date: "2025-12-31", close: 6800 }],
    );
    expect(rows).toEqual([
      { date: "2025-12-31", label: "12/31/25", portfolio: 0, spx: 0, close: 6800, cashPct: 10 },
      { date: "2026-01-02", label: "01/02/26", portfolio: 25, spx: ((6900 / 6800) - 1) * 100, close: 6900, cashPct: 12 },
    ]);
  });

  it("keeps dates only one source has, drops S&P 500 days before the sheet starts", () => {
    const rows = panePoints(
      [d("2025-12-31", 200, 10)],
      [{ date: "2025-12-30", close: 6700 }, { date: "2026-01-05", close: 6950 }],
    );
    expect(rows.map((r) => r.date)).toEqual(["2025-12-31", "2026-01-05"]);
    expect(rows[0]).toMatchObject({ close: null, spx: null });
    expect(rows[1]).toMatchObject({ portfolio: null, spx: 0, close: 6950, cashPct: null });
  });

  it("is empty when the sheet has no portfolio value", () => {
    expect(panePoints([d("2026-01-02", null, 10)], [{ date: "2026-01-02", close: 6900 }])).toEqual([]);
  });
});
