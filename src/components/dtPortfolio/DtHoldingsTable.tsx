import { useMemo } from "react";
import type { DtHolding } from "../../../supabase/functions/_shared/dt-portfolio/holdings";
import { fmtDate, fmtNum, fmtPct, fmtUsd, toneClass } from "@/lib/dtPortfolio/format";
import { sortHoldings } from "@/lib/dtPortfolio/view";

const COLS =
  "grid grid-cols-[4.5rem_minmax(0,1.5fr)_minmax(0,1fr)_5.5rem_6rem_6.5rem_7rem_7.5rem_6.5rem] gap-x-3 items-center px-3";

export function DtHoldingsTable({ holdings }: { holdings: DtHolding[] }) {
  const rows = useMemo(() => sortHoldings(holdings), [holdings]);

  return (
    <div className="hud-panel overflow-hidden">
      <div className="px-3 py-2 border-b border-border">
        <span className="hud-label">Positions</span>
      </div>
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[60rem]">
          <div className={`${COLS} py-1.5 border-b border-border text-[9px] uppercase tracking-wider text-muted-foreground`}>
            <div>Symbol</div>
            <div>Name</div>
            <div>Sector</div>
            <div className="text-right">Shares</div>
            <div className="text-right">Avg cost</div>
            <div className="text-right">Price</div>
            <div className="text-right">Value</div>
            <div className="text-right">Cost basis</div>
            <div className="text-right">Gain</div>
          </div>
          {rows.map((h) => {
            const gain = h.marketValue !== null && h.costBasis !== null ? h.marketValue - h.costBasis : null;
            const gainPct = gain !== null && h.costBasis ? (gain / h.costBasis) * 100 : null;
            return (
              <div key={h.symbol} className={`${COLS} py-1.5 border-b border-border/60 text-xs`}>
                <div className="font-semibold text-surface-foreground">{h.symbol}</div>
                <div className="text-muted-foreground truncate" title={h.description}>{h.description || "N/A"}</div>
                <div className="text-muted-foreground truncate" title={h.sector || h.category}>{h.sector || h.category || "N/A"}</div>
                <div className="tabular-nums text-right">{fmtNum(h.qty, 2)}</div>
                <div className="tabular-nums text-right">{fmtUsd(h.avgCost)}</div>
                <div className="tabular-nums text-right">
                  {fmtUsd(h.marketPrice)}
                  {h.priceDate && (
                    <div className="text-[9px] text-muted-foreground">
                      {fmtDate(h.priceDate)}{h.priceSource === "yahoo" ? " · Yahoo" : ""}
                    </div>
                  )}
                </div>
                <div className="tabular-nums text-right">{fmtUsd(h.marketValue)}</div>
                <div className="tabular-nums text-right">{fmtUsd(h.costBasis)}</div>
                <div className={`tabular-nums text-right ${toneClass(gain)}`}>
                  {gain === null ? "N/A" : fmtUsd(gain)}
                  {gainPct !== null && <div className="text-[9px]">{fmtPct(gainPct, { sign: true })}</div>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
