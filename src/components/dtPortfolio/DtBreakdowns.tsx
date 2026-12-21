import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { DtTransaction } from "../../../supabase/functions/_shared/dt-portfolio/parse";
import type { DtSectorRow } from "../../../supabase/functions/_shared/dt-portfolio/metrics";
import { fmtDateShort, fmtNum, fmtPct, fmtUsd, toneClass } from "@/lib/dtPortfolio/format";
import { sectorWeights } from "@/lib/dtPortfolio/view";

/**
 * Sector mix as a share of the whole portfolio (priced holdings + cash), with a Cash entry from the
 * Cash card's % so the shares sum to 100. Cash shows its percent only, never a derived dollar amount.
 * With showAmounts off, only the share column is shown.
 */
export function DtSectorTable({
  rows: sectorRows,
  cashPct,
  showAmounts,
}: {
  rows: DtSectorRow[] | undefined;
  cashPct: number | null | undefined;
  showAmounts: boolean;
}) {
  const rows = sectorRows ? sectorWeights(sectorRows, cashPct) : undefined;
  const cols = showAmounts ? "grid-cols-[minmax(0,1fr)_6.5rem_5rem]" : "grid-cols-[minmax(0,1fr)_5rem]";
  return (
    <div className="hud-panel overflow-hidden">
      <div className="px-3 py-2 border-b border-border flex items-center justify-between gap-2">
        <span className="hud-label">Sector mix</span>
        <span className="text-[10px] text-muted-foreground">
          Share of portfolio
        </span>
      </div>
      {!rows?.length ? (
        <div className="px-3 py-3 text-xs text-muted-foreground">N/A until at least one holding has a price.</div>
      ) : (
        <ul className="divide-y divide-border/60">
          {rows.map((r) => (
            <li
              key={r.sector}
              className={`grid gap-3 items-center px-3 py-1.5 text-xs ${cols}`}
            >
              <span className="truncate text-surface-foreground">{r.sector}</span>
              {showAmounts && <span className="tabular-nums text-right">{fmtUsd(r.usd)}</span>}
              <span className="tabular-nums text-right text-muted-foreground">{fmtPct(r.pct)}</span>
            </li>
          ))}
          <li className={`grid gap-3 items-center px-3 py-1.5 text-xs ${cols}`} data-testid="dt-sector-cash">
            <span className="truncate text-surface-foreground">Cash</span>
            {showAmounts && <span className="tabular-nums text-right text-muted-foreground">N/A</span>}
            <span className="tabular-nums text-right text-muted-foreground">{fmtPct(cashPct)}</span>
          </li>
        </ul>
      )}
    </div>
  );
}

const TXN_COLS = "grid grid-cols-[6rem_minmax(0,1.2fr)_5rem_minmax(0,1fr)_6rem_6rem_6.5rem] gap-x-3 items-center px-3";
// Percent-only layout: no share counts or dollar amounts. Realized shows the sheet's per-sale %.
const TXN_COLS_PCT = "grid grid-cols-[6rem_minmax(0,1.2fr)_5rem_6rem_6.5rem] gap-x-3 items-center px-3";

export function DtTransactionsPanel({
  transactions,
  asOf,
  showAmounts,
}: {
  transactions: DtTransaction[];
  asOf: string | null;
  showAmounts: boolean;
}) {
  const [open, setOpen] = useState(false);
  const rows = [...transactions].reverse(); // newest first
  const cols = showAmounts ? TXN_COLS : TXN_COLS_PCT;

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="hud-panel overflow-hidden">
      <CollapsibleTrigger className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-muted/40">
        <span className="flex items-center gap-2">
          <ChevronDown className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${open ? "" : "-rotate-90"}`} />
          <span className="hud-label">Transactions</span>
        </span>
        <span className="text-[10px] text-muted-foreground">
          {transactions.length} · through {fmtDateShort(asOf)}
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="overflow-x-auto pb-1">
          <div className={showAmounts ? "min-w-[48rem]" : "min-w-[32rem]"}>
            <div className={`${cols} py-1.5 border-y border-border text-[9px] uppercase tracking-wider text-muted-foreground`}>
              <div>Date</div>
              <div>Action</div>
              <div>Symbol</div>
              {showAmounts && <div className="text-right">Shares</div>}
              <div className="text-right">Price</div>
              {showAmounts && <div className="text-right">Amount</div>}
              <div className="text-right">{showAmounts ? "Realized" : "% of Acct"}</div>
            </div>
            {rows.map((t, i) => (
              <div key={`${t.date}-${t.symbol}-${i}`} className={`${cols} py-1.5 border-b border-border/60 text-xs`}>
                <div className="tabular-nums">{fmtDateShort(t.date)}</div>
                <div className="text-muted-foreground truncate">{t.action}</div>
                <div className="font-semibold text-surface-foreground">{t.symbol}</div>
                {showAmounts && <div className="tabular-nums text-right">{fmtNum(t.qty, 4)}</div>}
                <div className="tabular-nums text-right">{fmtUsd(t.price)}</div>
                {showAmounts && <div className="tabular-nums text-right">{fmtUsd(t.amount)}</div>}
                {showAmounts ? (
                  <div className={`tabular-nums text-right ${toneClass(t.realizedUsd)}`}>{fmtUsd(t.realizedUsd)}</div>
                ) : (
                  // Trade size, not a return: neutral color, no sign.
                  <div className="tabular-nums text-right text-surface-foreground">{fmtPct(t.pctOfAcct ?? null)}</div>
                )}
              </div>
            ))}
          </div>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
