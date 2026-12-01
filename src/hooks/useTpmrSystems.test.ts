import { describe, expect, it } from "vitest";
import { buildRow, KEYS, SECTOR_ORDER } from "./useTpmrSystems";
import { SECTOR_NAMES } from "./useSectorOverview";

function maps(values: Partial<Record<(typeof KEYS)[number], number>>) {
  return Object.fromEntries(KEYS.map((key) => [key, new Map(values[key] === undefined ? [] : [["SPX", values[key]]])])) as Record<(typeof KEYS)[number], Map<string, number>>;
}

describe("API Trend System mapping", () => {
  it("maps trend_value1 to the LT composite and trend_value2 to the ST composite, with shared state, days and start", () => {
    const row = buildRow("SPX", "S&P 500", maps({ trend_value1: 4, trend_value2: 0, trend_state: -1, trend_days: 12, trend_start: 20762 }));
    expect(row.trendSystem).toEqual({ level: 4, ltComposite: 4, stComposite: 0, signal: "BEARISH", days: 12, date: "11/05/26" });
  });

  it("keeps absent composites missing rather than inventing zeros", () => {
    const row = buildRow("SPX", "S&P 500", maps({}));
    expect(row.trendSystem.ltComposite).toBeNull();
    expect(row.trendSystem.stComposite).toBeNull();
  });
});

describe("sector display order", () => {
  it("lists every S5 sector once, in Dean's growth, value, commodity, defensive order", () => {
    expect([...SECTOR_ORDER].sort()).toEqual(Object.keys(SECTOR_NAMES).sort());
    expect(SECTOR_ORDER[0]).toBe("S5TELS");
    expect(SECTOR_ORDER[SECTOR_ORDER.length - 1]).toBe("S5UTIL");
  });
});
