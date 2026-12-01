import { describe, expect, it } from "vitest";
import type { DtDay } from "../../../supabase/functions/_shared/dt-portfolio/parse";
import type { DtHolding } from "../../../supabase/functions/_shared/dt-portfolio/holdings";
import { rebaseSeries, sortHoldings } from "./view";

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
