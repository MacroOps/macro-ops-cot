/**
 * DT Portfolio data layer: parses Dean's two tabs in the TCTM workbook.
 *
 * - "DT Portfolio": daily portfolio value, S&P 500 Total Return Index and cash %.
 * - "DT Transactions": holdings at 12/31/2025 (top block), then the YTD transactions.
 *
 * Pure functions only (no fetch, no DOM). Missing values are returned as `null`;
 * the UI shows them as `NA` until the real source (e.g. prices) is wired in.
 */

/** Placeholder shown wherever the data is not available yet. */
export const NA = "N/A";

export const DT_SHEET_ID = "14fsrfe_0YRyhVSL9axk7fhQP6kx81zqLRVXK8mS-QNA";
export const DT_GID_PORTFOLIO = "1195214179";
export const DT_GID_TRANSACTIONS = "1255071694";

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

/** "12/31/2025" or "4/1/2026" -> "2025-12-31" / "2026-04-01". Anything else -> null. */
export function parseSheetDate(raw: string | undefined): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec((raw ?? "").trim());
  if (!m) return null;
  return `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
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
