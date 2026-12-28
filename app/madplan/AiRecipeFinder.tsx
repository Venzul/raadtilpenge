"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import {
  aiRecipeCatalogId,
  stepsToNotes,
  type AiRecipeSuggestion,
} from "./ai-recipe-types";
import { plannedWeekInfo } from "./calendar";
import { activeWeekdays, WEEKDAYS } from "./logic";
import { recipeDishId } from "./recipes";
import { mp } from "./theme";
import type { FamilyRecipe, MadplanState, WeekdayId } from "./types";

type AiRecipeFinderProps = {
  state: MadplanState;
  onPersist: (next: MadplanState) => void;
};

function copenhagenIsoDate(): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Copenhagen",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

function findRecipeByTitle(
  recipes: FamilyRecipe[],
  title: string,
): FamilyRecipe | undefined {
  const needle = title.trim().toLowerCase();
  return recipes.find((recipe) => recipe.title.trim().toLowerCase() === needle);
}

function ensurePlanCoversDay(state: MadplanState, dayId: WeekdayId): MadplanState {
  const index = WEEKDAYS.findIndex((day) => day.id === dayId);
  if (index < 0) return state;
  const needed = index + 1;
  if (state.planDays >= needed) return state;
  return { ...state, planDays: needed };
}

function suggestionToRecipe(
  suggestion: AiRecipeSuggestion,
  existing?: FamilyRecipe,
): FamilyRecipe {
  if (existing) return existing;
  return {
    id: aiRecipeCatalogId(suggestion.title, suggestion.ingredients),
    title: suggestion.title,
    tags: suggestion.tags,
    ingredients: suggestion.ingredients,
    link: "",
    notes: stepsToNotes(suggestion.steps),
    favorite: false,
    prepMinutes: suggestion.prepMinutes,
  };
}

export default function AiRecipeFinder({ state, onPersist }: AiRecipeFinderProps) {
  const [ingredients, setIngredients] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<AiRecipeSuggestion[]>([]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [planDayByTitle, setPlanDayByTitle] = useState<Record<string, WeekdayId>>(
    {},
  );
  const [toast, setToast] = useState<string | null>(null);

  const weekInfo = useMemo(() => plannedWeekInfo(), []);

  const todayIso = useMemo(() => copenhagenIsoDate(), []);

  const todayDayId = useMemo((): WeekdayId => {
    const match = WEEKDAYS.find(
      (day) => weekInfo.isoDateByDay[day.id] === todayIso,
    );
    return match?.id ?? "mandag";
  }, [todayIso, weekInfo.isoDateByDay]);

  const orderedDays = useMemo(() => {
    const active = activeWeekdays(state.planDays);
    const activeIds = new Set(active.map((day) => day.id));
    return [...active, ...WEEKDAYS.filter((day) => !activeIds.has(day.id))];
  }, [state.planDays]);

  const defaultPlanDay = useMemo((): WeekdayId => {
    const active = activeWeekdays(state.planDays);
    const empty = active.find((day) => !state.week[day.id]);
    if (empty) return empty.id;
    if (active.some((day) => day.id === todayDayId)) return todayDayId;
    return active[0]?.id ?? "mandag";
  }, [state.planDays, state.week, todayDayId]);

  const freezerChips = useMemo(() => {
    const names = new Set<string>();
    for (const unit of state.freezers) {
      for (const drawer of unit.drawers) {
        for (const item of drawer.items) {
          if (item.qty > 0) {
            const label = item.name.trim();
            if (label) names.add(label);
          }
        }
      }
    }
    return [...names].sort((a, b) => a.localeCompare(b, "da"));
  }, [state.freezers]);

  const catalogTitleSet = useMemo(() => {
    const set = new Set<string>();
    for (const recipe of state.recipes) {
      set.add(recipe.title.trim().toLowerCase());
    }
    return set;
  }, [state.recipes]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 6000);
  }, []);

  function appendIngredient(name: string) {
    setIngredients((current) => {
      const trimmed = name.trim();
      if (!trimmed) return current;
      if (!current.trim()) return trimmed;
      const parts = current
        .split(/[,;]/)
        .map((part) => part.trim().toLowerCase())
        .filter(Boolean);
      if (parts.includes(trimmed.toLowerCase())) return current;
      return `${current.replace(/[,;]\s*$/, "")}, ${trimmed}`;
    });
  }

  async function findRecipes() {
    const query = ingredients.trim();
    if (!query) {
      setError("Skriv mindst én ingrediens.");
      return;
    }
    setLoading(true);
    setError(null);
    setSuggestions([]);
    setExpanded({});
    try {
      const response = await fetch("/api/madplan/ai-recipes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ingredients: query,
          householdSize: state.householdSize,
          existingTitles: state.recipes.map((recipe) => recipe.title),
        }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
        recipes?: AiRecipeSuggestion[];
      };
      if (!response.ok || !payload.ok || !payload.recipes) {
        throw new Error(
          payload.error || "Opskriftsforslagene kunne ikke hentes.",
        );
      }
      setSuggestions(payload.recipes);
      const initialDays: Record<string, WeekdayId> = {};
      for (const recipe of payload.recipes) {
        initialDays[recipe.title] = defaultPlanDay;
      }
      setPlanDayByTitle(initialDays);
    } catch (fetchError) {
      const message =
        fetchError instanceof Error
          ? fetchError.message
          : "Opskriftsforslagene kunne ikke hentes.";
      setError(
        /fetch failed|failed to fetch|network/i.test(message)
          ? "Kunne ikke kontakte serveren. Tjek forbindelsen og prøv igen."
          : message,
      );
    } finally {
      setLoading(false);
    }
  }

  function addToCatalog(suggestion: AiRecipeSuggestion) {
    const existing = findRecipeByTitle(state.recipes, suggestion.title);
    if (existing) return;
    const recipe = suggestionToRecipe(suggestion);
    onPersist({ ...state, recipes: [...state.recipes, recipe] });
    showToast(`"${suggestion.title}" er gemt i kartoteket.`);
  }

  function addToWeekPlan(suggestion: AiRecipeSuggestion) {
    const dayId =
      planDayByTitle[suggestion.title] ?? defaultPlanDay;
    const existing = findRecipeByTitle(state.recipes, suggestion.title);
    const recipe = suggestionToRecipe(suggestion, existing);
    const recipes = existing
      ? state.recipes
      : [...state.recipes, recipe];
    const lockedDays = state.lockedDays.includes(dayId)
      ? state.lockedDays
      : [...state.lockedDays, dayId];
    let next: MadplanState = {
      ...state,
      recipes,
      week: { ...state.week, [dayId]: recipeDishId(recipe.id) },
      lockedDays,
    };
    next = ensurePlanCoversDay(next, dayId);
    onPersist(next);
    const dayLabel =
      WEEKDAYS.find((day) => day.id === dayId)?.label ?? dayId;
    showToast(
      `Tilføjet til ${dayLabel.toLowerCase()} i ugens madplan og gemt i kartoteket.`,
    );
  }

  return (
    <section
      className={`mt-6 ${mp.cardPad} bg-[#FAF8F4]`}
      aria-labelledby="ai-opskrifter-heading"
    >
      <h2
        id="ai-opskrifter-heading"
        className="text-lg font-semibold tracking-tight text-[#2A2722]"
      >
        Få 10 AI-opskriftsforslag ud fra dine ingredienser
      </h2>
      <p className="mt-1 text-sm leading-6 text-[#6B645A]">
        Har I kød eller grønt i fryseren og mangler inspiration? Skriv hvad I
        har — AI foreslår 10 hverdagsretter, som I kan gemme eller lægge direkte
        på madplanen.
      </p>

      {toast ? (
        <div
          className="mt-3 rounded-xl border border-[#1E7A56]/25 bg-[#E8F5EE] px-4 py-3 text-sm text-[#166547]"
          role="status"
        >
          {toast}{" "}
          <Link href="/madplan" className="font-semibold underline">
            Åbn madplan
          </Link>
        </div>
      ) : null}

      <label className="mt-4 block text-sm font-medium text-[#2A2722]">
        Ingredienser
        <input
          value={ingredients}
          onChange={(event) => setIngredients(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void findRecipes();
            }
          }}
          placeholder="fx hakket oksekød, gulerødder, fløde"
          className={`mt-2 ${mp.input}`}
        />
      </label>

      {freezerChips.length > 0 ? (
        <div className="mt-3">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#8A8175]">
            Hurtig fra fryseren
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {freezerChips.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => appendIngredient(name)}
                className={`${mp.chip} border border-[#E8E3D9] bg-white text-[#3F3A33] hover:bg-[#F3EFE6]`}
              >
                + {name}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void findRecipes()}
          disabled={loading}
          className={mp.btnPrimary}
        >
          {loading ? "Finder 10 opskrifter…" : "Find 10 opskrifter"}
        </button>
      </div>

      {error ? (
        <p className="mt-3 text-sm text-[#B42318]">{error}</p>
      ) : null}

      {suggestions.length > 0 ? (
        <ul className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
          {suggestions.map((suggestion) => {
            const inCatalog =
              catalogTitleSet.has(suggestion.title.trim().toLowerCase());
            const detailOpen = expanded[suggestion.title] ?? false;
            const planDay =
              planDayByTitle[suggestion.title] ?? defaultPlanDay;
            return (
              <li
                key={suggestion.title}
                className="rounded-2xl border border-[#E8E3D9] bg-white p-4 shadow-[0_8px_24px_rgba(62,48,28,0.05)]"
              >
                <p className="font-semibold text-[#2A2722]">{suggestion.title}</p>
                <p className="mt-1 text-xs text-[#8A8175]">
                  {[
                    `ca. ${suggestion.prepMinutes} min.`,
                    suggestion.tags.length
                      ? suggestion.tags.join(" · ")
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <p className="mt-2 text-sm leading-6 text-[#6B645A]">
                  {suggestion.summary}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setExpanded((current) => ({
                      ...current,
                      [suggestion.title]: !detailOpen,
                    }))
                  }
                  className="mt-2 text-sm font-medium text-[#1E7A56] underline"
                >
                  {detailOpen
                    ? "Skjul ingredienser og fremgangsmåde"
                    : "Se ingredienser og fremgangsmåde"}
                </button>
                {detailOpen ? (
                  <div className="mt-3 space-y-3 text-sm text-[#5C564C]">
                    <div>
                      <p className="font-medium text-[#2A2722]">Ingredienser</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-5">
                        {suggestion.ingredients.map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="font-medium text-[#2A2722]">Fremgangsmåde</p>
                      <ol className="mt-1 list-decimal space-y-1 pl-5">
                        {suggestion.steps.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ol>
                    </div>
                  </div>
                ) : null}

                <div className="mt-4 flex flex-col gap-2 border-t border-[#F0EBE2] pt-4">
                  <button
                    type="button"
                    onClick={() => addToCatalog(suggestion)}
                    disabled={inCatalog}
                    className={
                      inCatalog
                        ? "min-h-11 rounded-xl border border-[#E8E3D9] bg-[#FAF8F3] px-3 text-sm font-medium text-[#8A8175]"
                        : mp.btnSecondary
                    }
                  >
                    {inCatalog ? "I kartoteket ✓" : "Tilføj til kartotek"}
                  </button>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <label className="flex-1 text-sm text-[#5C564C]">
                      <span className="sr-only">Ugedag på madplanen</span>
                      <select
                        value={planDay}
                        onChange={(event) =>
                          setPlanDayByTitle((current) => ({
                            ...current,
                            [suggestion.title]: event.target.value as WeekdayId,
                          }))
                        }
                        className={`${mp.input} min-h-11`}
                      >
                        {orderedDays.map((day) => (
                          <option key={day.id} value={day.id}>
                            {day.label} ({weekInfo.dateByDay[day.id]})
                            {weekInfo.isoDateByDay[day.id] === todayIso
                              ? " · i dag"
                              : ""}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      onClick={() => addToWeekPlan(suggestion)}
                      className={`${mp.btnWarm} sm:shrink-0`}
                    >
                      Sæt på madplan
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}