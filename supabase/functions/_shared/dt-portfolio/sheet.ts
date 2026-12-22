// Server-side reader for Dean's "DT Portfolio", "DT Transactions" and "Holdings" tabs (TCTM workbook).
// Runs only in Edge Functions: the browser never reads these tabs directly.
import { DT_GID_HOLDINGS, DT_GID_PORTFOLIO, DT_GID_TRANSACTIONS, DT_SHEET_ID } from "./parse.ts";

const SHEET = Deno.env.get("DT_SHEET_ID") ?? DT_SHEET_ID;
const GID_PORTFOLIO = Deno.env.get("DT_GID_PORTFOLIO") ?? DT_GID_PORTFOLIO;
const GID_TRANSACTIONS = Deno.env.get("DT_GID_TRANSACTIONS") ?? DT_GID_TRANSACTIONS;
const GID_HOLDINGS = Deno.env.get("DT_GID_HOLDINGS") ?? DT_GID_HOLDINGS;

/** The sheet changes at most a few times a day; reuse a download for this long per isolate. */
const CACHE_MS = 2 * 60_000;

/**
 * exportFirst: try the plain cell-for-cell export before gviz. gviz gives every column one type
 * and can drop a lone label or date cell (the Holdings tab's "As of").
 */
async function fetchCsv(gid: string, exportFirst = false): Promise<string> {
  const stamp = Date.now();
  const urls = [
    `https://docs.google.com/spreadsheets/d/${SHEET}/gviz/tq?tqx=out:csv&gid=${gid}&t=${stamp}`,
    `https://docs.google.com/spreadsheets/d/${SHEET}/export?format=csv&gid=${gid}&t=${stamp}`,
  ];
  if (exportFirst) urls.reverse();
  let last = "";
  for (const url of urls) {
    try {
      const r = await fetch(url, { headers: { Accept: "text/csv,text/plain,*/*" } });
      const text = await r.text();
      last = `${r.status} ${text.slice(0, 80)}`;
      if (!r.ok) continue;
      if (/^\s*<(!doctype|html)/i.test(text)) continue; // a login or error page, not a CSV
      if (text.trim().length < 8) continue;
      return text;
    } catch (e) {
      last = String(e);
    }
  }
  throw new Error(`Could not load sheet gid=${gid} (${last})`);
}

/** holdingsCsv is null when the Holdings tab is empty or could not be read; the other tabs still load. */
export type DtSheets = { portfolioCsv: string; transactionsCsv: string; holdingsCsv: string | null; fetchedAt: string };

let cache: { at: number; value: DtSheets } | null = null;

export async function loadDtSheets(): Promise<DtSheets> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.value;
  const [portfolioCsv, transactionsCsv, holdingsCsv] = await Promise.all([
    fetchCsv(GID_PORTFOLIO),
    fetchCsv(GID_TRANSACTIONS),
    fetchCsv(GID_HOLDINGS, true).catch((e) => {
      console.error("dt-portfolio holdings tab", (e as Error)?.message);
      return null;
    }),
  ]);
  const value = { portfolioCsv, transactionsCsv, holdingsCsv, fetchedAt: new Date().toISOString() };
  cache = { at: Date.now(), value };
  return value;
}
