# Text size setting (Normal / Large / Larger)

## What members get

- A "Text size" choice in the account options menu (the gear at the bottom of the sidebar), directly under the Dark mode switch: Normal (100%), Large (115%), Larger (130%), with the current one ticked.
- The choice is saved in that browser, like dark mode, and applies on every page, including the login and paywall screens. A new browser or device starts at Normal.
- The whole app scales together: text, labels, badges, icons, spacing, sidebar, table rows and chart labels.
- Normal looks exactly as the app looks today.

## What I found

Measured in a browser at 100% and 130%, on 1280, 1440 and 1920 wide screens, with simulated staff access. Pages that need a member's data (Dual Trend tables, Dual Trend Portfolio, TCTM Live charts, Community Alpha, Classic HUD) did not load their data, so those are judged from their layout code, not from a measurement.

Two things stand in the way of "scales proportionally":

1. About 400 small labels have a fixed size (9, 10 and 11 pixel text: table headers, badges, eyebrows, sidebar group labels), plus about 30 fixed sizes in TCTM Live's styles and about 45 fixed chart label sizes. With a simple size change, body text grows and these stay tiny, which is the opposite of what a member with weak eyesight needs. Confirmed in a screenshot of Global Positioning at 130%.
2. The quick alternative, zooming the whole page, scales everything but breaks page height: every short page gained 300px of empty scroll at 130% (measured on Community Alpha, Position Sizing, Classic HUD, Dual Trend, TCTM Live). It also risks misplaced chart hover lines and changes export images. I do not recommend it.

## Approach

Scale from one root setting and make the fixed sizes relative to it.

1. Setting: a small provider next to the theme one. It stores the choice in the browser and sets it on the page root; it is applied before the first paint so there is no jump on load.
2. Menu: a "Text size" group with three options under Dark mode, in the same menu and style.
3. Fixed text sizes: convert the fixed pixel text sizes to relative ones of the same value (10px becomes the equal relative size), in pages, shared components, the main stylesheet and TCTM Live's stylesheet. No visual change at Normal.
4. Charts: one shared helper gives chart label sizes and axis gutters for the current text size; all charts read it (the regular charts, the Dual Trend Portfolio panes and TCTM Live's charts), and redraw when the choice changes.
5. Exports stay as they are: JPG exports of charts and tables are always produced at Normal, so research report images look the same for everyone, as the export rule requires.

## Pages that get cramped at Larger, and how I'd handle them

At 130% the sidebar grows from 224 to 291px, so every page loses about 70px of width; a 1440 screen then behaves like a 1100 one.

| Page | What happens at Larger | Handling |
|---|---|---|
| TPMR Market Overview | "Systems Overview" card is cut off at 1440 (Signal Days clipped, system names wrap to four lines). Sector Analysis table already scrolls sideways at Normal on 1280 and 1440; at Larger more of it is off-screen. | Stack the three top cards in one column at Large and Larger until the screen is very wide; keep the sector table scrolling sideways with the Sector column pinned. |
| Dual Trend tables (all universes), Sector Overview | Fixed minimum widths (1240, 1080, 960px) do not grow, so columns would squeeze and wrap. Not measured. | Let the minimum width grow with the text size so the table scrolls sideways instead of squeezing; pin the Symbol / Sector column while scrolling. |
| Global Positioning | Table fits at 1440 and 1920. At 1280 the table and the filter/sort row run about 25–35% wider than the space. | Let the filter and sort chips wrap onto a second line; the table scrolls sideways with the Market column pinned. |
| TCTM Live | Tab bar is about 10% wider than the space at 1280. Charts not measured. | Tab bar wraps or scrolls; chart labels use the shared helper and axis gutters widen with them. |
| Asset Detail, Sector Aggregates, Macro Portfolio, Dual Trend Portfolio charts | Charts keep their width; bigger axis labels take plot space and dates can crowd. The six stat tiles on Asset Detail wrap. | Wider axis gutters and fewer date ticks at larger sizes; stat tiles already wrap. Dual Trend Portfolio's stat cards already auto-fit. |
| News, Community Alpha, Position Sizing | Just longer; no sideways overflow. | Nothing needed. |
| Sidebar | Long names ("Positioning (CoT)", "News & Divergence") fit at 130%. | Nothing needed; it can still be collapsed to icons to win back width. |

General rule for anything not listed: wide tables scroll sideways inside their own panel and never squeeze; the page itself never scrolls sideways.

## What will not scale

- Classic HUD: a separate product shown inside a frame, with its own look. It stays at its own size.
- The login, sign-up and profile pop-ups, which come from the membership provider.
- Exported JPGs (on purpose).

## Tests and checks

- Tests: default is Normal; choosing a size saves it and applies it; a saved choice is restored on reload; an unknown saved value falls back to Normal; the menu shows the three options with the current one ticked, for members and staff; the chart helper returns the right size for each choice; exports use Normal whatever the choice.
- Browser check at 1280, 1440 and 1920 for each size: no sideways page scroll on any member page, the pages in the table above behave as described, and Normal matches today's screenshots.
- Full test suite, design check and app checks. Not published.

## Technical details

- New `TextSizeProvider` (`src/components/hud/`), localStorage key `hud-text-size`, values `normal | large | larger`; sets `data-text-size` on `<html>`; `src/index.css` maps it to `font-size: 100% / 115% / 130%`. A tiny inline script in `index.html` applies the saved value before React mounts.
- `AppSidebar.tsx` `AccountFooter`: `DropdownMenuLabel` + `DropdownMenuRadioGroup` after the theme item.
- Mechanical conversion of `text-[Npx]` (398 uses: 9, 10, 11, 12, 13, 22px) to rem equivalents, px `font-size` in `src/index.css` (except `[data-exporting]` rules) and `src/pages/tpmr/tctm-live.css`, and `min-w-[…px]` on the wide tables.
- `src/lib/chartTheme.ts`: `chartTextScale()` / `chartFontSize(px)` and a hook that re-renders on change; replaces the numeric `fontSize` and fixed axis `width` values in Recharts usages and in `src/lib/tctm/dashboard.js` (on-screen options only).
- Exports: `exportNodeToJpg` sets the root to Normal for the duration of the capture and restores it in `finally`; TCTM's off-screen export render keeps its fixed sizes.
- Layout fixes limited to: Market Overview top grid breakpoint, sticky first column on Dual Trend / Sector Overview / Sector Analysis / Global Positioning tables, wrap on Global Positioning filter row and TCTM tab bar.
- Breakpoints (`md:`, `lg:`) are screen-width based and do not react to text size; where that matters (Market Overview) the rule keys off `data-text-size`.

## Optional ideas

- Scale Classic HUD's frame as well.
- Save the choice to the member's account so it follows them across devices.
