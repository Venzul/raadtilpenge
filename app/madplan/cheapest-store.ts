import { VERIFIED_OFFERS } from "./offers";
import { STORE_LABELS, labelsForStores } from "./stores";
import type { StoreId, VerifiedOffer } from "./types";

let activeOffers: VerifiedOffer[] | null = null;

export function setActiveVerifiedOffers(offers: VerifiedOffer[] | null): void {
  activeOffers = offers && offers.length > 0 ? offers : null;
}

function currentVerifiedOffers(): VerifiedOffer[] {
  return activeOffers ?? VERIFIED_OFFERS;
}

export type CheapestDeal = {
  label: string;
  storeId: StoreId | null;
  storeIds: StoreId[];
  price: number | null;
  otherStoreNote: string | null;
};

const MATCH_GROUPS: string[][] = [
  ["hakket oksekød", "hakket okse"],
  ["laksefilet", "laks", "fersk norsk laksefilet", "glyngøre fersk laksefilet"],
  ["torskefilet", "torsk", "glyngøre fersk torskefilet"],
  [
    "kyllingefilet",
    "kyllingebrystfilet",
    "kyllingebryst",
    "dansk kyllingebrystfilet",
    "rose kyllingebrystfilet",
  ],
  ["burgerboller"],
  ["pommes frites"],
  ["babykartofler"],
  ["creme fraiche", "fraiche"],
  ["fløde"],
  ["cherry blommetomater", "cherrytomater"],
  ["mørbrad"],
  ["oksesteg", "gammeldags oksesteg"],
  ["asparges"],
  ["okseculotte", "culotte"],
  ["ribeye", "højreb", "højrebsfilet"],
  ["kartofler", "vildmose-kartofler", "små kartofler"],
];

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/[^a-zæøå0-9]+/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseOfferPrice(price: string): number | null {
  const match = price.replace(/\./g, "").replace(",", ".").match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isFinite(value) ? value : null;
}

function isCombinedIngredient(name: string): boolean {
  return /,| og | eller /i.test(name);
}

function tokens(value: string): string[] {
  return normalize(value)
    .split(" ")
    .filter((token) => token.length >= 3 && !/^\d/.test(token));
}

function groupFor(name: string): string[] | null {
  const hay = ` ${normalize(name)} `;
  for (const group of MATCH_GROUPS) {
    if (group.some((alias) => hay.includes(` ${normalize(alias)} `))) return group;
  }
  return null;
}

function offerMatchesShoppingItem(offer: VerifiedOffer, shoppingName: string): boolean {
  if (isCombinedIngredient(shoppingName)) return false;
  const shopping = normalize(shoppingName);
  const offerName = normalize(offer.item);
  if (!shopping || !offerName) return false;
  if (shopping === offerName) return true;

  const shoppingGroup = groupFor(shoppingName);
  const offerGroup = groupFor(offer.item);
  if (shoppingGroup && offerGroup && shoppingGroup === offerGroup) {
    const shoppingBaby = shopping.includes("babykartoffel");
    const offerBaby = offerName.includes("babykartoffel");
    if (shoppingBaby || offerBaby) return shoppingBaby && offerBaby;
    return true;
  }

  const shoppingTokens = tokens(shoppingName);
  const offerTokens = new Set(tokens(offer.item));
  if (shoppingTokens.length === 0) return false;
  return shoppingTokens.every((token) => offerTokens.has(token));
}

function cheapestAmong(offers: VerifiedOffer[]): {
  offers: VerifiedOffer[];
  price: number;
} | null {
  let best: number | null = null;
  const winners: VerifiedOffer[] = [];
  for (const offer of offers) {
    const price = parseOfferPrice(offer.price);
    if (price === null) continue;
    if (best === null || price < best) {
      best = price;
      winners.length = 0;
      winners.push(offer);
    } else if (price === best) {
      winners.push(offer);
    }
  }
  if (best === null || winners.length === 0) return null;
  return { offers: winners, price: best };
}

function storeIdsFromOffers(offers: VerifiedOffer[]): StoreId[] {
  const ids = new Set<StoreId>();
  for (const offer of offers) {
    for (const id of offer.storeIds) ids.add(id);
  }
  return [...ids];
}

function formatDealPrice(price: number, raw: string): string {
  if (raw.includes(",")) {
    return raw.replace(/\s*kr.*/, " kr").trim();
  }
  return `${new Intl.NumberFormat("da-DK", { maximumFractionDigits: 0 }).format(price)} kr`;
}

export function cheapestDealForItem(
  shoppingName: string,
  selectedStoreIds: StoreId[],
): CheapestDeal {
  const matching = currentVerifiedOffers().filter((offer) =>
    offerMatchesShoppingItem(offer, shoppingName),
  );
  const selected = matching.filter((offer) =>
    offer.storeIds.some((id) => selectedStoreIds.includes(id)),
  );
  const selectedBest = cheapestAmong(selected);
  const overallBest = cheapestAmong(matching);

  if (!selectedBest) {
    const other =
      overallBest &&
      overallBest.offers.some((offer) =>
        offer.storeIds.every((id) => !selectedStoreIds.includes(id)),
      )
        ? overallBest
        : null;
    return {
      label: "Intet aktuelt tilbud set",
      storeId: null,
      storeIds: [],
      price: null,
      otherStoreNote: other
        ? `Set i ${other.offers.map((offer) => offer.store).join(" / ")} · ${formatDealPrice(other.price, other.offers[0].price)}`
        : null,
    };
  }

  const storeIds = storeIdsFromOffers(selectedBest.offers).filter((id) =>
    selectedStoreIds.includes(id),
  );
  const storeLabel =
    storeIds.length > 0
      ? labelsForStores(storeIds)
      : selectedBest.offers.map((offer) => offer.store).join(" / ");
  const priceLabel = formatDealPrice(
    selectedBest.price,
    selectedBest.offers[0].price,
  );
  const cheaperElsewhere =
    overallBest && overallBest.price < selectedBest.price ? overallBest : null;

  return {
    label: `Set billigst i ${storeLabel} · ${priceLabel}`,
    storeId: storeIds[0] ?? null,
    storeIds,
    price: selectedBest.price,
    otherStoreNote: cheaperElsewhere
      ? `Billigere i ${cheaperElsewhere.offers.map((offer) => offer.store).join(" / ")} · ${formatDealPrice(cheaperElsewhere.price, cheaperElsewhere.offers[0].price)}`
      : null,
  };
}

export function storeGroupLabel(storeId: StoreId | null): string {
  if (!storeId) return "Intet aktuelt tilbud set";
  return STORE_LABELS[storeId];
}
