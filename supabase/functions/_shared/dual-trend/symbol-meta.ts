// TEMPORARY: names and GICS sub-industries for S&P 500/400/600 members. A blank sub-industry is filled from the
// Macro Ops API (/v1/enrich) first, then from public lists; names come from public lists until the API carries them. Pure rules only (unit-tested); fetching is in the job.
// Rules: fill blanks only, never overwrite or clear a saved value, never guess (same-index list or exact
// ticker only), hold back a sub-industry whose source sector contradicts the API's sector.
export type IndexCode = "SPX" | "MID" | "SML";

export interface WikiEntry { name: string; sector: string; sub: string }
/** One /v1/enrich record: full GICS sector name and sub-industry. */
export interface ApiEntry { sector: string; sub: string }
export interface MetaRow {
  symbol: string;
  name: string | null;
  sub_industry: string | null;
  name_source: string | null;
  sub_source: string | null;
  source_sector: string | null;
}
export interface MemberIn { symbol: string; index: IndexCode; sector: string }
export interface MissingMeta { symbol: string; index: IndexCode; fields: ("name" | "sub_industry")[] }
export interface SectorMismatch { symbol: string; index: IndexCode; api_sector: string; source_sector: string }

export const WIKI_PAGES: Record<IndexCode, string> = {
  SPX: "List_of_S&P_500_companies",
  MID: "List_of_S&P_400_companies",
  SML: "List_of_S&P_600_companies",
};

export const GICS_SECTORS: Record<string, string> = {
  "10": "Energy", "15": "Materials", "20": "Industrials", "25": "Consumer Discretionary", "30": "Consumer Staples",
  "35": "Health Care", "40": "Financials", "45": "Information Technology", "50": "Communication Services",
  "55": "Utilities", "60": "Real Estate",
  S5ENRS: "Energy", S5MATR: "Materials", S5INDU: "Industrials", S5COND: "Consumer Discretionary", S5CONS: "Consumer Staples",
  S5HLTH: "Health Care", S5FINL: "Financials", S5INFT: "Information Technology", S5TELS: "Communication Services",
  S5UTIL: "Utilities", S5RLST: "Real Estate",
};

/** Sector name for a group universe ("S5INFT", "MID/sector/45"); "" when unknown. */
export const sectorOfGroup = (group: string): string => GICS_SECTORS[group] ?? GICS_SECTORS[group.split("/").pop() ?? ""] ?? "";

const ENTITIES: Record<string, string> = { amp: "&", nbsp: " ", quot: '"', apos: "'", lt: "<", gt: ">", ndash: "–", mdash: "—" };

/** Visible text of an HTML cell: footnote marks, styles and tags removed, entities decoded. */
export function cellText(html: string): string {
  return html
    .replace(/<(sup|style|script)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
    .replace(/\[\d+\]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Tickers as our API writes them: BRK.B -> BRK-B. */
export const normTicker = (s: string) => s.trim().toUpperCase().replace(/[.\/ ]/g, "-");

/**
 * Constituents table of a Wikipedia index list -> symbol -> entry. Returns null when the page has no table
 * with the four expected columns, so a changed page layout is ignored instead of misread.
 */
export function parseWikiList(html: string): Map<string, WikiEntry> | null {
  for (const table of html.match(/<table\b[\s\S]*?<\/table>/gi) ?? []) {
    const rows = table.match(/<tr\b[\s\S]*?<\/tr>/gi) ?? [];
    if (rows.length < 2) continue;
    const head = (rows[0].match(/<th\b[\s\S]*?<\/th>/gi) ?? []).map((c) => cellText(c).toLowerCase());
    const col = { symbol: head.indexOf("symbol"), name: head.indexOf("security"), sector: head.indexOf("gics sector"), sub: head.indexOf("gics sub-industry") };
    if (Object.values(col).some((i) => i < 0)) continue;
    const out = new Map<string, WikiEntry>();
    for (const row of rows.slice(1)) {
      const cells = (row.match(/<t[dh]\b[\s\S]*?<\/t[dh]>/gi) ?? []).map(cellText);
      if (cells.length < head.length) continue;
      const symbol = normTicker(cells[col.symbol]);
      if (!/^[A-Z0-9-]{1,8}$/.test(symbol)) continue;
      out.set(symbol, { name: cells[col.name], sector: cells[col.sector], sub: cells[col.sub] });
    }
    return out;
  }
  return null;
}

/** A list is trusted only when it holds most of the index's members as our API reports them. */
export function listCoversIndex(list: Map<string, WikiEntry>, members: string[], minShare = 0.8): boolean {
  if (!members.length) return false;
  return members.filter((s) => list.has(s)).length / members.length >= minShare;
}

/** SEC company_tickers.json -> exact ticker -> company name. */
export function parseSecNames(json: unknown): Map<string, string> {
  const out = new Map<string, string>();
  for (const v of Object.values((json ?? {}) as Record<string, { ticker?: string; title?: string }>)) {
    const t = typeof v?.ticker === "string" ? v.ticker.trim().toUpperCase() : "";
    const name = typeof v?.title === "string" ? v.title.trim() : "";
    if (t && name && !out.has(t)) out.set(t, name);
  }
  return out;
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const blank = (v: string | null | undefined) => !v || !v.trim();
const emptyRow = (symbol: string): MetaRow => ({ symbol, name: null, sub_industry: null, name_source: null, sub_source: null, source_sector: null });

/** /v1/enrich response -> symbol -> entry. Records without a sub-industry (null classification) are left out. */
export function parseEnrich(json: unknown): Map<string, ApiEntry> {
  const out = new Map<string, ApiEntry>();
  const data = (json as { data?: unknown })?.data;
  if (!Array.isArray(data)) throw new Error("unexpected response");
  for (const r of data as Record<string, unknown>[]) {
    const symbol = typeof r?.entity === "string" ? r.entity.trim().toUpperCase() : "";
    const sub = typeof r?.gics_sub_industry === "string" ? r.gics_sub_industry.trim() : "";
    const sector = typeof r?.gics_sector === "string" ? r.gics_sector.trim() : "";
    if (symbol && sub) out.set(symbol, { sector, sub });
  }
  return out;
}

/** The API's sub-industry for a member, or null when it has none or its sector contradicts the member's sector. */
export function apiSubFor(m: MemberIn, api: Map<string, ApiEntry> | null): string | null {
  const a = api?.get(m.symbol);
  if (!a || blank(a.sub)) return null;
  if (!blank(m.sector) && !blank(a.sector) && !same(m.sector, a.sector)) return null;
  return a.sub;
}

/** Members that still need a lookup: no saved name or no saved sub-industry. */
export const blanksOf = (members: MemberIn[], saved: Map<string, MetaRow>) =>
  members.filter((m) => blank(saved.get(m.symbol)?.name) || blank(saved.get(m.symbol)?.sub_industry));

export interface MetaPlan {
  /** Rows to write: only symbols where something was filled or the source sector changed. */
  rows: MetaRow[];
  /** Saved + newly filled values for every member. */
  merged: Map<string, MetaRow>;
  missing: MissingMeta[];
  mismatch: SectorMismatch[];
}

/**
 * Applies today's sources to the saved values. Blanks only: a saved value is never replaced.
 * `api` holds /v1/enrich records when that call succeeded; it is the first source for a blank sub-industry.
 * `wiki[index]` is present only for a list that loaded and passed listCoversIndex today.
 * `sec` is present only when the SEC list loaded; it is used for the name, and only when the index's
 * Wikipedia list loaded and does not have the symbol.
 */
export function planMeta(
  members: MemberIn[],
  saved: Map<string, MetaRow>,
  wiki: Partial<Record<IndexCode, Map<string, WikiEntry>>>,
  sec: Map<string, string> | null,
  api: Map<string, ApiEntry> | null = null,
): MetaPlan {
  const plan: MetaPlan = { rows: [], merged: new Map(), missing: [], mismatch: [] };
  for (const m of members) {
    const cur = saved.get(m.symbol) ?? emptyRow(m.symbol);
    const next: MetaRow = { ...cur };
    if (blank(cur.sub_industry)) {
      const a = api?.get(m.symbol);
      const sub = apiSubFor(m, api);
      if (sub) { next.sub_industry = sub; next.sub_source = "api"; }
      if (a && !blank(a.sector)) next.source_sector = a.sector; // a contradicting API record is flagged below
    }
    const list = wiki[m.index];
    const w = list?.get(m.symbol);
    if (w) {
      // The source sector describes where the sub-industry came from: an API-sourced one keeps the API's.
      if (!blank(w.sector) && next.sub_source !== "api") next.source_sector = w.sector;
      const contradicts = !blank(m.sector) && !blank(w.sector) && !same(m.sector, w.sector);
      if (blank(cur.name) && !blank(w.name)) { next.name = w.name; next.name_source = "wikipedia"; }
      if (blank(next.sub_industry) && !blank(w.sub) && !contradicts) { next.sub_industry = w.sub; next.sub_source = "wikipedia"; }
    } else if (list && sec && blank(cur.name)) {
      const name = sec.get(m.symbol);
      if (!blank(name)) { next.name = name!; next.name_source = "sec"; }
    }
    plan.merged.set(m.symbol, next);
    if ((Object.keys(next) as (keyof MetaRow)[]).some((k) => next[k] !== cur[k])) plan.rows.push(next);
    const fields: MissingMeta["fields"] = [];
    if (blank(next.name)) fields.push("name");
    if (blank(next.sub_industry)) fields.push("sub_industry");
    if (fields.length) plan.missing.push({ symbol: m.symbol, index: m.index, fields });
    if (!blank(m.sector) && !blank(next.source_sector) && !same(m.sector, next.source_sector!)) {
      plan.mismatch.push({ symbol: m.symbol, index: m.index, api_sector: m.sector, source_sector: next.source_sector! });
    }
  }
  const bySymbol = (a: { symbol: string }, b: { symbol: string }) => a.symbol.localeCompare(b.symbol);
  plan.missing.sort(bySymbol);
  plan.mismatch.sort(bySymbol);
  return plan;
}
