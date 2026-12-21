# Make the Signals Lab group staff-only

## What changes for users

- Collective and Turning Point members no longer see the "Signals Lab" group in the sidebar, and opening any of its seven pages by link sends them to their landing page.
- Staff (Team Plan) keep the group and all seven pages as today.
- Dual Trend Portfolio (`/tp/dean-portfolio`) and every `/tpmr/*` page stay open to Turning Point and Collective exactly as today.
- Turning Point members land on TPMR Market Overview instead of Rankings.

## Current state (confirmed in the code)

- `pathAccessTier` returns `tp` for anything starting with `/signals/`, `/tp/` or `/tpmr/`.
- The seven Signals Lab sidebar items are marked `access: "tp"`.
- `homePath` sends Turning Point to `/signals/rankings`.
- Command palette: none of the seven pages are listed (only Dual Trend Portfolio from that area), so nothing to remove there.
- Copilot page-label list: has Breadth, Trend Signals, Risk Composite and Sector Trends (`/tp/...`); no `/signals/*` entries.
- Copilot agent instructions: one "Deep-link" line pointing to all seven pages.

## Steps

1. Access rules (`src/lib/outseta/entitlements.ts`)
   - `tp` tier only for `/tp/dean-portfolio` and `/tpmr/*`.
   - `/signals/*` and every other `/tp/*` path fall through to `staff`.
   - `homePath` for Turning Point becomes `/tpmr/market-overview`. Staff and Collective landing pages unchanged.
2. Sidebar (`src/components/hud/AppSidebar.tsx`): mark the seven Signals Lab items `access: "staff"`, so the group disappears for members and stays for staff.
3. Copilot navigation list (`src/components/copilot/CopilotContext.tsx`): remove the four `/tp/...` labels.
4. Copilot agent (`supabase/functions/copilot-agent/index.ts`): delete the "Deep-link" line and redeploy that function only. No other instruction changes.
5. Tests
   - `entitlements.test.ts`: the seven pages are staff-only (blocked for Collective and Turning Point, open for staff); `/tp/dean-portfolio` and `/tpmr/*` examples keep Turning Point access; `homePath` returns `/tpmr/market-overview` for Turning Point, `/classic-hud` for Collective, `/overview` for staff; the Turning Point landing page is one Turning Point can open.
   - `AppSidebar.test.tsx`: Signals Lab is hidden for Collective and Turning Point and shown for staff.
6. Update the access sentence in `AGENTS.md` (Signals Lab is Team Plan only) and run the tests plus `npm run design:check`.

## Technical details

- Route blocking is the existing `AppShell` redirect (`canAccessPath` → `homePath`); no route is removed from `App.tsx`.
- Staff "View as Collective / Turning Point" will hide the group too, since it uses the same flags.
- Staff on one of the four `/tp/...` pages will show a generic page label in the copilot instead of "TP · Breadth" etc.
- Not changed: the data requests those pages make go through the same shared market-data function that TPMR pages use, so this change hides and blocks the pages but does not add a separate server-side lock on that data.
