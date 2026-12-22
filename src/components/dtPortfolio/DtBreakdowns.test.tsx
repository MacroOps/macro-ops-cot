import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { DtTransactionsPanel } from "./DtBreakdowns";
import { parseDtTransactions } from "../../../supabase/functions/_shared/dt-portfolio/parse";

const header = "Date,Action,Symbol,Description,Category,Sector,Quantity (Txn),Qty Held (Running),Transaction Price/Share ($),Amount ($),Cost Basis ($),Running Avg Purchase Price/Share ($),Realized Gain/(Loss) ($),Realized Gain/(Loss) (%)";

describe("Transactions unreadable-date note", () => {
  it("shows the parser's unreadable count even while Transactions is collapsed", () => {
    const book = parseDtTransactions(`${header}\n12/22/26,Sale,XLK\nTBD,Purchase,BUG\n,Sale,SPYM`);
    render(<DtTransactionsPanel transactions={book.transactions} asOf="2026-12-22" skipped={book.skipped} />);
    expect(screen.getByRole("status")).toHaveTextContent("2 rows could not be read");
    expect(screen.getByRole("button", { name: /Transactions/ })).toHaveTextContent("1 · through 12/22/26");
  });

  it("does not warn for blank realized gain, running count or category", () => {
    const book = parseDtTransactions(`${header}\n12/22/26,Sale,XLK,,,, -104,,164.24,17080.09`);
    render(<DtTransactionsPanel transactions={book.transactions} asOf="2026-12-22" skipped={book.skipped} />);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("button", { name: /Transactions/ })).toHaveTextContent("1 · through 12/22/26");
  });

  it("does not show a note when older responses omit the skipped count", () => {
    render(<DtTransactionsPanel transactions={[]} asOf={null} />);
    expect(screen.queryByRole("status")).toBeNull();
  });
});