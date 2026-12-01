/** Display helpers for DT Portfolio. Missing values show as "N/A". */

export const NA = "N/A";

export function fmtUsd(n: number | null | undefined, digits = 2): string {
  if (n == null || !Number.isFinite(n)) return NA;
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** Signed percent with 2 decimals, for values already in percent units (12.5 = 12.5%). */
export function fmtPct(n: number | null | undefined, opts: { sign?: boolean } = {}): string {
  if (n == null || !Number.isFinite(n)) return NA;
  const s = opts.sign && n > 0 ? "+" : "";
  return `${s}${n.toFixed(2)}%`;
}

export function fmtNum(n: number | null | undefined, digits = 2): string {
  if (n == null || !Number.isFinite(n)) return NA;
  return n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** "2026-11-20" -> "11/20/2026". Anything else -> N/A. */
export function fmtDate(iso: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "");
  return m ? `${m[2]}/${m[3]}/${m[1]}` : NA;
}

/** "2026-11-20" -> "11/20/26" (two-digit year, used on the DT Portfolio page). Anything else -> N/A. */
export function fmtDateShort(iso: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "");
  return m ? `${m[2]}/${m[3]}/${m[1].slice(2)}` : NA;
}

/** Sign tone for gains and returns: green up, red down, muted when missing or zero. */
export function toneClass(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n) || n === 0) return "text-muted-foreground";
  return n > 0 ? "text-success" : "text-destructive";
}
