import { describe, expect, it } from "vitest";
import type { DtHolding } from "../../../supabase/functions/_shared/dt-portfolio/holdings";
import type { DtDay, DtTransaction } from "../../../supabase/functions/_shared/dt-portfolio/parse";
import {
  pctChange,
  performance,
  realizedPnl,
  sectorComposition,
  unrealizedPnl,
} from "../../../supabase/functions/_shared/dt-portfolio/metrics";

const day = (date: string, value: number | null, spxTr: number | null = null, cashPct: number | null = null): DtDay => ({
  date, value, spxTr, cashPct,
});

const holding = (p: Partial<DtHolding> & { symbol: string }): DtHolding => ({
  description: "",
  category: "",
  sector: "",
  qty: 1,
  avgCost: null,
  costBasis: null,
  lastTradeDate: "2026-10-29",
  lastTradePrice: null,
  marketPrice: null,
  marketValue: null,
  priceDate: null,
  priceSource: null,
  ...p,
});

const txn = (p: Partial<DtTransaction>): DtTransaction => ({
  date: "2026-06-01",
  action: "Sale",
  symbol: "X",
  description: "",
  category: "",
  sector: "",
  qty: -1,
  qtyHeld: null,
  price: null,
  amount: null,
  costBasis: null,
  avgCost: null,
  realizedUsd: null,
  realizedPct: null,
  ...p,
});

describe("pctChange", () => {
  it("returns percent change and null when the base is missing or not positive", () => {
    expect(pctChange(100, 120)).toBeCloseTo(20);
    expect(pctChange(100, 90)).toBeCloseTo(-10);
    expect(pctChange(null, 120)).toBeNull();
    expect(pctChange(100, null)).toBeNull();
    expect(pctChange(0, 120)).toBeNull();
  });
});

describe("performance", () => {
  const series: DtDay[] = [
    day("2025-12-31", 100, 1000, 17.88),
    day("2026-01-02", 150, 1100),
    day("2026-01-05", 120, 1050),
    day("2026-01-06", 180, 1200, null),
    day("2026-01-07", 90, 1150, null),
  ];
  const p = performance(series);

  it("computes return and S&P 500 TR over the same window", () => {
    expect(p.startDate).toBe("2025-12-31");
    expect(p.asOf).toBe("2026-01-07");
    expect(p.returnPct).toBeCloseTo(-10);
    expect(p.spxReturnPct).toBeCloseTo(15);
    expect(p.excessPct).toBeCloseTo(-25);
  });

  it("finds the deepest drop from a prior peak, and the drawdown today", () => {
    expect(p.maxDrawdownPct).toBeCloseTo(-50); // 180 -> 90
    expect(p.peakDate).toBe("2026-01-06");
    expect(p.troughDate).toBe("2026-01-07");
    expect(p.currentDrawdownPct).toBeCloseTo(-50);
  });

  it("uses the last cash % the sheet has, with its date and dollar value", () => {
    expect(p.cashPct).toBe(17.88);
    expect(p.cashDate).toBe("2025-12-31");
    expect(p.cashUsd).toBeCloseTo(17.88);
  });

  it("reports 0 drawdown when the value never fell", () => {
    expect(performance([day("2026-01-01", 100), day("2026-01-02", 110)]).maxDrawdownPct).toBe(0);
  });

  it("returns nulls for an empty series", () => {
    const e = performance([]);
    expect(e.returnPct).toBeNull();
    expect(e.maxDrawdownPct).toBeNull();
    expect(e.cashPct).toBeNull();
  });
});

describe("realizedPnl", () => {
  it("sums the sheet's realized figure over sales and counts blanks", () => {
    const r = realizedPnl([
      txn({ realizedUsd: 500 }),
      txn({ realizedUsd: -120.5 }),
      txn({ realizedUsd: null }),
      txn({ action: "Purchase", realizedUsd: 999 }),
    ]);
    expect(r.usd).toBeCloseTo(379.5);
    expect(r.sales).toBe(3);
    expect(r.salesWithoutFigure).toBe(1);
  });
});

describe("unrealizedPnl", () => {
  it("values priced holdings against cost and lists unpriced symbols", () => {
    const u = unrealizedPnl([
      holding({ symbol: "IBB", marketValue: 1200, costBasis: 1000 }),
      holding({ symbol: "XLE", marketValue: 800, costBasis: 900 }),
      holding({ symbol: "SPYM", marketValue: null, costBasis: 120458.27 }),
    ]);
    expect(u.marketValueUsd).toBe(2000);
    expect(u.costUsd).toBe(1900);
    expect(u.gainUsd).toBeCloseTo(100);
    expect(u.gainPct).toBeCloseTo((100 / 1900) * 100);
    expect(u.unpricedSymbols).toEqual(["SPYM"]);
  });

  it("gives no gain percent when nothing priced has a cost basis", () => {
    expect(unrealizedPnl([holding({ symbol: "A", marketValue: 10 })]).gainPct).toBeNull();
  });
});

describe("sectorComposition", () => {
  it("groups priced holdings by sector and skips unpriced ones", () => {
    const s = sectorComposition([
      holding({ symbol: "IBB", sector: "Healthcare", marketValue: 600 }),
      holding({ symbol: "LLY", sector: "Healthcare", marketValue: 200 }),
      holding({ symbol: "XLE", sector: "", category: "Energy", marketValue: 200 }),
      holding({ symbol: "SPYM", sector: "Broad Market ETF", marketValue: null }),
    ]);
    expect(s.pricedUsd).toBe(1000);
    expect(s.rows).toEqual([
      { sector: "Healthcare", usd: 800, pct: 80 },
      { sector: "Energy", usd: 200, pct: 20 },
    ]);
  });

  it("returns no rows when nothing is priced", () => {
    expect(sectorComposition([holding({ symbol: "SPYM" })])).toEqual({ rows: [], pricedUsd: 0 });
  });
});
