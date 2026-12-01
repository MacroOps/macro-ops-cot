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

/** Priced holdings by value (largest first), then unpriced ones by cost. */
export function sortHoldings(holdings: DtHolding[]): DtHolding[] {
  return [...holdings].sort((a, b) => {
    if ((a.marketValue === null) !== (b.marketValue === null)) return a.marketValue === null ? 1 : -1;
    if (a.marketValue !== null && b.marketValue !== null) return b.marketValue - a.marketValue;
    return (b.costBasis ?? 0) - (a.costBasis ?? 0);
  });
}
