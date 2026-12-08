import { describe, expect, it } from "vitest";
import type { DtDay, DtTransaction } from "../../../supabase/functions/_shared/dt-portfolio/parse";
import type { DtHolding } from "../../../supabase/functions/_shared/dt-portfolio/holdings";
import { cashPoints, cashZone, holdingWeights, realizedReturnPct, rebaseSeries, sortHoldings, spxPoints } from "./view";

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

describe("spxPoints", () => {
  it("keeps raw S&P 500 Total Return levels and drops days without a value", () => {
    const pts = spxPoints([
      { date: "2025-12-31", value: 100, spxTr: 15220.45, cashPct: null },
      { date: "2026-01-02", value: 101, spxTr: null, cashPct: null },
      { date: "2026-04-01", value: 102, spxTr: 14665.68, cashPct: null },
    ]);
    expect(pts).toEqual([
      { date: "2025-12-31", label: "12/31/25", spxTr: 15220.45 },
      { date: "2026-04-01", label: "04/01/26", spxTr: 14665.68 },
    ]);
  });
});

describe("holdingWeights", () => {
  it("gives each priced holding its share of the priced total, and leaves unpriced ones out", () => {
    const w = holdingWeights([holding("XLE", 5000), holding("IBB", 3000), holding("SPYM", null, 120000)]);
    expect(w.get("XLE")).toBeCloseTo(62.5);
    expect(w.get("IBB")).toBeCloseTo(37.5);
    expect(w.has("SPYM")).toBe(false);
  });

  it("is empty when nothing is priced", () => {
    expect(holdingWeights([holding("SPYM", null, 120000)]).size).toBe(0);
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
