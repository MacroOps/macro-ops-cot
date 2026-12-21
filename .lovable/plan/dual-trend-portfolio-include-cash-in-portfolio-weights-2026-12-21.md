# Dual Trend Portfolio: include cash in portfolio weights

## Current behavior

- `holdingWeights` in `src/lib/dtPortfolio/view.ts` divides each position’s market value by the sum of priced holdings only.
- `DtSectorTable` displays the percentages returned by `sectorComposition`, which also uses priced holdings only, and labels them “Share of priced holdings.”
- The Cash card uses `metrics.performance.cashPct`. Its dollar amount comes from the sheet’s cash-date portfolio value, while current holdings use saved market closes, so combining those two dollar amounts could produce weights that do not total 100%.

## Changes

1. **Create one shared portfolio-weight calculation**
   - Extend the existing view helper to accept the Cash card’s `cashPct` and use it as the authoritative cash weight.
   - For priced holdings value `P` and cash percentage `c`, calculate total portfolio value as `P / (1 - c / 100)`. The implied cash value is `total - P`.
   - Calculate each position weight as `marketValue / total * 100`; the position weights plus `cashPct` therefore total 100% before display rounding.
   - Keep unpriced positions excluded from the total and showing N/A. Do not invent weights when cash or priced-value inputs are unavailable or invalid.

2. **Update the Positions table**
   - Pass the existing Cash card percentage into `DtHoldingsTable` and use the revised calculation for every Weight cell.
   - Add a Cash row after the positions, showing the same `cashPct` as the Cash card and N/A for fields that do not apply to cash.
   - When dollar amounts are visible, use the same derived total and implied cash value for the new Cash row so the displayed amounts and percentages remain consistent. Leave all existing position amount and gain calculations unchanged.

3. **Update Sector Mix**
   - Recalculate each sector’s percentage from its existing market value and the same total portfolio value.
   - Add a Cash entry using `cashPct`; sector weights plus Cash total 100% before display rounding.
   - Change the label to exactly “Share of portfolio.” When amounts are visible, show the derived portfolio total and implied cash value consistently with the percentages.

4. **Leave unrelated behavior untouched**
   - No backend, database, API, Cash card, chart, export, transaction, or access changes.
   - Preserve existing sorting, missing-price handling, styling, and amount-visibility controls.

## Tests and verification

- Update `src/lib/dtPortfolio/view.test.ts` for the new calculation. Use priced positions of 5,000 and 3,000 with 20% cash: total portfolio value is 10,000, position weights are 50% and 30%, and Cash is 20%, totaling 100%.
- Cover 0% cash, unpriced positions, and unavailable inputs so existing missing-data behavior does not regress.
- Add coverage for Sector Mix using the same denominator and including Cash in the 100% total.
- Run the relevant Vitest files, `npm run design:check`, and inspect the app check after the edits. Check the rendered Positions and Sector Mix rows with representative data where page access permits.
