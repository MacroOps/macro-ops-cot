import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { DtTransaction } from "../../../supabase/functions/_shared/dt-portfolio/parse";
import type { DtSectorRow } from "../../../supabase/functions/_shared/dt-portfolio/metrics";
import { fmtDate, fmtNum, fmtPct, fmtUsd, toneClass } from "@/lib/dtPortfolio/format";

/** Sector mix of the priced holdings. Shares are of the priced total, not of the whole portfolio. */
export function DtSectorTable({ rows, pricedUsd }: { rows: DtSectorRow[] | undefined; pricedUsd: number | undefined }) {
  return (
    <div className="hud-panel overflow-hidden">
      <div className="px-3 py-2 border-b border-border flex items-center justify-between gap-2">
        <span className="hud-label">Sector mix</span>
        <span className="text-[10px] text-muted-foreground">Share of priced holdings · {fmtUsd(pricedUsd)}</span>
      </div>
      {!rows?.length ? (
        <div className="px-3 py-3 text-xs text-muted-foreground">N/A until at least one holding has a price.</div>
      ) : (
        <ul className="divide-y divide-border/60">
          {rows.map((r) => (
            <li key={r.sector} className="grid grid-cols-[minmax(0,1fr)_6.5rem_5rem] gap-3 items-center px-3 py-1.5 text-xs">
              <span className="truncate text-surface-foreground">{r.sector}</span>
              <span className="tabular-nums text-right">{fmtUsd(r.usd)}</span>
              <span className="tabular-nums text-right text-muted-foreground">{fmtPct(r.pct)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const TXN_COLS = "grid grid-cols-[6rem_minmax(0,1.2fr)_5rem_minmax(0,1fr)_6rem_6rem_6.5rem] gap-x-3 items-center px-3";

export function DtTransactionsPanel({ transactions, asOf }: { transactions: DtTransaction[]; asOf: string | null }) {
  const [open, setOpen] = useState(false);
  const rows = [...transactions].reverse(); // newest first

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="hud-panel overflow-hidden">
      <CollapsibleTrigger className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-muted/40">
        <span className="flex items-center gap-2">
          <ChevronDown className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${open ? "" : "-rotate-90"}`} />
          <span className="hud-label">Transactions</span>
        </span>
        <span className="text-[10px] text-muted-foreground">
          {transactions.length} · through {fmtDate(asOf)}
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="overflow-x-auto pb-1">
          <div className="min-w-[48rem]">
            <div className={`${TXN_COLS} py-1.5 border-y border-border text-[9px] uppercase tracking-wider text-muted-foreground`}>
              <div>Date</div>
              <div>Action</div>
              <div>Symbol</div>
              <div className="text-right">Shares</div>
              <div className="text-right">Price</div>
              <div className="text-right">Amount</div>
              <div className="text-right">Realized</div>
            </div>
            {rows.map((t, i) => (
              <div key={`${t.date}-${t.symbol}-${i}`} className={`${TXN_COLS} py-1.5 border-b border-border/60 text-xs`}>
                <div className="tabular-nums">{fmtDate(t.date)}</div>
                <div className="text-muted-foreground truncate">{t.action}</div>
                <div className="font-semibold text-surface-foreground">{t.symbol}</div>
                <div className="tabular-nums text-right">{fmtNum(t.qty, 4)}</div>
                <div className="tabular-nums text-right">{fmtUsd(t.price)}</div>
                <div className="tabular-nums text-right">{fmtUsd(t.amount)}</div>
                <div className={`tabular-nums text-right ${toneClass(t.realizedUsd)}`}>{fmtUsd(t.realizedUsd)}</div>
              </div>
            ))}
          </div>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
