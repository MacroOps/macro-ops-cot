// Pure math + helpers for the daily Dual Trend returns job (also unit-tested).
export interface PriceRow { date: string; close: number }
export type Ret = { ret: number | null; net: number | null };

/** Last close on or before `date` (rows sorted ascending). */
export function closeOnOrBefore(rows: PriceRow[], date: string): number | null {
  let v: number | null = null;
  for (const r of rows) {
    if (r.date > date) break;
    if (typeof r.close === "number" && r.close > 0) v = r.close;
  }
  return v;
}

/** Percent return from start to as-of; null when either close is missing. */
export function pctReturn(rows: PriceRow[], start: string, asOf: string): number | null {
  const a = closeOnOrBefore(rows, start);
  const b = closeOnOrBefore(rows, asOf);
  return a && b ? (b / a - 1) * 100 : null;
}

export function computeReturn(sym: PriceRow[], bench: PriceRow[], start: string, asOf: string): Ret {
  const ret = pctReturn(sym, start, asOf);
  const b = pctReturn(bench, start, asOf);
  return { ret, net: ret !== null && b !== null ? ret - b : null };
}

export function epochDaysToIso(v: unknown): string {
  const n = Number(v);
  if (v === null || v === undefined || !Number.isFinite(n)) return "";
  return new Date(n * 86_400_000).toISOString().slice(0, 10);
}

/** One entry per symbol (uppercased), merging start dates from every universe. */
export function buildWorkList(entries: { symbol: string; starts: string[] }[]) {
  const m = new Map<string, Set<string>>();
  for (const e of entries) {
    const s = String(e.symbol ?? "").trim().toUpperCase();
    if (!s) continue;
    const set = m.get(s) ?? new Set<string>();
    for (const d of e.starts) if (/^\d{4}-\d{2}-\d{2}$/.test(d)) set.add(d);
    m.set(s, set);
  }
  return [...m].map(([symbol, set]) => ({ symbol, starts: [...set].sort() })).sort((a, b) => a.symbol.localeCompare(b.symbol));
}

/** Spaces calls so no 60s window holds more than `perMinute` requests. */
export function makeThrottle(perMinute: number, now: () => number = Date.now, sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))) {
  const gap = Math.ceil(60_000 / perMinute);
  let last = -Infinity;
  return async () => {
    const wait = last + gap - now();
    if (wait > 0) await sleep(wait);
    last = Math.max(now(), last + gap);
  };
}

export const DT_KEYS = [
  "trend_rel_lt_value1", "trend_rel_lt_value2", "trend_rel_lt_state", "trend_rel_lt_days", "trend_rel_lt_start",
  "trend_rel_st_value1", "trend_rel_st_value2", "trend_rel_st_state", "trend_rel_st_days", "trend_rel_st_start",
] as const;

/** Merge paged /v1/signal snapshots (by key) into symbol -> values, as-is (no rescaling). */
export function mergeSnapshots(snaps: Record<string, { entity: string; value: unknown }[]>) {
  const out = new Map<string, Record<string, number>>();
  for (const [key, rows] of Object.entries(snaps)) {
    for (const r of rows) {
      const n = Number(r.value);
      if (r.value === null || r.value === undefined || !Number.isFinite(n)) continue;
      const s = String(r.entity).toUpperCase();
      const v = out.get(s) ?? {};
      v[key] = n;
      out.set(s, v);
    }
  }
  return out;
}

/** Returns work list from SAVED members + SAVED signal start dates (signals are saved first). */
export function workListFromSaved(symbols: string[], vals: Map<string, Record<string, number>>) {
  return buildWorkList(symbols.map((s) => {
    const v = vals.get(s.toUpperCase()) ?? {};
    return { symbol: s, starts: [epochDaysToIso(v.trend_rel_lt_start), epochDaysToIso(v.trend_rel_st_start)] };
  })).filter((e) => e.starts.length);
}

/** Trading days before asOf still missing a saved snapshot, newest first, up to n. */
export function backfillDates(calendar: string[], saved: string[], asOf: string, n = 5): string[] {
  const before = [...new Set(calendar)].filter((d) => d < asOf).sort().reverse().slice(0, n);
  const have = new Set(saved);
  return before.filter((d) => !have.has(d));
}

/**
 * Status of a saved day: "states" (lt/st state only, for the 5-day breadth change), "signals"
 * (all signals and members saved, returns still running) and "full" (returns complete). Pages
 * only show "full" days.
 */
export type DayKind = "states" | "signals" | "full";
const KIND_RANK: Record<DayKind, number> = { states: 0, signals: 1, full: 2 };

/** A saved day only moves forward (states -> signals -> full); it is never downgraded. */
export function nextDayKind(existing: string | null | undefined, wanted: DayKind): DayKind {
  const cur = existing && existing in KIND_RANK ? (existing as DayKind) : null;
  return cur && KIND_RANK[cur] >= KIND_RANK[wanted] ? cur : wanted;
}

export interface RunState { as_of: string; status: string; heartbeat_at: string }
export interface TickPlan { action: "start" | "resume" | "in_progress" | "already_done"; asOf: string }

/**
 * What a cron tick does. The newest close always comes first: start it, or resume it until it is
 * done. Once it is done, the newest older day still left in the interim "signals" status (its
 * returns never finished) is resumed, so every interim day ends up "full". `keepFrom` is the
 * oldest date whose saved data is still kept.
 */
export function planTick(
  latest: string,
  runs: RunState[],
  days: { as_of: string; kind: string }[],
  nowMs: number,
  staleMs: number,
  keepFrom = "",
): TickPlan {
  const fresh = (r: RunState) => r.status === "running" && nowMs - Date.parse(r.heartbeat_at) < staleMs;
  const plan = (r: RunState): TickPlan => ({ action: fresh(r) ? "in_progress" : "resume", asOf: r.as_of });
  const cur = runs.find((r) => r.as_of === latest);
  if (!cur) return { action: "start", asOf: latest };
  if (cur.status !== "done") return plan(cur);
  const interim = new Set(days.filter((d) => d.kind === "signals").map((d) => d.as_of));
  const older = runs
    .filter((r) => r.as_of < latest && r.as_of >= keepFrom && r.status !== "done" && interim.has(r.as_of))
    .sort((a, b) => b.as_of.localeCompare(a.as_of))[0];
  return older ? plan(older) : { action: "already_done", asOf: latest };
}

export type Attempt<T> = { ok: true; value: T } | { ok: false; error: string };

/** Runs `fn` up to `attempts` times. A lookup that keeps failing is reported, never thrown. */
export async function withRetries<T>(
  fn: () => Promise<T>,
  attempts = 3,
  pauseMs = 2000,
  sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)),
): Promise<Attempt<T>> {
  let error = "";
  for (let i = 0; i < attempts; i++) {
    try {
      return { ok: true, value: await fn() };
    } catch (e) {
      error = (e instanceof Error ? e.message : String(e)).slice(0, 200);
      if (i < attempts - 1) await sleep(pauseMs);
    }
  }
  return { ok: false, error };
}

export interface FailedSymbol { symbol: string; error: string }

/** Failed list for a run after a chunk: symbols that now succeeded drop out, new failures replace old ones. */
export function mergeFailed(previous: FailedSymbol[], processed: string[], failed: FailedSymbol[]): FailedSymbol[] {
  const done = new Set(processed);
  return [...previous.filter((f) => !done.has(f.symbol)), ...failed].sort((a, b) => a.symbol.localeCompare(b.symbol));
}
