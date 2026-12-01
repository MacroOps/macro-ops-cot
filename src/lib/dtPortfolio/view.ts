// View helpers for DT Portfolio: rebasing the chart series and ordering the positions table.
import type { DtDay } from "../../../supabase/functions/_shared/dt-portfolio/parse";
import type { DtHolding } from "../../../supabase/functions/_shared/dt-portfolio/holdings";
import { fmtDate } from "./format";

export type RebasedPoint = { date: string; label: string; portfolio: number | null; spx: number | null };

/** Both series rebased to 100 at their first value in the sheet (12/31/2025). Days with no value are dropped. */
export function rebaseSeries(series: DtDay[]): RebasedPoint[] {
  const first = series.find((d) => d.value !== null)?.value ?? null;
  const spx0 = series.find((d) => d.spxTr !== null)?.spxTr ?? null;
  return series
    .filter((d) => d.value !== null)
    .map((d) => ({
      date: d.date,
      label: fmtDate(d.date),
      portfolio: first && d.value !== null ? (d.value / first) * 100 : null,
      spx: spx0 && d.spxTr !== null ? (d.spxTr / spx0) * 100 : null,
    }));
}

/** Cash zones (percent of portfolio). BULLISH includes exactly 20; BEARISH includes exactly 50. */
export const CASH_BULLISH_MAX = 20;
export const CASH_BEARISH_MIN = 50;
export type CashZone = "BULLISH" | "NEUTRAL" | "BEARISH";

export function cashZone(pct: number): CashZone {
  if (pct <= CASH_BULLISH_MAX) return "BULLISH";
  if (pct >= CASH_BEARISH_MIN) return "BEARISH";
  return "NEUTRAL";
}

export type CashPoint = { date: string; label: string; cashPct: number };

/** Days with a cash % in the sheet, in date order. */
export function cashPoints(series: DtDay[]): CashPoint[] {
  return series
    .filter((d): d is DtDay & { cashPct: number } => d.cashPct !== null)
    .map((d) => ({ date: d.date, label: fmtDate(d.date), cashPct: d.cashPct }));
}

/**
 * A trailing run of the exact same cash % for `minDays` or more days. The value moves every
 * day, so a flat cash % means the figure was filled in by hand, not measured. It stops being
 * flagged as soon as the sheet gets real values again.
 */
export function provisionalCashRun(series: DtDay[], minDays = 4): { from: string; to: string; days: number } | null {
  const pts = cashPoints(series);
  if (!pts.length) return null;
  const last = pts[pts.length - 1];
  let i = pts.length - 1;
  while (i > 0 && pts[i - 1].cashPct === last.cashPct) i--;
  const days = pts.length - i;
  return days >= minDays ? { from: pts[i].date, to: last.date, days } : null;
}

/** Priced holdings by value (largest first), then unpriced ones by cost. */
export function sortHoldings(holdings: DtHolding[]): DtHolding[] {
  return [...holdings].sort((a, b) => {
    if ((a.marketValue === null) !== (b.marketValue === null)) return a.marketValue === null ? 1 : -1;
    if (a.marketValue !== null && b.marketValue !== null) return b.marketValue - a.marketValue;
    return (b.costBasis ?? 0) - (a.costBasis ?? 0);
  });
}
