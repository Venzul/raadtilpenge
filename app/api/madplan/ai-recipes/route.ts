import { generateText } from "ai";
import { NextResponse } from "next/server";
import type { AiRecipeSuggestion } from "../../../madplan/ai-recipe-types";
import { isRecipeTag } from "../../../madplan/recipes";
import { RECIPE_TAGS, type RecipeTag } from "../../../madplan/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const PRIMARY_MODEL =
  process.env.AI_GATEWAY_MODEL?.trim() || "openai/gpt-4.1-mini";
const FALLBACK_MODEL = "google/gemini-2.5-flash";

type RawRecipe = {
  title?: unknown;
  summary?: unknown;
  prepMinutes?: unknown;
  tags?: unknown;
  ingredients?: unknown;
  steps?: unknown;
};

function clampPrepMinutes(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return 45;
  return Math.max(10, Math.min(90, Math.round(parsed)));
}

function asStringArray(value: unknown, min: number, max: number): string[] {
  if (!Array.isArray(value)) return [];
  const items = value
    .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
    .filter(Boolean);
  if (items.length < min) return [];
  return items.slice(0, max);
}

function normalizeTags(value: unknown): RecipeTag[] {
  if (!Array.isArray(value)) return [];
  const tags: RecipeTag[] = [];
  for (const entry of value) {
    if (typeof entry !== "string") continue;
    const trimmed = entry.trim();
    if (isRecipeTag(trimmed) && !tags.includes(trimmed)) {
      tags.push(trimmed);
    }
  }
  return tags;
}

function normalizeRecipe(raw: RawRecipe): AiRecipeSuggestion | null {
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  const summary = typeof raw.summary === "string" ? raw.summary.trim() : "";
  if (!title || !summary) return null;

  const ingredients = asStringArray(raw.ingredients, 6, 12);
  const steps = asStringArray(raw.steps, 4, 6);
  if (ingredients.length < 6 || steps.length < 4) return null;

  return {
    title,
    summary,
    prepMinutes: clampPrepMinutes(raw.prepMinutes),
    tags: normalizeTags(raw.tags),
    ingredients,
    steps,
  };
}

function extractJsonValue(text: string): unknown {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("empty");
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(candidate);
}

function parseRecipesPayload(text: string): AiRecipeSuggestion[] {
  const parsed = extractJsonValue(text);
  let list: unknown[] | null = null;
  if (Array.isArray(parsed)) {
    list = parsed;
  } else if (
    parsed &&
    typeof parsed === "object" &&
    Array.isArray((parsed as { recipes?: unknown }).recipes)
  ) {
    list = (parsed as { recipes: unknown[] }).recipes;
  }
  if (!list || list.length === 0) {
    throw new Error("Ingen opskrifter i svaret.");
  }

  const recipes: AiRecipeSuggestion[] = [];
  const seen = new Set<string>();
  for (const entry of list) {
    if (!entry || typeof entry !== "object") continue;
    const normalized = normalizeRecipe(entry as RawRecipe);
    if (!normalized) continue;
    const key = normalized.title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    recipes.push(normalized);
    if (recipes.length >= 10) break;
  }

  if (recipes.length < 10) {
    throw new Error("AI returnerede for få gyldige opskrifter.");
  }
  return recipes;
}

function buildPrompt(
  ingredients: string,
  householdSize: number,
  existingTitles: string[],
): string {
  const size = Math.max(1, Math.min(12, Math.round(householdSize)));
  const avoid =
    existingTitles.length > 0
      ? `Undgå opskrifter med præcis samme titel som disse eksisterende retter: ${existingTitles.join(", ")}.`
      : "";

  return `Du er en erfaren dansk familiekok. Brugeren har disse ingredienser til rådighed:
${ingredients}

Opfind 10 forskellige, realistiske danske aftensmadsretter (hverdags- og weekendretter) til en børnefamilie på ${size} personer. Retterne skal tydeligt bruge brugerens ingredienser som hovedelement, men må gerne tilføje almindelige basisvarer (salt, peber, olie, løg, krydderier osv.).

${avoid}

Svar KUN med gyldig JSON: et array med præcis 10 objekter i denne form:
[
  {
    "title": "Dansk retnavn",
    "summary": "1-2 korte sætninger på dansk",
    "prepMinutes": 35,
    "tags": ["Hurtig"],
    "ingredients": ["600 g hakket oksekød", "..."],
    "steps": ["Kort trin på dansk", "..."]
  }
]

Krav:
- prepMinutes: tal mellem 10 og 90
- tags: kun værdier fra denne liste: ${RECIPE_TAGS.join(", ")}
- ingredients: 6-12 linjer på dansk med realistiske mængder skaleret til ${size} personer (opskriftsbasis er 4 personer)
- steps: 4-6 korte, konkrete trin på dansk
- Varier rettyper (gryderet, ovn, pasta, wok, pandestegt osv.)`;
}

function gatewayErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (/unauthenticated|AI_GATEWAY_API_KEY|OIDC/i.test(message)) {
    return "AI-tjenesten mangler adgang. Sæt AI_GATEWAY_API_KEY lokalt, eller deploy på Vercel med AI Gateway.";
  }
  if (/insufficient|credit|quota|billing/i.test(message)) {
    return "AI Gateway har ikke flere credits lige nu. Prøv igen senere.";
  }
  if (error instanceof Error && error.name === "AbortError") {
    return "Forespørgslen tog for lang tid. Prøv igen med færre ingredienser.";
  }
  if (/rate limit|429/i.test(message)) {
    return "For mange forespørgsler til AI lige nu. Vent et øjeblik og prøv igen.";
  }
  return "Opskriftsforslagene kunne ikke hentes lige nu. Prøv igen om lidt.";
}

async function callModel(prompt: string, model: string, withFallback: boolean) {
  return generateText({
    model,
    prompt,
    maxOutputTokens: 8000,
    ...(withFallback
      ? {
          providerOptions: {
            gateway: {
              models: [FALLBACK_MODEL],
            },
          },
        }
      : {}),
  });
}

export async function POST(request: Request) {
  let body: {
    ingredients?: string;
    householdSize?: number;
    existingTitles?: string[];
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Ugyldig JSON." },
      { status: 400 },
    );
  }

  const ingredients = String(body.ingredients ?? "").trim();
  if (!ingredients) {
    return NextResponse.json(
      { ok: false, error: "Skriv mindst én ingrediens." },
      { status: 400 },
    );
  }

  const householdSize =
    typeof body.householdSize === "number" && Number.isFinite(body.householdSize)
      ? body.householdSize
      : 4;
  const existingTitles = Array.isArray(body.existingTitles)
    ? body.existingTitles
        .filter((title): title is string => typeof title === "string")
        .map((title) => title.trim())
        .filter(Boolean)
        .slice(0, 80)
    : [];

  const prompt = buildPrompt(ingredients, householdSize, existingTitles);

  try {
    let text: string;
    try {
      const result = await callModel(prompt, PRIMARY_MODEL, true);
      text = result.text;
    } catch (primaryError) {
      const result = await callModel(prompt, FALLBACK_MODEL, false);
      text = result.text;
      if (!text?.trim()) {
        throw primaryError;
      }
    }

    const recipes = parseRecipesPayload(text);
    return NextResponse.json({ ok: true, recipes });
  } catch (error) {
    if (
      error instanceof SyntaxError ||
      (error instanceof Error &&
        /Ingen opskrifter|for få gyldige/i.test(error.message))
    ) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "AI svarede i et uventet format. Prøv igen — eller skriv færre ingredienser.",
        },
        { status: 502 },
      );
    }
    return NextResponse.json(
      { ok: false, error: gatewayErrorMessage(error) },
      { status: 500 },
    );
  }
}