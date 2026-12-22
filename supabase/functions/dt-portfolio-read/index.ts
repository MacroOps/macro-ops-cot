// DT Portfolio reader: Turning Point, Collective or Team Plan only.
// Reads Dean's "DT Portfolio", "DT Transactions" and "Holdings" tabs on the server (the browser
// never sees the sheet). The page's positions and sector mix come from the Holdings tab. The
// transaction-based holdings are still rebuilt and valued with the closes saved in
// dt_portfolio_prices (service-role only) for the unrealized return.
// When saved prices are older than 6 hours it refreshes them in the background.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { claimsFromOutsetaJwt, isCollectivePlanUid, isStaffPlanUid, isTurningPointPlanUid } from "../_shared/outseta-jwt.ts";
import { type DtPositions, parseDtHoldingsTab, parseDtPortfolioSeries, parseDtTransactions } from "../_shared/dt-portfolio/parse.ts";
import { rebuildHoldings } from "../_shared/dt-portfolio/holdings.ts";
import {
  performance as dtPerformance,
  realizedPnl,
  sectorComposition,
  unrealizedPnl,
} from "../_shared/dt-portfolio/metrics.ts";
import { loadDtSheets } from "../_shared/dt-portfolio/sheet.ts";
import { refreshPricesIfDue } from "../_shared/dt-portfolio/prices.ts";
import { fetchSpxPrices, type SpxPrice } from "../_shared/dt-portfolio/spx-prices.ts";
import {
  closesAtCommonDate,
  KEEP_DAYS,
  missingPriceSymbols,
  priceAsOf,
  priceHoldings,
  type SavedClose,
  symbolsToPrice,
  windowStart,
} from "../_shared/dt-portfolio/valuation.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const { planUid } = await claimsFromOutsetaJwt(req);
    if (!isTurningPointPlanUid(planUid) && !isCollectivePlanUid(planUid) && !isStaffPlanUid(planUid)) {
      return json({ error: "Turning Point or Collective membership required" }, 403);
    }
  } catch {
    return json({ error: "Sign in required" }, 401);
  }

  let sheets;
  try {
    sheets = await loadDtSheets();
  } catch (e) {
    console.error("dt-portfolio-read sheet", (e as Error)?.message);
    return json({ error: "Could not load the portfolio sheet" }, 502);
  }

  let series, book, rebuilt;
  try {
    series = parseDtPortfolioSeries(sheets.portfolioCsv);
    book = parseDtTransactions(sheets.transactionsCsv);
    rebuilt = rebuildHoldings(book);
  } catch (e) {
    console.error("dt-portfolio-read parse", (e as Error)?.message);
    return json({ error: "The portfolio sheet has an unexpected format" }, 502);
  }

  // Current positions from the Holdings tab. An empty or unreadable tab never fails the page.
  let positions: DtPositions = { status: "unavailable", asOf: null, rows: [] };
  if (sheets.holdingsCsv) {
    try {
      const tab = parseDtHoldingsTab(sheets.holdingsCsv);
      if (tab.rows.length) positions = { status: "ok", ...tab };
    } catch (e) {
      console.error("dt-portfolio-read holdings tab", (e as Error)?.message);
    }
  }

  // Match the chart to the sheet's date range. Do not pass basis=split_adjusted:
  // the Foundation Macro API materializes SPX index closes only without it.
  let spxPrices: SpxPrice[] = [];
  let spxPricesStatus: "ok" | "unavailable" = "unavailable";
  const spxStart = series[0]?.date;
  const spxEnd = series.at(-1)?.date;
  if (spxStart && spxEnd) {
    try {
      spxPrices = await fetchSpxPrices({
        baseUrl: Deno.env.get("MACRO_OPS_API_URL") ?? "",
        apiKey: Deno.env.get("MACRO_OPS_API_KEY") ?? "",
        start: spxStart,
        end: spxEnd,
      });
      if (spxPrices.length) spxPricesStatus = "ok";
    } catch (e) {
      console.error("dt-portfolio-read SPX prices", (e as Error)?.message);
    }
  }

  const now = new Date();
  const symbols = symbolsToPrice(rebuilt.holdings);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // Saved closes. If the table is missing or unreadable, values stay null (N/A).
  let pricesStatus: "ok" | "unavailable" = "ok";
  let saved: SavedClose[] = [];
  if (symbols.length) {
    const { data, error } = await sb
      .from("dt_portfolio_prices")
      .select("symbol,as_of,close,source")
      .in("symbol", symbols)
      .gte("as_of", windowStart(now, KEEP_DAYS))
      .order("as_of", { ascending: false })
      .range(0, 999);
    if (error) {
      console.error("dt-portfolio-read prices", error.message);
      pricesStatus = "unavailable";
    } else {
      saved = (data ?? []) as SavedClose[];
    }
  }

  const holdings = priceHoldings(rebuilt.holdings, closesAtCommonDate(symbols, saved));

  if (pricesStatus === "ok" && symbols.length) {
    // Runs after the response is sent; EdgeRuntime is provided by the Supabase runtime.
    const savedSymbols = new Set(saved.map((c) => c.symbol.toUpperCase()));
    const hasUnpriced = symbols.some((s) => !savedSymbols.has(s.toUpperCase()));
    const refresh = refreshPricesIfDue(sb, symbols, now, hasUnpriced)
      .then((r: string) => console.log("[dt-portfolio] prices:", r))
      .catch((e: unknown) => console.error("[dt-portfolio] prices failed", String(e)));
    (globalThis as unknown as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime?.waitUntil(refresh);
  }

  return json({
    // Daily value, S&P 500 TR and cash % (cashPct null = N/A).
    series,
    seriesAsOf: series.at(-1)?.date ?? null,
    spxPrices,
    spxPricesStatus,
    // Phase 3 metrics. Performance comes from the sheet series; P&L and sectors use priced
    // holdings only (unpriced ones are listed in unrealized.unpricedSymbols).
    metrics: {
      performance: dtPerformance(series),
      realized: realizedPnl(book.transactions),
      unrealized: unrealizedPnl(holdings),
      sectors: sectorComposition(holdings),
    },
    // Current positions, weights and LT/ST status from the Holdings tab.
    positions,
    // Positions rebuilt from the 12/31/2025 block plus every transaction (not drawn by the page).
    holdings,
    mismatches: rebuilt.mismatches,
    opening: {
      date: book.openingDate,
      cash: book.openingCash,
      total: rebuilt.openingTotal,
    },
    transactions: book.transactions,
    transactionsAsOf: book.transactions.at(-1)?.date ?? null,
    transactionsSkipped: book.skipped,
    priceAsOf: priceAsOf(holdings),
    // Held symbols with no price from any source (their values are N/A and excluded from totals).
    missingPrices: missingPriceSymbols(holdings),
    pricesStatus,
    sheetFetchedAt: sheets.fetchedAt,
  });
});
