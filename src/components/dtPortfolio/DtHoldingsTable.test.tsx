import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import type { DtPositions } from "../../../supabase/functions/_shared/dt-portfolio/parse";
import { DtHoldingsTable } from "./DtHoldingsTable";
import { DtSectorTable } from "./DtBreakdowns";

const positions = (over: Partial<DtPositions> = {}): DtPositions => ({
  status: "ok",
  asOf: "2026-12-21",
  rows: [
    { symbol: "XLK", name: "S&P 500 Technology ETF", weightPct: 5.1, sector: "Information Technology", subIndustry: "Technology", ltStatus: "Bearish", stStatus: "Bullish" },
    { symbol: "SPYM", name: "S&P 500 ETF", weightPct: 54.94, sector: "S&P 500", subIndustry: "Core", ltStatus: null, stStatus: null },
  ],
  ...over,
});

describe("DtHoldingsTable", () => {
  it("lists the Holdings positions largest first with status badges, a dash for a blank status, and Cash last", () => {
    render(<DtHoldingsTable positions={positions()} cashPct={37.07} />);
    const rows = screen.getAllByTestId("dt-position-row");
    expect(rows.map((r) => r.firstElementChild?.textContent)).toEqual(["SPYM", "XLK"]);
    expect(rows[0].textContent).toBe("SPYMS&P 500 ETFS&P 50054.94%——");
    expect(within(rows[1]).getByText("BEARISH")).toBeInTheDocument();
    expect(within(rows[1]).getByText("BULLISH")).toBeInTheDocument();
    const cash = screen.getByTestId("dt-cash-row");
    expect(cash.textContent).toBe("Cash——37.07%——");
    expect(cash.previousElementSibling).toBe(rows[1]);
    expect(screen.getByText("As of 12/21/26")).toBeInTheDocument();
    expect(screen.queryByText(/Gain/)).toBeNull();
  });

  it("shows no date when the tab has no As of date", () => {
    render(<DtHoldingsTable positions={positions({ asOf: null })} cashPct={37.07} />);
    expect(screen.queryByText(/As of/)).toBeNull();
  });

  it("says Holdings not available when the tab is empty, unreadable or not sent", () => {
    const { rerender } = render(<DtHoldingsTable positions={{ status: "unavailable", asOf: null, rows: [] }} cashPct={37.07} />);
    expect(screen.getByText("Holdings not available")).toBeInTheDocument();
    expect(screen.queryByTestId("dt-cash-row")).toBeNull();
    rerender(<DtHoldingsTable positions={undefined} cashPct={37.07} />);
    expect(screen.getByText("Holdings not available")).toBeInTheDocument();
  });
});

describe("DtSectorTable", () => {
  it("adds up Holdings weights by sector and keeps the Cash line", () => {
    render(<DtSectorTable positions={positions()} cashPct={37.07} />);
    expect(screen.getAllByTestId("dt-sector-row").map((r) => r.textContent)).toEqual(["S&P 50054.94%", "Information Technology5.10%"]);
    expect(screen.getByTestId("dt-sector-cash").textContent).toBe("Cash37.07%");
  });

  it("says Holdings not available without positions", () => {
    render(<DtSectorTable positions={{ status: "unavailable", asOf: null, rows: [] }} cashPct={37.07} />);
    expect(screen.getByText("Holdings not available")).toBeInTheDocument();
    expect(screen.queryByTestId("dt-sector-cash")).toBeNull();
  });
});
