import { VERIFIED_OFFERS, OFFERS_VALID } from "./offers";
import { setActiveVerifiedOffers } from "./cheapest-store";
import { storeIdsFromLabel } from "./stores";
import type { OfferHistoryHint, StoreId, VerifiedOffer } from "./types";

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

export type MadplanOffersState = {
  offers: VerifiedOffer[];
  offersValid: string;
  storeValidity: StoreOfferValidity[];
  updatedAt: string | null;
  source: "live" | "fallback";
  catalogs: LiveOfferCatalog[];
  loaded: boolean;
};

const FALLBACK_STATE: MadplanOffersState = {
  offers: VERIFIED_OFFERS,
  offersValid: OFFERS_VALID,
  storeValidity: [],
  updatedAt: null,
  source: "fallback",
  catalogs: [],
  loaded: false,
};

let current: MadplanOffersState = FALLBACK_STATE;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function getMadplanOffersSnapshot(): MadplanOffersState {
  return current;
}

export function getMadplanOffersServerSnapshot(): MadplanOffersState {
  return FALLBACK_STATE;
}

export function subscribeMadplanOffers(onStoreChange: () => void): () => void {
  listeners.add(onStoreChange);
  return () => {
    listeners.delete(onStoreChange);
  };
}

function applyState(next: MadplanOffersState) {
  current = next;
  setActiveVerifiedOffers(next.source === "live" ? next.offers : null);
  emit();
}

export function formatOffersUpdatedLabel(
  updatedAt: string | null,
): string | null {
  if (!updatedAt) {
    return null;
  }
  const date = new Date(updatedAt);
  if (Number.isNaN(date.getTime())) return null;
  const formatted = new Intl.DateTimeFormat("da-DK", {
    timeZone: "Europe/Copenhagen",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
  return `Tilbud opdateret ${formatted}`;
}

function decodeOffers(raw: unknown): VerifiedOffer[] {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  if (Array.isArray(raw[0])) {
    return raw
      .map((entry) => {
        if (!Array.isArray(entry) || entry.length < 3) return null;
        const store = String(entry[0] ?? "");
        const item = String(entry[1] ?? "");
        const price = String(entry[2] ?? "");
        if (!store || !item || !price) return null;
        const offer: VerifiedOffer = {
          store,
          storeIds: storeIdsFromLabel(store),
          item,
          price,
        };
        if (typeof entry[3] === "number") offer.normalPrice = entry[3];
        if (entry[4] && typeof entry[4] === "object") {
          offer.history = entry[4] as OfferHistoryHint;
        }
        return offer;
      })
      .filter((offer): offer is VerifiedOffer => offer !== null);
  }
  return raw.filter((entry): entry is VerifiedOffer => {
    if (!entry || typeof entry !== "object") return false;
    const offer = entry as VerifiedOffer;
    return Boolean(offer.store && offer.item && offer.price);
  }).map((offer) => ({
    ...offer,
    storeIds:
      Array.isArray(offer.storeIds) && offer.storeIds.length > 0
        ? offer.storeIds
        : storeIdsFromLabel(offer.store),
  }));
}

export async function pullMadplanOffers(): Promise<void> {
  try {
    const response = await fetch("/api/madplan/offers");
    const payload = (await response.json()) as {
      ok?: boolean;
      source?: "live" | "fallback";
      updatedAt?: string | null;
      offersValid?: string | null;
      storeValidity?: StoreOfferValidity[];
      catalogs?: LiveOfferCatalog[];
      offers?: unknown;
    };
    const offers = decodeOffers(payload.offers);
    if (
      !response.ok ||
      !payload.ok ||
      payload.source !== "live" ||
      offers.length === 0
    ) {
      applyState({
        ...FALLBACK_STATE,
        loaded: true,
        updatedAt: payload.updatedAt ?? null,
      });
      return;
    }
    applyState({
      offers,
      offersValid: payload.offersValid || OFFERS_VALID,
      storeValidity: Array.isArray(payload.storeValidity)
        ? payload.storeValidity
        : [],
      updatedAt: payload.updatedAt ?? null,
      source: "live",
      catalogs: Array.isArray(payload.catalogs) ? payload.catalogs : [],
      loaded: true,
    });
  } catch {
    applyState({ ...FALLBACK_STATE, loaded: true });
  }
}
