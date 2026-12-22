import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { DtPositions, DtTransaction } from "../../../supabase/functions/_shared/dt-portfolio/parse";
import { fmtDateShort, fmtPct, fmtUsd } from "@/lib/dtPortfolio/format";
import { sectorMix } from "@/lib/dtPortfolio/view";

/**
 * Sector mix: the Holdings tab's weights added up by sector, plus a Cash line with the latest
 * cash % from the DT Portfolio tab. Percentages only.
 */
export function DtSectorTable({
  positions,
  cashPct,
}: {
  positions: DtPositions | undefined;
  cashPct: number | null | undefined;
}) {
  const rows = positions?.status === "ok" ? sectorMix(positions.rows) : [];
  const cols = "grid-cols-[minmax(0,1fr)_5rem]";
  return (
    <div className="hud-panel overflow-hidden">
      <div className="px-3 py-2 border-b border-border flex items-center justify-between gap-2">
        <span className="hud-label">Sector mix</span>
        <span className="text-[10px] text-muted-foreground">
          Share of portfolio
        </span>
      </div>
      {!rows.length ? (
        <div className="px-3 py-3 text-xs text-muted-foreground">Holdings not available</div>
      ) : (
        <ul className="divide-y divide-border/60">
          {rows.map((r) => (
            <li key={r.sector} className={`grid gap-3 items-center px-3 py-1.5 text-xs ${cols}`} data-testid="dt-sector-row">
              <span className="truncate text-surface-foreground">{r.sector}</span>
              <span className="tabular-nums text-right text-muted-foreground">{fmtPct(r.pct)}</span>
            </li>
          ))}
          <li className={`grid gap-3 items-center px-3 py-2 bg-muted/30 text-xs text-muted-foreground ${cols}`} data-testid="dt-sector-cash">
            <span className="truncate font-medium">Cash</span>
            <span className="tabular-nums text-right text-muted-foreground">{fmtPct(cashPct)}</span>
          </li>
        </ul>
      )}
    </div>
  );
}

// Transactions: no share counts or dollar amounts. The last column is the trade's share of the account.
const TXN_COLS = "grid grid-cols-[6rem_minmax(0,1.2fr)_5rem_6rem_6.5rem] gap-x-3 items-center px-3";

export function DtTransactionsPanel({
  transactions,
  asOf,
  skipped = 0,
}: {
  transactions: DtTransaction[];
  asOf: string | null;
  skipped?: number;
}) {
  const [open, setOpen] = useState(false);
  const rows = [...transactions].reverse(); // newest first
  const cols = TXN_COLS;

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
      {skipped > 0 && (
        <div className="px-3 pb-2 text-[10px] text-muted-foreground" role="status">
          {skipped} rows could not be read
        </div>
      )}
      <CollapsibleContent>
        <div className="overflow-x-auto pb-1">
          <div className="min-w-[32rem]">
            <div className={`${cols} py-1.5 border-y border-border text-[9px] uppercase tracking-wider text-muted-foreground`}>
              <div>Date</div>
              <div>Action</div>
              <div>Symbol</div>
              <div className="text-right">Price</div>
              <div className="text-right">% of Acct</div>
            </div>
            {rows.map((t, i) => (
              <div key={`${t.date}-${t.symbol}-${i}`} className={`${cols} py-1.5 border-b border-border/60 text-xs`}>
                <div className="tabular-nums">{fmtDateShort(t.date)}</div>
                <div className="text-muted-foreground truncate">{t.action}</div>
                <div className="font-semibold text-surface-foreground">{t.symbol}</div>
                <div className="tabular-nums text-right">{fmtUsd(t.price)}</div>
                {/* Trade size, not a return: neutral color, no sign. */}
                <div className="tabular-nums text-right text-surface-foreground">{fmtPct(t.pctOfAcct ?? null)}</div>
              </div>
            ))}
          </div>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
