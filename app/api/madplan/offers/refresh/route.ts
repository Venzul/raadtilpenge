import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { cronSecretConfigured, isCronAuthorized } from "../../../../lib/cron-auth";
import { hasDatabase } from "../../../../lib/db";
import { refreshMadplanOffers } from "../../../../lib/madplan-offer-store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function handleRefresh(request: Request) {
  if (!cronSecretConfigured() || !isCronAuthorized(request)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  if (!hasDatabase()) {
    return NextResponse.json(
      { ok: false, error: "DATABASE_URL is not configured" },
      { status: 503 },
    );
  }

  try {
    const result = await refreshMadplanOffers();
    revalidatePath("/api/madplan/offers");
    const failed = result.stores.filter((store) => !store.ok);
    return NextResponse.json({
      ok: failed.length === 0,
      ...result,
    });
  } catch (error) {
    console.error("madplan offers refresh failed", error);
    return NextResponse.json(
      { ok: false, error: "Kunne ikke opdatere tilbud" },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  return handleRefresh(request);
}

export async function POST(request: Request) {
  return handleRefresh(request);
}
