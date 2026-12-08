# Shared chart export dropdown (1200 × 900 / 800 × 600)

## What you will get

One export button on every chart, looking the same everywhere: a download icon, the word "Export" and a small arrow. Clicking it opens a menu with two choices:

- 1200 × 900 (Standard)
- 800 × 600

It replaces the three looks used today: the icon-only button, the "JPG" button and TCTM's "Export JPG" button.

Both sizes keep the white background, the heading strip (title left, "As of" date right) and plot-only content. The file name gains the size:

```text
dt-portfolio-performance_2026-12-08_1200x900.jpg
dt-portfolio-performance_2026-12-08_800x600.jpg
```

Table exports (TCTM "Export JPG" above tables) and all CSV exports stay exactly as they are, including their file names.

## Where it applies

Every chart that has an export today (confirmed by search):

- Dual Trend Portfolio: both charts
- Macro Portfolio
- Breadth, Risk Composite, Signal Explorer
- Asset Detail, Offsides, Sector Aggregates, Analogs, Backtests
- Indicator cards, Live Breadth card, Regime Timeline
- TCTM: main chart, average/median returns, hit rate, forward tracker, tracked details (5 buttons across the tabs)

## How each size is rendered

Each size is drawn fresh from the chart itself at its own pixel size. The 800 × 600 file is never a shrunken copy of the 1200 × 900 one.

- 800 × 600: the chart is laid out at 800 × 600 and drawn 1:1, so labels are the same pixel size as on screen.
- 1200 × 900: the same 800 × 600 layout drawn at 1.5x, which is how exports work today, so current Standard exports do not change.

Both files therefore show the same composition; only sharpness differs.

## Steps

1. Size presets: add one shared list of the two sizes (label, output pixels, drawing scale, file-name suffix), used by both the app charts and TCTM.
2. File names: `exportFilename` gains an optional size and appends `_1200x900` / `_800x600`. Without a size it returns today's name, so table exports are untouched.
3. Capture: `exportNodeToJpg` takes the chosen size and uses its scale for both the capture and the final canvas (today both are fixed at 1.5x).
4. Button: rebuild `ChartExportButton` as the dropdown, using the existing HUD dropdown menu (2px radius, HUD tokens). Remove the icon-only variant and the `compact` setting from all 15 places that pass it. Height stays small enough for dense card headers.
5. TCTM: replace the five `xjpg` buttons with the same-looking dropdown and pass the chosen size to `exportJPG` (scale 1.5 or 1). The `xtbl` table buttons and `exportTableJPG` are not edited.
6. Rules: update the "Chart exports look the same everywhere" rule in AGENTS.md and the DT Portfolio chart memory to describe the two sizes and the new file name.

## Tests and checks

- Unit tests: file name with each size and with no size (unchanged); each preset produces exactly 1200 × 900 or 800 × 600 output pixels.
- `npm run test` and `npm run design:check` (must end with OK).
- In the running app: export both sizes from Dual Trend Portfolio, Macro Portfolio, Breadth, Risk Composite, Signal Explorer and each TCTM tab; confirm pixel dimensions, white background, readable labels and file names. Confirm a TCTM table export and a CSV export are unchanged.

## Technical details

- New `src/lib/exportSizes.ts`: `EXPORT_SIZES = [{ id: "1200x900", label: "1200 × 900 (Standard)", pixelRatio: 1.5 }, { id: "800x600", label: "800 × 600", pixelRatio: 1 }]`, layout fixed at 800 × 600.
- `src/lib/exportChart.ts`: `PIXEL_RATIO` constant replaced by the preset's ratio in `toPng` and `fitToCanvas`.
- `src/lib/tctm/dashboard.js`: TCTM is plain markup outside React, so its menu is built in its own markup from `EXPORT_SIZES` and styled in `tctm-live.css` to match the React button; `onExportClick` reads the size from the clicked item; `getDataURL({ pixelRatio })` uses the preset; `saveBlob` passes the size to `exportFilename`.
- No change to Outseta, backend functions, data, `package.json` or lockfiles.

## Risks

- Dense card headers (indicator cards, Offsides, Sector Aggregates) get a slightly wider button than today's icon; I will check they do not wrap.
- Panels taller than the frame (heatmaps) are already scaled to fit; at 800 × 600 their text will be smaller than on other charts. I will report any that become hard to read rather than change their layout.
- TCTM's menu is a look-alike built from the same size list, not the identical React element.
