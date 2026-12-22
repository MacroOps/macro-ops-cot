// DT Portfolio data: one server call (dt-portfolio-read) with the Outseta token.
// The browser never reads the sheet or the price tables directly.
import { useQuery } from "@tanstack/react-query";
import { outsetaEdgePostStatus } from "@/lib/outseta/edge";
import type { DtDay, DtPositions, DtTransaction } from "../../supabase/functions/_shared/dt-portfolio/parse";
import type { DtHolding, DtMismatch } from "../../supabase/functions/_shared/dt-portfolio/holdings";
import type { DtPerformance, DtRealized, DtUnrealized, DtSectorRow } from "../../supabase/functions/_shared/dt-portfolio/metrics";
import type { SpxPrice } from "../../supabase/functions/_shared/dt-portfolio/spx-prices";

/** Phase 3 metrics. Absent until dt-portfolio-read is redeployed with them. */
export type DtMetrics = {
  performance: DtPerformance;
  realized: DtRealized;
  unrealized: DtUnrealized;
  sectors: { rows: DtSectorRow[]; pricedUsd: number };
};

export type DtPortfolioData = {
  series: DtDay[];
  seriesAsOf: string | null;
  /** S&P 500 daily closes from the Foundation Macro API. */
  spxPrices?: SpxPrice[];
  spxPricesStatus?: "ok" | "unavailable";
  metrics?: DtMetrics;
  /** Current positions from the Holdings tab. Absent until dt-portfolio-read is redeployed with them. */
  positions?: DtPositions;
  holdings: DtHolding[];
  mismatches: DtMismatch[];
  opening: { date: string; cash: number | null; total: number | null };
  transactions: DtTransaction[];
  transactionsAsOf: string | null;
  /** Transaction rows with unreadable dates; absent in older responses. */
  transactionsSkipped?: number;
  priceAsOf: string | null;
  /** Held symbols with no price from any source (added after the first deploy). */
  missingPrices?: string[];
  pricesStatus: "ok" | "unavailable";
  sheetFetchedAt: string;
};

export function useDtPortfolio() {
  return useQuery({
    queryKey: ["dt-portfolio"],
    queryFn: () => outsetaEdgePostStatus<DtPortfolioData>("dt-portfolio-read", {}),
    staleTime: 15 * 60_000,
    gcTime: 60 * 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });
}
