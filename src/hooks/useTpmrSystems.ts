// Live index/sector "systems" snapshot for the TPMR Market Overview page.
// Source: Macro Ops Signal API (entity_type=index) — risk ST/LT and the
// long-term relative trend model for SPX and the 11 GICS sector indices.
import { useQuery } from "@tanstack/react-query";
import { mopsGet } from "@/lib/mops/client";
import type { MopsSignalRow } from "@/lib/mops/types";
import { SECTOR_NAMES } from "@/hooks/useSectorOverview";
import { signalAll } from "@/lib/mops/paginate";

export type Dir = "BULLISH" | "BEARISH" | "NEUTRAL";

export interface SystemSnapshot {
  level: number; // 0-100
  signal: Dir;
  date: string; // MM/DD/YY or "—"
  days: number;
}

export interface SystemsRow {
  code: string;
  label: string;
  riskST: SystemSnapshot;
  riskLT: SystemSnapshot;
  /**
   * Absolute Trend System for SPX and the S5 sector indices (confirmed against the API):
   * trend_value1 = LT Trend Composite, trend_value2 = ST Trend Composite, both 0-10.
   * State, days and start are shared by both composites.
   */
  trendSystem: SystemSnapshot & { ltComposite: number | null; stComposite: number | null };
  /** Dual Trend System, long-term (trend_rel_lt_*). */
  trend: SystemSnapshot & { tLevel: number; rLevel: number };
  /** Dual Trend System, short-term (trend_rel_st_*). */
  dualST: SystemSnapshot & { tLevel: number; rLevel: number };
}

export interface TpmrSystems {
  asOf: string;
  spx?: SystemsRow;
  sectors: SystemsRow[];
}

export const KEYS = [
  "risk_st_state", "risk_st_score", "risk_st_days", "risk_st_start",
  "risk_lt_state", "risk_lt_score", "risk_lt_days", "risk_lt_start",
  "trend_state", "trend_days", "trend_start", "trend_value1", "trend_value2",
  "trend_rel_lt_state", "trend_rel_lt_days", "trend_rel_lt_start",
  "trend_rel_lt_value1", "trend_rel_lt_value2",
  "trend_rel_st_state", "trend_rel_st_days", "trend_rel_st_start",
  "trend_rel_st_value1", "trend_rel_st_value2",
] as const;

type KeyMaps = Record<(typeof KEYS)[number], Map<string, number>>;

function toMap(rows: MopsSignalRow[]) {
  const m = new Map<string, number>();
  for (const r of rows) {
    const v = typeof r.value === "number" ? r.value : Number(r.value);
    if (!Number.isNaN(v)) m.set(r.entity, v);
  }
  return m;
}

// Upstream encodes signal-start dates as days since the Unix epoch.
function epochDaysToLabel(v: number | undefined): string {
  if (v === undefined || !Number.isFinite(v)) return "—";
  const d = new Date(v * 86_400_000);
  if (Number.isNaN(d.getTime())) return "—";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getUTCMonth() + 1)}/${p(d.getUTCDate())}/${String(d.getUTCFullYear()).slice(2)}`;
}

const dir = (v: number | undefined): Dir =>
  v === undefined || v === 0 ? "NEUTRAL" : v > 0 ? "BULLISH" : "BEARISH";

// risk_*_score arrives on a 0-10 scale; the published tables show 0-100.
const level = (v: number | undefined) => (v === undefined ? 0 : Math.round(v * 10));
// trend_rel_*_value1/value2 are already 0-100: use as-is.
const trendLevel = (v: number | undefined) => (v === undefined ? 0 : v);

export function buildRow(code: string, label: string, m: KeyMaps): SystemsRow {
  return {
    code,
    label,
    riskST: {
      level: level(m.risk_st_score.get(code)),
      signal: dir(m.risk_st_state.get(code)),
      date: epochDaysToLabel(m.risk_st_start.get(code)),
      days: Math.round(m.risk_st_days.get(code) ?? 0),
    },
    riskLT: {
      level: level(m.risk_lt_score.get(code)),
      signal: dir(m.risk_lt_state.get(code)),
      date: epochDaysToLabel(m.risk_lt_start.get(code)),
      days: Math.round(m.risk_lt_days.get(code) ?? 0),
    },
    trendSystem: {
      level: m.trend_value1.get(code) ?? 0,
      ltComposite: m.trend_value1.get(code) ?? null,
      stComposite: m.trend_value2.get(code) ?? null,
      signal: dir(m.trend_state.get(code)),
      date: epochDaysToLabel(m.trend_start.get(code)),
      days: m.trend_days.get(code) ?? 0,
    },
    trend: {
      level: trendLevel(m.trend_rel_lt_value1.get(code)),
      signal: dir(m.trend_rel_lt_state.get(code)),
      date: epochDaysToLabel(m.trend_rel_lt_start.get(code)),
      days: Math.round(m.trend_rel_lt_days.get(code) ?? 0),
      tLevel: trendLevel(m.trend_rel_lt_value1.get(code)),
      rLevel: trendLevel(m.trend_rel_lt_value2.get(code)),
    },
    dualST: {
      level: trendLevel(m.trend_rel_st_value1.get(code)),
      signal: dir(m.trend_rel_st_state.get(code)),
      date: epochDaysToLabel(m.trend_rel_st_start.get(code)),
      days: Math.round(m.trend_rel_st_days.get(code) ?? 0),
      tLevel: trendLevel(m.trend_rel_st_value1.get(code)),
      rLevel: trendLevel(m.trend_rel_st_value2.get(code)),
    },
  };
}

/**
 * Sector display order from Dean's table, grouped as growth, value, commodity, defensive.
 * Codes are S5 GICS sector indices (see SECTOR_NAMES).
 */
export const SECTOR_ORDER = [
  "S5TELS", "S5COND", "S5INFT", // growth
  "S5FINL", "S5INDU",           // value
  "S5ENRS", "S5MATR",           // commodity
  "S5CONS", "S5HLTH", "S5RLST", "S5UTIL", // defensive
];

const sectorRank = (code: string) => {
  const i = SECTOR_ORDER.indexOf(code);
  return i === -1 ? SECTOR_ORDER.length : i;
};

async function fetchTpmrSystems(): Promise<TpmrSystems> {
  const latest = await mopsGet<MopsSignalRow[]>("/v1/signal", { key: "risk_lt_state", entity: "SPX", limit: 1 });
  const date = latest[0]?.date;
  const results = await Promise.all(
    KEYS.map((key) => signalAll({ key, entity_type: "index", date })),
  );
  const asOf = results.flat().find((r) => r?.date)?.date ?? "";
  const maps = {} as KeyMaps;
  KEYS.forEach((k, i) => {
    maps[k] = toMap(results[i]);
  });

  const sectors = Object.entries(SECTOR_NAMES)
    .map(([code, name]) => buildRow(code, name, maps))
    .sort((a, b) => sectorRank(a.code) - sectorRank(b.code));

  const spx = maps.risk_lt_state.has("SPX") ? buildRow("SPX", "S&P 500", maps) : undefined;

  return { asOf, spx, sectors };
}

export const useTpmrSystems = () =>
  useQuery({
    queryKey: ["mops", "tpmr-systems"],
    queryFn: fetchTpmrSystems,
    staleTime: 15 * 60_000,
    gcTime: 60 * 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });
