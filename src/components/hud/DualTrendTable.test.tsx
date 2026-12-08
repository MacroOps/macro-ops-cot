import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { DualTrendTable } from "./DualTrendTable";
import { DUAL_TREND_SECTIONS } from "@/lib/dualTrend/config";
import type { DualTrendRow } from "@/lib/dualTrend/build";

const AS_OF = "2026-12-07";
const h = (days: number | null, start: string) => ({ trend: 70, relative: 80, signal: "Bullish" as const, days, start });
const rows: DualTrendRow[] = [
  { symbol: "AAA", name: "Alpha", group: "Energy", subGroup: "Oil", lt: h(40, "2026-10-08"), st: h(12, "2026-11-19") },
  { symbol: "BBB", name: "Beta", group: "Energy", subGroup: "Oil", lt: h(40, "2026-10-08"), st: h(null, "") },
  { symbol: "CCC", name: "Gamma", group: "Energy", subGroup: "Oil", lt: h(40, "2026-10-08"), st: h(0, AS_OF) },
];
const saved: Record<string, number> = { "AAA|2026-11-19": 3.2, "CCC|2026-12-07": 0 };

vi.mock("@/hooks/useDualTrendUniverse", () => ({
  useDualTrendUniverse: () => ({ data: { asOf: AS_OF, rows }, isLoading: false, error: null }),
  useDualTrendReturns: () => ({
    get: (symbol: string, start: string) => {
      const v = saved[`${symbol}|${start}`];
      return v === undefined ? undefined : { ret: v, net: v, asOf: AS_OF };
    },
    loading: false,
    tick: 0,
    asOf: AS_OF,
  }),
}));

const cells = (symbol: string) =>
  within(screen.getByText(symbol).closest("tr") as HTMLElement).getAllByRole("cell").map((c) => c.textContent);
const order = () => screen.getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell")[0].textContent);

describe("Dual Trend table: a signal dated on the close", () => {
  it("shows 0 days and 0.0% returns; a dash only where the value is missing", () => {
    render(<DualTrendTable section={DUAL_TREND_SECTIONS.sp500} />);
    // ST columns are the last four: signal date, days, return, net.
    expect(cells("CCC").slice(-3)).toEqual(["0", "0.0%", "0.0%"]);
    expect(cells("BBB").slice(-4)).toEqual(["—", "—", "—", "—"]);
    expect(cells("AAA").slice(-3)).toEqual(["12", "+3.2%", "+3.2%"]);
  });

  it("sorts 0 first ascending and keeps missing values last in both directions", () => {
    render(<DualTrendTable section={DUAL_TREND_SECTIONS.sp500} />);
    fireEvent.click(screen.getByText("ST Days"));
    expect(order()).toEqual(["CCC", "AAA", "BBB"]);
    fireEvent.click(screen.getByText(/^ST Days/));
    expect(order()).toEqual(["AAA", "CCC", "BBB"]);
    fireEvent.click(screen.getByText("ST Return"));
    expect(order()).toEqual(["CCC", "AAA", "BBB"]);
  });

  it("keeps the 0-day row when filtering by text", () => {
    render(<DualTrendTable section={DUAL_TREND_SECTIONS.sp500} />);
    fireEvent.change(screen.getByPlaceholderText("Filter symbol, name, industry…"), { target: { value: "gamma" } });
    expect(order()).toEqual(["CCC"]);
    expect(cells("CCC").slice(-3)).toEqual(["0", "0.0%", "0.0%"]);
  });
});
