import { describe, it, expect, beforeEach } from "vitest";
import { signalAll } from "@/lib/mops/paginate";
import type { MopsSignalRow } from "@/lib/mops/types";
import { buildListRows, buildMemberRows, DT_KEYS, epochDaysToIso, type DtKey } from "./build";
import { loadReturns, getCachedReturn, pickLatest, returnsCacheKey, __resetReturnsMemory } from "./returns";
import { buildWorkList, computeReturn, makeThrottle } from "../../../supabase/functions/_shared/dual-trend/returns-math";

const rows = (n: number, offset = 0): MopsSignalRow[] =>
  Array.from({ length: n }, (_, i) => ({ entity: `S${offset + i}`, date: "2026-11-13", value: 1 }));

describe("signalAll pagination", () => {
  it("keeps paging with offset += limit until a short page, ignoring has_more", async () => {
    const offsets: number[] = [];
    const out = await signalAll({ key: "k" }, async (p) => {
      offsets.push(Number(p.offset));
      // pages of 3, 3, then 1 (short) — has_more would have said false every time
      return Number(p.offset) < 6 ? rows(3, Number(p.offset)) : rows(1, 6);
    }, 3);
    expect(offsets).toEqual([0, 3, 6]);
    expect(out).toHaveLength(7);
  });

  it("stops after an exactly-full page followed by an empty page", async () => {
    const offsets: number[] = [];
    const out = await signalAll({ key: "k" }, async (p) => {
      offsets.push(Number(p.offset));
      return Number(p.offset) === 0 ? rows(2) : [];
    }, 2);
    expect(offsets).toEqual([0, 2]);
    expect(out).toHaveLength(2);
  });
});

function maps(values: Partial<Record<DtKey, Record<string, number>>>) {
  return Object.fromEntries(
    DT_KEYS.map((k) => [k, new Map(Object.entries(values[k] ?? {}))]),
  ) as Record<DtKey, Map<string, number>>;
}

describe("member rows", () => {
  const m = maps({
    trend_rel_lt_value1: { AAPL: 70 }, trend_rel_lt_value2: { AAPL: 40 },
    trend_rel_lt_state: { AAPL: 1 }, trend_rel_lt_days: { AAPL: 132 }, trend_rel_lt_start: { AAPL: 20581 },
    trend_rel_st_value1: { AAPL: 90 }, trend_rel_st_state: { AAPL: -1 }, trend_rel_st_days: { AAPL: 4 },
  });

  it("uses value1/value2 as-is (no x10)", () => {
    const [r] = buildMemberRows(["AAPL"], m, new Map(), {});
    expect(r.lt.trend).toBe(70);
    expect(r.lt.relative).toBe(40);
    expect(r.st.trend).toBe(90);
  });

  it("passes API days and start date through", () => {
    const [r] = buildMemberRows(["AAPL"], m, new Map(), {});
    expect(r.lt.days).toBe(132);
    expect(r.lt.start).toBe("2026-05-08");
    expect(epochDaysToIso(20581)).toBe("2026-05-08");
    expect(r.st.days).toBe(4);
    expect(r.st.signal).toBe("Bearish");
  });

  it("membership comes from the API list, not SPX_UNIVERSE-style metadata", () => {
    const meta = { AAPL: ["Apple", "INFT", "Tech Hardware"] as [string, string, string], MSFT: ["Microsoft", "INFT", "Software"] as [string, string, string] };
    const out = buildMemberRows(["AAPL", "ZION"], m, new Map([["ZION", "Financials"]]), meta);
    expect(out.map((r) => r.symbol)).toEqual(["AAPL", "ZION"]);
    expect(out[0].name).toBe("Apple");
    expect(out[0].subGroup).toBe("Tech Hardware");
    expect(out[1].name).toBe("");
    expect(out[1].group).toBe("Financials");
  });
});

describe("custom list rows", () => {
  it("uses the list's own values and tags the category", () => {
    const out = buildListRows({
      instruments: { XLK: { values: { trend_rel_lt_value1: 80, trend_rel_lt_state: 1, trend_rel_lt_days: 10, trend_rel_lt_start: 20759 } } },
      memberships: [{ entity_a: "XLK", metadata: { display_names: ["Tech SPDR"], categories: ["Sector"] } }],
    }, "Sector");
    expect(out[0]).toMatchObject({ symbol: "XLK", name: "Tech SPDR", group: "Sector" });
    expect(out[0].lt.trend).toBe(80);
    expect(out[0].lt.days).toBe(10);
    expect(out[0].lt.start).toBe("2026-11-02");
  });

  it("empty category groups each member by its own category (Thematic Stocks)", () => {
    const out = buildListRows({
      memberships: [
        { entity_a: "NVDA", metadata: { display_names: ["NVIDIA"], categories: ["Semiconductors"] } },
        { entity_a: "PLTR", metadata: { display_names: ["Palantir"], categories: ["Artificial Intelligence"] } },
      ],
    }, "");
    expect(out.map((r) => [r.symbol, r.group, r.subGroup])).toEqual([
      ["NVDA", "Semiconductors", ""],
      ["PLTR", "Artificial Intelligence", ""],
    ]);
  });
});

describe("saved returns", () => {
  beforeEach(() => { __resetReturnsMemory(); });

  it("cache key is symbol + start date + as-of date", () => {
    expect(returnsCacheKey("aapl", "2026-05-08", "2026-11-13")).toBe("AAPL|2026-05-08|2026-11-13");
  });

  it("uses today's row when it exists", () => {
    const m = pickLatest([
      { symbol: "AAPL", start_date: "2026-05-08", as_of: "2026-11-12", ret: 20, net: 18 },
      { symbol: "AAPL", start_date: "2026-05-08", as_of: "2026-11-13", ret: 21.46, net: 19.27 },
    ], "2026-11-13");
    expect(m.get("AAPL|2026-05-08")).toEqual({ ret: 21.46, net: 19.27, asOf: "2026-11-13" });
  });

  it("falls back to the previous day's row for the same start date, with its as-of date", async () => {
    await loadReturns([{ symbol: "AAPL", start: "2026-05-08" }], "2026-11-13", undefined, async () => [
      { symbol: "AAPL", start_date: "2026-05-08", as_of: "2026-11-12", ret: 20, net: 18 },
    ]);
    expect(getCachedReturn("AAPL", "2026-05-08", "2026-11-13")).toEqual({ ret: 20, net: 18, asOf: "2026-11-12" });
  });

  it("a new start date with no saved row shows a dash, never a return from another start date", async () => {
    await loadReturns([{ symbol: "AAPL", start: "2026-11-10" }], "2026-11-13", undefined, async () => [
      { symbol: "AAPL", start_date: "2026-05-08", as_of: "2026-11-13", ret: 21.46, net: 19.27 },
    ]);
    expect(getCachedReturn("AAPL", "2026-11-10", "2026-11-13")).toBeUndefined();
  });

  it("does not re-read on the same as-of date", async () => {
    let calls = 0;
    const f = async () => { calls++; return []; };
    const reqs = Array.from({ length: 100 }, (_, i) => ({ symbol: `S${i}`, start: "2026-10-01" }));
    await loadReturns(reqs, "2026-11-13", undefined, f);
    expect(calls).toBe(3); // 40 + 40 + 20 symbols
    await loadReturns(reqs, "2026-11-13", undefined, f);
    expect(calls).toBe(3);
  });
});

describe("daily job math", () => {
  const sym = [{ date: "2026-05-07", close: 100 }, { date: "2026-05-11", close: 110 }, { date: "2026-11-13", close: 121 }];
  const spx = [{ date: "2026-05-07", close: 1000 }, { date: "2026-11-13", close: 1100 }];

  it("return = as-of close / start close - 1; net = minus benchmark", () => {
    const r = computeReturn(sym, spx, "2026-05-11", "2026-11-13");
    expect(r.ret).toBeCloseTo(10, 6);
    expect(r.net).toBeCloseTo(0, 6);
  });

  it("a start date with no trading row uses the prior close", () => {
    const r = computeReturn(sym, spx, "2026-05-09", "2026-11-13"); // Saturday -> May 7 close 100
    expect(r.ret).toBeCloseTo(21, 6);
    expect(r.net).toBeCloseTo(11, 6);
  });

  it("a missing series is blank, not 0", () => {
    expect(computeReturn([], spx, "2026-05-09", "2026-11-13")).toEqual({ ret: null, net: null });
  });

  it("throttle never exceeds 40 requests in any 60s window", async () => {
    let t = 0;
    const th = makeThrottle(40, () => t, async (ms) => { t += ms; });
    const times: number[] = [];
    for (let i = 0; i < 200; i++) { await th(); times.push(t); }
    for (let i = 0; i < times.length; i++) {
      expect(times.filter((x) => x >= times[i] && x < times[i] + 60_000).length).toBeLessThanOrEqual(40);
    }
  });

  it("work list has each symbol once across universes", () => {
    const w = buildWorkList([
      { symbol: "aapl", starts: ["2026-05-08"] },
      { symbol: "AAPL ", starts: ["2026-11-01", "2026-05-08"] },
      { symbol: "XLK", starts: ["2026-10-01", ""] },
    ]);
    expect(w).toEqual([
      { symbol: "AAPL", starts: ["2026-05-08", "2026-11-01"] },
      { symbol: "XLK", starts: ["2026-10-01"] },
    ]);
  });
});

describe("index rows come from the member list only", () => {
  it("row count equals member count even when signals and names include extra symbols", () => {
    const members = Array.from({ length: 604 }, (_, i) => `M${i}`);
    const m = Object.fromEntries(DT_KEYS.map((k) => [k, new Map<string, number>(
      [...members, "EXTRA1", "EXTRA2"].map((s) => [s, 1]),
    )])) as Record<DtKey, Map<string, number>>;
    const meta = { EXTRA3: ["Extra", "Tech", "Sub"] as [string, string, string] };
    const sectors = new Map([["EXTRA4", "Energy"]]);
    const out = buildMemberRows(members, m, sectors, meta);
    expect(out).toHaveLength(604);
    expect(out.some((r) => r.symbol.startsWith("EXTRA"))).toBe(false);
  });
});

import { latestFullDay, priorSavedDay, toKeyMaps } from "./saved";
import { backfillDates, mergeSnapshots, workListFromSaved } from "../../../supabase/functions/_shared/dual-trend/returns-math";

describe("saved signals", () => {
  const days = [
    { as_of: "2026-11-16", kind: "full" }, { as_of: "2026-11-13", kind: "full" },
    { as_of: "2026-11-12", kind: "states" }, { as_of: "2026-11-11", kind: "states" },
    { as_of: "2026-11-10", kind: "states" }, { as_of: "2026-11-09", kind: "states" },
    { as_of: "2026-11-06", kind: "states" },
  ];
  it("uses the newest fully saved day", () => {
    expect(latestFullDay(days)).toBe("2026-11-16");
  });
  it("falls back to the previous saved day when today isn't fully saved (half-saved never read)", () => {
    expect(latestFullDay([{ as_of: "2026-11-17", kind: "states" }, ...days])).toBe("2026-11-16");
  });
  it("5-day change compares with the saved day 5 trading days earlier", () => {
    expect(priorSavedDay(days, "2026-11-16", 5)).toBe("2026-11-09");
  });
  it("first-run backfill saves the 5 prior trading days that are missing", () => {
    const cal = ["2026-11-16", "2026-11-13", "2026-11-12", "2026-11-11", "2026-11-10", "2026-11-09", "2026-11-06"];
    expect(backfillDates(cal, [], "2026-11-16")).toEqual(["2026-11-13", "2026-11-12", "2026-11-11", "2026-11-10", "2026-11-09"]);
    expect(backfillDates(cal, ["2026-11-13", "2026-11-12"], "2026-11-16")).toEqual(["2026-11-11", "2026-11-10", "2026-11-09"]);
  });
  it("saved values are stored and read as-is (no x10)", () => {
    const merged = mergeSnapshots({ trend_rel_lt_value1: [{ entity: "aapl", value: 73.4 }] });
    expect(merged.get("AAPL")).toEqual({ trend_rel_lt_value1: 73.4 });
    expect(toKeyMaps([{ symbol: "AAPL", vals: merged.get("AAPL")! }]).trend_rel_lt_value1.get("AAPL")).toBe(73.4);
  });
  it("returns work list uses start dates from saved signals", () => {
    const vals = new Map([["AAPL", { trend_rel_lt_start: 20580, trend_rel_st_start: 20400 }]]);
    expect(workListFromSaved(["AAPL", "NEW"], vals)).toEqual([
      { symbol: "AAPL", starts: [epochDaysToIso(20400), epochDaysToIso(20580)].sort() },
    ]);
  });
  it("row count equals saved member count", () => {
    const maps = toKeyMaps([{ symbol: "A", vals: { trend_rel_lt_state: 1 } }, { symbol: "EXTRA", vals: { trend_rel_lt_state: 1 } }]);
    expect(buildMemberRows(["A", "B"], maps, new Map(), {})).toHaveLength(2);
  });
});

import { dualTrendCsv, sortValue, type View } from "@/components/hud/DualTrendTable";
import { mergeFailed, nextDayKind, planTick, withRetries } from "../../../supabase/functions/_shared/dual-trend/returns-math";

describe("zero is a value, not empty", () => {
  const closes = [{ date: "2026-12-04", close: 50 }, { date: "2026-12-07", close: 52 }];
  const bench = [{ date: "2026-12-04", close: 6000 }, { date: "2026-12-07", close: 6060 }];

  it("a signal dated on the close has return 0 and net return 0", () => {
    expect(computeReturn(closes, bench, "2026-12-07", "2026-12-07")).toEqual({ ret: 0, net: 0 });
  });

  it("a saved return of 0 is read back as 0", () => {
    const picked = pickLatest([{ symbol: "AAA", start_date: "2026-12-07", as_of: "2026-12-07", ret: 0, net: 0 }], "2026-12-07");
    expect(picked.get("AAA|2026-12-07")).toEqual({ ret: 0, net: 0, asOf: "2026-12-07" });
  });

  it("a day count of 0 stays 0 in the row", () => {
    const m = maps({ trend_rel_st_days: { AAA: 0 }, trend_rel_st_start: { AAA: 20794 }, trend_rel_st_state: { AAA: 1 } });
    const [row] = buildMemberRows(["AAA"], m, new Map(), {});
    expect(row.st.days).toBe(0);
    expect(row.lt.days).toBeNull();
  });

  const h = (days: number | null) => ({ trend: 50, relative: 50, signal: "Bullish" as const, days, start: days === null ? "" : "2026-12-07" });
  const view = (symbol: string, days: number | null, ret: number | null): View => ({
    symbol, name: symbol, group: "G", subGroup: "S", lt: h(days), st: h(days),
    ltR: ret === null ? undefined : { ret, net: ret, asOf: "2026-12-07" },
    stR: ret === null ? undefined : { ret, net: ret, asOf: "2026-12-07" },
  });

  it("sorting treats 0 as a number and only a missing value as empty", () => {
    expect(sortValue(view("Z", 0, 0), "stDays")).toBe(0);
    expect(sortValue(view("Z", 0, 0), "stRet")).toBe(0);
    expect(sortValue(view("Z", 0, 0), "ltNet")).toBe(0);
    expect(sortValue(view("M", null, null), "stDays")).toBeNull();
    expect(sortValue(view("M", null, null), "stRet")).toBeNull();
  });

  it("CSV writes 0 days and 0.0 returns, and leaves only missing values blank", () => {
    const [, zero, missing] = dualTrendCsv([view("Z", 0, 0), view("M", null, null)], "Sector", "Sub-Industry").split("\n");
    expect(zero).toBe('Z,"Z","G","S",50,50,Bullish,0,2026-12-07,0.0,0.0,50,50,Bullish,0,2026-12-07,0.0,0.0');
    expect(missing).toBe('M,"M","G","S",50,50,Bullish,,,,,50,50,Bullish,,,,');
  });
});

describe("a close is published only after its returns are complete", () => {
  const NOW = Date.parse("2026-12-08T12:00:00Z");
  const STALE = 5 * 60_000;
  const run = (as_of: string, status: string, minutesAgo = 120) =>
    ({ as_of, status, heartbeat_at: new Date(NOW - minutesAgo * 60_000).toISOString() });

  it("pages ignore an interim 'signals' day and keep the previous full close", () => {
    expect(latestFullDay([{ as_of: "2026-12-08", kind: "signals" }, { as_of: "2026-12-07", kind: "full" }])).toBe("2026-12-07");
  });

  it("an interim day still counts as a saved day for the 5-day breadth change", () => {
    const days = [
      { as_of: "2026-12-08", kind: "full" }, { as_of: "2026-12-07", kind: "signals" }, { as_of: "2026-12-04", kind: "full" },
    ];
    expect(priorSavedDay(days, "2026-12-08", 1)).toBe("2026-12-07");
  });

  it("a saved day only moves forward: states -> signals -> full", () => {
    expect(nextDayKind(null, "signals")).toBe("signals");
    expect(nextDayKind("states", "signals")).toBe("signals");
    expect(nextDayKind("signals", "full")).toBe("full");
    expect(nextDayKind("full", "signals")).toBe("full");
    expect(nextDayKind("signals", "states")).toBe("signals");
  });

  it("backfill never refetches or downgrades an interim day", () => {
    const cal = ["2026-12-08", "2026-12-07", "2026-12-04", "2026-12-03"];
    // 12/07 is saved as "signals": it is left alone, only the unsaved days are backfilled.
    expect(backfillDates(cal, ["2026-12-07"], "2026-12-08")).toEqual(["2026-12-04", "2026-12-03"]);
  });

  it("tick starts a new close and resumes it until it is done", () => {
    expect(planTick("2026-12-08", [], [], NOW, STALE)).toEqual({ action: "start", asOf: "2026-12-08" });
    const days = [{ as_of: "2026-12-08", kind: "signals" }];
    expect(planTick("2026-12-08", [run("2026-12-08", "failed")], days, NOW, STALE)).toEqual({ action: "resume", asOf: "2026-12-08" });
    expect(planTick("2026-12-08", [run("2026-12-08", "running")], days, NOW, STALE)).toEqual({ action: "resume", asOf: "2026-12-08" });
    expect(planTick("2026-12-08", [run("2026-12-08", "running", 1)], days, NOW, STALE)).toEqual({ action: "in_progress", asOf: "2026-12-08" });
  });

  it("tick resumes an older day left in 'signals' once the newest close is done, until it is full", () => {
    const runs = [run("2026-12-08", "done"), run("2026-12-07", "failed"), run("2026-12-04", "running")];
    const days = [
      { as_of: "2026-12-08", kind: "full" }, { as_of: "2026-12-07", kind: "signals" }, { as_of: "2026-12-04", kind: "signals" },
    ];
    expect(planTick("2026-12-08", runs, days, NOW, STALE, "2026-11-23")).toEqual({ action: "resume", asOf: "2026-12-07" });
    // 12/07 reached "full": the next tick moves on to 12/04, then there is nothing left.
    const after = [run("2026-12-08", "done"), run("2026-12-07", "done"), run("2026-12-04", "running")];
    const daysAfter = days.map((d) => (d.as_of === "2026-12-07" ? { ...d, kind: "full" } : d));
    expect(planTick("2026-12-08", after, daysAfter, NOW, STALE, "2026-11-23")).toEqual({ action: "resume", asOf: "2026-12-04" });
    const allDone = after.map((r) => ({ ...r, status: "done" }));
    expect(planTick("2026-12-08", allDone, daysAfter.map((d) => ({ ...d, kind: "full" })), NOW, STALE, "2026-11-23"))
      .toEqual({ action: "already_done", asOf: "2026-12-08" });
  });

  it("tick does not resume a day whose saved data is no longer kept", () => {
    const runs = [run("2026-12-08", "done"), run("2026-11-10", "failed")];
    const days = [{ as_of: "2026-12-08", kind: "full" }, { as_of: "2026-11-10", kind: "signals" }];
    expect(planTick("2026-12-08", runs, days, NOW, STALE, "2026-11-23")).toEqual({ action: "already_done", asOf: "2026-12-08" });
  });
});

describe("failed price lookups", () => {
  const noSleep = async () => {};

  it("retries a failed lookup and uses the answer when it comes", async () => {
    let calls = 0;
    const got = await withRetries(async () => { if (++calls < 3) throw new Error("/v1/prices 502"); return [1]; }, 3, 0, noSleep);
    expect(got).toEqual({ ok: true, value: [1] });
    expect(calls).toBe(3);
  });

  it("a lookup that keeps failing is reported with its reason instead of stopping the run", async () => {
    let calls = 0;
    const got = await withRetries(async () => { calls++; throw new Error("/v1/prices 502"); }, 3, 0, noSleep);
    expect(got).toEqual({ ok: false, error: "/v1/prices 502" });
    expect(calls).toBe(3);
  });

  it("an empty answer from the feed is not a failure", async () => {
    expect(await withRetries(async () => [], 3, 0, noSleep)).toEqual({ ok: true, value: [] });
  });

  it("the run's failed list adds new failures and drops symbols that later succeed", () => {
    const before = [{ symbol: "DELL", error: "/v1/prices 502" }];
    expect(mergeFailed(before, ["DG", "DHI"], [{ symbol: "DG", error: "/v1/prices 500" }]))
      .toEqual([{ symbol: "DELL", error: "/v1/prices 502" }, { symbol: "DG", error: "/v1/prices 500" }]);
    expect(mergeFailed(before, ["DELL"], [])).toEqual([]);
  });
});
