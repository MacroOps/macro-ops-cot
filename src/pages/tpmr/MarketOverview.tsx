import { AppShell } from "@/components/hud/AppShell";
import { PageHeader } from "@/components/hud/PageHeader";
import { SignalBadge } from "@/components/hud/SignalBadge";
import { useTpmrSystems, type SystemSnapshot } from "@/hooks/useTpmrSystems";
import { useDtPortfolio } from "@/hooks/useDtPortfolio";
import { useTctmStatus } from "@/hooks/useTctmStatus";
import { fmtDate } from "@/lib/dtPortfolio/format";
import { formatShortDate, type TctmStatusState } from "@/lib/tctm/status";
import { cn } from "@/lib/utils";

function cashText(n: number | null) {
  return n == null || Number.isNaN(n) ? "—" : `${n.toFixed(2)}%`;
}

/** House View cash bands (Dean): BULLISH up to and including 20%, NEUTRAL above 20% up to 50%, BEARISH from 50%. */
const CASH_BANDS = [
  { label: "BULLISH", from: 0, to: 20, fill: "bg-success" },
  { label: "NEUTRAL", from: 20, to: 50, fill: "bg-muted-foreground/60" },
  { label: "BEARISH", from: 50, to: 100, fill: "bg-destructive" },
] as const;

const cashBand = (pct: number) =>
  pct <= CASH_BANDS[0].to ? CASH_BANDS[0] : pct < CASH_BANDS[1].to ? CASH_BANDS[1] : CASH_BANDS[2];

const TCTM_STATE_LABEL: Record<TctmStatusState, string> = { bull: "BULLISH", bear: "BEARISH", neutral: "NEUTRAL" };

function Panel({ title, eyebrow, badge, children }: { title: string; eyebrow?: string; badge?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="hud-panel flex flex-col">
      <div className="px-3 py-2 border-b border-border flex items-start justify-between gap-2">
        <div>
          {eyebrow && (
            <div className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
              {eyebrow}
            </div>
          )}
          <div className="text-[11px] font-semibold uppercase tracking-wider text-surface-foreground">
            {title}
          </div>
        </div>
        {badge}
      </div>
      <div className="p-3 flex-1 flex flex-col">{children}</div>
    </div>
  );
}

/** Signal date with its session count, short year to save space: "10/14/26 (28 sessions)". */
function SignalDateWithSessions({ date, sessions }: { date: string | null; sessions: number | null }) {
  if (!date) return <>—</>;
  return (
    <>
      {formatShortDate(date)} <span className="text-muted-foreground">({sessions} sessions)</span>
    </>
  );
}

function NumCell({ children, group }: { children: React.ReactNode; group?: boolean }) {
  return (
    <td className={cn("py-1.5 pl-2 text-right tabular-nums", group && "border-l border-border/60")}>{children}</td>
  );
}

function SignalCell({ value, group }: { value: string; group?: boolean }) {
  return (
    <td className={cn("py-1.5 pl-2", group && "border-l border-border/60")}>
      <SignalBadge value={value} />
    </td>
  );
}

function DateCell({ value }: { value: string }) {
  return <td className="py-1.5 pl-2 whitespace-nowrap text-[10px] tabular-nums text-surface-foreground">{value}</td>;
}

function DaysCell({ value }: { value: number }) {
  return <td className="py-1.5 pl-2 pr-3 text-right whitespace-nowrap text-[10px] tabular-nums text-muted-foreground">{value}d</td>;
}

const dash = (n: number | null) => (n == null ? "—" : String(n));

export default function MarketOverview() {
  const { data, isLoading, error } = useTpmrSystems();
  // Cash comes from the Dual Trend Portfolio sheet (latest saved cash %), the same source as the DT page.
  const dt = useDtPortfolio();
  const tctm = useTctmStatus();
  const spx = data?.spx;
  const cashRaw = dt.data?.metrics?.performance.cashPct ?? null;
  const cash = cashRaw == null || Number.isNaN(cashRaw) ? null : Math.max(0, Math.min(100, cashRaw));
  const band = cash == null ? null : cashBand(cash);

  const spxRows: { key: string; label: string; level: React.ReactNode; s: SystemSnapshot }[] = spx
    ? [
        { key: "riskST", label: "Short-Term Risk-On/Off", level: spx.riskST.level, s: spx.riskST },
        { key: "riskLT", label: "Long-Term Risk-On/Off", level: spx.riskLT.level, s: spx.riskLT },
        {
          key: "trend",
          label: "Trend System",
          level: `LT ${dash(spx.trendSystem.ltComposite)} · ST ${dash(spx.trendSystem.stComposite)}`,
          s: spx.trendSystem,
        },
      ]
    : [];

  return (
    <AppShell title="TPMR · Market Overview">
      <PageHeader
        eyebrow="TurningPoint"
        title="Market Overview"
        description="Dual Trend cash level, TCTM composite status, and cross-system breakdown by index and sector."
      />

      {error && (
        <div className="mx-3 mt-3 rounded-sm border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
          Signal API error: {(error as Error).message}
        </div>
      )}

      <div className="p-3 grid grid-cols-1 lg:grid-cols-3 gap-3">
        <Panel
          title="House View Cash Level"
          eyebrow="1A"
          badge={
            dt.data?.metrics?.performance.cashDate ? (
              <span className="text-[9px] text-muted-foreground">{fmtDate(dt.data.metrics.performance.cashDate)}</span>
            ) : null
          }
        >
          {dt.isLoading ? (
            <div className="py-3 text-xs text-muted-foreground">Loading…</div>
          ) : dt.error ? (
            <div className="py-3 text-xs text-destructive">Cash level unavailable</div>
          ) : (
            <div className="flex flex-1 flex-col justify-between gap-4">
              <div>
                <div className="text-[9px] uppercase tracking-wider text-muted-foreground">
                  Dual Trend Portfolio · Cash weight
                </div>
                <div className="mt-1 text-4xl font-semibold tabular-nums text-surface-foreground">
                  {cashText(cash)}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] tabular-nums text-muted-foreground">Cash {cashText(cash)}</span>
                  {band && <SignalBadge value={band.label} />}
                </div>

                {/* 0–100% track: the fill runs to the cash weight, dashed lines mark the 20% and 50% bands. */}
                <div className="relative mt-2 h-2 overflow-hidden rounded-sm bg-muted/40">
                  <div
                    className={cn("absolute inset-y-0 left-0", band?.fill ?? "bg-muted")}
                    style={{ width: `${cash ?? 0}%` }}
                  />
                  {[20, 50].map((t) => (
                    <div
                      key={t}
                      className="absolute inset-y-0 border-l border-dashed border-muted-foreground/60"
                      style={{ left: `${t}%` }}
                    />
                  ))}
                </div>
                <div className="relative mt-1 h-3 text-[9px] tabular-nums text-muted-foreground">
                  <span className="absolute left-0">0%</span>
                  <span className="absolute -translate-x-1/2" style={{ left: "20%" }}>20%</span>
                  <span className="absolute -translate-x-1/2" style={{ left: "50%" }}>50%</span>
                  <span className="absolute right-0">100%</span>
                </div>

                {/* Band strip with the house view label for each range. */}
                <div className="mt-2 flex h-1 overflow-hidden rounded-sm">
                  {CASH_BANDS.map((b) => (
                    <div key={b.label} className={b.fill} style={{ width: `${b.to - b.from}%` }} />
                  ))}
                </div>
                <div className="mt-1 flex">
                  {CASH_BANDS.map((b) => (
                    <div
                      key={b.label}
                      className="text-center text-[9px] uppercase tracking-wider text-muted-foreground"
                      style={{ width: `${b.to - b.from}%` }}
                    >
                      {b.label}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </Panel>

        <Panel
          title="TCTM Model Summary"
          eyebrow="1B"
          badge={
            tctm.data?.asOf ? (
              <span className="text-[9px] text-muted-foreground">{formatShortDate(tctm.data.asOf)}</span>
            ) : null
          }
        >
          {tctm.isLoading ? (
            <div className="py-3 text-xs text-muted-foreground">Loading…</div>
          ) : tctm.error || !tctm.data ? (
            <div className="py-3 text-xs text-destructive">TCTM status unavailable</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[11px]">
                <thead className="text-[9px] uppercase tracking-wider text-muted-foreground">
                  <tr className="border-b border-border/60">
                    <th className="pb-1 text-left font-medium">Model</th>
                    <th className="pb-1 text-right font-medium">Current reading</th>
                    <th className="pb-1 pl-3 text-left font-medium">Signal status</th>
                    <th className="pb-1 pl-3 text-left font-medium">Signal date</th>
                    <th className="pb-1 pl-3 text-right font-medium">Signal count</th>
                  </tr>
                </thead>
                <tbody>
                  {tctm.data.rows.map((c) => (
                    <tr key={c.id} className="border-t border-border/60">
                      <td className="py-1.5 text-surface-foreground">{c.name}</td>
                      <td className="py-1.5 text-right tabular-nums">{c.reading.toFixed(2)}%</td>
                      <td className="py-1.5 pl-3">
                        <SignalBadge value={TCTM_STATE_LABEL[c.state]} />
                      </td>
                      <td className="py-1.5 pl-3 whitespace-nowrap tabular-nums text-surface-foreground">
                        <SignalDateWithSessions date={c.signalDate} sessions={c.signalSessions} />
                      </td>
                      <td className="py-1.5 pl-3 text-right tabular-nums">
                        {c.count} of {c.total}
                      </td>
                    </tr>
                  ))}
                  <tr className="border-t border-border/60">
                    <td className="py-1.5 text-surface-foreground">Long-Term Trend</td>
                    <td className="py-1.5 text-right tabular-nums">
                      {tctm.data.longTermTrend.value === 1
                        ? "+1"
                        : tctm.data.longTermTrend.value === -1
                          ? "−1"
                          : "—"}
                    </td>
                    <td className="py-1.5 pl-3">
                      <SignalBadge value={TCTM_STATE_LABEL[tctm.data.longTermTrend.state]} />
                    </td>
                    <td className="py-1.5 pl-3 whitespace-nowrap tabular-nums text-surface-foreground">
                      <SignalDateWithSessions
                        date={tctm.data.longTermTrend.signalDate}
                        sessions={tctm.data.longTermTrend.signalSessions}
                      />
                    </td>
                    <td className="py-1.5 pl-3 text-right text-muted-foreground">—</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel title="Systems Overview for the S&P 500" eyebrow="1C">
          {isLoading || !spx ? (
            <div className="py-3 text-xs text-muted-foreground">{isLoading ? "Loading…" : "No data"}</div>
          ) : (
            <div className="grid flex-1 grid-cols-[1fr_auto_auto_auto_auto] items-center gap-x-3">
              <div className="pb-1 text-[9px] uppercase tracking-wider text-muted-foreground">System</div>
              <div className="pb-1 text-right text-[9px] uppercase tracking-wider text-muted-foreground">Composite Level</div>
              <div className="pb-1 text-[9px] uppercase tracking-wider text-muted-foreground">Signal Status</div>
              <div className="pb-1 text-[9px] uppercase tracking-wider text-muted-foreground">Signal Date</div>
              <div className="pb-1 text-right text-[9px] uppercase tracking-wider text-muted-foreground">Signal Days</div>
              {spxRows.map(({ key, label, level, s }) => (
                <div key={key} className="contents">
                  <div className="flex h-full items-center border-t border-border/60 text-[11px] text-surface-foreground">
                    {label}
                  </div>
                  <div className="flex h-full items-center justify-end border-t border-border/60 text-[11px] tabular-nums text-surface-foreground">
                    {level}
                  </div>
                  <div className="flex h-full items-center border-t border-border/60">
                    <SignalBadge value={s.signal} />
                  </div>
                  <div className="flex h-full items-center border-t border-border/60 text-[10px] tabular-nums text-surface-foreground">
                    {s.date}
                  </div>
                  <div className="flex h-full items-center justify-end border-t border-border/60 text-[10px] tabular-nums text-muted-foreground">
                    {s.days}d
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <div className="px-3 pb-3">
        <Panel title="Sector Analysis — All Systems" eyebrow="1D">
          <div className="overflow-x-auto">
            <table className="w-full text-[11px]">
              <thead className="text-[9px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th rowSpan={3} className="pb-1 pr-3 text-left align-bottom font-medium">Sector</th>
                  <th colSpan={8} className="border-l border-border/60 pb-1 pl-2 text-left font-medium">Risk On/Off Composite</th>
                  <th colSpan={5} className="border-l border-border/60 pb-1 pl-2 text-left font-medium">Trend System</th>
                  <th colSpan={5} className="border-l border-border/60 pb-1 pl-2 text-left font-medium">Dual Trend System · Short-Term</th>
                  <th colSpan={5} className="border-l border-border/60 pb-1 pl-2 text-left font-medium">Dual Trend System · Long-Term</th>
                </tr>
                <tr>
                  <th colSpan={4} className="border-l border-border/60 pl-2 pb-1 text-left font-medium">Risk ST</th>
                  <th colSpan={4} className="border-l border-border/60 pl-2 pb-1 text-left font-medium">Risk LT</th>
                </tr>
                <tr className="border-b border-border/60">
                  <th className="border-l border-border/60 py-1 pl-2 text-right font-medium">Composite Level</th>
                  <th className="py-1 pl-2 text-left font-medium">Signal Status</th>
                  <th className="py-1 pl-2 text-left font-medium">Signal Date</th>
                  <th className="py-1 pl-2 pr-3 text-right font-medium">Signal Days</th>
                  <th className="border-l border-border/60 py-1 pl-2 text-right font-medium">Composite Level</th>
                  <th className="py-1 pl-2 text-left font-medium">Signal Status</th>
                  <th className="py-1 pl-2 text-left font-medium">Signal Date</th>
                  <th className="py-1 pl-2 pr-3 text-right font-medium">Signal Days</th>
                  <th className="border-l border-border/60 py-1 pl-2 text-right font-medium" title="trend_value1 · LT Trend Composite, 0-10">LT Trend Composite</th>
                  <th className="py-1 pl-2 text-right font-medium" title="trend_value2 · ST Trend Composite, 0-10">ST Trend Composite</th>
                  <th className="py-1 pl-2 text-left font-medium">Signal Status</th>
                  <th className="py-1 pl-2 text-left font-medium">Signal Date</th>
                  <th className="py-1 pl-2 pr-3 text-right font-medium">Signal Days</th>
                  <th className="border-l border-border/60 py-1 pl-2 text-right font-medium">Trend Level</th>
                  <th className="py-1 pl-2 text-right font-medium">Relative Level</th>
                  <th className="py-1 pl-2 text-left font-medium">Signal Status</th>
                  <th className="py-1 pl-2 text-left font-medium">Signal Date</th>
                  <th className="py-1 pl-2 pr-3 text-right font-medium">Signal Days</th>
                  <th className="border-l border-border/60 py-1 pl-2 text-right font-medium">Trend Level</th>
                  <th className="py-1 pl-2 text-right font-medium">Relative Level</th>
                  <th className="py-1 pl-2 text-left font-medium">Signal Status</th>
                  <th className="py-1 pl-2 text-left font-medium">Signal Date</th>
                  <th className="py-1 pl-2 pr-3 text-right font-medium">Signal Days</th>
                </tr>
              </thead>
              <tbody>
                {isLoading && (
                  <tr><td colSpan={24} className="py-3 text-muted-foreground">Loading…</td></tr>
                )}
                {(data?.sectors ?? []).map((r) => (
                  <tr key={r.code} className="border-t border-border/50">
                    <td className="py-1.5 pr-3">{r.label}</td>
                    <NumCell group>{r.riskST.level}</NumCell>
                    <SignalCell value={r.riskST.signal} />
                    <DateCell value={r.riskST.date} />
                    <DaysCell value={r.riskST.days} />
                    <NumCell group>{r.riskLT.level}</NumCell>
                    <SignalCell value={r.riskLT.signal} />
                    <DateCell value={r.riskLT.date} />
                    <DaysCell value={r.riskLT.days} />
                    <NumCell group>{dash(r.trendSystem.ltComposite)}</NumCell>
                    <NumCell>{dash(r.trendSystem.stComposite)}</NumCell>
                    <SignalCell value={r.trendSystem.signal} />
                    <DateCell value={r.trendSystem.date} />
                    <DaysCell value={r.trendSystem.days} />
                    <NumCell group>{r.dualST.tLevel}</NumCell>
                    <NumCell>{r.dualST.rLevel}</NumCell>
                    <SignalCell value={r.dualST.signal} />
                    <DateCell value={r.dualST.date} />
                    <DaysCell value={r.dualST.days} />
                    <NumCell group>{r.trend.tLevel}</NumCell>
                    <NumCell>{r.trend.rLevel}</NumCell>
                    <SignalCell value={r.trend.signal} />
                    <DateCell value={r.trend.date} />
                    <DaysCell value={r.trend.days} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[9px] text-muted-foreground">
            Risk Composite Level 0–100 · Trend Composites 0–10 · Signal Status: current bullish or bearish reading ·
            Signal Date: date the current signal began · Signal Days: days the current signal has been in effect
          </p>
        </Panel>
      </div>
    </AppShell>
  );
}
