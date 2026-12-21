import { useMemo } from "react";
import type { DtHolding } from "../../../supabase/functions/_shared/dt-portfolio/holdings";
import { fmtDateShort, fmtNum, fmtPct, fmtUsd, toneClass } from "@/lib/dtPortfolio/format";
import { holdingWeights, sortHoldings } from "@/lib/dtPortfolio/view";

const COLS =
  "grid grid-cols-[4.5rem_minmax(0,1.5fr)_minmax(0,1fr)_5.5rem_6rem_6.5rem_7rem_7.5rem_6.5rem] gap-x-3 items-center px-3";
// Percent-only layout (dollar amounts hidden): weight and gain %, no shares, prices or dollars.
const COLS_PCT = "grid grid-cols-[4.5rem_minmax(0,1.5fr)_minmax(0,1fr)_6.5rem_6.5rem] gap-x-3 items-center px-3";

/**
 * Positions. With showAmounts off, shares, prices, values and dollar gains are hidden. Weight is the
 * share of the total portfolio (priced holdings + cash); a Cash row shows the Cash card's % so the
 * weights sum to 100. The Cash row never shows a dollar amount. Gain % is on cost. Price and gain % together would reveal
 * the average cost, so the price is hidden too.
 */
export function DtHoldingsTable({
  holdings,
  cashPct,
  showAmounts,
}: {
  holdings: DtHolding[];
  cashPct: number | null | undefined;
  showAmounts: boolean;
}) {
  const rows = useMemo(() => sortHoldings(holdings), [holdings]);
  const weights = useMemo(() => holdingWeights(holdings, cashPct), [holdings, cashPct]);
  const cols = showAmounts ? COLS : COLS_PCT;

  return (
    <div className="hud-panel overflow-hidden">
      <div className="px-3 py-2 border-b border-border">
        <span className="hud-label">Positions</span>
      </div>
      <div className="overflow-x-auto pb-1">
        <div className={showAmounts ? "min-w-[60rem]" : "min-w-[34rem]"}>
          <div className={`${cols} py-1.5 border-b border-border text-[9px] uppercase tracking-wider text-muted-foreground`}>
            <div>Symbol</div>
            <div>Name</div>
            <div>Sector</div>
            {showAmounts && <div className="text-right">Shares</div>}
            {showAmounts && <div className="text-right">Avg cost</div>}
            {showAmounts && <div className="text-right">Price</div>}
            {showAmounts && <div className="text-right">Value</div>}
            <div className="text-right">{showAmounts ? "Cost basis" : "Weight"}</div>
            {showAmounts && <div className="text-right">Gain</div>}
            {!showAmounts && <div className="text-right">Gain %</div>}
          </div>
          {rows.map((h) => {
            const gain = h.marketValue !== null && h.costBasis !== null ? h.marketValue - h.costBasis : null;
            const gainPct = gain !== null && h.costBasis ? (gain / h.costBasis) * 100 : null;
            return (
              <div key={h.symbol} className={`${cols} py-1.5 border-b border-border/60 text-xs`}>
                <div className="font-semibold text-surface-foreground">{h.symbol}</div>
                <div className="text-muted-foreground truncate" title={h.description}>{h.description || "N/A"}</div>
                <div className="text-muted-foreground truncate" title={h.sector || h.category}>{h.sector || h.category || "N/A"}</div>
                {showAmounts && <div className="tabular-nums text-right">{fmtNum(h.qty, 2)}</div>}
                {showAmounts && <div className="tabular-nums text-right">{fmtUsd(h.avgCost)}</div>}
                {showAmounts && (
                  <div className="tabular-nums text-right">
                    {fmtUsd(h.marketPrice)}
                    {h.priceDate && (
                      <div className="text-[9px] text-muted-foreground">
                        {fmtDateShort(h.priceDate)}{h.priceSource === "yahoo" ? " · Yahoo" : ""}
                      </div>
                    )}
                  </div>
                )}
                {showAmounts && <div className="tabular-nums text-right">{fmtUsd(h.marketValue)}</div>}
                {showAmounts ? (
                  <div className="tabular-nums text-right">{fmtUsd(h.costBasis)}</div>
                ) : (
                  <div className="tabular-nums text-right">{fmtPct(weights.get(h.symbol) ?? null)}</div>
                )}
                {showAmounts ? (
                  <div className={`tabular-nums text-right ${toneClass(gain)}`}>
                    {gain === null ? "N/A" : fmtUsd(gain)}
                    {gainPct !== null && <div className="text-[9px]">{fmtPct(gainPct, { sign: true })}</div>}
                  </div>
                ) : (
                  <div className={`tabular-nums text-right ${toneClass(gainPct)}`}>{fmtPct(gainPct, { sign: true })}</div>
                )}
              </div>
            );
          })}
          <div className={`${cols} py-1.5 border-b border-border/60 text-xs`} data-testid="dt-cash-row">
            <div className="font-semibold text-surface-foreground">Cash</div>
            <div className="text-muted-foreground truncate">Cash</div>
            <div className="text-muted-foreground truncate">Cash</div>
            {showAmounts && <div className="tabular-nums text-right text-muted-foreground">N/A</div>}
            {showAmounts && <div className="tabular-nums text-right text-muted-foreground">N/A</div>}
            {showAmounts && <div className="tabular-nums text-right text-muted-foreground">N/A</div>}
            {/* Percent only: no derived dollar amount for cash. */}
            {showAmounts && <div className="tabular-nums text-right">{fmtPct(cashPct)}</div>}
            {showAmounts ? (
              <div className="tabular-nums text-right text-muted-foreground">N/A</div>
            ) : (
              <div className="tabular-nums text-right">{fmtPct(cashPct)}</div>
            )}
            <div className="tabular-nums text-right text-muted-foreground">N/A</div>
          </div>
        </div>
      </div>
    </div>
  );
}
