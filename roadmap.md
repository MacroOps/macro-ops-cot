## December transaction dates (Dec 22)
- [x] Accept two- and four-digit years in both tabs and show unreadable-date count in Transactions
- [x] Test mixed dates, expected blank fields and the count note; all 251 tests, design check and app check pass
- [x] Verify live tab shows 225 trades through 12/22/26 (zero unreadable); browser check uses parsed live data; reader deployed, app not published


## Shared Dual Trend table (Nov 16)
- [x] Audit index signal coverage and custom-list counts for the uploaded brief
- [x] Add verified Trend System keys and Sector Analysis group (preserve native API levels)
- [x] Redeploy daily Dual Trend job and reset/rerun latest completed date; membership/signals refreshed, returns continuing
- [x] Run tests, design check, and verify saved categories
- [ ] Verify signed-in Market Overview visually — blocked by unavailable Outseta member session
- [x] Shared loader + table for S&P 500/400/600, ETFs, Gold & Silver Miners, Thematic (Large Cap Cyclical unchanged)
- [x] Section labels in one config
- [x] LT/ST return + net columns on every row, batched + cached (symbol + start + as-of)
- [x] Sector breadth on S&P 500/400/600 with index total row
- [x] Remove x10 trend scaling (incl. TPMR Overview); paginate every /v1/signal list call

## DT Portfolio chart updates (Dec 8)
- [x] Change the portfolio and cash lines to black
- [x] Rename the middle cash zone to Cautious and fix its axis at 0–100%
- [x] Add the sheet's S&P 500 Total Return series as Sub-graph 1 between performance and Cash Sub-graph 2
- [x] Switch Sub-graph 1 to SPX daily closes from Foundation Macro `/v1/prices` (`entity_type=index`, no `basis`)
- [x] Combine the three DT Portfolio charts into one TCTM-style panel: main performance pane plus S&P 500 price and cash sub-graphs on a shared time axis
- [x] Verify white backgrounds on shared JPG chart exports
- [x] Run tests, design check, and visual/export verification for the completed changes
- [x] Split portfolio performance from the S&P 500 price/cash panel into two separately exported charts
- [x] Add dark red S&P 500 performance to the portfolio performance chart and verify the new layout
- [x] Show portfolio and S&P 500 performance as percentage returns instead of base-100 index values

## Shared chart export dropdown (Dec 8)
- [x] One export dropdown (1200 × 900 Standard, 800 × 600) on every chart, including all TCTM chart buttons
- [x] Each size drawn at its own resolution on white; size added to the file name
- [x] Table and CSV exports unchanged; tests, design check and sample-data export check
- [ ] Check dense card headers and heatmap readability at 800 × 600 on the signed-in pages — needs a member session

## Major dependency upgrades — ON HOLD (Nov 25)
- [x] Step 1: remove zod + @hookform/resolvers (zod advisory cleared; 22 advisories open)
- [ ] Step 2: Vite 8 + Vitest 5 — reverted; blocked on production build failing on the canonical link in index.html (config-only plugin tested and works)
- [ ] Step 3: react-router-dom 6 → 7 (target >= 7.18.0)
- [ ] Step 4: echarts 5 → 6 (target >= 6.1.0)

## Dual Trend same-day returns and failed lookups (Dec 8)
- [x] Tests: day count 0 and return 0 in display, sorting and CSV; same-day start returns exactly 0
- [x] Daily job publishes a close only after its returns are complete (interim "signals" status until then)
- [x] Interim days are resumed by tick until full and never downgraded by backfill, with tests
- [x] Failed price lookups: retry, skip without saving an empty row, never block the day, record on the run
- [x] Redeploy the job
- [ ] Check the first daily run on the new job (10:00 UTC Dec 9): day turns full after returns, failed list reviewed — waits on that run

## Dual Trend extra daily checks (Dec 8)
- [x] Scheduled checks added at 14:00 and 16:00 UTC (same tick as 10:00 and 12:00)
- [ ] Confirm the first 14:00 and 16:00 UTC checks answered "already done" or resumed a stalled run — waits on those runs (Dec 9)

## Dual Trend names and sub-industries, temporary lookup (Dec 8)
- [x] Reference record per symbol + run fields for missing / mismatch / source error
- [x] One-time load of today's values from the fixed lists (1,483 symbols, unchanged)
- [x] Daily job: Wikipedia lists (name, sub-industry) + SEC list (name only), fill blanks only, never block the job
- [x] Page shows saved values first, fixed lists second
- [x] Tests for the fill rules
- [x] Ran once for the 12/07 close: 24 of 24 names, 18 of 24 sub-industries saved
- [ ] Check the first daily run with the lookup (10:00 UTC Dec 9): names carried to the new close, missing and mismatch lists recorded — waits on that run
- [ ] Replace the lookup with the Macro Ops API fields — waits on the API providing name and sub-industry

## Holdings date-column fix (Dec 22)
- [x] Keep all symbol rows and read the As of date beside the label or below an empty right cell
- [x] All 243 tests pass; live-export browser check shows BUG/SPYM with As of 12/21/26; three-position regression shows XLK too
- [x] Deploy the updated portfolio reader
- [ ] Verify XLK in the live tab — current fresh exports have BUG and SPYM only

## Community Alpha publishing (Dec 23)
- [x] Friday job copies complete scheduled weeks to members; incomplete weeks held; staff "Publish to members" on Staging
- [x] Backlog: copied the 10 complete staged weeks (10/02–12/18) to members
- [x] Backlog: 10/23 (#ideas-fx) and 12/11 (#general) re-read successfully and published
- [ ] Confirm the Friday 12/25 run publishes on its own — waits on that run
