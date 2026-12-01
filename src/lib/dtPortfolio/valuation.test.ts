import { describe, expect, it } from "vitest";
import type { DtHolding } from "../../../supabase/functions/_shared/dt-portfolio/holdings";
import {
  failedRefreshStamp,
  KEEP_DAYS,
  latestCloses,
  priceAsOf,
  priceHoldings,
  pruneBefore,
  REFRESH_HOURS,
  refreshDue,
  RETRY_MINUTES,
  symbolsToPrice,
  windowStart,
} from "../../../supabase/functions/_shared/dt-portfolio/valuation";

const holding = (symbol: string, qty: number): DtHolding => ({
  symbol,
  description: "",
  category: "",
  sector: "",
  qty,
  avgCost: null,
  costBasis: null,
  lastTradeDate: "2026-10-29",
  lastTradePrice: null,
  marketPrice: null,
  marketValue: null,
  priceDate: null,
});

describe("symbolsToPrice", () => {
  it("lists each held symbol once, uppercased and sorted, including a flagged negative one", () => {
    const list = symbolsToPrice([holding("ibb", 33), holding("CRWD", -30), holding("XLE", 165), holding("IBB", 33), holding("GONE", 0)]);
    expect(list).toEqual(["CRWD", "IBB", "XLE"]);
  });
});

describe("latestCloses", () => {
  it("keeps the newest close per symbol and ignores bad closes", () => {
    const m = latestCloses([
      { symbol: "ibb", as_of: "2026-11-27", close: 220 },
      { symbol: "IBB", as_of: "2026-11-30", close: 225.5 },
      { symbol: "XLE", as_of: "2026-11-30", close: 0 },
      { symbol: "XLE", as_of: "2026-11-27", close: Number.NaN },
      { symbol: "XLV", as_of: "2026-11-26", close: 180 },
    ]);
    expect(m.get("IBB")).toEqual({ date: "2026-11-30", close: 225.5 });
    expect(m.has("XLE")).toBe(false);
    expect(m.get("XLV")).toEqual({ date: "2026-11-26", close: 180 });
  });
});

describe("priceHoldings", () => {
  const closes = latestCloses([{ symbol: "IBB", as_of: "2026-11-30", close: 225.5 }]);
  const out = priceHoldings([holding("IBB", 33), holding("XLE", 165)], closes);

  it("values a holding as qty x latest close", () => {
    expect(out[0]).toMatchObject({ symbol: "IBB", marketPrice: 225.5, marketValue: 7441.5, priceDate: "2026-11-30" });
  });

  it("leaves a holding with no saved close as null, so the page shows N/A", () => {
    expect(out[1]).toMatchObject({ symbol: "XLE", marketPrice: null, marketValue: null, priceDate: null });
  });

  it("reports the newest price date, or null when nothing is priced", () => {
    expect(priceAsOf(out)).toBe("2026-11-30");
    expect(priceAsOf([holding("XLE", 1)])).toBeNull();
  });
});

describe("refresh timing", () => {
  const now = new Date("2026-11-30T20:00:00Z");

  it("is due when never refreshed or unreadable", () => {
    expect(refreshDue(null, now)).toBe(true);
    expect(refreshDue("not a date", now)).toBe(true);
  });

  it("is not due inside the refresh window and due after it", () => {
    expect(refreshDue("2026-11-30T14:30:00Z", now)).toBe(false); // 5.5 h
    expect(refreshDue("2026-11-30T14:00:00Z", now)).toBe(true); // exactly 6 h
  });

  it("comes due again after the retry delay once a refresh failed", () => {
    const stamp = failedRefreshStamp(now);
    const later = (min: number) => new Date(now.getTime() + min * 60_000);
    expect(refreshDue(stamp, later(RETRY_MINUTES - 1))).toBe(false);
    expect(refreshDue(stamp, later(RETRY_MINUTES))).toBe(true);
    expect(REFRESH_HOURS).toBe(6);
  });
});

describe("price window", () => {
  const now = new Date("2026-11-30T20:00:00Z");

  it("requests about 20 calendar days and prunes after 45", () => {
    expect(windowStart(now)).toBe("2026-11-10");
    expect(pruneBefore(now)).toBe(windowStart(now, KEEP_DAYS));
    expect(pruneBefore(now)).toBe("2026-10-16");
  });
});
