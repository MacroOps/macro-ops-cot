import type { ReactNode } from "react";
import { AppShell } from "@/components/hud/AppShell";
import { HudLoader } from "@/components/hud/HudLoader";
import { PageHeader } from "@/components/hud/PageHeader";
import { DtCashChart } from "@/components/dtPortfolio/DtCashChart";
import { DtPortfolioChart } from "@/components/dtPortfolio/DtPortfolioChart";
import { DtHoldingsTable } from "@/components/dtPortfolio/DtHoldingsTable";
import { DtSectorTable, DtTransactionsPanel } from "@/components/dtPortfolio/DtBreakdowns";
import { useDtPortfolio, type DtPortfolioData } from "@/hooks/useDtPortfolio";
import { OutsetaEdgeError } from "@/lib/outseta/edge";
import { fmtDate, fmtPct, fmtUsd, toneClass } from "@/lib/dtPortfolio/format";
import { provisionalCashRun } from "@/lib/dtPortfolio/view";
import { RefreshCw, Loader2 } from "lucide-react";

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

function Notices({ data }: { data: DtPortfolioData }) {
  const missing = data.missingPrices ?? [];
  return (
    <div className="px-4 pt-4 space-y-2">
      {data.pricesStatus === "unavailable" && (
        <Notice tone="warn">Saved prices could not be loaded. Values show N/A.</Notice>
      )}
      {missing.length > 0 && (
        <Notice tone="warn">
          No price for {missing.join(", ")}. Their value and gain are left out of the totals.
        </Notice>
      )}
      <Notice tone="info">
        Positions reflect transactions through {fmtDate(data.transactionsAsOf)}. Value and S&amp;P 500 TR are through {fmtDate(data.seriesAsOf)}.
      </Notice>
    </div>
  );
}

function StatGrid({ data }: { data: DtPortfolioData }) {
  const m = data.metrics;
  const p = m?.performance;
  const hasCost = (m?.unrealized.costUsd ?? 0) > 0;
  const run = provisionalCashRun(data.series);
  const cashProvisional = !!run && !!p?.cashDate && p.cashDate >= run.from && p.cashDate <= run.to;
  return (
    <div className="px-4 py-4 grid grid-cols-2 md:grid-cols-4 gap-2">
      <Stat label="Portfolio value" value={fmtUsd(p?.value)} sub={`as of ${fmtDate(p?.asOf)}`} />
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
        sub={p?.peakDate && p?.troughDate ? `${fmtDate(p.peakDate)} to ${fmtDate(p.troughDate)}` : undefined}
        tone={toneClass(p?.maxDrawdownPct)}
      />
      <Stat label="Current drawdown" value={fmtPct(p?.currentDrawdownPct)} sub="from the highest value" tone={toneClass(p?.currentDrawdownPct)} />
      <Stat
        label="Cash"
        value={fmtPct(p?.cashPct)}
        sub={p?.cashDate ? `as of ${fmtDate(p.cashDate)} · ${fmtUsd(p.cashUsd)}${cashProvisional ? " · provisional" : ""}` : undefined}
      />
      <Stat
        label="Realized gain"
        value={m ? fmtUsd(m.realized.usd) : "N/A"}
        sub={m ? `${m.realized.sales} sales` : undefined}
        tone={toneClass(m?.realized.usd)}
      />
      <Stat
        label="Unrealized gain"
        value={m && hasCost ? fmtUsd(m.unrealized.gainUsd) : "N/A"}
        sub={m && hasCost ? `${fmtPct(m.unrealized.gainPct, { sign: true })} on priced cost` : "needs prices"}
        tone={m && hasCost ? toneClass(m.unrealized.gainUsd) : undefined}
      />
    </div>
  );
}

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
            {fmtDate(x.date)} · {x.symbol} · {x.action}:{" "}
            {x.kind === "split"
              ? `share count changed from ${x.expectedQty} to ${x.sheetQty} (split). The sheet's count is used.`
              : `running count differs from the transactions (${x.expectedQty} vs ${x.sheetQty}). The sheet's count is used.`}
          </li>
        ))}
      </ul>
    </div>
  );
}

function PortfolioBody({ data }: { data: DtPortfolioData }) {
  return (
    <>
      <Notices data={data} />
      <StatGrid data={data} />
      <div className="px-4 pb-4 space-y-4">
        <DtPortfolioChart series={data.series} asOf={data.seriesAsOf} />
        <DtCashChart series={data.series} />
        <DtSectorTable rows={data.metrics?.sectors.rows} pricedUsd={data.metrics?.sectors.pricedUsd} />
        <DtHoldingsTable holdings={data.holdings} />
        <DtTransactionsPanel transactions={data.transactions} asOf={data.transactionsAsOf} />
        <DataNotes data={data} />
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
        description="Value against the S&P 500 total return, positions, sector mix and realized and unrealized gains."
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
