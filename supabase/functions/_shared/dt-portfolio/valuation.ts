/**
 * Pure helpers that attach saved closes to the rebuilt holdings and decide when
 * prices need refreshing. No I/O here, so it is unit-tested from src/lib/dtPortfolio.
 */
import { QTY_TOLERANCE, type DtHolding } from "./holdings.ts";

/** One saved close, as stored in dt_portfolio_prices. `source` defaults to "api". */
export type SavedClose = { symbol: string; as_of: string; close: number; source?: string };

export type LatestClose = { date: string; close: number; source: string };

/** Yahoo chart response (only the fields we read). */
export type YahooChart = {
  chart?: {
    result?: Array<{
      timestamp?: number[];
      indicators?: { quote?: Array<{ close?: (number | null)[] }> };
    }>;
  };
};

/**
 * Daily closes from Yahoo's chart endpoint, on or after `start`. Uses the raw close, not
 * adjclose: adjclose also adjusts for dividends, so it is not the market price.
 */
export function closesFromYahooChart(json: YahooChart | null, symbol: string, start: string): SavedClose[] {
  const res = json?.chart?.result?.[0];
  const ts = res?.timestamp ?? [];
  const cl = res?.indicators?.quote?.[0]?.close ?? [];
  const out: SavedClose[] = [];
  ts.forEach((t, i) => {
    const v = cl[i];
    if (typeof v !== "number" || !(v > 0)) return;
    const d = new Date(t * 1000).toISOString().slice(0, 10);
    if (d >= start) out.push({ symbol: symbol.toUpperCase(), as_of: d, close: v, source: "yahoo" });
  });
  return out;
}

/** Symbols still held that have no price from any source. */
export function missingPriceSymbols(holdings: DtHolding[]): string[] {
  return [...new Set(holdings.filter((h) => h.marketPrice === null).map((h) => h.symbol.toUpperCase()))].sort();
}

/** How long saved prices are reused before the next refresh. */
export const REFRESH_HOURS = 6;
/** After a failed refresh, try again after this many minutes. */
export const RETRY_MINUTES = 30;
/** Calendar days of closes requested on each refresh (~13 trading days). */
export const WINDOW_DAYS = 20;
/** Saved closes older than this many days are deleted. */
export const KEEP_DAYS = 45;

/** Symbols that need a price: every position still held (a flagged negative one too). */
export function symbolsToPrice(holdings: DtHolding[]): string[] {
  const out = new Set<string>();
  for (const h of holdings) {
    if (Math.abs(h.qty) > QTY_TOLERANCE && h.symbol) out.add(h.symbol.toUpperCase());
  }
  return [...out].sort();
}

/** Newest close per symbol (symbols uppercased). Rows with a bad close are ignored. */
export function latestCloses(rows: SavedClose[]): Map<string, LatestClose> {
  const out = new Map<string, LatestClose>();
  for (const r of rows) {
    const close = Number(r.close);
    if (!Number.isFinite(close) || close <= 0) continue;
    const symbol = String(r.symbol).toUpperCase();
    const prev = out.get(symbol);
    if (!prev || r.as_of > prev.date) out.set(symbol, { date: r.as_of, close, source: r.source ?? "api" });
  }
  return out;
}

/** Fills marketPrice, marketValue and priceDate. Symbols with no saved close stay null (N/A). */
export function priceHoldings(holdings: DtHolding[], closes: Map<string, LatestClose>): DtHolding[] {
  return holdings.map((h) => {
    const c = closes.get(h.symbol.toUpperCase());
    if (!c) return { ...h, marketPrice: null, marketValue: null, priceDate: null, priceSource: null };
    return {
      ...h,
      marketPrice: c.close,
      marketValue: Math.round(h.qty * c.close * 100) / 100,
      priceDate: c.date,
      priceSource: c.source,
    };
  });
}

/** Newest price date across the holdings that have one, or null. */
export function priceAsOf(holdings: DtHolding[]): string | null {
  let max: string | null = null;
  for (const h of holdings) if (h.priceDate && (!max || h.priceDate > max)) max = h.priceDate;
  return max;
}

/**
 * True when saved prices should be refreshed: never refreshed, or the last refresh is
 * older than REFRESH_HOURS. A failed refresh is stored as "REFRESH_HOURS - RETRY_MINUTES
 * ago", so it comes due again after RETRY_MINUTES.
 */
export function refreshDue(lastRefreshAt: string | null | undefined, now: Date): boolean {
  if (!lastRefreshAt) return true;
  const t = Date.parse(lastRefreshAt);
  if (!Number.isFinite(t)) return true;
  return now.getTime() - t >= REFRESH_HOURS * 3_600_000;
}

/** Timestamp to store after a failed refresh so the next try comes due in RETRY_MINUTES. */
export function failedRefreshStamp(now: Date): string {
  return new Date(now.getTime() - (REFRESH_HOURS * 60 - RETRY_MINUTES) * 60_000).toISOString();
}

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

/** First day (ISO) of the window of closes to request, `days` calendar days before `now`. */
export function windowStart(now: Date, days = WINDOW_DAYS): string {
  return isoDay(new Date(now.getTime() - days * 86_400_000));
}

/** Day before which saved closes are deleted. */
export function pruneBefore(now: Date): string {
  return windowStart(now, KEEP_DAYS);
}
