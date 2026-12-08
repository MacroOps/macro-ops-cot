# Fill Name and GICS Sub-Industry automatically for S&P 500, 400 and 600 members

## Where things stand (checked today, 12/07/26 close)

- The daily job saves index members with an empty name and sub-industry (503 + 400 + 604 rows, all empty). The page fills both from two fixed lists inside the app, which is why new additions show blank.
- 24 members are blank today: 16 in the S&P 500, 3 in the S&P 400, 5 in the S&P 600 (same 24 as before).
- The page's reader already returns a saved name and sub-industry when they exist, so nothing has to change there.

## Sources compared

All tested live today against the current members, except the two marked "not tested".

| Source | Name | GICS Sub-Industry | Covers the 24 blanks | Cost | Reliability | Terms of use |
|---|---|---|---|---|---|---|
| Macro Ops API (our feed) | no | no (sector only) | 0 | none extra | same as today | already ours |
| Wikipedia index lists (S&P 500 / 400 / 600 pages) | yes | yes, real GICS labels | **19 of 24** (16/16, 3/3, 0/5) | free | 500 and 400 lists matched our members exactly (503/503, 400/400). The 600 list is out of date: 26 of our 604 members missing | reuse allowed, including commercial, with credit (CC BY-SA) |
| SEC company list (official) | yes, legal name | no | name 24 of 24, sub-industry 0 | free | official, updated daily | public domain; asks for a contact in the request and a modest request rate |
| SPDR fund holdings files (SPY / MDY / SPSM) | yes | no (sector only) | name 23 of 24 | free | daily, but fund holdings are not exactly the index | site terms restrict automated reuse |
| iShares fund holdings files | yes | no (sector only) | not usable | free | automated download was refused in my test | site terms restrict automated reuse |
| Yahoo Finance | yes | no, its own industry labels, not GICS | not tested | free | unofficial, breaks without notice | terms forbid automated use |
| Paid data vendor (EODHD, FMP and similar) | yes | EODHD advertises GICS fields; FMP uses its own labels | not tested, needs an account | monthly subscription | commercial service | allowed under their licence |
| S&P Global directly | yes | yes, the authoritative source | not tested | enterprise licence | best | licensed |

Accuracy check on Wikipedia: its sector agrees with our API's sector for 1,444 of 1,479 members compared (35 differ, 2.4%). Its sub-industry differs from our fixed lists for 53 symbols; a few of those are footnote marks that need stripping, the rest are real differences (reclassifications or errors on either side).

## Recommendation

Use two free sources together, each only for what it is good at:

1. **Wikipedia index lists** for name and sub-industry.
2. **SEC company list** for the name only, when Wikipedia does not have the symbol.

Expected result on today's 24 blanks: **name 24 of 24, sub-industry 19 of 24**. The 5 left without a sub-industry are the S&P 600 additions (CTRI, GRDN, INGM, SITE, TGLS); they keep the dash until Wikipedia's 600 list catches up, or until a better source is added.

No free source I tested gives GICS sub-industry for those five. If full coverage matters, the real fix is either the Macro Ops API adding the two fields, or a paid vendor. The design below keeps the source swappable so either can be plugged in later without redoing the work.

One note on terms: GICS itself is owned by S&P and MSCI. The app already shows GICS labels today; this plan does not change that exposure, it only changes where the labels come from.

## How it will work

- A new step in the daily job, right after members are saved, looks up only index members that have no saved name or sub-industry.
- Values are kept in one reference record per symbol (name, sub-industry, where each came from, when). Each day's member rows are saved with those values, so they travel with the members.
- **Never guess:** a value is saved only when the symbol appears in the list for the same index (500, 400 or 600). No fuzzy matching, no values borrowed from a similar ticker. Otherwise it stays a dash.
- **Never erase:** the step only fills blanks. A saved value is never overwritten or cleared automatically. When a source later disagrees with a saved value, it is flagged, not changed.
- **Never block:** the step has a short time limit and catches every failure. If Wikipedia or the SEC is down, slow or returns something unexpected (for example a page with far fewer rows than the index), the step is skipped, the reason is recorded, and the job continues to signals and returns as it does today.
- **Sector mismatches:** when the source's sector differs from our API's sector for a symbol, it is flagged. For a new symbol in that situation the name is saved but the sub-industry is not (a sub-industry from a different sector would contradict the row), so it stays a dash.
- **What you can check:** each daily run records three lists next to the failed price lookups: symbols still missing (with which field), sector mismatches (symbol, our sector, source sector), and the source error if the step was skipped. They are also written to the job log.
- **The page:** shows the saved name and sub-industry, and falls back to the current fixed lists only for symbols with nothing saved yet. The fixed lists are not edited or refreshed. Once saved values cover everything the lists cover, the lists can be removed in a later step.

## Build steps

1. Add the reference record and the three run fields (additive, backend-only access like the other Dual Trend tables).
2. One-time load of the reference record from the two fixed lists, so today's values are preserved as they are (source marked "fixed list"). No value is changed.
3. Add the lookup step to the daily job: Wikipedia reader (strips footnote marks, maps share-class tickers like BRK.B to BRK-B), SEC name fallback, same-index rule, fill-blanks-only rule, time limit, sanity check on list size, mismatch and missing lists.
4. Save each day's index member rows with name and sub-industry from the reference record.
5. Page uses saved values first, fixed lists second.
6. Tests: fill only blanks; never overwrite or clear; a source failure leaves saved values and the job untouched; a symbol absent from the source stays empty; same-index rule; sector mismatch holds back the sub-industry and is listed; footnote stripping; missing list contents.
7. Run the step once for the current day, then report: how many of the 24 were filled, which remain, and the mismatch list.

## Technical details

- New table `dual_trend_symbol_meta` (symbol PK, name, sub_industry, name_source, sub_source, source_sector, updated_at, checked_at); RLS on, no policies, service-role grant only.
- New columns on `dual_trend_return_runs`: `meta_missing jsonb`, `meta_mismatch jsonb`, `meta_error text`.
- Parsing and merge rules as pure functions in `supabase/functions/_shared/dual-trend/` so they are unit-tested; fetch code stays in `dual-trend-returns-job`. Wikipedia read through its API with a descriptive User-Agent; SEC `company_tickers.json` with the contact User-Agent it requires. One request per list per day (4 requests total).
- The enrichment runs inside the existing `members` phase behind a try/catch and an abort timeout; it does not add a phase, so run resumption and the `signals` → `full` rule are unchanged.
- `dual_trend_members.name` / `sub_group` are filled for `SPX`, `MID`, `SML` rows; `dual-trend-read` needs no change. `useDualTrendUniverse` passes saved values to `buildMemberRows`, with `SPX_UNIVERSE` / `MIDSML_UNIVERSE` as fallback.
- Update the Dual Trend rule in `AGENTS.md`.

## Optional ideas

- A small Team Plan only line on the Dual Trend pages: "N symbols missing name or sub-industry", with the list.
- Let Wikipedia update a saved value when it has disagreed with it for several days in a row (handles company renames and GICS reclassifications). Left out for now because it conflicts with "never overwrite".
- Ask the Macro Ops API owner for name and sub-industry fields; if added, it becomes the first source and the others become fallbacks.
