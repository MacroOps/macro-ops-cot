import { describe, expect, it } from "vitest";
import type { DtDay } from "../../../supabase/functions/_shared/dt-portfolio/parse";
import type { DtHolding } from "../../../supabase/functions/_shared/dt-portfolio/holdings";
import { cashPoints, cashZone, provisionalCashRun, rebaseSeries, sortHoldings } from "./view";

describe("cashZone", () => {
  it("puts exactly 20 in BULLISH and exactly 50 in BEARISH", () => {
    expect(cashZone(20)).toBe("BULLISH");
    expect(cashZone(50)).toBe("BEARISH");
  });

  it("is NEUTRAL strictly between 20 and 50", () => {
    expect(cashZone(20.01)).toBe("NEUTRAL");
    expect(cashZone(38.85)).toBe("NEUTRAL");
    expect(cashZone(49.99)).toBe("NEUTRAL");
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
    expect(pts[0]).toEqual({ date: "2026-01-02", label: "01/02/2026", cashPct: 17.8 });
  });
});

describe("provisionalCashRun", () => {
  const varied = [dayCash("2026-10-26", 40.69), dayCash("2026-10-27", 40.56), dayCash("2026-10-28", 40.43)];

  it("flags a trailing run of the same value, from its first day to the last", () => {
    const flat = ["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05"].map((d) => dayCash(d, 38.85));
    expect(provisionalCashRun([...varied, ...flat])).toEqual({ from: "2026-11-02", to: "2026-11-05", days: 4 });
  });

  it("does not flag a short run, or a flat run that is not at the end", () => {
    const short = ["2026-11-02", "2026-11-03", "2026-11-04"].map((d) => dayCash(d, 38.85));
    expect(provisionalCashRun([...varied, ...short])).toBeNull();
    const flatThenMoving = [...["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05"].map((d) => dayCash(d, 38.85)), dayCash("2026-11-06", 37.2)];
    expect(provisionalCashRun(flatThenMoving)).toBeNull();
  });

  it("skips days with no cash value and returns null for an empty series", () => {
    const flatWithGap = [dayCash("2026-11-02", 38.85), dayCash("2026-11-03", null), dayCash("2026-11-04", 38.85), dayCash("2026-11-05", 38.85), dayCash("2026-11-06", 38.85)];
    expect(provisionalCashRun(flatWithGap)).toEqual({ from: "2026-11-02", to: "2026-11-06", days: 4 });
    expect(provisionalCashRun([])).toBeNull();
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
    expect(pts[0]).toMatchObject({ label: "12/31/2025", portfolio: 100, spx: 100 });
    expect(pts[1]).toMatchObject({ portfolio: 125, spx: null });
  });

  it("returns nothing for an empty series", () => {
    expect(rebaseSeries([])).toEqual([]);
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
