// Shared Dual Trend constituent table used by every Dual Trend section.
import { useMemo, useState } from "react";
import { Download, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SignalBadge } from "@/components/hud/SignalBadge";
import { cn } from "@/lib/utils";
import { fmtDateShort } from "@/lib/dtPortfolio/format";
import type { DualTrendSection } from "@/lib/dualTrend/config";
import type { DtHorizon, DtSignal, DualTrendRow } from "@/lib/dualTrend/build";
import { useDualTrendReturns, useDualTrendUniverse } from "@/hooks/useDualTrendUniverse";
import type { Ret } from "@/lib/dualTrend/returns";

export type SortKey =
  | "symbol" | "name" | "group" | "subGroup"
  | "ltTrend" | "ltRelative" | "ltSignal" | "ltStart" | "ltDays" | "ltRet" | "ltNet"
  | "stTrend" | "stRelative" | "stSignal" | "stStart" | "stDays" | "stRet" | "stNet";

export type View = DualTrendRow & { ltR?: Ret; stR?: Ret };

const badge = (s: DtHorizon["signal"]) => s.toUpperCase() as "BULLISH" | "BEARISH" | "NEUTRAL";

// Signal order for sorting: first click shows Bullish first, then Neutral, then Bearish (not alphabetical).
const SIGNAL_RANK: Record<DtSignal, number> = { Bullish: 0, Neutral: 1, Bearish: 2 };

export function sortValue(r: View, k: SortKey): number | string | null {
  switch (k) {
    case "ltTrend": return r.lt.trend;
    case "ltRelative": return r.lt.relative;
    case "ltSignal": return SIGNAL_RANK[r.lt.signal];
    case "stSignal": return SIGNAL_RANK[r.st.signal];
    case "ltStart": return r.lt.start || null;
    case "stStart": return r.st.start || null;
    case "ltDays": return r.lt.days;
    case "ltRet": return r.ltR?.ret ?? null;
    case "ltNet": return r.ltR?.net ?? null;
    case "stTrend": return r.st.trend;
    case "stRelative": return r.st.relative;
    case "stDays": return r.st.days;
    case "stRet": return r.stR?.ret ?? null;
    case "stNet": return r.stR?.net ?? null;
    default: return r[k];
  }
}

const fmt = (v: number | null | undefined) => (v === null || v === undefined ? "" : v.toFixed(1));

/** CSV text for the table. Only a missing value is blank: 0 days and 0.0 returns are written. */
export function dualTrendCsv(rows: View[], groupLabel: string, subLabel: string): string {
  const headers = [
    "SYMBOL", "NAME", groupLabel.toUpperCase(), subLabel.toUpperCase(),
    "LT TREND", "LT RELATIVE", "LT SIGNAL", "LT DAYS", "LT SIGNAL DATE", "LT RETURN %", "LT NET %",
    "ST TREND", "ST RELATIVE", "ST SIGNAL", "ST DAYS", "ST SIGNAL DATE", "ST RETURN %", "ST NET %",
  ];
  const q = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const body = rows.map((r) =>
    [r.symbol, q(r.name), q(r.group), q(r.subGroup),
      r.lt.trend ?? "", r.lt.relative ?? "", r.lt.signal, r.lt.days ?? "", r.lt.start, fmt(r.ltR?.ret), fmt(r.ltR?.net),
      r.st.trend ?? "", r.st.relative ?? "", r.st.signal, r.st.days ?? "", r.st.start, fmt(r.stR?.ret), fmt(r.stR?.net),
    ].join(","),
  );
  return [headers.join(","), ...body].join("\n");
}

function exportCsv(rows: View[], filename: string, groupLabel: string, subLabel: string) {
  const blob = new Blob([dualTrendCsv(rows, groupLabel, subLabel)], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
}

function Pct({ v, loading }: { v: number | null | undefined; loading: boolean }) {
  if (v === null || v === undefined) return <span className="tabular-nums text-muted-foreground">{loading ? "…" : "—"}</span>;
  return (
    <span className={cn("tabular-nums", v >= 0 ? "text-success" : "text-destructive")}>
      {v > 0 ? "+" : ""}{v.toFixed(1)}%
    </span>
  );
}

const Level = ({ v }: { v: number | null }) =>
  v === null ? <span className="text-muted-foreground">—</span> : <span className="tabular-nums">{Math.round(v)}</span>;

function Row({ r, loading }: { r: View; loading: boolean }) {
  const c = "px-1.5 py-1.5 text-center";
  const n = "px-1.5 py-1.5 text-center";
  return (
    <tr className="border-t border-border/50 hover:bg-muted/30">
      <td className={cn(c, "text-left font-medium")}>{r.symbol}</td>
      <td className={cn(c, "max-w-[160px] min-[1800px]:max-w-[260px] truncate text-left")} title={r.name}>{r.name || "—"}</td>
      <td className={cn(c, "text-left text-[10px] text-muted-foreground whitespace-nowrap")}>{r.group || "—"}</td>
      <td className={cn(c, "max-w-[180px] min-[1800px]:max-w-[320px] truncate text-left text-[10px] text-muted-foreground")} title={r.subGroup}>{r.subGroup || "—"}</td>
      <td className={n}><Level v={r.lt.trend} /></td>
      <td className={n}><Level v={r.lt.relative} /></td>
      <td className={c}><SignalBadge value={badge(r.lt.signal)} /></td>
      <td className={cn(c, "tabular-nums whitespace-nowrap")}>{r.lt.start ? fmtDateShort(r.lt.start) : "—"}</td>
      <td className={cn(n, "tabular-nums")}>{r.lt.days ?? "—"}</td>
      <td className={n}><Pct v={r.ltR?.ret} loading={loading} /></td>
      <td className={n}><Pct v={r.ltR?.net} loading={loading} /></td>
      <td className={cn(n, "border-l border-border/50")}><Level v={r.st.trend} /></td>
      <td className={n}><Level v={r.st.relative} /></td>
      <td className={c}><SignalBadge value={badge(r.st.signal)} /></td>
      <td className={cn(c, "tabular-nums whitespace-nowrap")}>{r.st.start ? fmtDateShort(r.st.start) : "—"}</td>
      <td className={cn(n, "tabular-nums")}>{r.st.days ?? "—"}</td>
      <td className={n}><Pct v={r.stR?.ret} loading={loading} /></td>
      <td className={n}><Pct v={r.stR?.net} loading={loading} /></td>
    </tr>
  );
}

export function DualTrendTable({ section }: { section: DualTrendSection }) {
  const { data, isLoading, error } = useDualTrendUniverse(section.universe);
  const returns = useDualTrendReturns(data);
  const isList = section.universe.kind === "lists";
  const groupLabel = isList ? "Category" : "Sector";
  const subLabel = isList ? "Group" : "Sub-Industry";
  const [q, setQ] = useState("");
  const [group, setGroup] = useState("all");
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "symbol", dir: "asc" });

  const groups = useMemo(() => [...new Set((data?.rows ?? []).map((r) => r.group).filter(Boolean))].sort(), [data]);

  const rows = useMemo<View[]>(() => {
    const term = q.toLowerCase();
    const list: View[] = (data?.rows ?? [])
      .filter((r) =>
        (group === "all" || r.group === group) &&
        (r.symbol.toLowerCase().includes(term) || r.name.toLowerCase().includes(term) || r.subGroup.toLowerCase().includes(term)))
      .map((r) => ({ ...r, ltR: returns.get(r.symbol, r.lt.start), stR: returns.get(r.symbol, r.st.start) }));
    const { key, dir } = sort;
    return list.sort((a, b) => {
      const av = sortValue(a, key);
      const bv = sortValue(b, key);
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      const cmp = typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv));
      // Ties (for example the same signal) keep a predictable order: by symbol.
      if (cmp === 0) return a.symbol.localeCompare(b.symbol);
      return dir === "asc" ? cmp : -cmp;
    });
  }, [data, q, group, sort, returns]);

  const bullLT = rows.filter((r) => r.lt.signal === "Bullish").length;
  const bullST = rows.filter((r) => r.st.signal === "Bullish").length;

  const th = (label: string, key: SortKey, align: "left" | "center" = "left", extra = "") => (
    <th
      className={cn("px-1.5 py-1 font-medium cursor-pointer select-none whitespace-nowrap", align === "center" ? "text-center" : "text-left", extra)}
      onClick={() => setSort((s) => ({ key, dir: s.key === key && s.dir === "asc" ? "desc" : "asc" }))}
    >
      {label}{sort.key === key ? (sort.dir === "asc" ? " ▲" : " ▼") : ""}
    </th>
  );

  return (
    <div className="hud-panel">
      <div className="px-3 py-2 border-b border-border flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-surface-foreground">
          {isList ? "Members" : "Constituents"} · {rows.length}
          {data?.asOf && <span className="ml-2 font-normal text-muted-foreground">as of {fmtDateShort(data.asOf)}</span>}
          {rows.length > 0 && (
            <span className="ml-2 font-normal text-muted-foreground">
              LT bullish {Math.round((bullLT / rows.length) * 100)}% · ST bullish {Math.round((bullST / rows.length) * 100)}%
            </span>
          )}
          {returns.loading && <span className="ml-2 font-normal text-muted-foreground">· loading returns…</span>}
          {!returns.loading && returns.asOf && (
            <span className="ml-2 font-normal text-muted-foreground">· returns as of {fmtDateShort(returns.asOf)}</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {groups.length > 1 && (
            <select
              value={group}
              onChange={(e) => setGroup(e.target.value)}
              aria-label={`Filter by ${groupLabel.toLowerCase()}`}
              className="h-7 rounded-sm border border-input bg-background px-2 text-xs"
            >
              <option value="all">All {isList ? "categories" : "sectors"}</option>
              {groups.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          )}
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter symbol, name, industry…" className="h-7 pl-7 w-52 text-xs" />
          </div>
          <Button variant="outline" size="sm" className="h-7 text-[10px] uppercase tracking-wider" onClick={() => exportCsv(rows, section.csvName, groupLabel, subLabel)}>
            <Download className="h-3 w-3 mr-1" /> CSV
          </Button>
        </div>
      </div>

      {isLoading && (
        <div className="p-3 space-y-2">
          {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-5 w-full" />)}
        </div>
      )}
      {error && <div className="p-4 text-xs text-destructive">Failed to load: {(error as Error).message}</div>}

      {!isLoading && !error && (
        <div className="overflow-x-auto max-h-[70vh]">
          <table className="w-full text-xs min-w-[1240px]">
            <thead className="text-[9px] uppercase tracking-wider text-muted-foreground sticky top-0 bg-card z-10">
              <tr className="border-b border-border">
                {th("Symbol", "symbol")}
                {th("Name", "name")}
                {th(groupLabel, "group")}
                {th(subLabel, "subGroup")}
                {th("LT Trend", "ltTrend", "center")}
                {th("LT Relative", "ltRelative", "center")}
                {th("LT Signal", "ltSignal", "center")}
                {th("LT Signal Date", "ltStart", "center")}
                {th("LT Days", "ltDays", "center")}
                {th("LT Return", "ltRet", "center")}
                {th("LT Net", "ltNet", "center")}
                {th("ST Trend", "stTrend", "center", "border-l border-border/50")}
                {th("ST Relative", "stRelative", "center")}
                {th("ST Signal", "stSignal", "center")}
                {th("ST Signal Date", "stStart", "center")}
                {th("ST Days", "stDays", "center")}
                {th("ST Return", "stRet", "center")}
                {th("ST Net", "stNet", "center")}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => <Row key={`${r.group}|${r.symbol}`} r={r} loading={returns.loading} />)}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
