import { parseOfferPrice } from "./cheapest-store";
import { estimateTypicalNormalPrice } from "./price-estimate";
import type { StoreId, VerifiedOffer } from "./types";

export const MIN_DISCOUNT_RATIO = 0.05;
export const STRONG_DISCOUNT_PERCENT = 30;

const STORE_REGULAR_FACTOR: Partial<Record<StoreId, number>> = {
  nemlig: 1,
  foetex: 1.08,
  bilka: 1.05,
  superbrugsen: 1.16,
  kvickly: 1.12,
  brugsen: 1.16,
  meny: 1.2,
  spar: 1.14,
  minkobmand: 1.14,
  lovbjerg: 1.12,
};

export type OfferDeal = {
  offer: VerifiedOffer;
  offerPrice: number | null;
  normalPrice: number | null;
  estimated: boolean;
  discountPercent: number | null;
  kronerSaved: number | null;
  hasDiscount: boolean;
  strongDiscount: boolean;
};

function storeRegularFactor(storeIds: StoreId[]): number {
  if (storeIds.length === 0) return 1;
  const factors = storeIds.map((id) => STORE_REGULAR_FACTOR[id] ?? 1);
  return factors.reduce((sum, factor) => sum + factor, 0) / factors.length;
}

function roundPercent(ratio: number): number {
  return Math.round(ratio * 100);
}

function roundSavedKr(value: number, estimated: boolean): number {
  if (estimated) return Math.max(0, Math.round(value));
  return Math.round(value * 100) / 100;
}

export function formatOfferKr(value: number): string {
  const hasOre = Math.abs(value - Math.round(value)) > 0.001;
  return `${new Intl.NumberFormat("da-DK", {
    minimumFractionDigits: hasOre ? 2 : 0,
    maximumFractionDigits: hasOre ? 2 : 0,
  }).format(value)} kr`;
}

export function computeOfferDeal(offer: VerifiedOffer): OfferDeal {
  const offerPrice = parseOfferPrice(offer.price);
  const verifiedNormal =
    typeof offer.normalPrice === "number" && Number.isFinite(offer.normalPrice)
      ? offer.normalPrice
      : null;
  const estimated = verifiedNormal === null;
  const rawNormal =
    verifiedNormal ??
    estimateTypicalNormalPrice(offer.item) * storeRegularFactor(offer.storeIds);
  const normalPrice =
    rawNormal > 0
      ? estimated
        ? Math.round(rawNormal)
        : Math.round(rawNormal * 100) / 100
      : null;

  if (offerPrice === null || normalPrice === null || normalPrice <= 0) {
    return {
      offer,
      offerPrice,
      normalPrice,
      estimated,
      discountPercent: null,
      kronerSaved: null,
      hasDiscount: false,
      strongDiscount: false,
    };
  }

  const saved = normalPrice - offerPrice;
  const ratio = saved / normalPrice;
  const kronerSaved = roundSavedKr(saved, estimated);
  const discountPercent = roundPercent(ratio);
  const hasDiscount =
    ratio >= MIN_DISCOUNT_RATIO && kronerSaved >= (estimated ? 1 : 0.5);

  return {
    offer,
    offerPrice,
    normalPrice,
    estimated,
    discountPercent: hasDiscount ? discountPercent : null,
    kronerSaved: hasDiscount ? kronerSaved : null,
    hasDiscount,
    strongDiscount: hasDiscount && discountPercent >= STRONG_DISCOUNT_PERCENT,
  };
}

export function discountBadgeLabel(deal: OfferDeal): string {
  if (!deal.hasDiscount || deal.discountPercent === null) return "Skarp pris";
  return deal.estimated
    ? `ca. -${deal.discountPercent} %`
    : `-${deal.discountPercent} %`;
}

export function kronerSavedLabel(deal: OfferDeal): string | null {
  if (!deal.hasDiscount || deal.kronerSaved === null) return null;
  const amount = formatOfferKr(deal.kronerSaved);
  return deal.estimated ? `Spar ca. ${amount}` : `Spar ${amount}`;
}

export function normalPriceContext(deal: OfferDeal): string | null {
  if (deal.normalPrice === null) return null;
  const amount = formatOfferKr(deal.normalPrice);
  if (!deal.hasDiscount) {
    return deal.estimated ? `normalt ca. ${amount}` : `før ${amount}`;
  }
  return deal.estimated ? `normalt ca. ${amount}` : `før ${amount}`;
}

export function compareDealsByPercent(a: OfferDeal, b: OfferDeal): number {
  const percentA = a.discountPercent ?? -1;
  const percentB = b.discountPercent ?? -1;
  if (percentB !== percentA) return percentB - percentA;
  const savedA = a.kronerSaved ?? -1;
  const savedB = b.kronerSaved ?? -1;
  if (savedB !== savedA) return savedB - savedA;
  return a.offer.item.localeCompare(b.offer.item, "da");
}

export function compareDealsByKroner(a: OfferDeal, b: OfferDeal): number {
  const savedA = a.kronerSaved ?? -1;
  const savedB = b.kronerSaved ?? -1;
  if (savedB !== savedA) return savedB - savedA;
  return compareDealsByPercent(a, b);
}

export function visibleOfferDeals(
  offers: VerifiedOffer[],
  selectedStoreIds: StoreId[],
): OfferDeal[] {
  return offers
    .filter((offer) =>
      offer.storeIds.some((id) => selectedStoreIds.includes(id)),
    )
    .map(computeOfferDeal)
    .sort(compareDealsByPercent);
}

export function topKronerDeals(deals: OfferDeal[], limit = 5): OfferDeal[] {
  return deals
    .filter((deal) => deal.hasDiscount && (deal.kronerSaved ?? 0) > 0)
    .sort(compareDealsByKroner)
    .slice(0, limit);
}
