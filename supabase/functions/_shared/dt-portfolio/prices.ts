// Saves the latest closes for the symbols DT Portfolio holds. Source: the Macro Ops API
// (/v1/prices, split_adjusted, same API key and 40/min throttle as the Dual Trend job).
// Symbols the API does not carry (e.g. SPYM, HNGE) fall back to Yahoo's daily close.
// Pages never call either source: they read dt_portfolio_prices through dt-portfolio-read.
import { makeThrottle } from "../dual-trend/returns-math.ts";
import {
  closesFromYahooChart,
  failedRefreshStamp,
  newYorkDay,
  pruneBefore,
  refreshDue,
  unpricedRefreshDue,
  windowStart,
  type SavedClose,
  type YahooChart,
} from "./valuation.ts";

const BASE = Deno.env.get("MACRO_OPS_API_URL") ?? "";
const KEY = Deno.env.get("MACRO_OPS_API_KEY") ?? "";
const PER_MINUTE = 40;
const throttle = makeThrottle(PER_MINUTE);

// The service-role client is untyped here (no generated schema for these tables).
// deno-lint-ignore no-explicit-any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;

type PricesPage = { data?: Array<{ date?: string; close?: unknown }>; next_offset?: number | null };

async function api(path: string, params: Record<string, string | number>): Promise<PricesPage> {
  const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]));
  for (let attempt = 0; attempt < 3; attempt++) {
    await throttle();
    const r = await fetch(`${BASE}${path}?${qs}`, { headers: { "X-API-Key": KEY } });
    if (r.status === 429) {
      const wait = Number(r.headers.get("retry-after") ?? 30);
      await r.body?.cancel();
      await new Promise((res) => setTimeout(res, Math.min(wait, 60) * 1000));
      continue;
    }
    if (!r.ok) {
      await r.body?.cancel();
      throw new Error(`${path} ${r.status}`);
    }
    return r.json();
  }
  throw new Error(`${path} rate limited`);
}

async function closesFor(symbol: string, start: string, end: string): Promise<SavedClose[]> {
  const out: SavedClose[] = [];
  let offset = 0;
  for (;;) {
    const j = await api("/v1/prices", {
      entity: symbol, date_start: start, date_end: end, limit: 1000, offset, basis: "split_adjusted",
    });
    for (const r of j?.data ?? []) {
      const close = Number(r.close);
      if (r.date && Number.isFinite(close) && close > 0) {
        out.push({ symbol, as_of: String(r.date).slice(0, 10), close, source: "api" });
      }
    }
    if (j?.next_offset == null) break;
    offset = j.next_offset;
  }
  return out;
}

// Yahoo's public chart endpoint (same source symbol-returns uses). Raw close, split-adjusted
// by Yahoo, so it matches the API's split_adjusted basis. Used only when the API has no rows.
async function yahooChart(symbol: string): Promise<YahooChart> {
  const r = await fetch(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=3mo`,
    { headers: { "User-Agent": "Mozilla/5.0 LovableBot" } },
  );
  if (!r.ok) {
    await r.body?.cancel();
    throw new Error(`yahoo ${r.status}`);
  }
  return r.json();
}

/**
 * Refreshes saved closes when they are due. The claim is one conditional UPDATE on the
 * singleton state row, so concurrent page loads start at most one refresh.
 * Returns what happened; never throws (callers run it in the background).
 */
export async function refreshPricesIfDue(sb: Db, symbols: string[], now = new Date(), hasUnpriced = false): Promise<string> {
  if (!symbols.length) return "no_symbols";
  if (!BASE || !KEY) return "api_not_configured";

  const { data: state, error: readErr } = await sb.from("dt_portfolio_price_state").select("last_refresh_at").eq("id", 1).maybeSingle();
  if (readErr) return `state_unreadable: ${readErr.message}`;
  const due = hasUnpriced
    ? unpricedRefreshDue(state?.last_refresh_at, now)
    : refreshDue(state?.last_refresh_at, now);
  if (!due) return "fresh";

  // Claim: only the request whose UPDATE still sees the old stamp gets to refresh.
  const claim = sb.from("dt_portfolio_price_state").update({ last_refresh_at: now.toISOString(), last_error: null }).eq("id", 1);
  const { data: claimed, error: claimErr } = await (state?.last_refresh_at
    ? claim.eq("last_refresh_at", state.last_refresh_at)
    : claim.is("last_refresh_at", null)
  ).select("id");
  if (claimErr) return `claim_failed: ${claimErr.message}`;
  if (!claimed?.length) return "claimed_elsewhere";

  const start = windowStart(now);
  const end = now.toISOString().slice(0, 10);
  // Yahoo's bar for today is intraday until the New York close: do not save it as a close.
  const today = newYorkDay(now);
  const rows: SavedClose[] = [];
  const failed: string[] = [];
  const fromYahoo: string[] = [];
  const noPrice: string[] = [];
  for (const s of symbols) {
    let apiRows: SavedClose[] = [];
    try {
      apiRows = await closesFor(s, start, end);
    } catch (e) {
      failed.push(`${s} api: ${e instanceof Error ? e.message : String(e)}`);
    }
    if (apiRows.length) {
      rows.push(...apiRows);
      continue;
    }
    // The API has no data for this symbol: try Yahoo.
    try {
      const y = closesFromYahooChart(await yahooChart(s), s, start, today);
      if (y.length) {
        rows.push(...y);
        fromYahoo.push(s);
      } else {
        noPrice.push(s);
      }
    } catch (e) {
      failed.push(`${s} yahoo: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  // Human-readable notes for dt_portfolio_price_state.last_error (shown in the logs/state row).
  const notes = [
    noPrice.length ? `no price from API or Yahoo: ${noPrice.join(", ")}` : "",
    fromYahoo.length ? `Yahoo fallback: ${fromYahoo.join(", ")}` : "",
  ].filter(Boolean);

  try {
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await sb.from("dt_portfolio_prices").upsert(rows.slice(i, i + 500), { onConflict: "symbol,as_of" });
      if (error) throw new Error(error.message);
    }
    await sb.from("dt_portfolio_prices").delete().lt("as_of", pruneBefore(now));
  } catch (e) {
    await sb.from("dt_portfolio_price_state").update({
      last_refresh_at: failedRefreshStamp(now), last_error: `save: ${e instanceof Error ? e.message : String(e)}`,
    }).eq("id", 1);
    return "save_failed";
  }

  if (failed.length) {
    // Some symbols failed: keep what we got, but come due again soon for the rest.
    await sb.from("dt_portfolio_price_state").update({
      last_refresh_at: failedRefreshStamp(now), last_error: [...failed, ...notes].join("; ").slice(0, 500),
    }).eq("id", 1);
    return `partial: ${failed.length} failed`;
  }
  if (notes.length) {
    await sb.from("dt_portfolio_price_state").update({ last_error: notes.join("; ").slice(0, 500) }).eq("id", 1);
  }
  return `refreshed: ${rows.length} closes${notes.length ? `; ${notes.join("; ")}` : ""}`;
}
