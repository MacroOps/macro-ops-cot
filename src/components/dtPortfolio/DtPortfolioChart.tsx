import { useMemo } from "react";
import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";
import { ChartExportButton } from "@/components/charts/ChartExportButton";
import { ChartLegend } from "@/components/charts/ChartLegend";
import { ResponsiveContainer } from "@/components/charts/ResponsiveContainer";
import { HudTooltip } from "@/components/charts/HudChartPrimitives";
import type { DtDay } from "../../../supabase/functions/_shared/dt-portfolio/parse";
import { rebaseSeries } from "@/lib/dtPortfolio/view";

export function DtPortfolioChart({ series, asOf }: { series: DtDay[]; asOf: string | null }) {
  const rows = useMemo(() => rebaseSeries(series), [series]);

  return (
    <div className="hud-chart" data-chart-export="">
      <div className="hud-chart-header px-3 py-2 flex items-center justify-between gap-2">
        <span className="hud-label">Portfolio vs S&amp;P 500 TR · base 100 at 12/31/2025</span>
        <ChartExportButton title="DT Portfolio vs S&P 500 TR" asOf={asOf} />
      </div>
      <div className="p-3">
        <ChartLegend
          className="mb-2"
          items={[
            { label: "Portfolio", color: "hsl(var(--chart-halo))" },
            { label: "S&P 500 TR", color: "hsl(var(--chart-axis))" },
          ]}
        />
        <div style={{ height: 280 }} data-chart-body="">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="hsl(var(--chart-grid))" vertical={false} />
              <XAxis dataKey="label" minTickGap={48} tick={{ fontSize: 10, fill: "hsl(var(--chart-axis))" }} stroke="hsl(var(--chart-grid))" />
              <YAxis
                domain={["auto", "auto"]}
                width={44}
                tick={{ fontSize: 10, fill: "hsl(var(--chart-axis))" }}
                stroke="hsl(var(--chart-grid))"
                tickFormatter={(v: number) => v.toFixed(0)}
              />
              <Tooltip content={<HudTooltip format={(v: number) => v.toFixed(2)} />} />
              <Line type="monotone" dataKey="portfolio" name="Portfolio" stroke="hsl(var(--chart-halo))" strokeWidth={1.75} dot={false} connectNulls />
              <Line type="monotone" dataKey="spx" name="S&P 500 TR" stroke="hsl(var(--chart-axis))" strokeWidth={1.25} strokeDasharray="4 3" dot={false} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
