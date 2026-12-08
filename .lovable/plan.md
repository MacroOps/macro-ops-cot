# Dual Trend constituents table: two issues investigated

Nothing has been changed. Everything below was checked against the saved data for the newest close (12/07/26) and the last week of daily runs.

## Issue 1: Return / Net Return show 0.0% on some same-day signals and a dash on others

### What reproduces today

It does not reproduce right now. For the 12/07/26 close:

- 35 signals (LT or ST) are dated on the close. All 35 have a day count of 0.
- All 35 have a saved return of 0 and a saved net return of 0. None is missing, none is empty.
- The same holds for every close from 12/01 to 12/07 (41, 33, 65, 45 and 34 same-day return rows, all 0).

It will come back every morning for a limited time, as explained next.

### Root cause: app side (order of the daily job), not the data feed

The daily job saves the new close in two steps:

1. Signals and members are saved and the day is marked ready, around 10:02 UTC. From that moment the page shows the new close.
2. Returns are then computed one symbol at a time, in alphabetical order, and finish around 10:52 UTC.

A signal dated on the new close has a brand-new start date, so there is no return from an earlier day to fall back on. Until the job reaches that symbol, the page has nothing to show and prints a dash. Older signals are not affected because the previous day's return for the same start date is shown meanwhile.

This matches the screenshot: symbols up to MSA show 0.0% and SAIA, VC, WTS and XPO show a dash, which is an alphabetical cut. For the 12/03 close the job was unusually slow: signals were ready at 10:02 UTC on 12/04 but returns only finished at 12:23 UTC, so the gap lasted over two hours instead of 50 minutes. I could not confirm the exact time the screenshot was taken, so this is the explanation the saved data supports, not a replay of that moment.

Affected: any symbol with an LT or ST signal dated on the newest close, in every Dual Trend section, for the fields LT Return, LT Net, ST Return and ST Net. The set changes daily.

### Second, smaller cause found: failed price lookups are saved as empty

In the 12/04 run, four consecutive symbols (DELL, DFH, DFIN, DG) have empty return and net for both of their signals (8 rows). Their rows on every other day are filled, so the feed had the prices; one price lookup failed during that run. The job catches the failure and still saves an empty row, and the page then prefers that newest empty row over the previous day's valid one. This makes a failed lookup look like missing data.

### Is 0 treated as empty anywhere?

No. I read the display, sorting, filtering and CSV code of the table and the job's return maths:

- Display: day count and returns only show a dash when the value is missing; 0 prints as 0 and 0.0%.
- Sorting: only missing values are pushed to the end; 0 sorts as a number.
- Filtering: the table filters by text and sector only, so numbers are not involved.
- CSV: 0 is written as 0 and 0.0; only missing values are blank.
- Saved signals: day count 0 is stored and read back as 0.

There is no test that pins this down, so a later edit could break it unnoticed.

### Proposed fix

1. Show a new close only when its returns are complete. The job marks the day ready after the returns step instead of before it; until then every Dual Trend page keeps showing the previous close, fully consistent. No value is invented: same-day signals show the 0 the job computes from real prices. Trade-off: the new close appears about 50 minutes later (longer if a run stalls).
   - Alternative if the earlier publish time matters more: keep publishing at 10:02 UTC but compute same-day signals first, so the gap shrinks to a minute or two. The page would still be briefly incomplete.
2. Do not save an empty return when the price lookup fails. Retry the symbol; if it still fails, save nothing for it and record the symbol on the run, so the page keeps the last valid value and the failure is visible. An empty row is then written only when the feed really has no prices.
3. Add tests for zero: day count 0 and return 0 in display, sorting and CSV, and a same-day start returning exactly 0.

## Issue 2: Sector shown, but no Name or Sub-Industry

### What reproduces today

All 23 symbols in the spreadsheet are still affected, plus one new one (RKT). 24 in total, in both Name and Sub-Industry:

- S&P 500 (16): BE, ECHO, FDXF, FERG, HONA, ILMN, MRSH, OKTA, P, RDDT, RKT, SKYD, SN, TWLO, VMRK, VYLR
- S&P 400 (3): CHYM, HZN, RIG
- S&P 600 (5): CTRI, GRDN, INGM, SITE, TGLS

### Root cause: app side, because the data feed does not carry these two fields

- Membership and Sector come from the feed every day, so they are always current.
- Name and Sub-Industry do not come from the feed. They come from two fixed lists stored inside the app (S&P 500 last refreshed mid-November, S&P 400/600 from public lists dated November 2026). The saved member rows for the three indexes have no name and no sub-industry for any symbol (0 of 503, 400 and 604).
- When the index adds a symbol that is not in those fixed lists, the row has a Sector but nothing to put in the other two columns. All 24 symbols are index members that are missing from the lists. The S&P 500 list also still holds 11 symbols that are no longer members.

I checked what the feed offers for these symbols: its classification lookup returns the GICS sector only, and its other lookups return symbols without names. Names exist only for the custom lists (ETFs, thematic stocks), which is why those sections are not affected.

### Proposed fix

1. Source fix (needed for a real solution): add company name and GICS sub-industry to the feed's classification data for index members. This is a change in the Macro Ops API, outside this app.
2. Once the feed has them, the daily job saves name and sub-industry with each member (the saved table already has both columns) and the page reads them from saved data. The two fixed lists are then removed from the app, so the three columns always come from the same source and day.
3. Until the feed has them, keep the dash. It correctly says the app has no source for that value.

Not proposed: adding the 24 names by hand or refreshing the fixed lists. That would hide the gap and it would reappear at the next index change.

## Technical details

- Job: `supabase/functions/dual-trend-returns-job/index.ts`. `phaseKeys` upserts `dual_trend_signal_days` with `kind: "full"` before the `returns` phase; pages pick the newest `full` day (`latestFullDay` in `src/lib/dualTrend/saved.ts`). Fix 1 moves the `full` mark to the end of the returns phase (an interim kind such as `signals` keeps the 5-day breadth lookups working, since `priorSavedDay` accepts any kind). `backfillDates` and `tick` need the same check so an interim day is still resumed.
- Returns read: `pickLatest` in `src/lib/dualTrend/returns.ts` keys on symbol + start date and takes the newest `as_of`, so a new start date has no fallback row. A failed batch read (`catch { return; }` in `loadReturns`) also ends as a dash; that path is unchanged by this plan.
- Empty rows: in the returns loop a failed `prices()` call leaves `series = []`, and `computeReturn` then yields `ret: null, net: null`, which is upserted. Fix 2 skips the upsert for that symbol and records it (for example in `dual_trend_return_runs.error` or a new column; exact shape decided at build time, schema change only if needed).
- Zero handling verified in `src/components/hud/DualTrendTable.tsx` (`Pct`, `sortValue`, `exportCsv`, `fmt`), `src/lib/dualTrend/build.ts` (`num`, `horizon`) and `supabase/functions/_shared/dual-trend/returns-math.ts`. Tests go in `src/lib/dualTrend/dualTrend.test.ts` plus a table render test.
- Names: `buildMemberRows` reads `SPX_UNIVERSE` (`src/lib/spxUniverse.ts`, 498 entries) and `MIDSML_UNIVERSE` (`src/lib/midSmlUniverse.ts`, 1,023 entries). `phaseMembers` saves only `symbol` for index universes. Feed checks: `/v1/classifications` returns `gics_sector` only; `/v1/enrich` returns `sector` only; `/v1/entities` and `/v1/members` return symbol strings.
- `dual-trend-read` needs no change for either issue. Any job change means redeploying `dual-trend-returns-job` only.

## Approved scope for this build

Steps 1 and 2 only, with fix 1 as proposed (not the alternative). Names (step 3) are not touched, and the fixed name lists are neither edited nor refreshed.

1. Tests for zero handling (no behavior change): day count 0 and return 0 in display, sorting and CSV; a same-day start returns exactly 0.
2. Daily job, publish after returns:
   - Signals and members are saved as today, but the day is marked with an interim status. Pages keep showing the previous close.
   - The day is marked ready for pages only when the returns step has gone through every symbol.
3. Daily job, failed price lookups:
   - A failed lookup is retried up to 2 more times for that symbol.
   - If it still fails, nothing is saved for that symbol on that day, so the page keeps its last valid return. No empty row is written.
   - A failing symbol never blocks the day: the job moves on to the next symbol and still publishes the day at the end.
   - Every failed symbol is recorded on that day's run with the reason, and a line is written to the job log.
4. Redeploy the job only, then check the next daily run: the day turns ready after returns finish, and the failed list is empty or names real failures.

### How to check failed symbols

Each daily run keeps a list of failed symbols (symbol and reason) for its close. Run history is not pruned, so past days stay available. You can read it in the backend's run table, or ask me for "failed Dual Trend symbols for <date>" and I will read it for you. An empty list means every lookup succeeded.

### Technical details for this build

- Migration (additive): `ALTER TABLE public.dual_trend_return_runs ADD COLUMN failed_symbols jsonb NOT NULL DEFAULT '[]'::jsonb`, mirrored into `drizzle/migrations` as before. No grants or policies change; the table stays service-role only.
- `phaseKeys` upserts `dual_trend_signal_days` with `kind: "signals"` instead of `"full"`; the final returns chunk upserts `kind: "full"` just before the run is set to `done`. `latestFullDay` already ignores non-full days; `priorSavedDay` and the breadth 5-day lookups accept any kind, so they are unaffected. `phaseBackfill` must not downgrade an existing day and keeps writing `states` only for days with no row.
- Returns loop: on a thrown `prices()` call, retry twice with a short pause; on final failure push `{ symbol, error }` to `failed_symbols` and skip the upsert for that symbol. A feed answer with no price rows is not a failure and still saves an empty return.
- Days already saved as `full` are left as they are. No saved data is rewritten or deleted.
- Tests: `returns-math` helpers get a pure function for the retry/skip decision so it can be unit-tested; zero-handling tests go in `src/lib/dualTrend/dualTrend.test.ts` plus a table render test.

### Optional ideas

- A Team Plan only note on the Dual Trend pages listing symbols whose latest lookup failed.

## Later, not in this build

- Names and sub-industries: wait for the feed to carry them, then save and read them from saved data and remove the fixed lists.
