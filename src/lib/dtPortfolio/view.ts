// View helpers for DT Portfolio: rebasing the chart series and ordering the positions table.
import type { DtDay, DtPosition, DtTransaction } from "../../../supabase/functions/_shared/dt-portfolio/parse";
import type { SpxPrice } from "../../../supabase/functions/_shared/dt-portfolio/spx-prices";
import { fmtDateShort } from "./format";

export type RebasedPoint = { date: string; label: string; portfolio: number | null; spx: number | null };

/** Both series rebased to 100 at their first value in the sheet (12/31/2025). Days with no value are dropped. */
export function rebaseSeries(series: DtDay[]): RebasedPoint[] {
  const first = series.find((d) => d.value !== null)?.value ?? null;
  const spx0 = series.find((d) => d.spxTr !== null)?.spxTr ?? null;
  return series
    .filter((d) => d.value !== null)
    .map((d) => ({
      date: d.date,
      label: fmtDateShort(d.date),
      portfolio: first && d.value !== null ? (d.value / first) * 100 : null,
      spx: spx0 && d.spxTr !== null ? (d.spxTr / spx0) * 100 : null,
    }));
}

/** Cash zones (percent of portfolio). BULLISH includes exactly 20; BEARISH includes exactly 50. */
export const CASH_BULLISH_MAX = 20;
export const CASH_BEARISH_MIN = 50;
export type CashZone = "BULLISH" | "CAUTIOUS" | "BEARISH";

export function cashZone(pct: number): CashZone {
  if (pct <= CASH_BULLISH_MAX) return "BULLISH";
  if (pct >= CASH_BEARISH_MIN) return "BEARISH";
  return "CAUTIOUS";
}

export type SpxPricePoint = { date: string; label: string; close: number };

/** S&P 500 daily closing prices, without rebasing. */
export function spxPricePoints(prices: SpxPrice[]): SpxPricePoint[] {
  return prices.map((d) => ({ date: d.date, label: fmtDateShort(d.date), close: d.close }));
}

export type CashPoint = { date: string; label: string; cashPct: number };

/** Days with a cash % in the sheet, in date order. */
export function cashPoints(series: DtDay[]): CashPoint[] {
  return series
    .filter((d): d is DtDay & { cashPct: number } => d.cashPct !== null)
    .map((d) => ({ date: d.date, label: fmtDateShort(d.date), cashPct: d.cashPct }));
}

export type PanePoint = {
  date: string;
  label: string;
  portfolio: number | null;
  spx: number | null;
  close: number | null;
  cashPct: number | null;
};

/**
 * One row per date for the charts. Portfolio and S&P 500 performance are percentage returns from
 * their first available value on or after the sheet's first valued day. S&P 500 closes and cash
 * retain their raw values. Dates come from both sources; a missing value is null.
 */
export function panePoints(series: DtDay[], prices: SpxPrice[]): PanePoint[] {
  const first = series.find((d) => d.value !== null);
  if (!first || first.value === null) return [];
  const base = first.value;
  const spxBase = [...prices]
    .filter((p) => p.date >= first.date)
    .sort((a, b) => a.date.localeCompare(b.date))[0]?.close ?? null;
  const byDate = new Map<string, PanePoint>();
  const row = (date: string): PanePoint => {
    let r = byDate.get(date);
    if (!r) {
      r = { date, label: fmtDateShort(date), portfolio: null, spx: null, close: null, cashPct: null };
      byDate.set(date, r);
    }
    return r;
  };
  for (const d of series) {
    if (d.date < first.date || (d.value === null && d.cashPct === null)) continue;
    const r = row(d.date);
    r.portfolio = d.value !== null ? ((d.value / base) - 1) * 100 : null;
    r.cashPct = d.cashPct;
  }
  for (const p of prices) {
    if (p.date < first.date) continue;
    const r = row(p.date);
    r.close = p.close;
    r.spx = spxBase ? ((p.close / spxBase) - 1) * 100 : null;
  }
  return [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** Positions by weight (largest first); rows without a weight go last. Ties keep the sheet's order. */
export function sortPositions(rows: DtPosition[]): DtPosition[] {
  return [...rows].sort((x, y) => {
    if ((x.weightPct === null) !== (y.weightPct === null)) return x.weightPct === null ? 1 : -1;
    return (y.weightPct ?? 0) - (x.weightPct ?? 0);
  });
}

export const UNCLASSIFIED_SECTOR = "Unclassified";

export type SectorMixRow = { sector: string; pct: number };

/**
 * Sector mix: the Holdings tab's weights added up by sector, largest first. Weights are used as
 * written (already shares of the whole portfolio, cash included) and are never rescaled. A blank
 * sector is "Unclassified"; a position without a weight is left out.
 */
export function sectorMix(rows: DtPosition[]): SectorMixRow[] {
  const bySector = new Map<string, number>();
  for (const r of rows) {
    if (r.weightPct === null) continue;
    const sector = r.sector || UNCLASSIFIED_SECTOR;
    bySector.set(sector, (bySector.get(sector) ?? 0) + r.weightPct);
  }
  return [...bySector].map(([sector, pct]) => ({ sector, pct })).sort((x, y) => y.pct - x.pct);
}

/**
 * Realized return on the shares sold, in percent. For each sale the cost of the shares sold is
 * proceeds minus realized gain (the sheet's realized % is realized / that cost). Sales with no
 * realized figure are left out. Null when there is nothing to measure.
 */
export function realizedReturnPct(transactions: DtTransaction[]): number | null {
  let gain = 0;
  let cost = 0;
  for (const t of transactions) {
    if (t.action !== "Sale" || t.realizedUsd === null || t.amount === null) continue;
    gain += t.realizedUsd;
    cost += t.amount - t.realizedUsd;
  }
  return cost > 0 ? (gain / cost) * 100 : null;
}
