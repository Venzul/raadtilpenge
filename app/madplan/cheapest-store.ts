import { VERIFIED_OFFERS } from "./offers";
import { STORE_LABELS, labelsForStores } from "./stores";
import type { StoreId, VerifiedOffer } from "./types";

let activeOffers: VerifiedOffer[] | null = null;
let indexedOffers: VerifiedOffer[] | null = null;
let offerIndex: OfferSearchIndex | null = null;
const dealCache = new Map<string, CheapestDeal>();

export function setActiveVerifiedOffers(offers: VerifiedOffer[] | null): void {
  const next = offers && offers.length > 0 ? offers : null;
  if (next === activeOffers) return;
  activeOffers = next;
  indexedOffers = null;
  offerIndex = null;
  dealCache.clear();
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

const NORMALIZED_GROUPS = MATCH_GROUPS.map((group) =>
  group.map((alias) => normalize(alias)),
);

type IndexedOffer = {
  offer: VerifiedOffer;
  normalized: string;
  tokens: Set<string>;
  groupIndex: number | null;
  babyKartoffel: boolean;
  price: number | null;
};

type OfferSearchIndex = {
  offers: IndexedOffer[];
  byNormalized: Map<string, IndexedOffer[]>;
  byGroup: Map<number, IndexedOffer[]>;
  byToken: Map<string, IndexedOffer[]>;
};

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

function tokensFromNormalized(normalized: string): string[] {
  return normalized
    .split(" ")
    .filter((token) => token.length >= 3 && !/^\d/.test(token));
}

function groupIndexForNormalized(normalized: string): number | null {
  const hay = ` ${normalized} `;
  for (let index = 0; index < NORMALIZED_GROUPS.length; index += 1) {
    const group = NORMALIZED_GROUPS[index];
    if (group?.some((alias) => hay.includes(` ${alias} `))) return index;
  }
  return null;
}

function buildOfferIndex(offers: VerifiedOffer[]): OfferSearchIndex {
  const indexed: IndexedOffer[] = [];
  const byNormalized = new Map<string, IndexedOffer[]>();
  const byGroup = new Map<number, IndexedOffer[]>();
  const byToken = new Map<string, IndexedOffer[]>();

  for (const offer of offers) {
    const normalized = normalize(offer.item);
    if (!normalized) continue;
    const entry: IndexedOffer = {
      offer,
      normalized,
      tokens: new Set(tokensFromNormalized(normalized)),
      groupIndex: groupIndexForNormalized(normalized),
      babyKartoffel: normalized.includes("babykartoffel"),
      price: parseOfferPrice(offer.price),
    };
    indexed.push(entry);

    const exact = byNormalized.get(normalized) ?? [];
    exact.push(entry);
    byNormalized.set(normalized, exact);

    if (entry.groupIndex !== null) {
      const group = byGroup.get(entry.groupIndex) ?? [];
      group.push(entry);
      byGroup.set(entry.groupIndex, group);
    }

    for (const token of entry.tokens) {
      const list = byToken.get(token) ?? [];
      list.push(entry);
      byToken.set(token, list);
    }
  }

  return { offers: indexed, byNormalized, byGroup, byToken };
}

function currentIndex(): OfferSearchIndex {
  const offers = currentVerifiedOffers();
  if (offerIndex && indexedOffers === offers) return offerIndex;
  indexedOffers = offers;
  offerIndex = buildOfferIndex(offers);
  dealCache.clear();
  return offerIndex;
}

function offerMatchesIndexed(
  entry: IndexedOffer,
  shoppingNormalized: string,
  shoppingGroup: number | null,
  shoppingBaby: boolean,
  shoppingTokens: string[],
): boolean {
  if (shoppingNormalized === entry.normalized) return true;
  if (
    shoppingGroup !== null &&
    entry.groupIndex !== null &&
    shoppingGroup === entry.groupIndex
  ) {
    if (shoppingBaby || entry.babyKartoffel) {
      return shoppingBaby && entry.babyKartoffel;
    }
    return true;
  }
  if (shoppingTokens.length === 0) return false;
  return shoppingTokens.every((token) => entry.tokens.has(token));
}

function candidateOffers(
  index: OfferSearchIndex,
  shoppingNormalized: string,
  shoppingGroup: number | null,
  shoppingTokens: string[],
): IndexedOffer[] {
  const seen = new Set<IndexedOffer>();
  const candidates: IndexedOffer[] = [];
  const add = (entries: IndexedOffer[] | undefined) => {
    if (!entries) return;
    for (const entry of entries) {
      if (seen.has(entry)) continue;
      seen.add(entry);
      candidates.push(entry);
    }
  };

  add(index.byNormalized.get(shoppingNormalized));
  if (shoppingGroup !== null) add(index.byGroup.get(shoppingGroup));

  if (shoppingTokens.length > 0) {
    let smallest: IndexedOffer[] | null = null;
    for (const token of shoppingTokens) {
      const list = index.byToken.get(token);
      if (!list) {
        smallest = [];
        break;
      }
      if (!smallest || list.length < smallest.length) smallest = list;
    }
    add(smallest ?? undefined);
  }

  return candidates;
}

function matchingIndexedOffers(shoppingName: string): IndexedOffer[] {
  if (isCombinedIngredient(shoppingName)) return [];
  const shoppingNormalized = normalize(shoppingName);
  if (!shoppingNormalized) return [];
  const shoppingGroup = groupIndexForNormalized(shoppingNormalized);
  const shoppingBaby = shoppingNormalized.includes("babykartoffel");
  const shoppingTokens = tokensFromNormalized(shoppingNormalized);
  const index = currentIndex();
  return candidateOffers(
    index,
    shoppingNormalized,
    shoppingGroup,
    shoppingTokens,
  ).filter((entry) =>
    offerMatchesIndexed(
      entry,
      shoppingNormalized,
      shoppingGroup,
      shoppingBaby,
      shoppingTokens,
    ),
  );
}

function cheapestAmong(entries: IndexedOffer[]): {
  offers: VerifiedOffer[];
  price: number;
} | null {
  let best: number | null = null;
  const winners: VerifiedOffer[] = [];
  for (const entry of entries) {
    const price = entry.price;
    if (price === null) continue;
    if (best === null || price < best) {
      best = price;
      winners.length = 0;
      winners.push(entry.offer);
    } else if (price === best) {
      winners.push(entry.offer);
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
  const cacheKey = `${shoppingName}\0${selectedStoreIds.join(",")}`;
  const cached = dealCache.get(cacheKey);
  if (cached) return cached;

  const matching = matchingIndexedOffers(shoppingName);
  const selected = matching.filter((entry) =>
    entry.offer.storeIds.some((id) => selectedStoreIds.includes(id)),
  );
  const selectedBest = cheapestAmong(selected);
  const overallBest = cheapestAmong(matching);

  let deal: CheapestDeal;
  if (!selectedBest) {
    const other =
      overallBest &&
      overallBest.offers.some((offer) =>
        offer.storeIds.every((id) => !selectedStoreIds.includes(id)),
      )
        ? overallBest
        : null;
    deal = {
      label: "Intet aktuelt tilbud set",
      storeId: null,
      storeIds: [],
      price: null,
      otherStoreNote: other
        ? `Set i ${other.offers.map((offer) => offer.store).join(" / ")} · ${formatDealPrice(other.price, other.offers[0].price)}`
        : null,
    };
  } else {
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

    deal = {
      label: `Set billigst i ${storeLabel} · ${priceLabel}`,
      storeId: storeIds[0] ?? null,
      storeIds,
      price: selectedBest.price,
      otherStoreNote: cheaperElsewhere
        ? `Billigere i ${cheaperElsewhere.offers.map((offer) => offer.store).join(" / ")} · ${formatDealPrice(cheaperElsewhere.price, cheaperElsewhere.offers[0].price)}`
        : null,
    };
  }

  dealCache.set(cacheKey, deal);
  return deal;
}

export function storeGroupLabel(storeId: StoreId | null): string {
  if (!storeId) return "Intet aktuelt tilbud set";
  return STORE_LABELS[storeId];
}
