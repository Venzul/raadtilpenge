import mealPlanJson from "@/data/uge53-madplan.json";
import { storeIdsFromLabel } from "./stores";
import type { VerifiedOffer } from "./types";

type RawOffer = {
  store: string;
  item: string;
  price: string;
  normalPrice?: number;
};

const rawOffers = (mealPlanJson as { verifiedOffers: RawOffer[] }).verifiedOffers;

export const VERIFIED_OFFERS: VerifiedOffer[] = rawOffers.map((offer) => ({
  ...offer,
  storeIds: storeIdsFromLabel(offer.store),
}));

export const OFFERS_VALID = (mealPlanJson as { offersValid: string }).offersValid;
export const PLAN_PERIOD = "Næste uge · mandag–søndag";
export const PLAN_SERVINGS = "4 personer";
