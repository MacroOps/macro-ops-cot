import { useMemo, type CSSProperties, type ReactNode } from "react";
import { CartesianGrid, Line, LineChart, ReferenceArea, Tooltip, XAxis, YAxis } from "recharts";
import { ChartExportButton } from "@/components/charts/ChartExportButton";
import { ResponsiveContainer } from "@/components/charts/ResponsiveContainer";
import { HudTooltip } from "@/components/charts/HudChartPrimitives";
import type { DtDay } from "../../../supabase/functions/_shared/dt-portfolio/parse";
import type { SpxPrice } from "../../../supabase/functions/_shared/dt-portfolio/spx-prices";
import { fmtNum, fmtPct } from "@/lib/dtPortfolio/format";
import {
  CASH_BEARISH_MIN,
  CASH_BULLISH_MAX,
  cashZone,
  panePoints,
  type CashZone,
  type PanePoint,
} from "@/lib/dtPortfolio/view";

// Zone colors follow the signal rules in AGENTS.md: BULLISH green, BEARISH red, CAUTIOUS gray.
const ZONES: Array<{ zone: CashZone; y1: number; y2: number; fill: string; ink: string; range: string }> = [
  { zone: "BULLISH", y1: 0, y2: CASH_BULLISH_MAX, fill: "hsl(var(--success) / 0.10)", ink: "hsl(var(--success))", range: `≤ ${CASH_BULLISH_MAX}%` },
  { zone: "CAUTIOUS", y1: CASH_BULLISH_MAX, y2: CASH_BEARISH_MIN, fill: "hsl(var(--chart-grid) / 0.35)", ink: "hsl(var(--chart-axis))", range: `${CASH_BULLISH_MAX}–${CASH_BEARISH_MIN}%` },
  { zone: "BEARISH", y1: CASH_BEARISH_MIN, y2: 100, fill: "hsl(var(--destructive) / 0.10)", ink: "hsl(var(--destructive))", range: `≥ ${CASH_BEARISH_MIN}%` },
];

const PERFORMANCE_SYNC_ID = "dt-portfolio-performance";
const SPX_CASH_SYNC_ID = "dt-spx-cash-panes";
const INK = "hsl(var(--chart-ink))";
const COMPARISON = "hsl(var(--chart-comparison))";
const AXIS_TICK = { fontSize: 10, fill: "hsl(var(--chart-axis))" };
const GRID = "hsl(var(--chart-grid))";
// Every pane uses the same right-hand axis width so the plots line up on one time axis.
const Y_WIDTH = 48;
const MARGIN = { top: 4, right: 0, bottom: 0, left: 0 };
const X_AXIS_HEIGHT = 24;

/**
 * In a JPG export the panes share the spare image height in the same proportions they have on
 * screen (see `[data-export-grow]` in index.css), so the chart fills the frame at every size.
 */
function exportGrow(weight: number): CSSProperties {
  return { "--export-grow": weight } as CSSProperties;
}

type PaneValueKey = "portfolio" | "spx" | "close" | "cashPct";

function lastWith(rows: PanePoint[], key: PaneValueKey): number | null {
  for (let i = rows.length - 1; i >= 0; i--) {
    const v = rows[i][key];
    if (v !== null) return v;
  }
  return null;
}

/** Pane caption in the plot's top-left corner: name, then the latest value. */
function PaneLabel({ title, value, children }: { title: string; value?: string | null; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-1 pt-2 pb-1 text-[11px]" style={{ color: "hsl(var(--chart-surface-foreground))" }}>
      <span>{title}</span>
      {value && <span className="tabular-nums" style={{ color: "hsl(var(--chart-axis))" }}>{value}</span>}
      {children}
    </div>
  );
}

function Pane({
  rows,
  height,
  dataKey,
  name,
  domain,
  tickFormatter,
  tooltip,
  showXAxis,
  children,
}: {
  rows: PanePoint[];
  height: number;
  dataKey: "close" | "cashPct";
  name: string;
  domain: [number | "auto", number | "auto"];
  tickFormatter: (v: number) => string;
  tooltip: ReactNode;
  showXAxis?: boolean;
  children?: ReactNode;
}) {
  return (
    <div data-export-grow="" style={{ height: height + (showXAxis ? X_AXIS_HEIGHT : 0), ...exportGrow(height) }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} syncId={SPX_CASH_SYNC_ID} margin={MARGIN}>
          <CartesianGrid stroke={GRID} vertical={false} />
          {children}
          <XAxis
            dataKey="label"
            hide={!showXAxis}
            height={X_AXIS_HEIGHT}
            minTickGap={48}
            tick={AXIS_TICK}
            stroke={GRID}
          />
          <YAxis
            orientation="right"
            domain={domain}
            width={Y_WIDTH}
            tick={AXIS_TICK}
            stroke={GRID}
            tickFormatter={tickFormatter}
          />
          <Tooltip content={tooltip as never} />
          <Line type="monotone" dataKey={dataKey} name={name} stroke={INK} strokeWidth={1.5} dot={false} connectNulls />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function PortfolioPerformanceChart({ rows }: { rows: PanePoint[] }) {
  const portfolio = lastWith(rows, "portfolio");
  const spx = lastWith(rows, "spx");
  const asOf = [...rows].reverse().find((row) => row.portfolio !== null)?.date ?? null;

  return (
    <section className="hud-chart" data-chart-export="">
      <div className="hud-chart-header px-3 py-2 flex items-center justify-between gap-2">
        <span className="hud-label">Portfolio performance</span>
        <ChartExportButton title="DT Portfolio Performance" asOf={asOf} />
      </div>
      <div className="px-3 pb-3" data-chart-body="">
        <PaneLabel title="Rate of return — since 12/31/2025">
          <span className="flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
            <span style={{ color: INK }}>Portfolio {fmtPct(portfolio, { sign: true })}</span>
            <span style={{ color: COMPARISON }}>S&amp;P 500 {fmtPct(spx, { sign: true })}</span>
          </span>
        </PaneLabel>
        <div data-export-grow="" style={{ height: 300 + X_AXIS_HEIGHT }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rows} syncId={PERFORMANCE_SYNC_ID} margin={MARGIN}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis
                dataKey="label"
                height={X_AXIS_HEIGHT}
                minTickGap={48}
                tick={AXIS_TICK}
                stroke={GRID}
              />
              <YAxis
                orientation="right"
                domain={["auto", "auto"]}
                width={Y_WIDTH}
                tick={AXIS_TICK}
                stroke={GRID}
                tickFormatter={(v: number) => `${v.toFixed(0)}%`}
              />
              <Tooltip content={<HudTooltip unit="%" format={(v: number) => v.toFixed(2)} /> as never} />
              <Line type="monotone" dataKey="portfolio" name="Portfolio" stroke={INK} strokeWidth={1.6} dot={false} connectNulls />
              <Line type="monotone" dataKey="spx" name="S&P 500" stroke={COMPARISON} strokeWidth={1.4} dot={false} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}

function SpxCashChart({ rows }: { rows: PanePoint[] }) {
  const close = lastWith(rows, "close");
  const cash = lastWith(rows, "cashPct");
  const asOf = rows.length ? rows[rows.length - 1].date : null;

  return (
    <section className="hud-chart" data-chart-export="">
      <div className="hud-chart-header px-3 py-2 flex items-center justify-between gap-2">
        <span className="hud-label">S&amp;P 500 price · cash level</span>
        <ChartExportButton title="DT Portfolio S&P 500 and Cash" asOf={asOf} />
      </div>
      <div className="px-3 pb-3" data-chart-body="">
        <PaneLabel title="S&P 500 price — daily close" value={close !== null ? fmtNum(close) : null} />
        {close !== null ? (
          <Pane
            rows={rows}
            height={240}
            dataKey="close"
            name="S&P 500 close"
            domain={["auto", "auto"]}
            tickFormatter={(v) => fmtNum(v, 0)}
            tooltip={<HudTooltip format={(v: number) => fmtNum(v)} />}
          />
        ) : (
          <div data-export-grow="" className="flex items-center justify-center text-xs text-muted-foreground" style={{ height: 240, ...exportGrow(240) }}>
            S&amp;P 500 price data is unavailable.
          </div>
        )}

        <div className="border-t border-chart-grid" data-export-grow="" style={exportGrow(140)}>
          <PaneLabel
            title="Cash level — % of portfolio"
            value={cash !== null ? `${cash.toFixed(2)}% · ${cashZone(cash)}` : null}
          >
            <span className="flex flex-wrap gap-3 text-[10px]" style={{ color: "hsl(var(--chart-axis))" }}>
              {ZONES.map((z) => (
                <span key={z.zone} className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: z.fill, border: `1px solid ${z.ink}` }} />
                  <span className="uppercase tracking-wider" style={{ color: z.ink }}>{z.zone}</span>
                  <span>{z.range}</span>
                </span>
              ))}
            </span>
          </PaneLabel>
          <Pane
            rows={rows}
            height={140}
            dataKey="cashPct"
            name="Cash"
            domain={[0, 100]}
            tickFormatter={(v) => `${v.toFixed(0)}%`}
            tooltip={<HudTooltip unit="%" format={(v: number) => v.toFixed(2)} />}
            showXAxis
          >
            {ZONES.map((z) => (
              <ReferenceArea key={z.zone} y1={z.y1} y2={z.y2} fill={z.fill} stroke="none" ifOverflow="extendDomain" />
            ))}
          </Pane>
        </div>
      </div>
    </section>
  );
}

/** Two independent charts: portfolio/S&P 500 performance, then S&P 500 price above cash. */
export function DtPortfolioPanes({ series, prices }: { series: DtDay[]; prices: SpxPrice[] }) {
  const rows = useMemo(() => panePoints(series, prices), [series, prices]);

  return (
    <div className="space-y-4">
      <PortfolioPerformanceChart rows={rows} />
      <SpxCashChart rows={rows} />
    </div>
  );
}
