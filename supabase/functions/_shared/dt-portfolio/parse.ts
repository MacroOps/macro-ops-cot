/**
 * DT Portfolio data layer: parses Dean's two tabs in the TCTM workbook.
 *
 * - "DT Portfolio": daily portfolio value, S&P 500 Total Return Index and cash %.
 * - "DT Transactions": holdings at 12/31/2025 (top block), then the YTD transactions.
 * - "Holdings": Dean's current positions with their weights and LT/ST status.
 *
 * Pure functions only (no fetch, no DOM). Missing values are returned as `null`;
 * the UI shows them as `NA` until the real source (e.g. prices) is wired in.
 */

/** Placeholder shown wherever the data is not available yet. */
export const NA = "N/A";

export const DT_SHEET_ID = "14fsrfe_0YRyhVSL9axk7fhQP6kx81zqLRVXK8mS-QNA";
export const DT_GID_PORTFOLIO = "1195214179";
export const DT_GID_TRANSACTIONS = "1255071694";
export const DT_GID_HOLDINGS = "454404849";

/** RFC 4180-style CSV parser that handles quoted cells, "" escapes and CRLF. */
export function parseCsv(text: string): string[][] {
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell.trim());
    rows.push(row);
  }
  return rows;
}

/** "$-9,995.34" -> -9995.34, "1,649.73" -> 1649.73, "" or "N/A" -> null. */
export function parseNumber(raw: string | undefined): number | null {
  const s = (raw ?? "").replace(/[$,%\s]/g, "");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** M/D/YYYY or M/D/YY -> ISO; two-digit years mean 2000–2099. Invalid dates -> null. */
export function parseSheetDate(raw: string | undefined): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})$/.exec((raw ?? "").trim());
  if (!m) return null;
  const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  const month = Number(m[1]);
  const day = Number(m[2]);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${String(year).padStart(4, "0")}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
}

// ---------------------------------------------------------------------------
// DT Portfolio tab
// ---------------------------------------------------------------------------

export type DtDay = {
  /** ISO date, YYYY-MM-DD. */
  date: string;
  /** Portfolio value in dollars. */
  value: number | null;
  /** S&P 500 Total Return Index level. */
  spxTr: number | null;
  /** Cash as a percent of the portfolio (e.g. 17.88 = 17.88%). */
  cashPct: number | null;
};

export function parseDtPortfolioSeries(csv: string): DtDay[] {
  const days: DtDay[] = [];
  for (const r of parseCsv(csv)) {
    const date = parseSheetDate(r[0]);
    if (!date) continue; // header and any non-date rows
    days.push({
      date,
      value: parseNumber(r[1]),
      spxTr: parseNumber(r[2]),
      cashPct: parseNumber(r[3]),
    });
  }
  return days;
}

// ---------------------------------------------------------------------------
// DT Transactions tab
// ---------------------------------------------------------------------------

export type DtAction = "Purchase" | "Sale" | "Purchase (Reinvested)";

const TXN_ACTIONS: readonly string[] = ["Purchase", "Sale", "Purchase (Reinvested)"];
const OPENING_ACTION = "Holding (Beginning Balance)";
const CASH_SYMBOL = "Bank Sweep";

export type DtOpeningPosition = {
  symbol: string;
  description: string;
  category: string;
  sector: string;
  /** Shares held at the opening date. */
  qty: number;
  /** Closing price on the opening date. */
  price: number | null;
  /** Market value on the opening date, in dollars. */
  marketValue: number | null;
  costBasis: number | null;
  avgCost: number | null;
};

export type DtTransaction = {
  date: string;
  action: DtAction;
  symbol: string;
  description: string;
  category: string;
  sector: string;
  /** Signed shares: buys and reinvestments are positive, sales negative. */
  qty: number;
  /** Shares held after this transaction, as the sheet reports it. */
  qtyHeld: number | null;
  price: number | null;
  /** Cash amount in the sheet's sign: buys negative, sales positive. */
  amount: number | null;
  costBasis: number | null;
  avgCost: number | null;
  realizedUsd: number | null;
  realizedPct: number | null;
  /** Trade size as a percent of the account, from the sheet's "% of Acct" column. Absent in responses from functions deployed before this column was read. */
  pctOfAcct?: number | null;
};

export type DtBook = {
  openingDate: string;
  opening: DtOpeningPosition[];
  /** Cash on the opening date (the "Bank Sweep" row), in dollars. */
  openingCash: number | null;
  /** Transactions in date order. */
  transactions: DtTransaction[];
  /** Rows with a transaction action but no usable date. */
  skipped: number;
};

export function parseDtTransactions(csv: string): DtBook {
  const rows = parseCsv(csv);
  const headerIdx = rows.findIndex((r) => r[0] === "Date" && r[1] === "Action");
  if (headerIdx < 0) throw new Error("DT Transactions: header row not found");
  const header = rows[headerIdx];
  const col = (name: string) => {
    const i = header.indexOf(name);
    if (i < 0) throw new Error(`DT Transactions: missing column "${name}"`);
    return i;
  };
  const C = {
    date: col("Date"),
    action: col("Action"),
    symbol: col("Symbol"),
    description: col("Description"),
    category: col("Category"),
    sector: col("Sector"),
    qtyTxn: col("Quantity (Txn)"),
    qtyHeld: col("Qty Held (Running)"),
    price: col("Transaction Price/Share ($)"),
    amount: col("Amount ($)"),
    costBasis: col("Cost Basis ($)"),
    avgCost: col("Running Avg Purchase Price/Share ($)"),
    realizedUsd: col("Realized Gain/(Loss) ($)"),
    realizedPct: col("Realized Gain/(Loss) (%)"),
  };
  // Optional: an older sheet without this column still parses; the field is then null.
  const pctAcctIdx = header.indexOf("% of Acct");

  let openingDate = "";
  let openingCash: number | null = null;
  const opening: DtOpeningPosition[] = [];
  const transactions: DtTransaction[] = [];
  let skipped = 0;

  for (const r of rows.slice(headerIdx + 1)) {
    const action = r[C.action] ?? "";
    const symbol = r[C.symbol] ?? "";

    if (action === OPENING_ACTION) {
      openingDate ||= parseSheetDate(r[C.date]) ?? "";
      if (symbol === CASH_SYMBOL) {
        openingCash = parseNumber(r[C.amount]);
        continue;
      }
      opening.push({
        symbol,
        description: r[C.description] ?? "",
        category: r[C.category] ?? "",
        sector: r[C.sector] ?? "",
        qty: parseNumber(r[C.qtyHeld]) ?? 0,
        price: parseNumber(r[C.price]),
        marketValue: parseNumber(r[C.amount]),
        costBasis: parseNumber(r[C.costBasis]),
        avgCost: parseNumber(r[C.avgCost]),
      });
      continue;
    }

    if (TXN_ACTIONS.includes(action)) {
      const date = parseSheetDate(r[C.date]);
      if (!date) {
        skipped++;
        continue;
      }
      transactions.push({
        date,
        action: action as DtAction,
        symbol,
        description: r[C.description] ?? "",
        category: r[C.category] ?? "",
        sector: r[C.sector] ?? "",
        qty: parseNumber(r[C.qtyTxn]) ?? 0,
        qtyHeld: parseNumber(r[C.qtyHeld]),
        price: parseNumber(r[C.price]),
        amount: parseNumber(r[C.amount]),
        costBasis: parseNumber(r[C.costBasis]),
        avgCost: parseNumber(r[C.avgCost]),
        realizedUsd: parseNumber(r[C.realizedUsd]),
        realizedPct: parseNumber(r[C.realizedPct]),
        pctOfAcct: pctAcctIdx >= 0 ? parseNumber(r[pctAcctIdx]) : null,
      });
    }
    // Anything else (subtotals, totals, the second header row, blank rows) is not data.
  }

  transactions.sort((a, b) => a.date.localeCompare(b.date)); // stable: same-day order kept

  return { openingDate, opening, openingCash, transactions, skipped };
}

// ---------------------------------------------------------------------------
// Holdings tab (current positions, kept by hand)
// ---------------------------------------------------------------------------

export type DtPosition = {
  symbol: string;
  name: string;
  /** Share of the whole portfolio in percent, as written in the sheet (5.1 = 5.10%). Null when not a number. */
  weightPct: number | null;
  sector: string;
  subIndustry: string;
  /** "Bullish", "Bearish", any other text as written, or null when the cell is blank. */
  ltStatus: string | null;
  stStatus: string | null;
};

export type DtHoldingsTab = {
  /** ISO date beside "As of", or directly below when the right cell is empty. */
  asOf: string | null;
  rows: DtPosition[];
};

/** Positions sent to the page. "unavailable" when the tab is empty or could not be read. */
export type DtPositions = DtHoldingsTab & { status: "ok" | "unavailable" };

const AS_OF = /^as of\s*:?\s*(.*)$/i;

/** "12/21/2026", "12/21/26" or "2026-12-21" -> "2026-12-21". Anything else -> null. */
export function parseHoldingsDate(raw: string | undefined): string | null {
  const s = (raw ?? "").trim();
  let y: number, m: number, d: number;
  let x = /^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})$/.exec(s);
  if (x) {
    m = Number(x[1]);
    d = Number(x[2]);
    y = x[3].length === 2 ? 2000 + Number(x[3]) : Number(x[3]);
  } else {
    x = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
    if (!x) return null;
    y = Number(x[1]);
    m = Number(x[2]);
    d = Number(x[3]);
  }
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function parseStatus(raw: string | undefined): string | null {
  const s = (raw ?? "").trim();
  if (!s) return null;
  if (/^bullish$/i.test(s)) return "Bullish";
  if (/^bearish$/i.test(s)) return "Bearish";
  return s;
}

const headerKey = (cell: string | undefined) => (cell ?? "").toLowerCase().replace(/[^a-z]/g, "");

/**
 * Reads the Holdings tab. The header row is the first row with a "Symbol" cell (it need not be
 * row 1) and columns are found by name, in any order. Positions are read from the next row down
 * to the first empty Symbol. "As of" can sit anywhere in the tab, with the date in the cell to
 * its right, or directly below when the right cell is empty. Date metadata never filters a
 * position row. A tab with no Symbol or Weight header has no rows.
 */
export function parseDtHoldingsTab(csv: string): DtHoldingsTab {
  const grid = parseCsv(csv);

  let asOf: string | null = null;
  for (let rowAt = 0; rowAt < grid.length; rowAt++) {
    const r = grid[rowAt];
    for (let i = 0; i < r.length && asOf === null; i++) {
      const m = AS_OF.exec(r[i]);
      if (m) {
        const right = (r[i + 1] ?? "").trim();
        asOf = parseHoldingsDate(m[1] || right || grid[rowAt + 1]?.[i]);
      }
    }
    if (asOf !== null) break;
  }

  const headerAt = grid.findIndex((r) => r.some((c) => headerKey(c) === "symbol"));
  if (headerAt < 0) return { asOf, rows: [] };
  // Keep original column offsets; metadata columns are never position fields.
  const keys = grid[headerAt].map((c) => AS_OF.test(c) ? "" : headerKey(c));
  const col = {
    symbol: keys.indexOf("symbol"),
    name: keys.indexOf("name"),
    weight: keys.indexOf("weight"),
    sector: keys.indexOf("sector"),
    subIndustry: keys.indexOf("subindustry"),
    lt: keys.indexOf("ltstatus"),
    st: keys.indexOf("ststatus"),
  };
  if (col.weight < 0) return { asOf, rows: [] };
  const cell = (r: string[], i: number) => (i < 0 ? "" : (r[i] ?? "").trim());

  const rows: DtPosition[] = [];
  for (const r of grid.slice(headerAt + 1)) {
    const symbol = cell(r, col.symbol);
    if (!symbol) break; // first empty Symbol ends the list
    rows.push({
      symbol,
      name: cell(r, col.name),
      weightPct: parseNumber(cell(r, col.weight)),
      sector: cell(r, col.sector),
      subIndustry: cell(r, col.subIndustry),
      ltStatus: parseStatus(cell(r, col.lt)),
      stStatus: parseStatus(cell(r, col.st)),
    });
  }
  return { asOf, rows };
}
