import { useMemo } from "react";
import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";
import { ChartExportButton } from "@/components/charts/ChartExportButton";
import { ChartLegend } from "@/components/charts/ChartLegend";
import { ResponsiveContainer } from "@/components/charts/ResponsiveContainer";
import { HudTooltip } from "@/components/charts/HudChartPrimitives";
import type { DtDay } from "../../../supabase/functions/_shared/dt-portfolio/parse";
import { fmtNum } from "@/lib/dtPortfolio/format";
import { spxPoints } from "@/lib/dtPortfolio/view";

/** Raw S&P 500 Total Return Index levels from the DT Portfolio sheet. */
export function DtSpxChart({ series }: { series: DtDay[] }) {
  const rows = useMemo(() => spxPoints(series), [series]);
  const latest = rows.length ? rows[rows.length - 1] : null;
  const asOf = latest?.date ?? null;

  return (
    <div className="hud-chart" data-chart-export="">
      <div className="hud-chart-header px-3 py-2 flex items-center justify-between gap-2">
        <span className="hud-label">S&amp;P 500 Total Return · sub-graph 1</span>
        <span className="flex items-center gap-3">
          {latest && (
            <span className="text-[10px] tabular-nums text-muted-foreground">
              Latest {fmtNum(latest.spxTr)}
            </span>
          )}
          <ChartExportButton title="DT Portfolio S&P 500 Total Return" asOf={asOf} />
        </span>
      </div>
      <div className="p-3">
        <ChartLegend
          className="mb-2"
          items={[{ label: "S&P 500 TR", color: "hsl(var(--chart-ink))" }]}
        />
        <div style={{ height: 240 }} data-chart-body="">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="hsl(var(--chart-grid))" vertical={false} />
              <XAxis dataKey="label" minTickGap={48} tick={{ fontSize: 10, fill: "hsl(var(--chart-axis))" }} stroke="hsl(var(--chart-grid))" />
              <YAxis
                domain={["auto", "auto"]}
                width={54}
                tick={{ fontSize: 10, fill: "hsl(var(--chart-axis))" }}
                stroke="hsl(var(--chart-grid))"
                tickFormatter={(v: number) => fmtNum(v, 0)}
              />
              <Tooltip content={<HudTooltip format={(v: number) => fmtNum(v)} />} />
              <Line type="monotone" dataKey="spxTr" name="S&P 500 TR" stroke="hsl(var(--chart-ink))" strokeWidth={1.75} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
