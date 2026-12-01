/**
 * Rebuilds the current holdings from the 12/31/2025 block plus every transaction,
 * and checks each step against the sheet's own "Qty Held (Running)" column.
 *
 * The sheet has no current prices. Holdings come back with marketPrice / marketValue
 * `null` (shown as NA); valuation.ts fills them from the saved closes.
 */
import { type DtBook, NA } from "./parse.ts";

/**
 * The sheet shows running quantities to 2 decimals and some fractional reinvestments
 * are a little off (SPYM drifts by ~0.007 shares from 3/17/2026). Anything under one
 * hundredth of a share is treated as equal.
 */
export const QTY_TOLERANCE = 0.01;

export type DtMismatch = {
  date: string;
  symbol: string;
  action: string;
  /** Quantity rebuilt from the opening block and the transactions so far. */
  expectedQty: number;
  /** Quantity the sheet reports on that row. */
  sheetQty: number;
};

export type DtHolding = {
  symbol: string;
  description: string;
  category: string;
  sector: string;
  qty: number;
  avgCost: number | null;
  costBasis: number | null;
  lastTradeDate: string;
  lastTradePrice: number | null;
  /** Latest close we have saved; null (shown as NA) until a price is available. */
  marketPrice: number | null;
  /** qty x marketPrice; null (shown as NA) until a price is available. */
  marketValue: number | null;
  /** ISO date of marketPrice. */
  priceDate: string | null;
};

export type DtRebuild = {
  holdings: DtHolding[];
  mismatches: DtMismatch[];
  /** Opening block + opening cash; should equal the 12/31/2025 portfolio value. */
  openingTotal: number | null;
};

export function rebuildHoldings(book: DtBook): DtRebuild {
  const qty = new Map<string, number>();
  const meta = new Map<string, DtHolding>();

  for (const o of book.opening) {
    qty.set(o.symbol, o.qty);
    meta.set(o.symbol, {
      symbol: o.symbol,
      description: o.description,
      category: o.category,
      sector: o.sector,
      qty: o.qty,
      avgCost: o.avgCost,
      costBasis: o.costBasis,
      lastTradeDate: book.openingDate,
      lastTradePrice: o.price,
      marketPrice: null,
      marketValue: null,
      priceDate: null,
    });
  }

  const mismatches: DtMismatch[] = [];

  for (const t of book.transactions) {
    const expectedQty = (qty.get(t.symbol) ?? 0) + t.qty;
    qty.set(t.symbol, expectedQty);

    if (t.qtyHeld !== null && Math.abs(expectedQty - t.qtyHeld) > QTY_TOLERANCE) {
      mismatches.push({
        date: t.date,
        symbol: t.symbol,
        action: t.action,
        expectedQty,
        sheetQty: t.qtyHeld,
      });
    }

    const prev = meta.get(t.symbol);
    meta.set(t.symbol, {
      symbol: t.symbol,
      description: t.description || prev?.description || "",
      category: t.category || prev?.category || "",
      sector: t.sector || prev?.sector || "",
      qty: expectedQty,
      // Keep the last known cost figures; sold-out rows leave them blank.
      avgCost: t.avgCost ?? prev?.avgCost ?? null,
      costBasis: t.costBasis ?? prev?.costBasis ?? null,
      lastTradeDate: t.date,
      lastTradePrice: t.price ?? prev?.lastTradePrice ?? null,
      marketPrice: null,
      marketValue: null,
      priceDate: null,
    });
  }

  const holdings = [...meta.values()]
    .map((h) => ({ ...h, qty: qty.get(h.symbol) ?? 0 }))
    .filter((h) => Math.abs(h.qty) > QTY_TOLERANCE);

  const openingTotal =
    book.openingCash === null || book.opening.some((o) => o.marketValue === null)
      ? null
      : book.opening.reduce((sum, o) => sum + (o.marketValue ?? 0), 0) + book.openingCash;

  return { holdings, mismatches, openingTotal };
}

/** Cash in dollars after each transaction date, from the opening cash and the sheet's amounts. */
export function cashPath(book: DtBook): Array<{ date: string; cash: number }> {
  if (book.openingCash === null) return [];
  let cash = book.openingCash;
  const out: Array<{ date: string; cash: number }> = [];
  for (const t of book.transactions) {
    cash += t.amount ?? 0; // buys are negative in the sheet, sales positive
    out.push({ date: t.date, cash });
  }
  return out;
}

/** Shows a value or the NA placeholder. */
export function orNA<T>(value: T | null | undefined, format: (v: T) => string): string {
  return value === null || value === undefined ? NA : format(value);
}