import { VERIFIED_OFFERS, OFFERS_VALID } from "./offers";
import { setActiveVerifiedOffers } from "./cheapest-store";
import type { StoreId, VerifiedOffer } from "./types";

export type LiveOfferCatalog = {
  storeId: StoreId;
  store: string;
  catalogId: string;
  label: string | null;
  validFrom: string | null;
  validTo: string | null;
};

export type MadplanOffersState = {
  offers: VerifiedOffer[];
  offersValid: string;
  updatedAt: string | null;
  source: "live" | "fallback";
  catalogs: LiveOfferCatalog[];
  loaded: boolean;
};

const FALLBACK_STATE: MadplanOffersState = {
  offers: VERIFIED_OFFERS,
  offersValid: OFFERS_VALID,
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

export async function pullMadplanOffers(): Promise<void> {
  try {
    const response = await fetch("/api/madplan/offers", { cache: "no-store" });
    const payload = (await response.json()) as {
      ok?: boolean;
      source?: "live" | "fallback";
      updatedAt?: string | null;
      offersValid?: string | null;
      catalogs?: LiveOfferCatalog[];
      offers?: VerifiedOffer[];
    };
    if (
      !response.ok ||
      !payload.ok ||
      payload.source !== "live" ||
      !Array.isArray(payload.offers) ||
      payload.offers.length === 0
    ) {
      applyState({
        ...FALLBACK_STATE,
        loaded: true,
        updatedAt: payload.updatedAt ?? null,
      });
      return;
    }
    applyState({
      offers: payload.offers,
      offersValid: payload.offersValid || OFFERS_VALID,
      updatedAt: payload.updatedAt ?? null,
      source: "live",
      catalogs: Array.isArray(payload.catalogs) ? payload.catalogs : [],
      loaded: true,
    });
  } catch {
    applyState({ ...FALLBACK_STATE, loaded: true });
  }
}
