import {
  OFFER_STORES,
  TJEK_API_BASE,
  VODSKOV_LAT,
  VODSKOV_LNG,
  VODSKOV_RADIUS_M,
  copenhagenWeekBounds,
  isCurrentCatalog,
  nemligWeekCatalogId,
  parseNemligProduct,
  parseTjekCatalog,
  parseTjekOffer,
  shouldKeepNemligList,
  type NemligProduct,
  type OfferStoreConfig,
  type ParsedCatalog,
  type ParsedOffer,
  type TjekCatalog,
  type TjekOffer,
} from "./madplan-offer-parse";

const FETCH_HEADERS = {
  Accept: "application/json, text/html;q=0.9,*/*;q=0.8",
  "User-Agent":
    "Mozilla/5.0 (compatible; raadtilpenge-madplan/1.0; +https://raadtilpenge.vercel.app)",
};

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: FETCH_HEADERS,
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} for ${url}`);
  }
  return (await response.json()) as T;
}

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: FETCH_HEADERS,
    cache: "no-store",
    signal: AbortSignal.timeout(25_000),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} for ${url}`);
  }
  return response.text();
}

function locationQuery(): string {
  return `r_lat=${VODSKOV_LAT}&r_lng=${VODSKOV_LNG}&r_radius=${VODSKOV_RADIUS_M}`;
}

export async function fetchTjekCatalogs(
  store: OfferStoreConfig,
  now = new Date(),
): Promise<ParsedCatalog[]> {
  if (!store.dealerId) return [];
  const url = `${TJEK_API_BASE}/catalogs?dealer_id=${encodeURIComponent(store.dealerId)}&${locationQuery()}&limit=24`;
  const catalogs = await fetchJson<TjekCatalog[]>(url);
  if (!Array.isArray(catalogs)) return [];
  return catalogs
    .filter((catalog) => isCurrentCatalog(catalog, now))
    .map((catalog) => parseTjekCatalog(catalog, store))
    .filter((catalog): catalog is ParsedCatalog => catalog !== null);
}

export async function fetchTjekOffers(
  store: OfferStoreConfig,
  catalog: ParsedCatalog,
): Promise<ParsedOffer[]> {
  const offers: ParsedOffer[] = [];
  let offset = 0;
  while (offset <= 1000) {
    const url = `${TJEK_API_BASE}/offers?catalog_id=${encodeURIComponent(catalog.catalogId)}&limit=100&offset=${offset}&${locationQuery()}`;
    const page = await fetchJson<TjekOffer[]>(url);
    if (!Array.isArray(page) || page.length === 0) break;
    for (const raw of page) {
      const parsed = parseTjekOffer(raw, store, catalog);
      if (parsed) offers.push(parsed);
    }
    if (page.length < 100) break;
    offset += 100;
  }
  return offers;
}

type NemligBlock = {
  contentType?: string;
  header?: { title?: string } | string | null;
  products?: NemligProduct[];
};

function nemligListTitle(block: NemligBlock): string | null {
  if (!block.header) return null;
  if (typeof block.header === "string") return block.header;
  return block.header.title ?? null;
}

export function extractNgState(html: string): unknown {
  const match = html.match(
    /<script id="ng-state" type="application\/json">([\s\S]*?)<\/script>/,
  );
  if (!match?.[1]) {
    throw new Error("Nemlig tilbud page is missing ng-state JSON");
  }
  return JSON.parse(match[1]) as unknown;
}

export async function fetchNemligCatalogAndOffers(now = new Date()): Promise<{
  catalog: ParsedCatalog;
  offers: ParsedOffer[];
}> {
  const html = await fetchText("https://www.nemlig.com/tilbud");
  const state = extractNgState(html) as Record<string, unknown>;
  const cms = state["cms-page-data:/tilbud"] as
    | { pageContent?: NemligBlock[] }
    | undefined;
  const blocks = Array.isArray(cms?.pageContent) ? cms.pageContent : [];
  const bounds = copenhagenWeekBounds(now);
  const catalog: ParsedCatalog = {
    store: "Nemlig.com",
    storeId: "nemlig",
    catalogId: nemligWeekCatalogId(now),
    label: `Nemlig tilbud ${nemligWeekCatalogId(now).replace("nemlig-", "")}`,
    validFrom: bounds.validFrom,
    validTo: bounds.validTo,
    offerCount: null,
    sourceUrl: "https://www.nemlig.com/tilbud",
  };

  const seen = new Set<string>();
  const offers: ParsedOffer[] = [];
  for (const block of blocks) {
    if (block.contentType !== "ProductList") continue;
    const listTitle = nemligListTitle(block);
    if (!shouldKeepNemligList(listTitle)) continue;
    for (const product of block.products ?? []) {
      const parsed = parseNemligProduct(product, catalog, listTitle);
      if (!parsed || seen.has(parsed.offerId)) continue;
      seen.add(parsed.offerId);
      offers.push(parsed);
    }
  }
  catalog.offerCount = offers.length;
  return { catalog, offers };
}

export async function fetchStoreCatalogs(
  store: OfferStoreConfig,
  now = new Date(),
): Promise<ParsedCatalog[]> {
  if (store.storeId === "nemlig") {
    const { catalog } = await fetchNemligCatalogAndOffers(now);
    return [catalog];
  }
  return fetchTjekCatalogs(store, now);
}

export { OFFER_STORES };
