import { describe, expect, it } from "vitest";
import type { DtHolding } from "../../../supabase/functions/_shared/dt-portfolio/holdings";
import {
  closesAtCommonDate,
  closesFromYahooChart,
  failedRefreshStamp,
  KEEP_DAYS,
  latestCloses,
  missingPriceSymbols,
  newYorkDay,
  priceAsOf,
  priceHoldings,
  pruneBefore,
  REFRESH_HOURS,
  refreshDue,
  RETRY_MINUTES,
  symbolsToPrice,
  unpricedRefreshDue,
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
  priceSource: null,
});

// Yahoo bar timestamps (seconds). Trading days are Fri 11/27 and Mon 11/30; Sat 11/28 has a null bar.
const epoch = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d) / 1000;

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
    expect(m.get("IBB")).toEqual({ date: "2026-11-30", close: 225.5, source: "api" });
    expect(m.has("XLE")).toBe(false);
    expect(m.get("XLV")).toEqual({ date: "2026-11-26", close: 180, source: "api" });
  });

  it("keeps the source of each close, defaulting to api", () => {
    const m = latestCloses([
      { symbol: "SPYM", as_of: "2026-11-30", close: 86.15, source: "yahoo" },
      { symbol: "IBB", as_of: "2026-11-30", close: 225.5 },
    ]);
    expect(m.get("SPYM")?.source).toBe("yahoo");
    expect(m.get("IBB")?.source).toBe("api");
  });
});

describe("closesFromYahooChart", () => {
  const json = {
    chart: {
      result: [{
        timestamp: [epoch(2026, 11, 27), epoch(2026, 11, 28), epoch(2026, 11, 30)],
        indicators: { quote: [{ close: [84.5, null, 86.15] }] },
      }],
    },
  };

  it("keeps raw closes on or after the start date, tagged yahoo, skipping null bars", () => {
    expect(closesFromYahooChart(json, "spym", "2026-11-10")).toEqual([
      { symbol: "SPYM", as_of: "2026-11-27", close: 84.5, source: "yahoo" },
      { symbol: "SPYM", as_of: "2026-11-30", close: 86.15, source: "yahoo" },
    ]);
  });

  it("drops bars before the start date", () => {
    expect(closesFromYahooChart(json, "SPYM", "2026-11-28")).toEqual([
      { symbol: "SPYM", as_of: "2026-11-30", close: 86.15, source: "yahoo" },
    ]);
  });

  it("returns nothing for an empty or error response", () => {
    expect(closesFromYahooChart(null, "SPYM", "2026-11-10")).toEqual([]);
    expect(closesFromYahooChart({ chart: { result: null } }, "SPYM", "2026-11-10")).toEqual([]);
  });

  it("leaves out today's intraday bar when given the New York date", () => {
    const withToday = {
      chart: {
        result: [{
          timestamp: [epoch(2026, 11, 27), epoch(2026, 11, 30), epoch(2026, 12, 1)],
          indicators: { quote: [{ close: [84.5, 86.15, 86.67] }] },
        }],
      },
    };
    expect(closesFromYahooChart(withToday, "SPYM", "2026-11-10", "2026-12-01").map((r) => r.as_of)).toEqual(["2026-11-27", "2026-11-30"]);
  });
});

describe("newYorkDay", () => {
  it("gives the New York calendar date, which is one day behind UTC in the evening", () => {
    expect(newYorkDay(new Date(Date.UTC(2026, 11, 1, 14, 47)))).toBe("2026-12-01"); // 9:47 AM ET
    expect(newYorkDay(new Date(Date.UTC(2026, 11, 1, 3, 0)))).toBe("2026-11-30"); // 10 PM ET the day before
  });
});

describe("closesAtCommonDate", () => {
  const rows = [
    { symbol: "IBB", as_of: "2026-11-30", close: 225 },
    { symbol: "SPYM", as_of: "2026-11-30", close: 86.15 },
    { symbol: "SPYM", as_of: "2026-12-01", close: 86.67, source: "yahoo" },
    { symbol: "HNGE", as_of: "2026-11-30", close: 108.54, source: "yahoo" },
    { symbol: "HNGE", as_of: "2026-12-01", close: 108.07, source: "yahoo" },
  ];

  it("values every symbol at the newest date they all share, not each one's own latest", () => {
    const m = closesAtCommonDate(["IBB", "SPYM", "HNGE"], rows);
    expect(m.get("IBB")).toEqual({ date: "2026-11-30", close: 225, source: "api" });
    expect(m.get("SPYM")).toEqual({ date: "2026-11-30", close: 86.15, source: "api" });
    expect(m.get("HNGE")).toEqual({ date: "2026-11-30", close: 108.54, source: "yahoo" });
  });

  it("uses the newest shared date once every symbol has a close for it", () => {
    const m = closesAtCommonDate(["SPYM", "HNGE"], rows);
    expect(m.get("SPYM")?.date).toBe("2026-12-01");
    expect(m.get("HNGE")?.date).toBe("2026-12-01");
  });

  it("falls back to each symbol's own latest when no date is shared", () => {
    const m = closesAtCommonDate(["IBB", "SPYM"], [
      { symbol: "IBB", as_of: "2026-11-27", close: 220 },
      { symbol: "SPYM", as_of: "2026-11-30", close: 86.15 },
    ]);
    expect(m.get("IBB")?.date).toBe("2026-11-27");
    expect(m.get("SPYM")?.date).toBe("2026-11-30");
  });
});

describe("missingPriceSymbols", () => {
  it("lists held symbols with no price from any source, once each, sorted", () => {
    const priced = priceHoldings([holding("IBB", 33)], latestCloses([{ symbol: "IBB", as_of: "2026-11-30", close: 225.5 }]));
    expect(missingPriceSymbols([...priced, holding("SPYM", 1876), holding("hnge", 40), holding("SPYM", 1)])).toEqual(["HNGE", "SPYM"]);
  });
});

describe("priceHoldings", () => {
  const closes = latestCloses([{ symbol: "IBB", as_of: "2026-11-30", close: 225.5 }]);
  const out = priceHoldings([holding("IBB", 33), holding("XLE", 165)], closes);

  it("values a holding as qty x latest close", () => {
    expect(out[0]).toMatchObject({ symbol: "IBB", marketPrice: 225.5, marketValue: 7441.5, priceDate: "2026-11-30", priceSource: "api" });
  });

  it("leaves a holding with no saved close as null, so the page shows N/A", () => {
    expect(out[1]).toMatchObject({ symbol: "XLE", marketPrice: null, marketValue: null, priceDate: null, priceSource: null });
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

  it("refreshes after the retry delay when a held symbol has no saved price yet", () => {
    const last = "2026-11-30T14:30:00Z"; // 5.5 h before now
    const later = (min: number) => new Date(now.getTime() + min * 60_000);
    expect(refreshDue(last, now)).toBe(false); // the normal 6 h wait has not passed
    expect(unpricedRefreshDue(last, now)).toBe(true);
    expect(unpricedRefreshDue(now.toISOString(), later(RETRY_MINUTES - 1))).toBe(false);
    expect(unpricedRefreshDue(now.toISOString(), later(RETRY_MINUTES))).toBe(true);
    expect(unpricedRefreshDue(null, now)).toBe(true);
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
