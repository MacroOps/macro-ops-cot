import { useMemo } from "react";
import { CartesianGrid, Line, LineChart, ReferenceArea, Tooltip, XAxis, YAxis } from "recharts";
import { ChartExportButton } from "@/components/charts/ChartExportButton";
import { ChartLegend, type ChartLegendItem } from "@/components/charts/ChartLegend";
import { ResponsiveContainer } from "@/components/charts/ResponsiveContainer";
import { HudTooltip } from "@/components/charts/HudChartPrimitives";
import type { DtDay } from "../../../supabase/functions/_shared/dt-portfolio/parse";
import { fmtDate } from "@/lib/dtPortfolio/format";
import { cashPoints, provisionalCashRun } from "@/lib/dtPortfolio/view";

/** Cash as a percent of the portfolio, day by day, from the sheet. */
export function DtCashChart({ series }: { series: DtDay[] }) {
  const rows = useMemo(() => cashPoints(series), [series]);
  const provisional = useMemo(() => provisionalCashRun(series), [series]);
  const asOf = rows.length ? rows[rows.length - 1].date : null;

  const legend: ChartLegendItem[] = [{ label: "Cash % of portfolio", color: "hsl(var(--chart-halo))" }];
  if (provisional) {
    legend.push({
      label: `Provisional: same value since ${fmtDate(provisional.from)}, pending update`,
      color: "hsl(var(--chart-band-high) / 0.5)",
    });
  }

  return (
    <div className="hud-chart" data-chart-export="">
      <div className="hud-chart-header px-3 py-2 flex items-center justify-between gap-2">
        <span className="hud-label">Cash level · % of portfolio</span>
        <ChartExportButton title="DT Portfolio cash level" asOf={asOf} />
      </div>
      <div className="p-3">
        <ChartLegend className="mb-2" items={legend} />
        <div style={{ height: 240 }} data-chart-body="">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="hsl(var(--chart-grid))" vertical={false} />
              <XAxis dataKey="label" minTickGap={48} tick={{ fontSize: 10, fill: "hsl(var(--chart-axis))" }} stroke="hsl(var(--chart-grid))" />
              <YAxis
                domain={[0, "auto"]}
                width={44}
                tick={{ fontSize: 10, fill: "hsl(var(--chart-axis))" }}
                stroke="hsl(var(--chart-grid))"
                tickFormatter={(v: number) => `${v.toFixed(0)}%`}
              />
              {provisional && (
                <ReferenceArea
                  x1={fmtDate(provisional.from)}
                  x2={fmtDate(provisional.to)}
                  fill="hsl(var(--chart-band-high) / 0.12)"
                  stroke="none"
                />
              )}
              <Tooltip content={<HudTooltip unit="%" format={(v: number) => v.toFixed(2)} />} />
              <Line type="monotone" dataKey="cashPct" name="Cash" stroke="hsl(var(--chart-halo))" strokeWidth={1.75} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
