# TCTM Live: restore component names

## Confirmed cause

Both TCTM loaders request the public Google Sheets gviz CSV with `headers=0`. The live response then starts with `1/2/1926`, so the engine treats the first data row as its header and component names become numeric values such as `0`. With `headers=1`, the same live response starts with the real header row; column Z is `S&P 500 52-Week Low Spike Signal` and column AK is `Financials RS Signal`.

## Change

1. In `src/lib/tctm/dashboard.js`, change `headers=0` to `headers=1` in both gviz CSV URLs: the named-tab request and the gid fallback.
2. Make the same two changes in `src/lib/tctm/sheet.js`.
3. Leave the plain CSV fallback, parsing, calculations, presentation and all other files unchanged. Add no new tests for this URL-only correction.

## Verification

- Run the existing TCTM tests and full test suite, plus `npm run design:check` and the app checks.
- Open `/tpmr/tctm-live#riskoff` against the live sheet and inspect the Risk-Off component tabs. Confirm they display real names, including `S&P 500 52-Week Low Spike Signal`, rather than `0`, and that the first dated row remains data rather than being discarded as a header.
- Do not publish.
