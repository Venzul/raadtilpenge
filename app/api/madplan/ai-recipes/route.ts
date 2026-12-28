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
const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const GEMINI_REQUEST_TIMEOUT_MS = 25_000;
const GEMINI_TRANSIENT_RETRY_DELAY_MS = 600;

function getGeminiModelFallbacks(): string[] {
  const raw = [
    process.env.GEMINI_MODEL?.trim(),
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-3-flash",
    "gemini-2.5-flash-lite",
  ];
  const seen = new Set<string>();
  const models: string[] = [];
  for (const entry of raw) {
    if (!entry) continue;
    if (seen.has(entry)) continue;
    seen.add(entry);
    models.push(entry);
  }
  return models;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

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

function buildSystemPrompt(): string {
  return "Du er en erfaren dansk familiekok. Følg brugerens instruktioner præcist og svar kun med gyldig JSON.";
}

function buildUserPrompt(
  ingredients: string,
  householdSize: number,
  existingTitles: string[],
): string {
  const size = Math.max(1, Math.min(12, Math.round(householdSize)));
  const avoid =
    existingTitles.length > 0
      ? `Undgå opskrifter med præcis samme titel som disse eksisterende retter: ${existingTitles.join(", ")}.`
      : "";

  return `Brugeren har disse ingredienser til rådighed:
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

function buildPrompt(
  ingredients: string,
  householdSize: number,
  existingTitles: string[],
): string {
  return `${buildSystemPrompt()}\n\n${buildUserPrompt(ingredients, householdSize, existingTitles)}`;
}

type GeminiErrorKind = "auth" | "rate_limit" | "quota" | "timeout" | "generic";

function geminiHttpErrorMessage(
  status: number,
  bodyText: string,
): { message: string; kind: GeminiErrorKind } {
  const lower = bodyText.toLowerCase();
  if (
    status === 401 ||
    status === 403 ||
    (status === 400 &&
      /api.?key|invalid|permission|unauthenticated/i.test(bodyText))
  ) {
    return {
      message:
        "GEMINI_API_KEY er ugyldig eller mangler adgang. Tjek nøglen i Google AI Studio.",
      kind: "auth",
    };
  }
  if (status === 429 || /rate.?limit|resource.?exhausted/i.test(lower)) {
    return {
      message:
        "For mange forespørgsler til Gemini lige nu. Vent et øjeblik og prøv igen.",
      kind: "rate_limit",
    };
  }
  if (/quota|billing|exceeded your current quota/i.test(lower)) {
    return {
      message:
        "Gemini-kvoten er opbrugt. Prøv igen senere eller opgrader i Google AI Studio.",
      kind: "quota",
    };
  }
  return {
    message: "Opskriftsforslagene kunne ikke hentes fra Gemini. Prøv igen om lidt.",
    kind: "generic",
  };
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

function extractGeminiText(payload: unknown): string {
  if (!payload || typeof payload !== "object") {
    throw new Error("Tomt svar fra Gemini.");
  }
  const candidates = (payload as { candidates?: unknown }).candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) {
    const block = (payload as { promptFeedback?: { blockReason?: string } })
      .promptFeedback;
    if (block?.blockReason) {
      throw new Error(`Gemini blokerede forespørgslen: ${block.blockReason}`);
    }
    throw new Error("Ingen kandidater i Geminis svar.");
  }
  const parts = (
    candidates[0] as { content?: { parts?: unknown } }
  ).content?.parts;
  if (!Array.isArray(parts)) {
    throw new Error("Uventet svarformat fra Gemini.");
  }
  const text = parts
    .map((part) =>
      part &&
      typeof part === "object" &&
      typeof (part as { text?: unknown }).text === "string"
        ? (part as { text: string }).text
        : "",
    )
    .join("");
  if (!text.trim()) {
    throw new Error("Tom tekst i Geminis svar.");
  }
  return text;
}

function isTransientGeminiHttpStatus(status: number): boolean {
  return status === 503 || status === 429 || status === 404;
}

async function fetchGeminiModelText(
  model: string,
  systemPrompt: string,
  userPrompt: string,
  geminiApiKey: string,
): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    GEMINI_REQUEST_TIMEOUT_MS,
  );

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": geminiApiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.7,
          maxOutputTokens: 8192,
        },
      }),
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw Object.assign(new Error("Gemini-timeout"), {
        geminiKind: "timeout" as const,
      });
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }

  const bodyText = await response.text();
  if (!response.ok) {
    const truncatedBody = bodyText.slice(0, 500);
    console.error(
      `[madplan/ai-recipes] Gemini model ${model} failed: HTTP ${response.status}`,
      truncatedBody,
    );
    const { message, kind } = geminiHttpErrorMessage(response.status, bodyText);
    throw Object.assign(new Error(message), {
      geminiKind: kind,
      geminiHttpStatus: response.status,
    });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(bodyText) as unknown;
  } catch (parseError) {
    console.error(
      "[madplan/ai-recipes] Gemini response JSON parse failed:",
      parseError instanceof Error ? parseError.message : parseError,
      bodyText.slice(0, 500),
    );
    throw new Error("Gemini returnerede ugyldig JSON.");
  }
  return extractGeminiText(payload);
}

async function callGeminiDirect(
  systemPrompt: string,
  userPrompt: string,
  geminiApiKey: string,
): Promise<string> {
  const models = getGeminiModelFallbacks();
  if (models.length === 0) {
    models.push(DEFAULT_GEMINI_MODEL);
  }

  let lastTransientError: Error | null = null;
  let allFailuresWereTransient = true;

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    try {
      return await fetchGeminiModelText(
        model,
        systemPrompt,
        userPrompt,
        geminiApiKey,
      );
    } catch (error) {
      if (!(error instanceof Error)) {
        allFailuresWereTransient = false;
        throw error;
      }

      const httpStatus =
        error &&
        typeof error === "object" &&
        "geminiHttpStatus" in error &&
        typeof (error as { geminiHttpStatus?: unknown }).geminiHttpStatus ===
          "number"
          ? (error as { geminiHttpStatus: number }).geminiHttpStatus
          : undefined;

      const kind = (error as { geminiKind?: GeminiErrorKind }).geminiKind;
      if (kind === "auth") {
        throw error;
      }

      if (httpStatus !== undefined && isTransientGeminiHttpStatus(httpStatus)) {
        lastTransientError = error;
        const hasMore = i < models.length - 1;
        if (hasMore && httpStatus === 503) {
          await sleep(GEMINI_TRANSIENT_RETRY_DELAY_MS);
        }
        continue;
      }

      allFailuresWereTransient = false;
      throw error;
    }
  }

  if (allFailuresWereTransient && lastTransientError) {
    throw Object.assign(
      new Error(
        "Gemini har kortvarigt travlt lige nu. Prøv igen om et øjeblik.",
      ),
      { geminiKind: "rate_limit" as const },
    );
  }

  throw (
    lastTransientError ??
    new Error(
      "Opskriftsforslagene kunne ikke hentes fra Gemini. Prøv igen om lidt.",
    )
  );
}

function resolveAiErrorMessage(error: unknown, usedGeminiDirect: boolean): string {
  if (usedGeminiDirect && error && typeof error === "object" && "geminiKind" in error) {
    const kind = (error as { geminiKind?: GeminiErrorKind }).geminiKind;
    if (kind === "timeout") {
      return "Forespørgslen til Gemini tog for lang tid. Prøv igen med færre ingredienser.";
    }
    if (error instanceof Error && error.message) {
      return error.message;
    }
  }
  return gatewayErrorMessage(error);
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

  const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
  const systemPrompt = buildSystemPrompt();
  const userPrompt = buildUserPrompt(
    ingredients,
    householdSize,
    existingTitles,
  );
  const prompt = buildPrompt(ingredients, householdSize, existingTitles);

  const usedGeminiDirect = Boolean(geminiApiKey);

  try {
    let text: string;
    if (geminiApiKey) {
      text = await callGeminiDirect(systemPrompt, userPrompt, geminiApiKey);
    } else {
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
    }

    let recipes: AiRecipeSuggestion[];
    try {
      recipes = parseRecipesPayload(text);
    } catch (parseError) {
      console.error(
        "[madplan/ai-recipes] Recipe payload parse/normalize failed:",
        parseError instanceof Error ? parseError.message : parseError,
        text.slice(0, 500),
      );
      throw parseError;
    }
    return NextResponse.json({ ok: true, recipes });
  } catch (error) {
    if (
      error instanceof SyntaxError ||
      (error instanceof Error &&
        /Ingen opskrifter|for få gyldige|Tomt svar|Uventet svarformat|Tom tekst|ugyldig JSON/i.test(
          error.message,
        ))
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
    const geminiKind =
      usedGeminiDirect &&
      error &&
      typeof error === "object" &&
      "geminiKind" in error
        ? (error as { geminiKind?: GeminiErrorKind }).geminiKind
        : undefined;
    const status = geminiKind === "rate_limit" ? 429 : 500;
    return NextResponse.json(
      { ok: false, error: resolveAiErrorMessage(error, usedGeminiDirect) },
      { status },
    );
  }
}