import { useState, type ReactNode } from "react";
import { AppShell } from "@/components/hud/AppShell";
import { HudLoader } from "@/components/hud/HudLoader";
import { PageHeader } from "@/components/hud/PageHeader";
import { DtCashChart } from "@/components/dtPortfolio/DtCashChart";
import { DtSpxChart } from "@/components/dtPortfolio/DtSpxChart";
import { DtPortfolioChart } from "@/components/dtPortfolio/DtPortfolioChart";
import { DtHoldingsTable } from "@/components/dtPortfolio/DtHoldingsTable";
import { DtSectorTable, DtTransactionsPanel } from "@/components/dtPortfolio/DtBreakdowns";
import { useDtPortfolio, type DtPortfolioData } from "@/hooks/useDtPortfolio";
import { OutsetaEdgeError } from "@/lib/outseta/edge";
import { fmtDateShort, fmtPct, fmtUsd, toneClass } from "@/lib/dtPortfolio/format";
import { realizedReturnPct } from "@/lib/dtPortfolio/view";
import { Eye, EyeOff, RefreshCw, Loader2 } from "lucide-react";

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
  const missing = data.missingPrices ?? [];
  const spxUnavailable = data.spxPricesStatus === "unavailable";
  if (data.pricesStatus !== "unavailable" && missing.length === 0 && !spxUnavailable) return null;
  return (
    <div className="px-4 pt-4 space-y-2">
      {data.pricesStatus === "unavailable" && (
        <Notice tone="warn">Saved prices could not be loaded. Values show N/A.</Notice>
      )}
      {spxUnavailable && (
        <Notice tone="warn">S&amp;P 500 prices could not be loaded. Sub-graph 1 is unavailable.</Notice>
      )}
      {missing.length > 0 && (
        <Notice tone="warn">
          No price for {missing.join(", ")}. Their value and gain are left out of the totals.
        </Notice>
      )}
    </div>
  );
}

/**
 * Summary cards. With amounts hidden, the portfolio value card is dropped, cash is shown as a
 * percent only, and realized and unrealized gains are shown as percents.
 */
function StatGrid({ data, showAmounts }: { data: DtPortfolioData; showAmounts: boolean }) {
  const m = data.metrics;
  const p = m?.performance;
  const hasCost = (m?.unrealized.costUsd ?? 0) > 0;
  return (
    <div className="px-4 py-4 grid grid-cols-2 md:grid-cols-4 gap-2">
      {showAmounts && (
        <Stat label="Portfolio value" value={fmtUsd(p?.value)} sub={`as of ${fmtDateShort(p?.asOf)}`} />
      )}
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
      <Stat
        label="Cash"
        value={fmtPct(p?.cashPct)}
        sub={p?.cashDate ? `as of ${fmtDateShort(p.cashDate)}${showAmounts ? ` · ${fmtUsd(p.cashUsd)}` : ""}` : undefined}
      />
      {showAmounts ? (
        <Stat
          label="Realized gain"
          value={m ? fmtUsd(m.realized.usd) : "N/A"}
          sub={m ? `${m.realized.sales} sales` : undefined}
          tone={toneClass(m?.realized.usd)}
        />
      ) : (
        <Stat
          label="Realized return"
          value={m ? fmtPct(realizedReturnPct(data.transactions), { sign: true }) : "N/A"}
          sub={m ? `${m.realized.sales} sales · on cost sold` : undefined}
          tone={m ? toneClass(realizedReturnPct(data.transactions)) : undefined}
        />
      )}
      {showAmounts ? (
        <Stat
          label="Unrealized gain"
          value={m && hasCost ? fmtUsd(m.unrealized.gainUsd) : "N/A"}
          sub={m && hasCost ? `${fmtPct(m.unrealized.gainPct, { sign: true })} on priced cost` : "needs prices"}
          tone={m && hasCost ? toneClass(m.unrealized.gainUsd) : undefined}
        />
      ) : (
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

/** Data notes. With amounts hidden, share counts are not printed (the sheet's count is still used). */
function DataNotes({ data, showAmounts }: { data: DtPortfolioData; showAmounts: boolean }) {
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
            {showAmounts
              ? x.kind === "split"
                ? `share count changed from ${x.expectedQty} to ${x.sheetQty} (split). The sheet's count is used.`
                : `running count differs from the transactions (${x.expectedQty} vs ${x.sheetQty}). The sheet's count is used.`
              : x.kind === "split"
                ? "share count changed (split). The sheet's count is used."
                : "running count differs from the transactions. The sheet's count is used."}
          </li>
        ))}
      </ul>
    </div>
  );
}

function PortfolioBody({ data, showAmounts }: { data: DtPortfolioData; showAmounts: boolean }) {
  return (
    <>
      <Notices data={data} />
      <StatGrid data={data} showAmounts={showAmounts} />
      <div className="px-4 pb-4 space-y-4">
        <DtPortfolioChart series={data.series} asOf={data.seriesAsOf} />
        <DtSpxChart prices={data.spxPrices ?? []} />
        <DtCashChart series={data.series} />
        <DtSectorTable rows={data.metrics?.sectors.rows} pricedUsd={data.metrics?.sectors.pricedUsd} showAmounts={showAmounts} />
        <DtHoldingsTable holdings={data.holdings} showAmounts={showAmounts} />
        <DtTransactionsPanel transactions={data.transactions} asOf={data.transactionsAsOf} showAmounts={showAmounts} />
        <DataNotes data={data} showAmounts={showAmounts} />
      </div>
    </>
  );
}

export default function TpDeanPortfolio() {
  const { data, isLoading, isFetching, error, refetch } = useDtPortfolio();
  // Dollar amounts are hidden by default. This only affects what is drawn; the data still comes from the server.
  const [showAmounts, setShowAmounts] = useState(false);

  return (
    <AppShell title="Dual Trend Portfolio">
      <PageHeader
        eyebrow="Turning Point"
        title="Dual Trend Portfolio"
        description={
          data
            ? `Positions reflect transactions through ${fmtDateShort(data.transactionsAsOf)}. Value and S&P 500 TR are through ${fmtDateShort(data.seriesAsOf)}.`
            : undefined
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => setShowAmounts((v) => !v)}
              aria-pressed={showAmounts}
              className="text-[10px] uppercase tracking-wider px-2 py-1 border border-border rounded-sm hover:bg-muted flex items-center gap-1.5"
            >
              {showAmounts ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
              {showAmounts ? "Hide amounts" : "Show amounts"}
            </button>
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isFetching}
              className="text-[10px] uppercase tracking-wider px-2 py-1 border border-border rounded-sm hover:bg-muted flex items-center gap-1.5 disabled:opacity-60"
            >
              {isFetching ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
              Refresh
            </button>
          </>
        }
      />

      {isLoading && <HudLoader eyebrow="Turning Point" label="Loading portfolio" />}
      {error && (
        <div className="m-4 text-xs text-destructive border border-destructive/40 bg-destructive/10 px-3 py-2 rounded-sm">
          {accessMessage(error)}
        </div>
      )}
      {data && <PortfolioBody data={data} showAmounts={showAmounts} />}
    </AppShell>
  );
}
