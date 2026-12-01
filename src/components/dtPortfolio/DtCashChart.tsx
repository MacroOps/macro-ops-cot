import { useMemo } from "react";
import { CartesianGrid, Line, LineChart, ReferenceArea, Tooltip, XAxis, YAxis } from "recharts";
import { ChartExportButton } from "@/components/charts/ChartExportButton";
import { ChartLegend } from "@/components/charts/ChartLegend";
import { ResponsiveContainer } from "@/components/charts/ResponsiveContainer";
import { HudTooltip } from "@/components/charts/HudChartPrimitives";
import type { DtDay } from "../../../supabase/functions/_shared/dt-portfolio/parse";
import { fmtDate } from "@/lib/dtPortfolio/format";
import {
  CASH_BEARISH_MIN,
  CASH_BULLISH_MAX,
  cashPoints,
  cashZone,
  provisionalCashRun,
  type CashZone,
} from "@/lib/dtPortfolio/view";

// Zone colors follow the signal rules in AGENTS.md: BULLISH green, BEARISH red, NEUTRAL gray.
const ZONES: Array<{ zone: CashZone; y1: number; y2: (top: number) => number; fill: string; ink: string; range: string }> = [
  { zone: "BULLISH", y1: 0, y2: () => CASH_BULLISH_MAX, fill: "hsl(var(--success) / 0.10)", ink: "hsl(var(--success))", range: `≤ ${CASH_BULLISH_MAX}%` },
  { zone: "NEUTRAL", y1: CASH_BULLISH_MAX, y2: () => CASH_BEARISH_MIN, fill: "hsl(var(--chart-grid) / 0.35)", ink: "hsl(var(--chart-axis))", range: `${CASH_BULLISH_MAX}–${CASH_BEARISH_MIN}%` },
  { zone: "BEARISH", y1: CASH_BEARISH_MIN, y2: (top) => top, fill: "hsl(var(--destructive) / 0.10)", ink: "hsl(var(--destructive))", range: `≥ ${CASH_BEARISH_MIN}%` },
];

/** Cash as a percent of the portfolio, day by day, from the sheet. */
export function DtCashChart({ series }: { series: DtDay[] }) {
  const rows = useMemo(() => cashPoints(series), [series]);
  const provisional = useMemo(() => provisionalCashRun(series), [series]);
  const latest = rows.length ? rows[rows.length - 1] : null;
  const asOf = latest?.date ?? null;
  // Top of the axis: at least 60%, so the BEARISH band is visible even when empty.
  const maxCash = rows.reduce((m, r) => Math.max(m, r.cashPct), 0);
  const top = Math.max(60, Math.ceil(maxCash / 10) * 10);

  return (
    <div className="hud-chart" data-chart-export="">
      <div className="hud-chart-header px-3 py-2 flex items-center justify-between gap-2">
        <span className="hud-label">Cash level · % of portfolio</span>
        <span className="flex items-center gap-3">
          {latest && (
            <span className="text-[10px] tabular-nums text-muted-foreground">
              Latest {latest.cashPct.toFixed(2)}% · {cashZone(latest.cashPct)}
            </span>
          )}
          <ChartExportButton title="DT Portfolio cash level" asOf={asOf} />
        </span>
      </div>
      <div className="p-3">
        <ChartLegend
          className="mb-2"
          items={[{ label: "Cash % of portfolio", color: "hsl(var(--chart-halo))" }]}
        />
        <div className="flex flex-wrap gap-3 text-[10px] text-muted-foreground mb-2">
          {ZONES.map((z) => (
            <span key={z.zone} className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: z.fill, border: `1px solid ${z.ink}` }} />
              <span className="uppercase tracking-wider" style={{ color: z.ink }}>{z.zone}</span>
              <span>{z.range}</span>
            </span>
          ))}
          {provisional && (
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-sm border border-dashed border-muted-foreground" />
              <span>Provisional {fmtDate(provisional.from)}–{fmtDate(provisional.to)}, pending update</span>
            </span>
          )}
        </div>
        <div style={{ height: 240 }} data-chart-body="">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="hsl(var(--chart-grid))" vertical={false} />
              {ZONES.map((z) => (
                <ReferenceArea
                  key={z.zone}
                  y1={z.y1}
                  y2={z.y2(top)}
                  fill={z.fill}
                  stroke="none"
                  ifOverflow="extendDomain"
                />
              ))}
              {provisional && (
                <ReferenceArea
                  x1={fmtDate(provisional.from)}
                  x2={fmtDate(provisional.to)}
                  fill="none"
                  stroke="hsl(var(--chart-axis))"
                  strokeDasharray="3 3"
                />
              )}
              <XAxis dataKey="label" minTickGap={48} tick={{ fontSize: 10, fill: "hsl(var(--chart-axis))" }} stroke="hsl(var(--chart-grid))" />
              <YAxis
                domain={[0, top]}
                width={44}
                tick={{ fontSize: 10, fill: "hsl(var(--chart-axis))" }}
                stroke="hsl(var(--chart-grid))"
                tickFormatter={(v: number) => `${v.toFixed(0)}%`}
              />
              <Tooltip content={<HudTooltip unit="%" format={(v: number) => v.toFixed(2)} />} />
              <Line type="monotone" dataKey="cashPct" name="Cash" stroke="hsl(var(--chart-halo))" strokeWidth={1.75} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
