import { useMemo } from "react";
import type { DtPositions } from "../../../supabase/functions/_shared/dt-portfolio/parse";
import { SignalBadge } from "@/components/hud/SignalBadge";
import { fmtDateShort, fmtPct } from "@/lib/dtPortfolio/format";
import { sortPositions } from "@/lib/dtPortfolio/view";

const COLS = "grid grid-cols-[4.5rem_minmax(0,1.5fr)_minmax(0,1fr)_5.5rem_6rem_6rem] gap-x-3 items-center px-3";
const DASH = "—";

function Status({ value }: { value: string | null }) {
  if (!value) return <>{DASH}</>;
  const upper = value.toUpperCase();
  return <SignalBadge value={upper === "BULLISH" || upper === "BEARISH" ? upper : value} />;
}

/**
 * Positions from Dean's Holdings tab: weights and LT/ST status exactly as written there, largest
 * weight first. The Cash row comes last, with the latest cash % from the DT Portfolio tab. When
 * the tab is empty or unreadable the panel says so instead of listing positions.
 */
export function DtHoldingsTable({
  positions,
  cashPct,
}: {
  positions: DtPositions | undefined;
  cashPct: number | null | undefined;
}) {
  const rows = useMemo(() => sortPositions(positions?.rows ?? []), [positions]);
  const available = positions?.status === "ok" && rows.length > 0;

  return (
    <div className="hud-panel overflow-hidden">
      <div className="px-3 py-2 border-b border-border flex items-center justify-between gap-2">
        <span className="hud-label">Positions</span>
        {available && positions?.asOf && (
          <span className="text-[10px] text-muted-foreground">As of {fmtDateShort(positions.asOf)}</span>
        )}
      </div>
      {!available ? (
        <div className="px-3 py-3 text-xs text-muted-foreground">Holdings not available</div>
      ) : (
        <div className="overflow-x-auto pb-1">
          <div className="min-w-[40rem]">
            <div className={`${COLS} py-1.5 border-b border-border text-[9px] uppercase tracking-wider text-muted-foreground`}>
              <div>Symbol</div>
              <div>Name</div>
              <div>Sector</div>
              <div className="text-center">Weight</div>
              <div className="text-center">LT Status</div>
              <div className="text-center">ST Status</div>
            </div>
            {rows.map((p, i) => (
              <div key={`${p.symbol}-${i}`} className={`${COLS} py-1.5 border-b border-border/60 text-xs`} data-testid="dt-position-row">
                <div className="font-semibold text-surface-foreground">{p.symbol}</div>
                <div className="text-muted-foreground truncate" title={p.name}>{p.name || DASH}</div>
                <div className="text-muted-foreground truncate" title={p.sector}>{p.sector || DASH}</div>
                <div className="tabular-nums text-center">{p.weightPct === null ? DASH : fmtPct(p.weightPct)}</div>
                <div className="text-center"><Status value={p.ltStatus} /></div>
                <div className="text-center"><Status value={p.stStatus} /></div>
              </div>
            ))}
            <div className={`${COLS} py-2 border-t border-border bg-muted/30 text-xs text-muted-foreground`} data-testid="dt-cash-row">
              <div className="font-medium">Cash</div>
              <div>{DASH}</div>
              <div>{DASH}</div>
              <div className="tabular-nums text-center">{fmtPct(cashPct)}</div>
              <div className="text-center">{DASH}</div>
              <div className="text-center">{DASH}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
