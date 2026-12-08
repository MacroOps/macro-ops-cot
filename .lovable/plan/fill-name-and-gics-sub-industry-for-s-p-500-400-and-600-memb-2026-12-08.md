# Fill Name and GICS Sub-Industry for S&P 500, 400 and 600 members (temporary, until our API provides them)

## Where things stand (12/07/26 close)

- The daily job saves index members with an empty name and sub-industry. The page fills both from two fixed lists inside the app, so new additions show blank.
- 24 members are blank today: 16 in the S&P 500, 3 in the S&P 400, 5 in the S&P 600.
- The page's reader already returns a saved name and sub-industry when they exist, so it needs no change.
- EODHD is dropped: its key has been removed from the project and nothing in the app refers to it.

## Sources

1. **Wikipedia index lists** (S&P 500, 400 and 600 pages): name and sub-industry.
2. **SEC company list**: name only, used when Wikipedia does not have the symbol. Requests identify themselves with the contact support@macro-ops.com.

Tested today: the 500 and 400 lists matched our members exactly; the 600 list is behind (26 of our 604 members missing).

## How it will work

- A new step in the daily job, right after members are saved, looks only at index members with no saved name or sub-industry. When nothing is blank it makes no request.
- Values are kept in one reference record per symbol (name, sub-industry, where each came from, date). Each day's member rows are saved with those values, so they travel with the members.
- **Never guess:** a Wikipedia value is used only when the symbol is in the list for the same index it belongs to in our API. The SEC name is used only on an exact ticker match. No fuzzy matching. Anything else stays a dash.
- **Fill blanks only, never overwrite:** a saved value is never changed or cleared. The values shown today are carried over unchanged from the fixed lists.
- **Never block the daily job:** each source has a short time limit (15 seconds) and every failure is caught. A list that fails to load, lacks the expected columns, or contains too few of our members is ignored for the day. The reason is recorded and the job continues to signals and returns exactly as today. Unfilled symbols are tried again on the next daily run.
- **Sector mismatches:** when Wikipedia's sector differs from our API's sector, the symbol is flagged. Its name is saved; its sub-industry is not (it would contradict the sector shown), so it stays a dash.
- **What is still missing:** each daily run records, next to the failed price lookups, the symbols still missing and which field, the sector mismatches (symbol, our sector, Wikipedia sector), and the error if a source was skipped. All three are also written to the job log.
- **The page** shows saved values first. The fixed lists stay in place, untouched, as a fallback only for a symbol with nothing saved.
- **Requests per day:** at most 4 (three Wikipedia lists, one SEC list), and none on a day with no blanks. No key or account is needed.

## Expected result for the 24 blanks (from today's test)

Name 24 of 24. Sub-industry 18 of 24. The real values saved on the first run will be listed in my report.

| Symbol | Index | Name | Sub-Industry | Source |
|---|---|---|---|---|
| BE | 500 | Bloom Energy | Electrical Components & Equipment | Wikipedia |
| ECHO | 500 | EchoStar | Wireless Telecommunication Services | Wikipedia |
| FDXF | 500 | FedEx Freight | Cargo Ground Transportation | Wikipedia |
| FERG | 500 | Ferguson Enterprises | Trading Companies & Distributors | Wikipedia |
| HONA | 500 | Honeywell Aerospace | Aerospace & Defense | Wikipedia |
| ILMN | 500 | Illumina, Inc. | Life Sciences Tools & Services | Wikipedia |
| MRSH | 500 | Marsh McLennan | Insurance Brokers | Wikipedia |
| OKTA | 500 | Okta, Inc. | Application Software | Wikipedia |
| P | 500 | Everpure | Technology Hardware, Storage & Peripherals | Wikipedia |
| RDDT | 500 | Reddit | Interactive Media & Services | Wikipedia |
| RKT | 500 | Rocket Companies | Commercial & Residential Mortgage Finance | Wikipedia |
| SKYD | 500 | Skydance | Movies & Entertainment | Wikipedia |
| SN | 500 | SharkNinja | Household Appliances | Wikipedia |
| TWLO | 500 | Twilio | Systems Software | Wikipedia |
| VMRK | 500 | Vivmark Residential | Multi-Family Residential REITs | Wikipedia |
| VYLR | 500 | Vylor | dash (flagged: our API says Financials, Wikipedia says Consumer Staples) | Wikipedia, name only |
| CHYM | 400 | Chime Financial | Consumer Finance | Wikipedia |
| HZN | 400 | Bright Horizon Energy Corporation | Multi-Utilities | Wikipedia |
| RIG | 400 | Transocean Ltd. | Oil & Gas Drilling | Wikipedia |
| CTRI | 600 | Centuri Holdings, Inc. | dash | SEC, name only |
| GRDN | 600 | Guardian Pharmacy Services, Inc. | dash | SEC, name only |
| INGM | 600 | Ingram Micro Holding Corp | dash | SEC, name only |
| SITE | 600 | SiteOne Landscape Supply, Inc. | dash | SEC, name only |
| TGLS | 600 | Tecnoglass Holdings Inc. | dash | SEC, name only |

The five S&P 600 symbols get their sub-industry automatically once Wikipedia's 600 list includes them.

Across all members, Wikipedia's sector differs from our API for 35 symbols today. Those already have saved values from the fixed lists, so nothing changes for them; they will simply appear in the mismatch list.

## Build steps

1. Add the reference record and the three run fields (additive; backend-only access like the other Dual Trend tables).
2. One-time load of the reference record from the two fixed lists, values unchanged, source marked "fixed list".
3. Add the lookup step to the daily job with the rules above.
4. Save each day's index member rows with name and sub-industry from the reference record.
5. Page uses saved values first, fixed lists second.
6. Tests: fills only blanks; never overwrites or clears; a source failure leaves saved values and the job untouched; a symbol absent from the source stays empty; same-index rule; SEC used for the name only; sector mismatch holds back the sub-industry and is listed; footnote marks stripped; missing list contents.
7. Run the step once for the current day and report what was saved for each of the 24, what remains missing, and the mismatch list.

## Technical details

- New table `dual_trend_symbol_meta` (symbol PK, name, sub_industry, name_source, sub_source, source_sector, updated_at, checked_at); RLS on, no policies, service-role grant only.
- New columns on `dual_trend_return_runs`: `meta_missing jsonb`, `meta_mismatch jsonb`, `meta_error text`.
- Wikipedia: `action=parse` API for `List_of_S&P_500_companies`, `List_of_S&P_400_companies`, `List_of_S&P_600_companies`; first table; columns Symbol, Security, GICS Sector, GICS Sub-Industry; strip `[n]` footnotes; map `.` to `-` in tickers (BRK.B to BRK-B). A list is accepted only if it has those columns and contains at least 80% of our members for that index.
- SEC: `https://www.sec.gov/files/company_tickers.json` with `User-Agent: Foundation Macro support@macro-ops.com`; one request.
- Parsing, merge and mismatch rules as pure functions in `supabase/functions/_shared/dual-trend/` for unit tests; fetch code in `dual-trend-returns-job`.
- Runs inside the existing `members` phase behind try/catch and abort timeouts; no new phase, so resumption and the `signals` to `full` rule are unchanged.
- `dual_trend_members.name` / `sub_group` filled for `SPX`, `MID`, `SML` rows; `dual-trend-read` unchanged. `useDualTrendUniverse` passes saved values to `buildMemberRows`, with `SPX_UNIVERSE` / `MIDSML_UNIVERSE` as fallback.
- `AGENTS.md`: record that this lookup is temporary and is replaced by the Macro Ops API fields when they exist.
