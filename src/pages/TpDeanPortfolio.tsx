import type { ReactNode } from "react";
import { AppShell } from "@/components/hud/AppShell";
import { HudLoader } from "@/components/hud/HudLoader";
import { PageHeader } from "@/components/hud/PageHeader";
import { DtPortfolioPanes } from "@/components/dtPortfolio/DtPortfolioPanes";
import { DtHoldingsTable } from "@/components/dtPortfolio/DtHoldingsTable";
import { DtSectorTable, DtTransactionsPanel } from "@/components/dtPortfolio/DtBreakdowns";
import { useDtPortfolio, type DtPortfolioData } from "@/hooks/useDtPortfolio";
import { OutsetaEdgeError } from "@/lib/outseta/edge";
import { fmtDateShort, fmtPct, toneClass } from "@/lib/dtPortfolio/format";
import { realizedReturnPct } from "@/lib/dtPortfolio/view";
import { RefreshCw, Loader2 } from "lucide-react";

/**
 * Hides the Realized return and Unrealized return cards. The calculations and their
 * data stay in place, so flipping this back to true brings the cards back unchanged.
 */
const SHOW_RETURN_CARDS: boolean = false;

/** Hides Data notes without changing how share-count mismatches are collected. */
const SHOW_DATA_NOTES: boolean = false;

function accessMessage(e: unknown): string {
  const status = e instanceof OutsetaEdgeError ? e.status : 0;
  if (status === 401) return "Sign in to view the portfolio.";
  if (status === 403) return "Turning Point, Collective, or Team Plan membership is required.";
  return e instanceof Error ? e.message : "Could not load the portfolio.";
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <div className="hud-panel px-3 py-2">
      <div className="text-[9px] uppercase tracking-[0.14em] text-muted-foreground">{label}</div>
      <div className={`text-sm tabular-nums mt-0.5 ${tone ?? "text-surface-foreground"}`}>{value}</div>
      {sub && <div className="text-[10px] text-muted-foreground mt-0.5">{sub}</div>}
    </div>
  );
}

function Notice({ tone, children }: { tone: "info" | "warn"; children: ReactNode }) {
  const cls = tone === "warn" ? "border-destructive/40 bg-destructive/10 text-destructive" : "border-border bg-muted/40 text-muted-foreground";
  return <div className={`text-xs border px-3 py-2 rounded-sm ${cls}`}>{children}</div>;
}

/** Warnings only (in boxes). The as-of dates are shown under the page title. */
function Notices({ data }: { data: DtPortfolioData }) {
  const spxUnavailable = data.spxPricesStatus === "unavailable";
  if (data.pricesStatus !== "unavailable" && !spxUnavailable) return null;
  return (
    <div className="px-4 pt-4 space-y-2">
      {data.pricesStatus === "unavailable" && (
        <Notice tone="warn">
          Saved prices could not be loaded.{SHOW_RETURN_CARDS && " Unrealized return shows N/A."}
        </Notice>
      )}
      {spxUnavailable && (
        <Notice tone="warn">S&amp;P 500 prices could not be loaded. S&amp;P 500 performance and price are unavailable.</Notice>
      )}
    </div>
  );
}

/** Summary cards. Percentages and relative values only: the page shows no dollar amounts. */
function StatGrid({ data }: { data: DtPortfolioData }) {
  const m = data.metrics;
  const p = m?.performance;
  const hasCost = (m?.unrealized.costUsd ?? 0) > 0;
  const realizedPct = realizedReturnPct(data.transactions);
  return (
    <div className="px-4 py-4 grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-2">
      <Stat
        label="Return since 12/31/2025"
        value={fmtPct(p?.returnPct, { sign: true })}
        sub={`S&P 500 TR ${fmtPct(p?.spxReturnPct, { sign: true })}`}
        tone={toneClass(p?.returnPct)}
      />
      <Stat
        label="Excess vs S&P 500 TR"
        value={fmtPct(p?.excessPct, { sign: true })}
        sub="percentage points"
        tone={toneClass(p?.excessPct)}
      />
      <Stat
        label="Max drawdown"
        value={fmtPct(p?.maxDrawdownPct)}
        sub={p?.peakDate && p?.troughDate ? `${fmtDateShort(p.peakDate)} to ${fmtDateShort(p.troughDate)}` : undefined}
        tone={toneClass(p?.maxDrawdownPct)}
      />
      <Stat label="Current drawdown" value={fmtPct(p?.currentDrawdownPct)} sub="from the highest value" tone={toneClass(p?.currentDrawdownPct)} />
      <Stat label="Cash" value={fmtPct(p?.cashPct)} sub={p?.cashDate ? `as of ${fmtDateShort(p.cashDate)}` : undefined} />
      {SHOW_RETURN_CARDS && (
        <Stat
          label="Realized return"
          value={m ? fmtPct(realizedPct, { sign: true }) : "N/A"}
          sub={m ? `${m.realized.sales} sales · on cost sold` : undefined}
          tone={m ? toneClass(realizedPct) : undefined}
        />
      )}
      {SHOW_RETURN_CARDS && (
        <Stat
          label="Unrealized return"
          value={m && hasCost ? fmtPct(m.unrealized.gainPct, { sign: true }) : "N/A"}
          sub={m && hasCost ? "on priced cost" : "needs prices"}
          tone={m && hasCost ? toneClass(m.unrealized.gainPct) : undefined}
        />
      )}
    </div>
  );
}

/** Data notes. Share counts are not printed (the sheet's count is still used). */
function DataNotes({ data }: { data: DtPortfolioData }) {
  if (!data.mismatches.length) return null;
  return (
    <div className="hud-panel overflow-hidden">
      <div className="px-3 py-2 border-b border-border">
        <span className="hud-label">Data notes</span>
      </div>
      <ul className="divide-y divide-border/60">
        {data.mismatches.map((x, i) => (
          <li key={`${x.date}-${x.symbol}-${i}`} className="px-3 py-2 text-xs text-muted-foreground">
            {fmtDateShort(x.date)} · {x.symbol} · {x.action}:{" "}
            {x.kind === "split"
              ? "share count changed (split). The sheet's count is used."
              : "running count differs from the transactions. The sheet's count is used."}
          </li>
        ))}
      </ul>
    </div>
  );
}

function PortfolioBody({ data }: { data: DtPortfolioData }) {
  const cashPct = data.metrics?.performance.cashPct;
  return (
    <>
      <Notices data={data} />
      <StatGrid data={data} />
      <div className="px-4 pb-4 space-y-4">
        <DtPortfolioPanes series={data.series} prices={data.spxPrices ?? []} />
        <DtSectorTable positions={data.positions} cashPct={cashPct} />
        <DtHoldingsTable positions={data.positions} cashPct={cashPct} />
        <DtTransactionsPanel transactions={data.transactions} asOf={data.transactionsAsOf} skipped={data.transactionsSkipped} />
        {SHOW_DATA_NOTES && <DataNotes data={data} />}
      </div>
    </>
  );
}

export default function TpDeanPortfolio() {
  const { data, isLoading, isFetching, error, refetch } = useDtPortfolio();

  return (
    <AppShell title="Dual Trend Portfolio">
      <PageHeader
        eyebrow="Turning Point"
        title="Dual Trend Portfolio"
        description={
          data ? `Value and S&P 500 TR are through ${fmtDateShort(data.seriesAsOf)}.` : undefined
        }
        actions={
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isFetching}
              className="text-[10px] uppercase tracking-wider px-2 py-1 border border-border rounded-sm hover:bg-muted flex items-center gap-1.5 disabled:opacity-60"
            >
              {isFetching ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
              Refresh
            </button>
        }
      />

      {isLoading && <HudLoader eyebrow="Turning Point" label="Loading portfolio" />}
      {error && (
        <div className="m-4 text-xs text-destructive border border-destructive/40 bg-destructive/10 px-3 py-2 rounded-sm">
          {accessMessage(error)}
        </div>
      )}
      {data && <PortfolioBody data={data} />}
    </AppShell>
  );
}
