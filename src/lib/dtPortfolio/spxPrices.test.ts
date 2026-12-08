import { describe, expect, it } from "vitest";
import { fetchSpxPrices } from "../../../supabase/functions/_shared/dt-portfolio/spx-prices";

describe("fetchSpxPrices", () => {
  it("requests SPX index closes without a split-adjusted basis and follows pagination", async () => {
    const calls: URL[] = [];
    const fetchFn: typeof fetch = async (input) => {
      const url = new URL(String(input));
      calls.push(url);
      const secondPage = url.searchParams.get("offset") === "2";
      return new Response(JSON.stringify({
        data: secondPage
          ? [{ date: "2026-01-05", close: 6902.04 }]
          : [
              { date: "2026-01-02", close: 6858.48 },
              { date: "2025-12-31", close: 6845.49 },
              { date: "2026-01-03", close: null },
            ],
        next_offset: secondPage ? null : 2,
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    };

    const rows = await fetchSpxPrices({
      baseUrl: "https://api.example.test/",
      apiKey: "test-key",
      start: "2025-12-31",
      end: "2026-01-05",
      fetchFn,
    });

    expect(calls).toHaveLength(2);
    for (const url of calls) {
      expect(url.searchParams.get("entity")).toBe("SPX");
      expect(url.searchParams.get("entity_type")).toBe("index");
      expect(url.searchParams.get("date_start")).toBe("2025-12-31");
      expect(url.searchParams.get("date_end")).toBe("2026-01-05");
      expect(url.searchParams.has("basis")).toBe(false);
    }
    expect(rows).toEqual([
      { date: "2025-12-31", close: 6845.49 },
      { date: "2026-01-02", close: 6858.48 },
      { date: "2026-01-05", close: 6902.04 },
    ]);
  });

  it("fails explicitly when the price feed returns an HTTP error", async () => {
    const fetchFn: typeof fetch = async () => new Response("unavailable", { status: 503 });
    await expect(fetchSpxPrices({
      baseUrl: "https://api.example.test",
      apiKey: "test-key",
      start: "2025-12-31",
      end: "2026-01-05",
      fetchFn,
    })).rejects.toThrow("SPX prices 503");
  });
});
