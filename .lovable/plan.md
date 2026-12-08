# Fill Name and GICS Sub-Industry automatically for S&P 500, 400 and 600 members

## Where things stand (checked today, 12/07/26 close)

- The daily job saves index members with an empty name and sub-industry (1,503 symbols, all empty). The page fills both from two fixed lists inside the app, which is why new additions show blank.
- 24 members are blank today: 16 in the S&P 500, 3 in the S&P 400, 5 in the S&P 600.
- The page's reader already returns a saved name and sub-industry when they exist, so it needs no change.

## Sources compared

Tested live today against all 1,503 current members unless marked.

| Source | Name | GICS Sub-Industry | Covers the 24 blanks | Sector agrees with our API | Cost | Terms of use |
|---|---|---|---|---|---|---|
| **EODHD** (your account) | yes | yes, GICS fields | **24 of 24, both fields** | **1,500 of 1,503** | your existing subscription; about 10 credits per symbol looked up | allowed under your EODHD licence; check that your plan covers showing the data to customers |
| Wikipedia index lists | yes | yes | 19 of 24 (none of the five S&P 600 additions) | 1,444 of 1,479 | free | reuse allowed with credit |
| SEC company list | legal name only | no | name 24 of 24, sub-industry 0 | no sector | free | public domain |
| SPDR fund holdings files | yes | no | name 23 of 24 | not checked | free | site terms restrict automated reuse |
| iShares fund holdings files | yes | no | download refused in my test | not checked | free | site terms restrict automated reuse |
| Yahoo Finance | yes | no, own labels, not GICS | not tested | not tested | free | terms forbid automated use |
| FMP | yes | own labels, not GICS | not tested (not connected) | not tested | subscription | licence |
| Macro Ops API (our feed) | no | no | 0 | n/a | none | ours |

EODHD details:

- All 1,503 members returned a name and a sub-industry; every record was refreshed by EODHD on 12/07.
- Sector differs from our API for only three symbols: AMR, APP, TTD.
- Reliability: the first key was rejected; with the corrected key all 1,503 lookups succeeded in under two minutes with no failures.

Two things you should know before relying on it:

- **Sub-industry does not always match what the app shows today.** EODHD differs from the fixed lists for 155 of 1,480 symbols (about 10%), and from Wikipedia for 198 of 1,479. Examples: ACAD Pharmaceuticals vs Biotechnology, BRK-B Multi-Sector Holdings vs Diversified Financial Services. I cannot tell which side is right without S&P's own data. EODHD's near-perfect sector match with our API is the best evidence in its favour.
- **Some EODHD names are untidy**: a few are cut short ("Amphastar P", "A10 Network") or use a legal form ("Boise Cascad Llc", "Chime Financial, Inc. Class A Common Stock"). They are real names from the source, not guesses, but less polished than the fixed lists.

For the 24 blanks specifically: on the 19 that Wikipedia also has, the two sources agree on the sub-industry for 14 and disagree on 5 (BE, OKTA, TWLO, CHYM, VYLR; Wikipedia's sector for VYLR also contradicts our API).

## Recommendation

Use **EODHD** as the single source for new symbols. It is the only tested source that covers every blank, it is a paid service you already have, its sector agrees with our API, and one source keeps the rules simple.

Expected result on today's blanks: **name 24 of 24, sub-industry 24 of 24**, none held back for a sector mismatch.

## How it will work

- A new step in the daily job, right after members are saved, looks up only index members that have no saved name or sub-industry. On a normal day that is zero to a few symbols.
- Values are kept in one reference record per symbol (name, sub-industry, source, date). Each day's member rows are saved with those values, so they travel with the members.
- **Never guess:** a value is saved only when EODHD returns it for that exact ticker as a US common stock. No fuzzy matching. An empty field stays a dash.
- **Never erase:** the step only fills blanks. A saved value is never overwritten or cleared. The 1,480 values shown today are carried over unchanged from the fixed lists.
- **Never block:** each lookup has a short time limit, the whole step has a cap on time and on lookups per day, and every failure is caught. If EODHD is down or the key stops working, the step is skipped, the reason is recorded, and the job goes on to signals and returns as today. Symbols not filled are retried the next day.
- **Sector mismatches:** when EODHD's sector differs from our API's sector, the symbol is flagged. The name is saved, the sub-industry is not (it would contradict the sector shown), so it stays a dash.
- **What you can check:** each daily run records, next to the failed price lookups: symbols still missing (and which field), sector mismatches (symbol, our sector, EODHD sector), and the error if the step was skipped. They are also written to the job log.
- **The page** shows the saved name and sub-industry. The fixed lists stay in place, untouched, as a fallback only for a symbol with nothing saved; they can be removed in a later step.

## Limits and API usage

EODHD counts one company lookup as 10 API calls. Your account allows 100,000 calls a day.

- **Daily cap:** 60 lookups per daily run (600 API calls, 0.6% of the daily allowance).
- **Time limit:** 8 seconds per lookup and 60 seconds for the whole step. One attempt per symbol per day; no immediate retries.
- **First run:** 24 lookups = 240 API calls.
- **Normal day:** 0 lookups, 0 calls. The step makes no request when nothing is blank.
- **Day with index changes:** usually 1 to 5 lookups = 10 to 50 calls.
- **Worst case:** 60 lookups = 600 calls in a day, whatever happens. Anything above the cap waits for the next day. The extra 12:00, 14:00 and 16:00 UTC checks do not repeat the lookups once the day's members step is done.
- **Retries:** a symbol that stays unfilled is tried again once on each following daily run, inside the same cap. New symbols go first, so a symbol that never fills cannot crowd out new additions. A permanently unfilled symbol costs 10 calls a day and stays on the missing list until it fills.
- **Who else uses the key:** nothing else in this app. The key was added today and no other code refers to EODHD. Your EODHD account itself showed about 25,600 calls already used today before my test, so the same account is in use outside this app. My test of all 1,503 members used about 15,000 more calls today.

## Build steps

1. Add the reference record and the three run fields (additive; backend-only access like the other Dual Trend tables).
2. One-time load of the reference record from the two fixed lists, values unchanged, source marked "fixed list".
3. Add the EODHD lookup step to the daily job with the rules above.
4. Save each day's index member rows with name and sub-industry from the reference record.
5. Page uses saved values first, fixed lists second.
6. Tests: fills only blanks; never overwrites or clears; a source failure leaves saved values and the job untouched; an empty answer stays empty; sector mismatch holds back the sub-industry and is listed; missing list contents; daily lookup cap.
7. Run the step once for the current day and report how many of the 24 were filled, what remains, and the mismatch list.

## Technical details

- New table `dual_trend_symbol_meta` (symbol PK, name, sub_industry, name_source, sub_source, source_sector, updated_at, checked_at); RLS on, no policies, service-role grant only.
- New columns on `dual_trend_return_runs`: `meta_missing jsonb`, `meta_mismatch jsonb`, `meta_error text`.
- EODHD call: `GET /api/fundamentals/{SYMBOL}.US?filter=General`, fields `Name`, `GicSector`, `GicSubIndustry`, `Type`; key read from the saved `EODHD_API_KEY` secret. Tickers map as they are (BRK-B, BF-B, MOG-A all resolved in the test).
- Merge and mismatch rules as pure functions in `supabase/functions/_shared/dual-trend/` for unit tests; fetch code in `dual-trend-returns-job`.
- Runs inside the existing `members` phase behind try/catch and an abort timeout; no new phase, so resumption and the `signals` → `full` rule are unchanged.
- `dual_trend_members.name` / `sub_group` filled for `SPX`, `MID`, `SML` rows; `dual-trend-read` unchanged. `useDualTrendUniverse` passes saved values to `buildMemberRows`, with `SPX_UNIVERSE` / `MIDSML_UNIVERSE` as fallback.
- Update the Dual Trend rule in `AGENTS.md`.

## Optional ideas

- Switch all existing sub-industries to EODHD's values so the whole table follows one source (changes about 155 rows shown today). I can first give you the full list of differences as a spreadsheet.
- Keep the fixed-list names where EODHD's are cut short, or tidy EODHD names by a fixed rule (strip "Class A Common Stock" and similar).
- Cross-check new symbols against Wikipedia and add a "sources disagree" list to each run.
- A small Team Plan only line on the Dual Trend pages: "N symbols missing name or sub-industry".
