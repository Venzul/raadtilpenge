import type { StoreId } from "../madplan/types";

export const VODSKOV_LAT = 57.105;
export const VODSKOV_LNG = 10.025;
export const VODSKOV_RADIUS_M = 25_000;

export const TJEK_API_BASE = "https://squid-api.tjek.com/v2";

export type OfferStoreConfig = {
  storeId: StoreId;
  store: string;
  dealerId?: string;
  flyerUrl: string;
};

export const OFFER_STORES: OfferStoreConfig[] = [
  {
    storeId: "rema1000",
    store: "Rema 1000",
    dealerId: "11deC",
    flyerUrl: "https://rema1000.dk/avis",
  },
  {
    storeId: "netto",
    store: "Netto",
    dealerId: "9ba51",
    flyerUrl: "https://netto.dk/netto-avisen/",
  },
  {
    storeId: "superbrugsen",
    store: "SuperBrugsen",
    dealerId: "0b1e8",
    flyerUrl: "https://superbrugsen.coop.dk/avis/",
  },
  {
    storeId: "kvickly",
    store: "Kvickly",
    dealerId: "c1edq",
    flyerUrl: "https://kvickly.coop.dk/avis/",
  },
  {
    storeId: "lidl",
    store: "Lidl",
    dealerId: "71c90",
    flyerUrl: "https://www.lidl.dk/tilbudsavis",
  },
  {
    storeId: "nemlig",
    store: "Nemlig.com",
    flyerUrl: "https://www.nemlig.com/tilbud",
  },
];

const EXCLUDED_CATALOG_LABEL =
  /legetøj|legetoj|opskrift|inspiration|madskole|mad ud af huset|julekatalog|nonfood|\bvin\b/i;

const NON_GROCERY_ITEM =
  /\b(støvsuger|jakke|skibukser|sweatjakke|sweatbukser|sportssko|sko|legetøj|legetoj|lampe|sensorlampe|notesbog|køkkenkniv|kokkenkniv|håndstøvsuger|robotstøvsuger|vinduesstøvsuger|expander|mavehjul|crepepande|internet|eesyy|gavekort|smartphone|høretelefoner|computer)\b/i;

export function isGroceryOfferName(itemName: string): boolean {
  return !NON_GROCERY_ITEM.test(itemName);
}

export function catalogDurationDays(
  validFrom: string | null | undefined,
  validTo: string | null | undefined,
): number | null {
  if (!validFrom || !validTo) return null;
  const start = Date.parse(validFrom);
  const end = Date.parse(validTo);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  return (end - start) / 86_400_000;
}

export function isLongRunningCatalog(
  validFrom: string | null | undefined,
  validTo: string | null | undefined,
): boolean {
  const days = catalogDurationDays(validFrom, validTo);
  return days !== null && days > 21;
}

const NEMLIG_SKIP_LISTS = new Set([
  "husholdning",
  "pleje",
  "baby, børn og legetøj",
  "dyremad og tilbehør",
  "blomster og planter",
  "kiosk",
  "vin og spiritus",
]);

export type ParsedOffer = {
  store: string;
  storeId: StoreId;
  itemName: string;
  normalizedName: string;
  brand: string | null;
  sizeText: string | null;
  quantityFrom: number | null;
  quantityTo: number | null;
  unit: string | null;
  unitPrice: number | null;
  unitPriceUnit: string | null;
  offerPrice: number;
  normalPrice: number | null;
  validFrom: string | null;
  validTo: string | null;
  catalogId: string;
  offerId: string;
  sourceUrl: string;
  rawJson: unknown;
};

export type ParsedCatalog = {
  store: string;
  storeId: StoreId;
  catalogId: string;
  label: string | null;
  validFrom: string | null;
  validTo: string | null;
  offerCount: number | null;
  sourceUrl: string;
};

export type TjekCatalog = {
  id?: string;
  label?: string;
  run_from?: string;
  run_till?: string;
  publish?: string;
  offer_count?: number;
  dealer_id?: string;
};

export type TjekOffer = {
  id?: string;
  heading?: string;
  description?: string;
  pricing?: { price?: number | null; pre_price?: number | null; currency?: string };
  quantity?: {
    unit?: { symbol?: string; si?: { symbol?: string; factor?: number } };
    size?: { from?: number | null; to?: number | null };
    pieces?: { from?: number | null; to?: number | null };
  };
  run_from?: string;
  run_till?: string;
  catalog_id?: string;
  branding?: { name?: string };
};

export type NemligProduct = {
  id?: string;
  title?: string;
  description?: string;
  price?: number | null;
  priceOriginal?: number | null;
  pricePerUnit?: { value?: number | null; unitType?: string | null };
  unitOfMeasure?: string | null;
  campaignLabel?: {
    campaignPeriod?: { start?: string; end?: string };
  } | null;
};

export function normalizeOfferName(value: string): string {
  return value
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/[^a-zæøå0-9]+/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function formatOfferPriceLabel(value: number): string {
  const hasOre = Math.abs(value - Math.round(value)) > 0.001;
  return `${new Intl.NumberFormat("da-DK", {
    minimumFractionDigits: hasOre ? 2 : 0,
    maximumFractionDigits: hasOre ? 2 : 0,
  }).format(value)} kr`;
}

export function oreToKroner(value: number): number {
  return Math.round(value) / 100;
}

function finiteNumber(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return value;
}

function formatQuantity(value: number): string {
  return new Intl.NumberFormat("da-DK", {
    maximumFractionDigits: 3,
  }).format(value);
}

export function tjekSizeText(offer: TjekOffer): string | null {
  const unit = offer.quantity?.unit?.symbol?.trim();
  const from = finiteNumber(offer.quantity?.size?.from);
  const to = finiteNumber(offer.quantity?.size?.to);
  if (from === null || !unit) return null;
  if (to !== null && to !== from) {
    return `${formatQuantity(from)}–${formatQuantity(to)} ${unit}`;
  }
  return `${formatQuantity(from)} ${unit}`;
}

export function computeTjekUnitPrice(
  offerPrice: number,
  offer: TjekOffer,
): { value: number; unit: string } | null {
  const symbol = offer.quantity?.unit?.symbol?.toLowerCase() ?? "";
  const siSymbol = offer.quantity?.unit?.si?.symbol?.toLowerCase() ?? "";
  const factor = finiteNumber(offer.quantity?.unit?.si?.factor);
  const sizeFrom = finiteNumber(offer.quantity?.size?.from);
  const piecesFrom = finiteNumber(offer.quantity?.pieces?.from) ?? 1;

  if (sizeFrom !== null && sizeFrom > 0 && factor !== null && factor > 0) {
    const siAmount = sizeFrom * factor;
    if (siAmount > 0 && (siSymbol === "kg" || siSymbol === "l")) {
      return {
        value: Math.round((offerPrice / siAmount) * 100) / 100,
        unit: siSymbol,
      };
    }
  }

  if ((symbol === "stk" || symbol === "pk" || symbol === "pcs") && piecesFrom > 0) {
    return {
      value: Math.round((offerPrice / piecesFrom) * 100) / 100,
      unit: "stk",
    };
  }

  if (sizeFrom !== null && sizeFrom > 0 && (symbol === "kg" || symbol === "l")) {
    return {
      value: Math.round((offerPrice / sizeFrom) * 100) / 100,
      unit: symbol,
    };
  }

  return null;
}

export function isCurrentCatalog(
  catalog: TjekCatalog,
  now = new Date(),
): boolean {
  if (!catalog.id) return false;
  if ((catalog.offer_count ?? 0) <= 0) return false;
  if (EXCLUDED_CATALOG_LABEL.test(catalog.label ?? "")) return false;
  const till = catalog.run_till ? Date.parse(catalog.run_till) : NaN;
  if (Number.isFinite(till) && till < now.getTime()) return false;
  const from = catalog.run_from ? Date.parse(catalog.run_from) : NaN;
  const publish = catalog.publish ? Date.parse(catalog.publish) : NaN;
  const startsSoon =
    Number.isFinite(from) && from <= now.getTime() + 2 * 24 * 60 * 60 * 1000;
  const alreadyPublished = Number.isFinite(publish) && publish <= now.getTime();
  const alreadyStarted = Number.isFinite(from) && from <= now.getTime();
  return alreadyStarted || (alreadyPublished && startsSoon);
}

export function parseTjekOffer(
  offer: TjekOffer,
  store: OfferStoreConfig,
  catalog: ParsedCatalog,
): ParsedOffer | null {
  const offerId = offer.id?.trim();
  const heading = offer.heading?.trim();
  const price = finiteNumber(offer.pricing?.price);
  if (!offerId || !heading || price === null || price < 0) return null;
  if (offer.pricing?.currency && offer.pricing.currency !== "DKK") return null;

  const pre = finiteNumber(offer.pricing?.pre_price);
  const sizeText = tjekSizeText(offer);
  const unitPrice = computeTjekUnitPrice(price, offer);
  const itemName = sizeText ? `${heading} (${sizeText})` : heading;

  return {
    store: store.store,
    storeId: store.storeId,
    itemName,
    normalizedName: normalizeOfferName(heading),
    brand: offer.branding?.name?.trim() || store.store,
    sizeText,
    quantityFrom: finiteNumber(offer.quantity?.size?.from),
    quantityTo: finiteNumber(offer.quantity?.size?.to),
    unit: offer.quantity?.unit?.symbol ?? null,
    unitPrice: unitPrice?.value ?? null,
    unitPriceUnit: unitPrice?.unit ?? null,
    offerPrice: price,
    normalPrice: pre !== null && pre > price ? pre : null,
    validFrom: offer.run_from ?? catalog.validFrom,
    validTo: offer.run_till ?? catalog.validTo,
    catalogId: offer.catalog_id ?? catalog.catalogId,
    offerId,
    sourceUrl: `https://etilbudsavis.dk/offers/${offerId}`,
    rawJson: offer,
  };
}

export function parseTjekCatalog(
  catalog: TjekCatalog,
  store: OfferStoreConfig,
): ParsedCatalog | null {
  if (!catalog.id) return null;
  return {
    store: store.store,
    storeId: store.storeId,
    catalogId: catalog.id,
    label: catalog.label ?? null,
    validFrom: catalog.run_from ?? null,
    validTo: catalog.run_till ?? null,
    offerCount: catalog.offer_count ?? null,
    sourceUrl: `${TJEK_API_BASE}/catalogs/${catalog.id}`,
  };
}

function nemligBrandAndSize(description: string | undefined): {
  brand: string | null;
  sizeText: string | null;
} {
  const text = description?.trim() ?? "";
  if (!text) return { brand: null, sizeText: null };
  const parts = text.split("/").map((part) => part.trim()).filter(Boolean);
  if (parts.length >= 2) {
    return { sizeText: parts[0] ?? null, brand: parts.slice(1).join(" / ") };
  }
  return { sizeText: text, brand: null };
}

function nemligUnitPrice(
  product: NemligProduct,
): { value: number; unit: string } | null {
  const raw = finiteNumber(product.pricePerUnit?.value);
  if (raw === null || raw <= 0) return null;
  const unitType = product.pricePerUnit?.unitType?.toLowerCase() ?? "";
  const unit =
    unitType === "weight"
      ? "kg"
      : unitType === "volume"
        ? "l"
        : unitType === "unit" || unitType === "piece"
          ? "stk"
          : product.unitOfMeasure?.replace(/\.$/, "").toLowerCase() || "stk";
  return { value: oreToKroner(raw), unit };
}

export function nemligWeekCatalogId(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Copenhagen",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `nemlig-${value("year")}-${value("month")}-${value("day")}`;
}

export function copenhagenWeekBounds(now = new Date()): {
  validFrom: string;
  validTo: string;
} {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Copenhagen",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    weekday: "short",
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  const year = Number(value("year"));
  const month = Number(value("month"));
  const day = Number(value("day"));
  const weekday = value("weekday");
  const weekdayIndex = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(
    weekday,
  );
  const daysFromMonday = weekdayIndex === 0 ? 6 : weekdayIndex - 1;
  const monday = new Date(Date.UTC(year, month - 1, day - daysFromMonday));
  const sunday = new Date(Date.UTC(year, month - 1, day - daysFromMonday + 6));
  const iso = (date: Date, end: boolean) => {
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, "0");
    const d = String(date.getUTCDate()).padStart(2, "0");
    return end ? `${y}-${m}-${d}T22:59:59.000Z` : `${y}-${m}-${d}T00:00:00.000Z`;
  };
  return { validFrom: iso(monday, false), validTo: iso(sunday, true) };
}

export function shouldKeepNemligList(title: string | null | undefined): boolean {
  const key = (title ?? "").trim().toLowerCase();
  if (!key) return true;
  return !NEMLIG_SKIP_LISTS.has(key);
}

export function parseNemligProduct(
  product: NemligProduct,
  catalog: ParsedCatalog,
  listTitle: string | null,
): ParsedOffer | null {
  const offerId = product.id?.trim();
  const title = product.title?.trim();
  const ore = finiteNumber(product.price);
  if (!offerId || !title || ore === null || ore <= 0) return null;

  const offerPrice = oreToKroner(ore);
  const originalOre = finiteNumber(product.priceOriginal);
  const normalPrice =
    originalOre !== null && originalOre > ore ? oreToKroner(originalOre) : null;
  const { brand, sizeText } = nemligBrandAndSize(product.description);
  const unitPrice = nemligUnitPrice(product);
  const itemName = sizeText ? `${title} (${sizeText})` : title;
  const period = product.campaignLabel?.campaignPeriod;

  return {
    store: "Nemlig.com",
    storeId: "nemlig",
    itemName,
    normalizedName: normalizeOfferName(title),
    brand,
    sizeText,
    quantityFrom: null,
    quantityTo: null,
    unit: product.unitOfMeasure ?? null,
    unitPrice: unitPrice?.value ?? null,
    unitPriceUnit: unitPrice?.unit ?? null,
    offerPrice,
    normalPrice,
    validFrom: period?.start ?? catalog.validFrom,
    validTo: period?.end ?? catalog.validTo,
    catalogId: catalog.catalogId,
    offerId,
    sourceUrl: `https://www.nemlig.com/produkt/${offerId}`,
    rawJson: { listTitle, product },
  };
}

export function displayItemName(offer: ParsedOffer): string {
  return offer.itemName;
}
