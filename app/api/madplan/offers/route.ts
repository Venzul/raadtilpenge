import { NextResponse } from "next/server";
import { readCurrentMadplanOffers } from "../../../lib/madplan-offer-store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const payload = await readCurrentMadplanOffers();
    return NextResponse.json({ ok: true, ...payload });
  } catch (error) {
    console.error("madplan offers read failed", error);
    return NextResponse.json(
      {
        ok: false,
        source: "fallback",
        updatedAt: null,
        offersValid: null,
        catalogs: [],
        offers: [],
        error: "Kunne ikke hente aktuelle tilbud",
      },
      { status: 500 },
    );
  }
}
