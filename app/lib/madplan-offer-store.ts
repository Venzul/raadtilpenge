import { ensureSchema, getSql, hasDatabase } from "./db";
import {
  OFFER_STORES,
  fetchNemligCatalogAndOffers,
  fetchTjekCatalogs,
  fetchTjekOffers,
} from "./madplan-offer-sources";
import {
  formatOfferPriceLabel,
  isGroceryOfferName,
  isLongRunningCatalog,
  nemligWeekCatalogId,
  normalizeOfferName,
  type ParsedCatalog,
  type ParsedOffer,
} from "./madplan-offer-parse";
import {
  indexHistoryObservations,
  judgeOfferAgainstHistory,
  type HistoryObservation,
} from "./madplan-offer-history";
import { storeIdsFromLabel } from "../madplan/stores";
import type { OfferHistoryHint, StoreId, VerifiedOffer } from "../madplan/types";

export type LiveOfferCatalog = {
  storeId: StoreId;
  store: string;
  catalogId: string;
  label: string | null;
  validFrom: string | null;
  validTo: string | null;
};

export type StoreOfferValidity = {
  storeId: StoreId;
  store: string;
  validTo: string | null;
  label: string | null;
};

export type LiveOffersPayload = {
  source: "live" | "fallback";
  updatedAt: string | null;
  offersValid: string | null;
  storeValidity: StoreOfferValidity[];
  catalogs: LiveOfferCatalog[];
  offers: VerifiedOffer[];
};

const SNAPSHOT_ID = "current";
const SNAPSHOT_MAX_AGE_MS = 12 * 60 * 60 * 1000;

let memorySnapshot: { payload: LiveOffersPayload; storedAt: number } | null =
  null;

export type StoreRefreshResult = {
  storeId: StoreId;
  store: string;
  ok: boolean;
  skipped: boolean;
  catalogsChecked: number;
  catalogsFetched: number;
  offersInserted: number;
  error?: string;
};

function asIso(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const text = String(value);
  const parsed = Date.parse(text);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : text;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

async function storedCatalogIds(storeId: StoreId): Promise<Set<string>> {
  const db = getSql();
  const rows = await db`
    SELECT catalog_id
    FROM madplan_offer_catalogs
    WHERE store_id = ${storeId}
  `;
  return new Set(
    (rows as Array<{ catalog_id: string }>).map((row) => row.catalog_id),
  );
}

async function insertOffers(offers: ParsedOffer[], fetchedAt: string): Promise<number> {
  const db = getSql();
  let inserted = 0;
  const chunkSize = 20;
  for (let index = 0; index < offers.length; index += chunkSize) {
    const chunk = offers.slice(index, index + chunkSize);
    const results = await Promise.all(
      chunk.map(async (offer) => {
        const rows = await db`
          INSERT INTO madplan_offer_history (
            store, store_id, item_name, normalized_name, brand, size_text,
            quantity_from, quantity_to, unit, unit_price, unit_price_unit,
            offer_price, normal_price, valid_from, valid_to, catalog_id,
            offer_id, source_url, fetched_at, raw_json
          )
          VALUES (
            ${offer.store},
            ${offer.storeId},
            ${offer.itemName},
            ${offer.normalizedName},
            ${offer.brand},
            ${offer.sizeText},
            ${offer.quantityFrom},
            ${offer.quantityTo},
            ${offer.unit},
            ${offer.unitPrice},
            ${offer.unitPriceUnit},
            ${offer.offerPrice},
            ${offer.normalPrice},
            ${offer.validFrom},
            ${offer.validTo},
            ${offer.catalogId},
            ${offer.offerId},
            ${offer.sourceUrl},
            ${fetchedAt},
            ${offer.rawJson}
          )
          ON CONFLICT (catalog_id, offer_id) DO NOTHING
          RETURNING id
        `;
        return rows.length;
      }),
    );
    inserted += results.reduce((sum, count) => sum + count, 0);
  }
  return inserted;
}

async function insertCatalog(catalog: ParsedCatalog, fetchedAt: string): Promise<void> {
  const db = getSql();
  await db`
    INSERT INTO madplan_offer_catalogs (
      store_id, catalog_id, store, label, valid_from, valid_to,
      offer_count, source_url, fetched_at
    )
    VALUES (
      ${catalog.storeId},
      ${catalog.catalogId},
      ${catalog.store},
      ${catalog.label},
      ${catalog.validFrom},
      ${catalog.validTo},
      ${catalog.offerCount},
      ${catalog.sourceUrl},
      ${fetchedAt}
    )
    ON CONFLICT (store_id, catalog_id) DO NOTHING
  `;
}

async function refreshTjekStore(
  store: (typeof OFFER_STORES)[number],
  fetchedAt: string,
  now: Date,
): Promise<StoreRefreshResult> {
  const catalogs = await fetchTjekCatalogs(store, now);
  const known = await storedCatalogIds(store.storeId);
  const fresh = catalogs.filter((catalog) => !known.has(catalog.catalogId));
  let offersInserted = 0;
  for (const catalog of fresh) {
    const offers = await fetchTjekOffers(store, catalog);
    offersInserted += await insertOffers(offers, fetchedAt);
    catalog.offerCount = offers.length;
    await insertCatalog(catalog, fetchedAt);
  }
  return {
    storeId: store.storeId,
    store: store.store,
    ok: true,
    skipped: fresh.length === 0,
    catalogsChecked: catalogs.length,
    catalogsFetched: fresh.length,
    offersInserted,
  };
}

async function refreshNemligStore(
  fetchedAt: string,
  now: Date,
): Promise<StoreRefreshResult> {
  const store = OFFER_STORES.find((entry) => entry.storeId === "nemlig");
  if (!store) {
    throw new Error("Nemlig store config missing");
  }
  const catalogId = nemligWeekCatalogId(now);
  const known = await storedCatalogIds("nemlig");
  if (known.has(catalogId)) {
    return {
      storeId: "nemlig",
      store: store.store,
      ok: true,
      skipped: true,
      catalogsChecked: 1,
      catalogsFetched: 0,
      offersInserted: 0,
    };
  }
  const { catalog, offers } = await fetchNemligCatalogAndOffers(now);
  const offersInserted = await insertOffers(offers, fetchedAt);
  await insertCatalog(catalog, fetchedAt);
  return {
    storeId: "nemlig",
    store: store.store,
    ok: true,
    skipped: false,
    catalogsChecked: 1,
    catalogsFetched: 1,
    offersInserted,
  };
}

export async function refreshMadplanOffers(now = new Date()): Promise<{
  fetchedAt: string;
  stores: StoreRefreshResult[];
}> {
  if (!hasDatabase()) {
    throw new Error("DATABASE_URL is not configured");
  }
  await ensureSchema();
  const fetchedAt = now.toISOString();
  const stores: StoreRefreshResult[] = [];

  for (const store of OFFER_STORES) {
    try {
      if (store.storeId === "nemlig") {
        stores.push(await refreshNemligStore(fetchedAt, now));
      } else {
        stores.push(await refreshTjekStore(store, fetchedAt, now));
      }
    } catch (error) {
      stores.push({
        storeId: store.storeId,
        store: store.store,
        ok: false,
        skipped: false,
        catalogsChecked: 0,
        catalogsFetched: 0,
        offersInserted: 0,
        error: error instanceof Error ? error.message : "Ukendt fejl",
      });
    }
  }

  const payload = await computeCurrentMadplanOffers(now);
  await writeOfferSnapshot(payload);
  memorySnapshot = { payload, storedAt: Date.now() };
  return { fetchedAt, stores };
}

function formatDaDate(isoOrMs: string | number): string {
  const date = typeof isoOrMs === "number" ? new Date(isoOrMs) : new Date(isoOrMs);
  return new Intl.DateTimeFormat("da-DK", {
    timeZone: "Europe/Copenhagen",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function weeklyCatalogs(catalogs: LiveOfferCatalog[]): LiveOfferCatalog[] {
  const weekly = catalogs.filter(
    (catalog) => !isLongRunningCatalog(catalog.validFrom, catalog.validTo),
  );
  return weekly.length > 0 ? weekly : catalogs;
}

export function storeValidityFromCatalogs(
  catalogs: LiveOfferCatalog[],
): StoreOfferValidity[] {
  const byStore = new Map<StoreId, LiveOfferCatalog[]>();
  for (const catalog of weeklyCatalogs(catalogs)) {
    const list = byStore.get(catalog.storeId) ?? [];
    list.push(catalog);
    byStore.set(catalog.storeId, list);
  }
  return [...byStore.entries()].map(([storeId, storeCatalogs]) => {
    const ends = storeCatalogs
      .map((catalog) => catalog.validTo)
      .filter((value): value is string => Boolean(value))
      .map((value) => Date.parse(value))
      .filter((value) => Number.isFinite(value));
    const earliest = ends.length > 0 ? Math.min(...ends) : null;
    return {
      storeId,
      store: storeCatalogs[0]?.store ?? storeId,
      validTo: earliest !== null ? new Date(earliest).toISOString() : null,
      label: earliest !== null ? formatDaDate(earliest) : null,
    };
  });
}

export function formatOffersValid(catalogs: LiveOfferCatalog[]): string | null {
  const ends = weeklyCatalogs(catalogs)
    .map((catalog) => catalog.validTo)
    .filter((value): value is string => Boolean(value))
    .map((value) => Date.parse(value))
    .filter((value) => Number.isFinite(value));
  if (ends.length === 0) return null;
  return formatDaDate(Math.min(...ends));
}

async function readOfferSnapshot(): Promise<LiveOffersPayload | null> {
  if (
    memorySnapshot &&
    Date.now() - memorySnapshot.storedAt < SNAPSHOT_MAX_AGE_MS
  ) {
    return memorySnapshot.payload;
  }
  const db = getSql();
  const rows = await db`
    SELECT payload, updated_at
    FROM madplan_offer_snapshot
    WHERE id = ${SNAPSHOT_ID}
    LIMIT 1
  `;
  const row = rows[0] as
    | { payload: LiveOffersPayload; updated_at: string | Date }
    | undefined;
  if (!row?.payload) return null;
  const updatedAt =
    row.updated_at instanceof Date
      ? row.updated_at.getTime()
      : Date.parse(String(row.updated_at));
  if (!Number.isFinite(updatedAt) || Date.now() - updatedAt > SNAPSHOT_MAX_AGE_MS) {
    return null;
  }
  memorySnapshot = { payload: row.payload, storedAt: updatedAt };
  return row.payload;
}

async function writeOfferSnapshot(payload: LiveOffersPayload): Promise<void> {
  const db = getSql();
  const updatedAt = new Date().toISOString();
  await db`
    INSERT INTO madplan_offer_snapshot (id, payload, updated_at)
    VALUES (${SNAPSHOT_ID}, ${payload}, ${updatedAt})
    ON CONFLICT (id) DO UPDATE
    SET payload = EXCLUDED.payload,
        updated_at = EXCLUDED.updated_at
  `;
}

function dedupeOffers(offers: VerifiedOffer[]): VerifiedOffer[] {
  const best = new Map<string, VerifiedOffer>();
  for (const offer of offers) {
    const storeKey = offer.storeIds[0] ?? offer.store;
    const key = `${storeKey}\0${normalizeOfferName(offer.item)}`;
    const existing = best.get(key);
    if (!existing) {
      best.set(key, offer);
      continue;
    }
    const nextPrice = Number(
      offer.price.replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, ""),
    );
    const prevPrice = Number(
      existing.price.replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, ""),
    );
    if (Number.isFinite(nextPrice) && (!Number.isFinite(prevPrice) || nextPrice < prevPrice)) {
      best.set(key, offer);
    }
  }
  return [...best.values()];
}

async function computeCurrentMadplanOffers(
  now = new Date(),
): Promise<LiveOffersPayload> {
  if (!hasDatabase()) {
    return {
      source: "fallback",
      updatedAt: null,
      offersValid: null,
      storeValidity: [],
      catalogs: [],
      offers: [],
    };
  }

  await ensureSchema();
  const db = getSql();
  const nowIso = now.toISOString();
  const offerRows = await db`
    SELECT DISTINCT ON (store_id, offer_id)
      store,
      store_id,
      item_name,
      normalized_name,
      offer_price,
      normal_price,
      unit_price,
      unit_price_unit,
      valid_from,
      valid_to,
      catalog_id,
      offer_id,
      fetched_at
    FROM madplan_offer_history
    WHERE (valid_from IS NULL OR valid_from <= ${nowIso})
      AND (valid_to IS NULL OR valid_to >= ${nowIso})
    ORDER BY store_id, offer_id, fetched_at DESC
  `;

  const catalogRows = await db`
    SELECT store_id, store, catalog_id, label, valid_from, valid_to, fetched_at
    FROM madplan_offer_catalogs
    WHERE (valid_from IS NULL OR valid_from <= ${nowIso})
      AND (valid_to IS NULL OR valid_to >= ${nowIso})
    ORDER BY store_id, fetched_at DESC
  `;

  const currentRows = (
    offerRows as Array<{
      store: string;
      store_id: string;
      item_name: string;
      normalized_name: string;
      offer_price: unknown;
      normal_price: unknown;
      unit_price: unknown;
      unit_price_unit: string | null;
      valid_from: unknown;
      catalog_id: string;
      offer_id: string;
      fetched_at: unknown;
    }>
  ).filter((row) => isGroceryOfferName(row.item_name));

  const names = [
    ...new Set(
      currentRows
        .map((row) => row.normalized_name)
        .filter((name) => Boolean(name)),
    ),
  ];
  let historyRows: HistoryObservation[] = [];
  if (names.length > 0) {
    const rows = await db`
      SELECT
        store_id,
        normalized_name,
        unit_price,
        unit_price_unit,
        catalog_id,
        offer_id,
        COALESCE(valid_from, fetched_at) AS observed_at
      FROM madplan_offer_history
      WHERE normalized_name = ANY(${names})
        AND unit_price IS NOT NULL
        AND unit_price_unit IS NOT NULL
    `;
    historyRows = (
      rows as Array<{
        store_id: string;
        normalized_name: string;
        unit_price: unknown;
        unit_price_unit: string;
        catalog_id: string;
        offer_id: string;
        observed_at: unknown;
      }>
    )
      .map((row) => {
        const unitPrice = asNumber(row.unit_price);
        const observedAt = asIso(row.observed_at);
        if (unitPrice === null || !observedAt) return null;
        return {
          storeId: row.store_id,
          normalizedName: row.normalized_name,
          unitPrice,
          unitPriceUnit: row.unit_price_unit,
          observedAt,
          catalogId: row.catalog_id,
          offerId: row.offer_id,
        } satisfies HistoryObservation;
      })
      .filter((row): row is HistoryObservation => row !== null);
  }

  const catalogs: LiveOfferCatalog[] = (
    catalogRows as Array<{
      store_id: StoreId;
      store: string;
      catalog_id: string;
      label: string | null;
      valid_from: unknown;
      valid_to: unknown;
    }>
  ).map((row) => ({
    storeId: row.store_id,
    store: row.store,
    catalogId: row.catalog_id,
    label: row.label,
    validFrom: asIso(row.valid_from),
    validTo: asIso(row.valid_to),
  }));

  const latestNemligCatalog = catalogs.find((catalog) => catalog.storeId === "nemlig");
  const scopedRows = latestNemligCatalog
    ? currentRows.filter(
        (row) =>
          row.store_id !== "nemlig" || row.catalog_id === latestNemligCatalog.catalogId,
      )
    : currentRows;
  const historyIndex = indexHistoryObservations(historyRows);

  const offers: VerifiedOffer[] = scopedRows
    .map((row) => {
      const price = asNumber(row.offer_price);
      if (price === null) return null;
      const storeIds = storeIdsFromLabel(row.store);
      const offer: VerifiedOffer = {
        store: row.store,
        storeIds: storeIds.length > 0 ? storeIds : [row.store_id as StoreId],
        item: row.item_name,
        price: formatOfferPriceLabel(price),
      };
      const normal = asNumber(row.normal_price);
      if (normal !== null) offer.normalPrice = normal;
      const history = judgeOfferAgainstHistory(
        {
          storeId: row.store_id,
          normalizedName: row.normalized_name,
          unitPrice: asNumber(row.unit_price),
          unitPriceUnit: row.unit_price_unit,
          catalogId: row.catalog_id,
          offerId: row.offer_id,
          observedAt: asIso(row.valid_from) ?? asIso(row.fetched_at) ?? nowIso,
        },
        historyRows,
        historyIndex,
      );
      if (history) offer.history = history as OfferHistoryHint;
      return offer;
    })
    .filter((offer): offer is VerifiedOffer => offer !== null);

  const fetchedTimes = (
    offerRows as Array<{ fetched_at: unknown }>
  )
    .map((row) => asIso(row.fetched_at))
    .filter((value): value is string => Boolean(value));
  const updatedAt =
    fetchedTimes.length > 0
      ? fetchedTimes.reduce((latest, value) => (value > latest ? value : latest))
      : null;

  const compacted = dedupeOffers(offers);
  const storeValidity = storeValidityFromCatalogs(catalogs);
  const visibleCatalogs = latestNemligCatalog
    ? [
        ...catalogs.filter((catalog) => catalog.storeId !== "nemlig"),
        latestNemligCatalog,
      ]
    : catalogs;

  if (compacted.length === 0) {
    return {
      source: "fallback",
      updatedAt,
      offersValid: formatOffersValid(visibleCatalogs),
      storeValidity,
      catalogs: visibleCatalogs,
      offers: [],
    };
  }

  return {
    source: "live",
    updatedAt,
    offersValid: formatOffersValid(visibleCatalogs),
    storeValidity,
    catalogs: visibleCatalogs,
    offers: compacted,
  };
}

export async function readCurrentMadplanOffers(
  now = new Date(),
): Promise<LiveOffersPayload> {
  if (!hasDatabase()) {
    return {
      source: "fallback",
      updatedAt: null,
      offersValid: null,
      storeValidity: [],
      catalogs: [],
      offers: [],
    };
  }

  await ensureSchema();
  const cached = await readOfferSnapshot();
  if (cached) return cached;
  const payload = await computeCurrentMadplanOffers(now);
  try {
    await writeOfferSnapshot(payload);
    memorySnapshot = { payload, storedAt: Date.now() };
  } catch (error) {
    console.error("madplan offer snapshot write failed", error);
  }
  return payload;
}
