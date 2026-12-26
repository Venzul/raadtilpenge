import { NextResponse } from "next/server";
import { importRecipeFromUrl } from "../../../madplan/import-recipe";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: { url?: string };
  try {
    body = (await request.json()) as { url?: string };
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const url = String(body.url ?? "").trim();
  if (!url) {
    return NextResponse.json(
      { ok: false, error: "Indsæt et link til opskriften." },
      { status: 400 },
    );
  }

  try {
    const recipe = await importRecipeFromUrl(url);
    return NextResponse.json({ ok: true, recipe });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Opskriften kunne ikke importeres.";
    const aborted = error instanceof Error && error.name === "AbortError";
    return NextResponse.json(
      {
        ok: false,
        error: aborted ? "Hentningen tog for lang tid." : message,
      },
      { status: 400 },
    );
  }
}
