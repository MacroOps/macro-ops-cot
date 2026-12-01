/**
 * DT Portfolio metrics (Phase 3). Pure functions only: they take the parsed sheet series,
 * the parsed transactions and the holdings (priced or not) and return numbers.
 *
 * Conventions:
 * - Percentages are in percent units: 12.5 means +12.5%.
 * - Anything that cannot be computed is `null` (the UI shows NA).
 * - Value and S&P 500 TR come from the sheet's daily series. Holdings and prices are
 *   separate: holdings are rebuilt from transactions, so they are only as recent as the
 *   last transaction, while the series can run later.
 */
import type { DtBook, DtDay, DtTransaction } from "./parse.ts";
import type { DtHolding } from "./holdings.ts";

/** Percent change from `from` to `to`; null when either is missing or `from` is not positive. */
export function pctChange(from: number | null | undefined, to: number | null | undefined): number | null {
  if (from == null || to == null || from <= 0) return null;
  return (to / from - 1) * 100;
}

// ---------------------------------------------------------------------------
// Performance: return vs S&P 500 TR, drawdown, cash
// ---------------------------------------------------------------------------

export type DtPerformance = {
  /** First day in the series (12/31/2025 for YTD). */
  startDate: string | null;
  /** Last day with a portfolio value. */
  asOf: string | null;
  valueStart: number | null;
  value: number | null;
  /** Portfolio value change over the series. */
  returnPct: number | null;
  /** S&P 500 TR change over the same window (first and last day with an index level). */
  spxReturnPct: number | null;
  /** returnPct - spxReturnPct, in percentage points. */
  excessPct: number | null;
  /** Largest drop from a prior peak, negative (e.g. -18.4). 0 if the value never fell. */
  maxDrawdownPct: number | null;
  peakDate: string | null;
  troughDate: string | null;
  /** Drop from the highest value in the series to asOf, negative or 0. */
  currentDrawdownPct: number | null;
  /** Last cash % the sheet has (its column is blank for some recent days). */
  cashPct: number | null;
  cashDate: string | null;
  /** cashPct applied to the portfolio value on cashDate. */
  cashUsd: number | null;
};

export function performance(series: DtDay[]): DtPerformance {
  const valued = series.filter((d): d is DtDay & { value: number } => d.value !== null);
  const empty: DtPerformance = {
    startDate: null, asOf: null, valueStart: null, value: null, returnPct: null,
    spxReturnPct: null, excessPct: null, maxDrawdownPct: null, peakDate: null,
    troughDate: null, currentDrawdownPct: null, cashPct: null, cashDate: null, cashUsd: null,
  };
  if (!valued.length) return empty;

  const first = valued[0];
  const last = valued[valued.length - 1];

  const spx = series.filter((d): d is DtDay & { spxTr: number } => d.spxTr !== null);
  const spxFirst = spx[0];
  const spxLast = spx[spx.length - 1];

  // Running peak; keep the deepest drop from any peak.
  let peak = valued[0];
  let worst = { pct: 0, peakDate: null as string | null, troughDate: null as string | null };
  let currentDrawdownPct = 0;
  for (const d of valued) {
    if (d.value >= peak.value) peak = d;
    const dd = (d.value / peak.value - 1) * 100;
    if (dd < worst.pct) worst = { pct: dd, peakDate: peak.date, troughDate: d.date };
    currentDrawdownPct = dd;
  }

  const cashRow = [...series].reverse().find((d) => d.cashPct !== null && d.value !== null) ?? null;
  const cashPct = cashRow?.cashPct ?? null;

  const returnPct = pctChange(first.value, last.value);
  const spxReturnPct = spxFirst && spxLast ? pctChange(spxFirst.spxTr, spxLast.spxTr) : null;

  return {
    startDate: first.date,
    asOf: last.date,
    valueStart: first.value,
    value: last.value,
    returnPct,
    spxReturnPct,
    excessPct: returnPct !== null && spxReturnPct !== null ? returnPct - spxReturnPct : null,
    maxDrawdownPct: worst.troughDate ? worst.pct : 0,
    peakDate: worst.peakDate,
    troughDate: worst.troughDate,
    currentDrawdownPct,
    cashPct,
    cashDate: cashRow?.date ?? null,
    cashUsd: cashRow && cashPct !== null && cashRow.value !== null ? (cashPct / 100) * cashRow.value : null,
  };
}

// ---------------------------------------------------------------------------
// P&L
// ---------------------------------------------------------------------------

export type DtRealized = {
  /** Sum of the sheet's "Realized Gain/(Loss) ($)" over every sale. */
  usd: number;
  sales: number;
  /** Sales whose realized figure is blank in the sheet (left out of usd). */
  salesWithoutFigure: number;
};

export function realizedPnl(transactions: DtTransaction[]): DtRealized {
  let usd = 0;
  let sales = 0;
  let salesWithoutFigure = 0;
  for (const t of transactions) {
    if (t.action !== "Sale") continue;
    sales++;
    if (t.realizedUsd === null) salesWithoutFigure++;
    else usd += t.realizedUsd;
  }
  return { usd, sales, salesWithoutFigure };
}

export type DtUnrealized = {
  /** Market value of holdings that have a price. */
  marketValueUsd: number;
  /** Cost basis of priced holdings that also have a cost basis. */
  costUsd: number;
  gainUsd: number;
  gainPct: number | null;
  /** Holdings with no price (their value and gain are not in the totals). */
  unpricedSymbols: string[];
};

export function unrealizedPnl(holdings: DtHolding[]): DtUnrealized {
  let marketValueUsd = 0;
  let costUsd = 0;
  let gainUsd = 0;
  const unpricedSymbols: string[] = [];
  for (const h of holdings) {
    if (h.marketValue === null) {
      unpricedSymbols.push(h.symbol);
      continue;
    }
    marketValueUsd += h.marketValue;
    if (h.costBasis !== null) {
      costUsd += h.costBasis;
      gainUsd += h.marketValue - h.costBasis;
    }
  }
  return {
    marketValueUsd,
    costUsd,
    gainUsd,
    gainPct: costUsd > 0 ? (gainUsd / costUsd) * 100 : null,
    unpricedSymbols: unpricedSymbols.sort(),
  };
}

// ---------------------------------------------------------------------------
// Sector composition (priced holdings only)
// ---------------------------------------------------------------------------

export type DtSectorRow = {
  sector: string;
  usd: number;
  /** Share of the priced holdings' market value, in percent. */
  pct: number;
};

export function sectorComposition(holdings: DtHolding[]): { rows: DtSectorRow[]; pricedUsd: number } {
  const totals = new Map<string, number>();
  for (const h of holdings) {
    if (h.marketValue === null) continue;
    const key = h.sector || h.category || "Sin sector";
    totals.set(key, (totals.get(key) ?? 0) + h.marketValue);
  }
  const pricedUsd = [...totals.values()].reduce((s, v) => s + v, 0);
  const rows = [...totals.entries()]
    .map(([sector, usd]) => ({ sector, usd, pct: pricedUsd > 0 ? (usd / pricedUsd) * 100 : 0 }))
    .sort((a, b) => b.usd - a.usd);
  return { rows, pricedUsd };
}
