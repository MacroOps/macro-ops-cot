// Server-side reader for Dean's "DT Portfolio" and "DT Transactions" tabs (TCTM workbook).
// Runs only in Edge Functions: the browser never reads these tabs directly.
import { DT_GID_PORTFOLIO, DT_GID_TRANSACTIONS, DT_SHEET_ID } from "./parse.ts";

const SHEET = Deno.env.get("DT_SHEET_ID") ?? DT_SHEET_ID;
const GID_PORTFOLIO = Deno.env.get("DT_GID_PORTFOLIO") ?? DT_GID_PORTFOLIO;
const GID_TRANSACTIONS = Deno.env.get("DT_GID_TRANSACTIONS") ?? DT_GID_TRANSACTIONS;

/** The sheet changes at most a few times a day; reuse a download for this long per isolate. */
const CACHE_MS = 2 * 60_000;

async function fetchCsv(gid: string): Promise<string> {
  const stamp = Date.now();
  const urls = [
    `https://docs.google.com/spreadsheets/d/${SHEET}/gviz/tq?tqx=out:csv&gid=${gid}&t=${stamp}`,
    `https://docs.google.com/spreadsheets/d/${SHEET}/export?format=csv&gid=${gid}&t=${stamp}`,
  ];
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

export type DtSheets = { portfolioCsv: string; transactionsCsv: string; fetchedAt: string };

let cache: { at: number; value: DtSheets } | null = null;

export async function loadDtSheets(): Promise<DtSheets> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.value;
  const [portfolioCsv, transactionsCsv] = await Promise.all([fetchCsv(GID_PORTFOLIO), fetchCsv(GID_TRANSACTIONS)]);
  const value = { portfolioCsv, transactionsCsv, fetchedAt: new Date().toISOString() };
  cache = { at: Date.now(), value };
  return value;
}
