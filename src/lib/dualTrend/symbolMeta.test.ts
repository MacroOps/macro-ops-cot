import { describe, it, expect } from "vitest";
import {
  apiSubFor, blanksOf, cellText, listCoversIndex, normTicker, parseEnrich, parseSecNames, parseWikiList, planMeta, sectorOfGroup,
  type ApiEntry, type MemberIn, type MetaRow, type WikiEntry,
} from "../../../supabase/functions/_shared/dual-trend/symbol-meta";
import { buildMemberRows, DT_KEYS, type DtKey } from "./build";

const row = (symbol: string, name: string | null, sub: string | null, extra: Partial<MetaRow> = {}): MetaRow =>
  ({ symbol, name, sub_industry: sub, name_source: name ? "fixed list" : null, sub_source: sub ? "fixed list" : null, source_sector: null, ...extra });
const savedOf = (...rows: MetaRow[]) => new Map(rows.map((r) => [r.symbol, r]));
const list = (entries: Record<string, [string, string, string]>) =>
  new Map<string, WikiEntry>(Object.entries(entries).map(([s, [name, sector, sub]]) => [s, { name, sector, sub }]));
const member = (symbol: string, index: MemberIn["index"], sector: string): MemberIn => ({ symbol, index, sector });

const PAGE = `<p>intro</p><table class="wikitable"><tr><th>Other</th></tr><tr><td>x</td></tr></table>
<table class="wikitable sortable" id="constituents"><tbody><tr>
<th><a href="/wiki/Ticker_symbol">Symbol</a>\n</th><th>Security</th><th><a href="/wiki/GICS">GICS</a> Sector</th><th>GICS Sub-Industry\n</th><th>Headquarters Location</th></tr>
<tr><td><a href="https://nyse.com/MMM">MMM</a>\n</td><td><a href="/wiki/3M">3M</a></td><td>Industrials</td><td>Industrial Conglomerates</td><td>Saint Paul</td></tr>
<tr><td>BRK.B</td><td>Berkshire Hathaway</td><td>Financials</td><td>Multi-Sector Holdings</td><td>Omaha</td></tr>
<tr><td>RIG<sup id="cite_ref-1" class="reference"><a href="#cite_note-1">[29]</a></sup></td><td>Transocean Ltd.</td><td>Energy</td><td>Oil &amp; Gas Drilling<sup class="reference"><a href="#n">[29]</a></sup></td><td>Steinhausen</td></tr>
</tbody></table>`;

describe("Wikipedia index list reader", () => {
  it("reads symbol, name, sector and sub-industry from the constituents table", () => {
    const m = parseWikiList(PAGE)!;
    expect(m.size).toBe(3);
    expect(m.get("MMM")).toEqual({ name: "3M", sector: "Industrials", sub: "Industrial Conglomerates" });
  });

  it("strips footnote marks and decodes entities", () => {
    const m = parseWikiList(PAGE)!;
    expect(m.get("RIG")).toEqual({ name: "Transocean Ltd.", sector: "Energy", sub: "Oil & Gas Drilling" });
    expect(cellText("Building Products[5]")).toBe("Building Products");
  });

  it("writes share-class tickers the way our API does", () => {
    expect(parseWikiList(PAGE)!.has("BRK-B")).toBe(true);
    expect(normTicker("mog.a")).toBe("MOG-A");
  });

  it("returns nothing when the expected columns are not there", () => {
    expect(parseWikiList("<table><tr><th>Symbol</th><th>Company</th></tr><tr><td>A</td><td>B</td></tr></table>")).toBeNull();
    expect(parseWikiList("<html>error page</html>")).toBeNull();
  });

  it("trusts a list only when it holds at least 80% of our members", () => {
    const l = list({ A: ["a", "s", "u"], B: ["b", "s", "u"], C: ["c", "s", "u"], D: ["d", "s", "u"] });
    expect(listCoversIndex(l, ["A", "B", "C", "D", "E"])).toBe(true); // 80%
    expect(listCoversIndex(l, ["A", "B", "C", "E", "F"])).toBe(false); // 60%
    expect(listCoversIndex(l, [])).toBe(false);
  });
});

describe("SEC company list", () => {
  it("maps exact tickers to names and ignores malformed entries", () => {
    const m = parseSecNames({ "0": { cik_str: 1, ticker: "CTRI", title: "Centuri Holdings, Inc." }, "1": { ticker: "", title: "x" }, "2": null });
    expect(m.get("CTRI")).toBe("Centuri Holdings, Inc.");
    expect(m.size).toBe(1);
  });
});

describe("sector of a group universe", () => {
  it("names S&P 500 and mid/small sector groups", () => {
    expect(sectorOfGroup("S5INFT")).toBe("Information Technology");
    expect(sectorOfGroup("MID/sector/40")).toBe("Financials");
    expect(sectorOfGroup("SPX")).toBe("");
  });
});

describe("name and sub-industry fill rules", () => {
  const spx = list({
    BE: ["Bloom Energy", "Industrials", "Electrical Components & Equipment"],
    AAPL: ["Apple Inc. (Wikipedia)", "Information Technology", "Something Else"],
    VYLR: ["Vylor", "Consumer Staples", "Agricultural Products & Services"],
  });

  it("fills a blank symbol from the list of its own index", () => {
    const p = planMeta([member("BE", "SPX", "Industrials")], savedOf(row("AAPL", "Apple", "Tech Hardware")), { SPX: spx }, null);
    expect(p.merged.get("BE")).toMatchObject({ name: "Bloom Energy", sub_industry: "Electrical Components & Equipment", name_source: "wikipedia", sub_source: "wikipedia" });
    expect(p.rows.map((r) => r.symbol)).toEqual(["BE"]);
    expect(p.missing).toEqual([]);
  });

  it("never overwrites or clears a saved value, even when the source disagrees", () => {
    const saved = savedOf(row("AAPL", "Apple Inc", "Technology Hardware, Storage & Peripherals"));
    const p = planMeta([member("AAPL", "SPX", "Information Technology")], saved, { SPX: spx }, null);
    expect(p.merged.get("AAPL")).toMatchObject({ name: "Apple Inc", sub_industry: "Technology Hardware, Storage & Peripherals", name_source: "fixed list" });
  });

  it("fills only the blank field of a half-saved symbol", () => {
    const p = planMeta([member("BE", "SPX", "Industrials")], savedOf(row("BE", "Bloom (saved)", null)), { SPX: spx }, null);
    expect(p.merged.get("BE")).toMatchObject({ name: "Bloom (saved)", sub_industry: "Electrical Components & Equipment", name_source: "fixed list", sub_source: "wikipedia" });
  });

  it("does not use another index's list", () => {
    const p = planMeta([member("BE", "MID", "Industrials")], savedOf(), { SPX: spx }, null);
    expect(p.merged.get("BE")).toMatchObject({ name: null, sub_industry: null });
    expect(p.missing).toEqual([{ symbol: "BE", index: "MID", fields: ["name", "sub_industry"] }]);
  });

  it("a symbol the source does not have stays empty and is listed as missing", () => {
    const p = planMeta([member("ZZZZ", "SPX", "Energy")], savedOf(), { SPX: spx }, new Map());
    expect(p.merged.get("ZZZZ")).toMatchObject({ name: null, sub_industry: null });
    expect(p.rows).toEqual([]);
    expect(p.missing).toEqual([{ symbol: "ZZZZ", index: "SPX", fields: ["name", "sub_industry"] }]);
  });

  it("a sector mismatch saves the name, holds back the sub-industry and is flagged", () => {
    const p = planMeta([member("VYLR", "SPX", "Financials")], savedOf(), { SPX: spx }, null);
    expect(p.merged.get("VYLR")).toMatchObject({ name: "Vylor", sub_industry: null, source_sector: "Consumer Staples" });
    expect(p.mismatch).toEqual([{ symbol: "VYLR", index: "SPX", api_sector: "Financials", source_sector: "Consumer Staples" }]);
    expect(p.missing).toEqual([{ symbol: "VYLR", index: "SPX", fields: ["sub_industry"] }]);
  });

  it("flags a mismatch on an already saved symbol without touching its values", () => {
    const p = planMeta([member("AAPL", "SPX", "Communication Services")], savedOf(row("AAPL", "Apple", "Hardware")), { SPX: spx }, null);
    expect(p.merged.get("AAPL")).toMatchObject({ name: "Apple", sub_industry: "Hardware" });
    expect(p.mismatch.map((m) => m.symbol)).toEqual(["AAPL"]);
  });

  it("uses the SEC list for the name only, and only when the index list loaded without the symbol", () => {
    const sec = new Map([["CTRI", "Centuri Holdings, Inc."]]);
    const sml = list({ AAMI: ["Acadian", "Financials", "Asset Management & Custody Banks"] });
    const withList = planMeta([member("CTRI", "SML", "Industrials")], savedOf(), { SML: sml }, sec);
    expect(withList.merged.get("CTRI")).toMatchObject({ name: "Centuri Holdings, Inc.", name_source: "sec", sub_industry: null, sub_source: null });
    expect(withList.missing).toEqual([{ symbol: "CTRI", index: "SML", fields: ["sub_industry"] }]);
    // Wikipedia did not load today: wait for it rather than settle for the SEC name.
    expect(planMeta([member("CTRI", "SML", "Industrials")], savedOf(), {}, sec).merged.get("CTRI")?.name).toBeNull();
    // Wikipedia has the symbol: its name is used, not the SEC one.
    const both = planMeta([member("AAMI", "SML", "Financials")], savedOf(), { SML: sml }, new Map([["AAMI", "ACADIAN ASSET MGMT"]]));
    expect(both.merged.get("AAMI")?.name).toBe("Acadian");
  });

  it("a source failure changes nothing: saved values stay and nothing is written", () => {
    const saved = savedOf(row("AAPL", "Apple", "Hardware"), row("BE", "Bloom", null));
    const p = planMeta([member("AAPL", "SPX", "Information Technology"), member("BE", "SPX", "Industrials")], saved, {}, null);
    expect(p.rows).toEqual([]);
    expect(p.merged.get("AAPL")).toEqual(saved.get("AAPL"));
    expect(p.merged.get("BE")).toEqual(saved.get("BE"));
    expect(p.missing).toEqual([{ symbol: "BE", index: "SPX", fields: ["sub_industry"] }]);
  });

  it("only symbols with a blank field need a lookup", () => {
    const members = [member("AAPL", "SPX", ""), member("BE", "SPX", ""), member("NEW", "MID", "")];
    expect(blanksOf(members, savedOf(row("AAPL", "Apple", "Hardware"), row("BE", "Bloom", null))).map((m) => m.symbol)).toEqual(["BE", "NEW"]);
  });
});

describe("API as the first source for a blank sub-industry", () => {
  const api = (entries: Record<string, [string, string]>) =>
    new Map<string, ApiEntry>(Object.entries(entries).map(([s, [sector, sub]]) => [s, { sector, sub }]));
  const spx = list({
    VYLR: ["Vylor", "Consumer Staples", "Agricultural Products & Services"],
    BE: ["Bloom Energy", "Industrials", "Electrical Components & Equipment"],
  });

  it("reads /v1/enrich records and leaves out a symbol the API has not classified", () => {
    const m = parseEnrich({ data: [
      { entity: "ctri", gics_sector: "Industrials", gics_sub_industry: "Construction & Engineering" },
      { entity: "ADIG", gics_sector: null, gics_sub_industry: null },
    ] });
    expect([...m]).toEqual([["CTRI", { sector: "Industrials", sub: "Construction & Engineering" }]]);
    expect(() => parseEnrich({ error: "x" })).toThrow();
  });

  it("the API fills a blank sub-industry before Wikipedia, and the name still comes from the list", () => {
    const p = planMeta([member("BE", "SPX", "Industrials")], savedOf(), { SPX: spx }, null, api({ BE: ["Industrials", "Heavy Electrical Equipment"] }));
    expect(p.merged.get("BE")).toMatchObject({ name: "Bloom Energy", name_source: "wikipedia", sub_industry: "Heavy Electrical Equipment", sub_source: "api", source_sector: "Industrials" });
    expect(p.missing).toEqual([]);
  });

  it("fills a symbol Wikipedia held back, and clears its sector mismatch", () => {
    const saved = savedOf(row("VYLR", "Vylor", null, { source_sector: "Consumer Staples" }));
    const p = planMeta([member("VYLR", "SPX", "Financials")], saved, { SPX: spx }, null, api({ VYLR: ["Financials", "Asset Management & Custody Banks"] }));
    expect(p.merged.get("VYLR")).toMatchObject({ name: "Vylor", sub_industry: "Asset Management & Custody Banks", sub_source: "api", source_sector: "Financials" });
    expect(p.mismatch).toEqual([]);
    expect(p.missing).toEqual([]);
  });

  it("an API null falls through to Wikipedia", () => {
    const p = planMeta([member("BE", "SPX", "Industrials")], savedOf(), { SPX: spx }, null, api({}));
    expect(p.merged.get("BE")).toMatchObject({ sub_industry: "Electrical Components & Equipment", sub_source: "wikipedia" });
  });

  it("never replaces a saved sub-industry with the API's", () => {
    const saved = savedOf(row("BE", "Bloom Energy", "Electrical Components & Equipment", { sub_source: "wikipedia", source_sector: "Industrials" }));
    const p = planMeta([member("BE", "SPX", "Industrials")], saved, {}, null, api({ BE: ["Industrials", "Heavy Electrical Equipment"] }));
    expect(p.rows).toEqual([]);
    expect(p.merged.get("BE")).toEqual(saved.get("BE"));
  });

  it("an API sub-industry whose sector contradicts the member's sector is held back and flagged", () => {
    const a = api({ NEW: ["Energy", "Oil & Gas Drilling"] });
    expect(apiSubFor(member("NEW", "MID", "Utilities"), a)).toBeNull();
    const p = planMeta([member("NEW", "MID", "Utilities")], savedOf(row("NEW", "New Co", null)), {}, null, a);
    expect(p.merged.get("NEW")?.sub_industry).toBeNull();
    expect(p.mismatch).toEqual([{ symbol: "NEW", index: "MID", api_sector: "Utilities", source_sector: "Energy" }]);
    expect(p.missing).toEqual([{ symbol: "NEW", index: "MID", fields: ["sub_industry"] }]);
  });

  it("an API failure changes nothing and the symbol stays listed as missing", () => {
    const saved = savedOf(row("CTRI", "Centuri Holdings, Inc.", null));
    const p = planMeta([member("CTRI", "SML", "Industrials")], saved, {}, null, null);
    expect(p.rows).toEqual([]);
    expect(p.merged.get("CTRI")).toEqual(saved.get("CTRI"));
    expect(p.missing).toEqual([{ symbol: "CTRI", index: "SML", fields: ["sub_industry"] }]);
  });
});

describe("page rows: saved values first, fixed list second", () => {
  const maps = Object.fromEntries(DT_KEYS.map((k) => [k, new Map<string, number>()])) as Record<DtKey, Map<string, number>>;
  const fixed = { AAPL: ["Apple (list)", "INFT", "Hardware (list)"] as [string, string, string] };

  it("shows the saved name and sub-industry when present", () => {
    const saved = new Map([["BE", { name: "Bloom Energy", subGroup: "Electrical Components & Equipment" }]]);
    const [r] = buildMemberRows(["BE"], maps, new Map(), fixed, saved);
    expect(r).toMatchObject({ name: "Bloom Energy", subGroup: "Electrical Components & Equipment" });
  });

  it("falls back to the fixed list per field, and to empty when neither has it", () => {
    const saved = new Map([["AAPL", { name: null, subGroup: "Saved Sub" }], ["NEW", { name: null, subGroup: null }]]);
    const rows = buildMemberRows(["AAPL", "NEW"], maps, new Map(), fixed, saved);
    expect(rows[0]).toMatchObject({ name: "Apple (list)", subGroup: "Saved Sub" });
    expect(rows[1]).toMatchObject({ name: "", subGroup: "" });
  });
});
