import { TCTM as E } from "./engine.js";

export type TctmStatusState = "bull" | "bear" | "neutral";

export interface TctmStatusRow {
  id: string;
  name: string;
  /** -1 for Risk-Off (bearish composite), +1 for the rest. */
  dir: number;
  state: TctmStatusState;
  /** ISO date of the latest composite signal, or null if it never fired. */
  signalDate: string | null;
  /** Sessions since that signal (signal day = session 1), as on the TCTM Live page. */
  signalSessions: number | null;
  /** Composite reading in percent of components, as on the TCTM Live page. */
  reading: number;
  /** Components active on the last session. */
  count: number;
  total: number;
}

export interface TctmLongTermTrend {
  /** +1 bullish, -1 bearish, 0 when the sheet has no value. */
  value: number;
  state: TctmStatusState;
  /** ISO date of the latest trend change, or null if none. */
  signalDate: string | null;
  signalSessions: number | null;
}

export interface TctmStatus {
  /** ISO date of the last session in the sheet. */
  asOf: string;
  rows: TctmStatusRow[];
  longTermTrend: TctmLongTermTrend;
}

/**
 * One row per TCTM composite as of the last session, read the same way the TCTM Live
 * "Model summary" table reads it: the composite is signalled while its latest signal is
 * inside the 42-session window, and the count is the components active on that day.
 */
export function summarizeTctm(ds: ReturnType<typeof E.buildDataset>): TctmStatus {
  const T = ds.n - 1;
  const rows = ds.models.map((m): TctmStatusRow => {
    const st = E.sourceStatus(ds, E.compositeSource(ds, m));
    return {
      id: m.id,
      name: m.name,
      dir: m.dir,
      state: st.state as TctmStatusState,
      signalDate: st.lastIdx !== null ? ds.dates[st.lastIdx] : null,
      signalSessions: st.sessionsSince,
      reading: m.reading[T],
      count: m.count[T],
      total: m.comps.length,
    };
  });

  // Long-Term Trend: state is the sheet's trend sign; the date is its latest change.
  const lt = E.sourceStatus(ds, { kind: "trend", events: ds.ltEvents });
  const value = ds.lt[T] === 1 ? 1 : ds.lt[T] === -1 ? -1 : 0;
  return {
    asOf: ds.dates[T],
    rows,
    longTermTrend: {
      value,
      state: lt.state as TctmStatusState,
      signalDate: lt.lastIdx !== null ? ds.dates[lt.lastIdx] : null,
      signalSessions: lt.sessionsSince,
    },
  };
}

/** "2026-04-22" -> "04/22/26". */
export function formatShortDate(iso: string | null | undefined): string {
  const m = iso ? /^(\d{4})-(\d{2})-(\d{2})/.exec(iso) : null;
  return m ? `${m[2]}/${m[3]}/${m[1].slice(2)}` : "—";
}