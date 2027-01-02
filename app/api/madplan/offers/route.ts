import { NextResponse } from "next/server";
import { readCurrentMadplanOffers } from "../../../lib/madplan-offer-store";

export const revalidate = 120;

const CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=120, stale-while-revalidate=86400",
};

export async function GET() {
  try {
    const payload = await readCurrentMadplanOffers();
    return NextResponse.json(
      {
        ok: true,
        ...payload,
        offerFormat: "compact-v1",
        offers: payload.offers.map((offer) => {
          const row: unknown[] = [offer.store, offer.item, offer.price];
          if (offer.normalPrice != null || offer.history) {
            row.push(offer.normalPrice ?? null);
          }
          if (offer.history) row.push(offer.history);
          return row;
        }),
      },
      { headers: CACHE_HEADERS },
    );
  } catch (error) {
    console.error("madplan offers read failed", error);
    return NextResponse.json(
      {
        ok: false,
        source: "fallback",
        updatedAt: null,
        offersValid: null,
        storeValidity: [],
        catalogs: [],
        offers: [],
        error: "Kunne ikke hente aktuelle tilbud",
      },
      { status: 500 },
    );
  }
}
