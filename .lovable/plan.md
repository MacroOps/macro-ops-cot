# Dual Trend names and sub-industries: API re-check and proposal

Nothing was changed. All results below come from live calls made now to api.foundationmacro.com, read against its current openapi.json.

## What the API returns

`/v1/enrich` (the `include` field must be repeated per value; the comma-separated form is rejected with a validation error):

```text
GET /v1/enrich?entities=BE&entities=ECHO&include=gics_sector&include=gics_industry_group&include=gics_industry&include=gics_sub_industry&include=gics_source&include=gics_captured_at&include=sector
{"data":[
 {"entity":"BE","sector":"S5INDU","gics_sector":"Industrials","gics_industry_group":"Capital Goods",
  "gics_industry":"Electrical Equipment","gics_sub_industry":"Heavy Electrical Equipment",
  "gics_source":"eodhd","gics_captured_at":"2026-10-02T18:18:57.658806Z"},
 {"entity":"ECHO","sector":"S5TELS","gics_sector":"Communication Services","gics_industry_group":"Telecommunication Services",
  "gics_industry":"Wireless Telecommunication Services","gics_sub_industry":"Wireless Telecommunication Services",
  "gics_source":"eodhd","gics_captured_at":"2026-10-02T18:20:33.914919Z"}]}
```

`/v1/classifications` returns the sector only, one symbol per call:

```text
GET /v1/classifications?entity=BE
{"data":[{"entity":"BE","gics_sector":"Industrials","captured_at":"2026-10-02T18:18:57.658806+00:00"}],
 "semantics":"frozen_capture_not_effective_history"}
```

So `/v1/enrich` is the useful one. My earlier finding that the API had no sub-industry is no longer true.

## Company names

No endpoint returns company names. The spec has no name field anywhere (the only "name" is `sector_name` on aggregate signals), and `/v1/entities` and `/v1/members` return plain ticker lists. Names still need Wikipedia and the SEC list.

## The 24 symbols that were blank

The API has the full GICS hierarchy for 24 of 24. `/v1/classifications` returned the matching sector for all 24.

| Symbol | Index | API sub-industry | Saved today (from Wikipedia) |
|---|---|---|---|
| BE | 500 | Heavy Electrical Equipment | Electrical Components & Equipment (differs) |
| ECHO | 500 | Wireless Telecommunication Services | same |
| FDXF | 500 | Cargo Ground Transportation | same |
| FERG | 500 | Trading Companies & Distributors | same |
| HONA | 500 | Aerospace & Defense | same |
| ILMN | 500 | Life Sciences Tools & Services | same |
| MRSH | 500 | Insurance Brokers | same |
| OKTA | 500 | Internet Services & Infrastructure | Application Software (differs) |
| P | 500 | Technology Hardware, Storage & Peripherals | same |
| RDDT | 500 | Interactive Media & Services | same |
| RKT | 500 | Commercial & Residential Mortgage Finance | same |
| SKYD | 500 | Movies & Entertainment | same |
| SN | 500 | Household Appliances | same |
| TWLO | 500 | Internet Services & Infrastructure | Systems Software (differs) |
| VMRK | 500 | Multi-Family Residential REITs | same |
| VYLR | 500 | Asset Management & Custody Banks | blank |
| CHYM | 400 | Transaction & Payment Processing Services | Consumer Finance (differs) |
| HZN | 400 | Multi-Utilities | same |
| RIG | 400 | Oil & Gas Drilling | same |
| CTRI | 600 | Construction & Engineering | blank |
| GRDN | 600 | Drug Retail | blank |
| INGM | 600 | Technology Distributors | blank |
| SITE | 600 | Trading Companies & Distributors | blank |
| TGLS | 600 | Construction Materials | blank |

Result: the API fills all 6 sub-industries that are still blank today, agrees on 14 and differs on 4.

## Coverage across all members

The API lists 1,507 members today (S&P 500: 503, S&P 400: 400, S&P 600: 604).

- Sub-industry, industry, industry group and sector: 1,503 of 1,507.
- Missing everything, including the sector: ADIG, HOS, MSGR (S&P 600) and TXCP (S&P 400). The API returns null for each field and `/v1/classifications` returns an empty list. The pages still show a sub-industry for these four from the fixed lists.
- Source is `eodhd` for all 1,503. Captured 2026-10-02/03 for 1,449 of them, the rest between 2026-10-10 and 2026-12-02 (recent additions are being captured as they join).
- The API's sector code and its GICS sector name agree for all 1,503, so the sector mismatches flagged today (35 against Wikipedia in the latest run) would not occur for API-sourced values.

## API sub-industries compared with what the pages show now

| | Symbols |
|---|---|
| Identical | 1,346 |
| Different | 151 (S&P 500: 3, S&P 400: 55, S&P 600: 93) |
| API has it, page is blank | 6 |
| Page has it, API is blank | 4 |

Where the 151 are:

- S&P 500 list (`spxUniverse.ts`): 487 of 487 symbols are identical to the API. This list matches the API exactly, consistent with it having been taken from the same data.
- S&P 400 and 600 list (`midSmlUniverse.ts`): 147 differences (S&P 400: 54, S&P 600: 93). This list was added on 2026-11-16 from the public index constituent lists (its header says so), not from the API, because the API did not offer sub-industries then.
- The other 4 are values the Wikipedia lookup saved for new additions: BE, OKTA, TWLO (S&P 500) and CHYM (S&P 400).

So the S&P 500 table already shows the API's values; only the mid and small cap tables and the recent additions differ.

Examples (shown now → API): CUZ, KRC, VNO, SLG, DEA, DEI, JBGS: Office REITs → Diversified REITs; EEFT, FOUR, WEX: Transaction & Payment Processing Services → Data Processing & Outsourced Services; ALGM, AMKR: Semiconductors → Semiconductor Materials & Equipment; ACAD, ALKS, PTCT: Pharmaceuticals → Biotechnology; JLL, CWK, MMI: Real Estate Services → Real Estate Development. Some API values look doubtful: SGI (Somnigroup, mattresses): Home Furnishings → Footwear; MOG-A (Moog): Aerospace & Defense → Agricultural & Farm Machinery; VVV (Valvoline): Automotive Retail → Commodity Chemicals; THO (Thor): Leisure Products → Automobile Manufacturers. I can give you the full list of 151 as a spreadsheet.

Two cautions about the API's values:

- They are EODHD's classification, the same data I tested directly earlier (155 differences then, 151 now). Neither it nor the public lists is the official S&P assignment. On the mid and small cap differences the public lists often look closer to S&P's current labels (see the examples above), so switching those 147 to the API is a trade of accuracy for consistency.
- They are a frozen capture, mostly from early October, and the endpoint says it does not refresh them. A few use labels that S&P retired in 2023, such as "Data Processing & Outsourced Services". A later reclassification would not show up unless the API re-captures.

## Proposal

Use the API as the first source for sub-industry, keep the public lists for names.

1. In the daily members step, call `/v1/enrich` for all members in batches of 50 (about 31 requests a day, inside the existing throttle).
2. Sub-industry: when the API returns one, save and show it, replacing the fixed-list or Wikipedia value. This gives one consistent source, always in line with the API sector. It changes 151 values currently on screen and fills the 6 blanks.
3. When the API returns null (the 4 symbols today), keep what is already saved; if nothing is saved, fall back to Wikipedia as today, then a dash. Never clear a saved value.
4. Names: unchanged (Wikipedia, then SEC, fill blanks only), since the API has none.
5. Same safeguards as now: an API or source error never blocks or delays the day and never erases anything; errors go to the run's `meta_error`.
6. Reporting on the run row: `meta_missing` lists symbols with no API classification and anything still blank; `meta_mismatch` keeps flagging a Wikipedia sub-industry (fallback only) whose sector contradicts the API sector.
7. Tests for the source order, the null fallback and never clearing a saved value. Update AGENTS.md to match.

Alternative if you prefer not to change the 151 visible values: use the API only to fill blanks (6 symbols today, plus future additions) and leave every saved value as is. Tell me if you want this instead.

Worth asking the API owner: add company names, classify ADIG, HOS, MSGR and TXCP, and refresh the capture periodically. With names in the API, the Wikipedia/SEC lookup and the fixed lists can be removed.

## Technical details

- `supabase/functions/dual-trend-returns-job/index.ts`: add the enrich fetch to the members phase, wrapped so it cannot throw.
- `supabase/functions/_shared/dual-trend/symbol-meta.ts`: extend the pure planning rules with the API as the first sub-industry source (`sub_source = "api"`); the API value may replace a `fixed list` or `wikipedia` value, a null never replaces anything.
- `dual_trend_symbol_meta`: no schema change needed (`sub_source`, `source_sector` already exist). `dual-trend-read` and the pages need no change, since they already show the saved value first.
- Not verified: what the API returns for a member added on the same day, before its capture runs. The null fallback covers that case.
