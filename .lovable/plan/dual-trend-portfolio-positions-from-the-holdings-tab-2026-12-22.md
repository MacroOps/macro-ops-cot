# Dual Trend Portfolio: positions from the Holdings tab

## What I need from you

Nothing to read the tab. I checked it just now:

- The "Holdings" tab is already readable the same way as the other two tabs. Its gid is `454404849`.
- It currently has 3 rows (XLK 5.10%, BUG 2.90%, SPYM 54.94%), with blank LT/ST Status on SPYM.
- Those weights (62.94%) plus the latest cash in DT Portfolio (37.07% on 12/21) add up to 100.01%, so Dean's weights are already shares of the whole portfolio, cash included.
- There is no "As of" cell in the tab yet.

## What changes on the page

1. Positions table shows Symbol, Name, Sector, Weight, LT Status, ST Status, straight from Holdings, largest weight first.
   - LT/ST Status use the same green Bullish / red Bearish badges as the Dual Trend tables; a blank cell shows a dash.
   - The Cash row stays last, in the same muted style, using the latest cash from DT Portfolio; its status cells show a dash.
2. Sector Mix adds up Holdings weights by Sector, plus the Cash line. Label stays "Share of portfolio".
3. "As of <date>" appears in the Positions header when the tab has an "As of" cell with a date to its right. No cell or an unreadable date: no date shown.
4. Removed: the Gain % column, the "Show amounts" button, and the "Positions reflect transactions through..." sentence. The header text keeps "Value and S&P 500 TR are through <date>".
5. If Holdings is empty or can't be read, Positions and Sector Mix each show "Holdings not available". The rest of the page still loads.
6. Unchanged: metric cards, Portfolio Performance chart, S&P 500 price and cash level chart, Transactions, Realized and Unrealized return.

## Things that could break or look odd

- **Weights are shown exactly as Dean types them, not rescaled.** Cash comes from a different tab and possibly a different day, so the column can total slightly off 100% (today 100.01%). If Holdings is updated but DT Portfolio cash isn't (or the reverse), the gap gets bigger. This replaces the current rule that the page forces the total to 100%.
- **Removing "Show amounts" locks the page in today's default percent view.** The Portfolio value card, the dollar cash figure, dollar gains and the share/amount columns in Transactions can no longer be shown by anyone.
- **Unrealized return stays based on DT Transactions,** so it still reflects positions through 11/30, not Holdings. Holdings has no cost data, so it can't replace it. The "No price for ..." warning is tied to that same old list and may name symbols that are no longer held.
- **Where the "As of" cell goes matters a little.** Anywhere works (above the header, to the right, or below the table), except column A directly under the last position with no blank row: I will skip it there, but a blank row or another column is safer. The date should look like 12/21/2026.
- **Header names must stay** Symbol, Name, Weight, Sector, LT Status, ST Status (any order, any capitalisation). A renamed header makes that column blank; a missing Symbol or Weight header shows "Holdings not available".
- **A blank row inside the list cuts it off** there, as you asked (read until the first empty Symbol).
- A blank Sector is grouped as "Unclassified"; a Weight that isn't a number shows a dash and is left out of Sector Mix. SPYM's sector in the sheet is "S&P 500", so that is what Sector Mix will show.
- A status other than Bullish or Bearish (for example "Neutral") shows as a gray badge with Dean's text.
- Sheet edits take up to about 2 minutes to reach the page after pressing Refresh.

## Technical details

- `supabase/functions/_shared/dt-portfolio/parse.ts`: add `DT_GID_HOLDINGS = "454404849"` and a pure `parseDtHoldingsTab(csv)` returning `{ asOf: string | null, rows: { symbol, name, weightPct, sector, subIndustry, ltStatus, stStatus }[] }`. Finds the header row by its "Symbol" cell (not assumed to be row 1), maps columns by header name, reads until the first empty Symbol, skips a Symbol cell that is "As of", finds "As of" / "As of:" anywhere in the grid and parses the cell to its right (M/D/YYYY, M/D/YY, YYYY-MM-DD). Status normalised to `"Bullish" | "Bearish" | other text | null`.
- `sheet.ts`: fetch the Holdings tab separately and tolerate failure (`holdingsCsv: string | null`), so it never fails the whole read. For this tab try `export?format=csv` first, then gviz: gviz types each column and can drop a lone date or label cell, which would lose "As of". Optional `DT_GID_HOLDINGS` env override like the other tabs.
- `dt-portfolio-read/index.ts`: add `positions: { status: "ok" | "unavailable", asOf, rows }` to the response (`unavailable` when the fetch or parse fails or there are zero rows). Everything else in the response and the price refresh stay, since Unrealized return still uses them. Redeploy the function.
- `src/hooks/useDtPortfolio.ts`: add the `positions` type.
- `src/lib/dtPortfolio/view.ts`: replace `portfolioTotal`, `holdingWeights`, `sectorWeights`, `sortHoldings` with `sortPositions(rows)` and `sectorMix(rows)` (sum of weights per sector, largest first).
- `DtHoldingsTable.tsx`: one six-column layout with `SignalBadge`; `DtBreakdowns.tsx` `DtSectorTable` takes Holdings rows; both drop `showAmounts`. `TpDeanPortfolio.tsx`: remove the toggle and its state, pass `showAmounts={false}` behaviour as the only path for cards, Transactions and Data notes, and trim the header sentence.
- Tests (`parse.test.ts`, `view.test.ts`): normal tab, blank LT/ST cells, rows added, stop at first empty Symbol, "As of" in different places, missing or unreadable date, header not in row 1, reordered columns, empty tab, sector totals with cash, weights not rescaled. Remove the tests for the deleted weight helpers.
- Update the "Dual Trend Portfolio weights" memory note to the new rule, run `npm run design:check` and the test suite, then check the page with sample data.

## Optional ideas

- Show Sub-Industry as a column or under the name (it is read but not displayed in this plan).
- Show a small note when positions plus cash differ from 100% by more than half a point.
- Stop sending the old transaction-based position list to the browser, since the page no longer draws it.
