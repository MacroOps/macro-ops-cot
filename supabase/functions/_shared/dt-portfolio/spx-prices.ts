// S&P 500 daily closes from the Foundation Macro API. SPX is an index entity;
// unlike stock closes, its price request must omit basis=split_adjusted.
export type SpxPrice = { date: string; close: number };

type PricesPage = {
  data?: Array<{ date?: string; close?: unknown }>;
  next_offset?: number | null;
};

type FetchSpxPricesOptions = {
  baseUrl: string;
  apiKey: string;
  start: string;
  end: string;
  fetchFn?: typeof fetch;
};

export async function fetchSpxPrices({
  baseUrl,
  apiKey,
  start,
  end,
  fetchFn = fetch,
}: FetchSpxPricesOptions): Promise<SpxPrice[]> {
  if (!baseUrl || !apiKey) throw new Error("Foundation Macro API is not configured");

  const out: SpxPrice[] = [];
  let offset = 0;
  for (;;) {
    const url = new URL(`${baseUrl.replace(/\/+$/, "")}/v1/prices`);
    url.searchParams.set("entity", "SPX");
    url.searchParams.set("entity_type", "index");
    url.searchParams.set("date_start", start);
    url.searchParams.set("date_end", end);
    url.searchParams.set("limit", "1000");
    url.searchParams.set("offset", String(offset));

    const response = await fetchFn(url, {
      headers: { "X-API-Key": apiKey, Accept: "application/json" },
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`SPX prices ${response.status}`);
    }
    const page = await response.json() as PricesPage;
    for (const row of page.data ?? []) {
      const close = Number(row.close);
      if (row.date && Number.isFinite(close) && close > 0) {
        out.push({ date: String(row.date).slice(0, 10), close });
      }
    }
    if (page.next_offset == null) break;
    offset = page.next_offset;
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
