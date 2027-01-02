"use client";

import { useMemo, useState } from "react";
import DishHealthBadge from "./DishHealthBadge";
import MadplanSection from "./MadplanSection";
import RecipeFilterBar from "./RecipeFilterBar";
import { DEFAULT_RECIPE_FILTER } from "./logic";
import {
  catalogRecipeIndex,
  catalogRecipeMatchesFilter,
  sortCatalogRecipes,
} from "./recipe-index";
import { mp } from "./theme";
import {
  RECIPE_TAGS,
  type CatalogSort,
  type FamilyRecipe,
  type RecipeFilter,
  type RecipeTag,
} from "./types";

type RecipeCatalogProps = {
  recipes: FamilyRecipe[];
  onChange: (recipes: FamilyRecipe[]) => void;
};

const EMPTY_FORM = {
  title: "",
  tags: [] as RecipeTag[],
  ingredients: "",
  link: "",
  notes: "",
  prepMinutes: "",
};

function newId() {
  return `r-${Math.random().toString(36).slice(2, 10)}`;
}

export default function RecipeCatalog({ recipes, onChange }: RecipeCatalogProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<RecipeFilter>({
    ...DEFAULT_RECIPE_FILTER,
    tags: [],
  });
  const [sort, setSort] = useState<CatalogSort>("standard");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [importUrl, setImportUrl] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const indexed = useMemo(() => catalogRecipeIndex(recipes), [recipes]);
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = indexed.filter((entry) =>
      catalogRecipeMatchesFilter(entry, filter, needle),
    );
    return sortCatalogRecipes(filtered, sort);
  }, [filter, indexed, query, sort]);

  function toggleTag(tag: RecipeTag) {
    setForm((current) => ({
      ...current,
      tags: current.tags.includes(tag)
        ? current.tags.filter((entry) => entry !== tag)
        : [...current.tags, tag],
    }));
  }

  function startEdit(recipe: FamilyRecipe) {
    setEditingId(recipe.id);
    setForm({
      title: recipe.title,
      tags: recipe.tags,
      ingredients: recipe.ingredients.join(", "),
      link: recipe.link,
      notes: recipe.notes,
      prepMinutes: recipe.prepMinutes ? String(recipe.prepMinutes) : "",
    });
    window.setTimeout(() => {
      document.getElementById("opskrift-form")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 0);
  }

  function resetForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  function saveRecipe() {
    const title = form.title.trim();
    if (!title) return;
    const ingredients = form.ingredients
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    const prepMinutes = Number(form.prepMinutes);
    const parsedPrep =
      form.prepMinutes.trim() && Number.isFinite(prepMinutes) && prepMinutes > 0
        ? Math.round(prepMinutes)
        : undefined;
    if (editingId) {
      onChange(
        recipes.map((recipe) =>
          recipe.id === editingId
            ? {
                ...recipe,
                title,
                tags: form.tags,
                ingredients,
                link: form.link.trim(),
                notes: form.notes.trim(),
                prepMinutes: parsedPrep,
              }
            : recipe,
        ),
      );
    } else {
      onChange([
        ...recipes,
        {
          id: newId(),
          title,
          tags: form.tags,
          ingredients,
          link: form.link.trim(),
          notes: form.notes.trim(),
          favorite: false,
          prepMinutes: parsedPrep,
        },
      ]);
    }
    resetForm();
  }

  async function importFromLink() {
    const url = importUrl.trim();
    if (!url) return;
    setImporting(true);
    setImportError(null);
    try {
      const response = await fetch("/api/madplan/import-recipe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
        recipe?: {
          title: string;
          ingredients: string[];
          prepMinutes: number | null;
          link: string;
          notes: string;
          tags: RecipeTag[];
        };
      };
      if (!response.ok || !payload.ok || !payload.recipe) {
        throw new Error(payload.error || "Opskriften kunne ikke importeres.");
      }
      setEditingId(null);
      setForm({
        title: payload.recipe.title,
        tags: payload.recipe.tags,
        ingredients: payload.recipe.ingredients.join(", "),
        link: payload.recipe.link,
        notes: payload.recipe.notes,
        prepMinutes: payload.recipe.prepMinutes
          ? String(payload.recipe.prepMinutes)
          : "",
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Opskriften kunne ikke importeres.";
      setImportError(
        /fetch failed|failed to fetch|network/i.test(message)
          ? "Opskriften kunne ikke hentes. Tjek linket og prøv igen."
          : message,
      );
    } finally {
      setImporting(false);
    }
  }

  return (
    <>
    <MadplanSection
      id="recipe-catalog"
      title="Opskriftskartotek"
      subtitle={`${recipes.length} gemte opskrifter`}
    >
      <label className="block text-sm font-medium text-[#2A2722]">
        Søg i kartoteket
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="fx pasta, kylling, børnevenlig"
          className={`mt-2 ${mp.input}`}
        />
      </label>

      <div className="mt-3">
        <RecipeFilterBar
          variant="catalog"
          filter={filter}
          matchCount={visible.length}
          totalCount={recipes.length}
          onChange={setFilter}
          sort={sort}
          onSortChange={setSort}
        />
      </div>
      <p className="mt-3 text-sm text-[#6B645A]">
        Viser {visible.length} af {recipes.length} opskrifter
      </p>

      {recipes.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-[#E8E3D9] bg-white p-4 text-sm leading-6 text-[#6B645A]">
          Ingen opskrifter endnu. Tilføj familiens favoritter, så madplanen kan
          bruge dem.
        </p>
      ) : visible.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-[#E8E3D9] bg-white p-4 text-sm leading-6 text-[#6B645A]">
          Ingen opskrifter matcher søgning eller filtre. Prøv at løsne filteret
          eller nulstille det.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {visible.map(({ recipe, dish }) => (
            <li
              key={recipe.id}
              className={mp.cardPad}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-[#2A2722]">{recipe.title}</p>
                  <p className="mt-1 text-xs text-[#8A8175]">
                    {[
                      recipe.tags.join(" · ") || "Ingen tags",
                      recipe.prepMinutes ? `${recipe.prepMinutes} min.` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onChange(
                      recipes.map((entry) =>
                        entry.id === recipe.id
                          ? { ...entry, favorite: !entry.favorite }
                          : entry,
                      ),
                    )
                  }
                  className={`min-h-10 rounded-full px-3 text-sm font-medium ${
                    recipe.favorite
                      ? "bg-[#FFF1EA] text-[#D96B38]"
                      : "border border-[#E8E3D9] text-[#5C564C]"
                  }`}
                >
                  {recipe.favorite ? "Favorit" : "Markér favorit"}
                </button>
              </div>
              <div className="mt-2">
                <DishHealthBadge
                  dish={dish}
                  showScore
                  fullWidth
                />
              </div>
              <p className="mt-2 text-sm leading-6 text-[#6B645A]">
                {recipe.ingredients.join(", ") || "Ingen ingredienser angivet"}
              </p>
              {recipe.notes ? (
                <p className="mt-1 text-sm text-[#8A8175]">{recipe.notes}</p>
              ) : null}
              {recipe.link ? (
                <a
                  href={recipe.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-block text-sm text-[#1E7A56] underline"
                >
                  Åbn link
                </a>
              ) : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => startEdit(recipe)}
                  className={mp.btnSecondary}
                >
                  Rediger
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChange(recipes.filter((entry) => entry.id !== recipe.id))
                  }
                  className="min-h-11 rounded-xl px-3 text-sm text-[#B42318]"
                >
                  Slet
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </MadplanSection>

      <MadplanSection id="recipe-import" title="Importér fra link">
        <h2 className="sr-only">Importér fra link</h2>
        <p className="mt-1 text-sm leading-6 text-[#6B645A]">
          Indsæt et link til en opskrift. Titel, ingredienser, tid og tags
          udfyldes, så I kan rette dem inden I gemmer.
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            value={importUrl}
            onChange={(event) => setImportUrl(event.target.value)}
            placeholder="https://..."
            className={mp.input}
          />
          <button
            type="button"
            onClick={() => void importFromLink()}
            disabled={importing}
            className={`${mp.btnPrimary} sm:shrink-0`}
          >
            {importing ? "Henter…" : "Importér fra link"}
          </button>
        </div>
        {importError ? (
          <p className="mt-2 text-sm text-[#B42318]">{importError}</p>
        ) : null}
      </MadplanSection>

      <MadplanSection
        id="recipe-form"
        title={editingId ? "Ret opskrift" : "Tilføj opskrift"}
      >
      <div id="opskrift-form">
        <div className="mt-3 grid gap-3">
          <input
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
            placeholder="Titel"
            className={mp.input}
          />
          <div className="flex flex-wrap gap-2">
            {RECIPE_TAGS.map((tag) => {
              const active = form.tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className={`min-h-10 rounded-full px-3 text-xs font-medium ${
                    active
                      ? "bg-[#1E7A56] text-white"
                      : "border border-[#E8E3D9] bg-white text-[#5C564C]"
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
          <input
            value={form.ingredients}
            onChange={(event) =>
              setForm({ ...form, ingredients: event.target.value })
            }
            placeholder="Nøgleingredienser, adskilt med komma"
            className={mp.input}
          />
          <input
            value={form.prepMinutes}
            onChange={(event) =>
              setForm({ ...form, prepMinutes: event.target.value })
            }
            placeholder="Tilberedningstid i minutter (valgfrit)"
            inputMode="numeric"
            className={mp.input}
          />
          <input
            value={form.link}
            onChange={(event) => setForm({ ...form, link: event.target.value })}
            placeholder="Link (valgfrit)"
            className={mp.input}
          />
          <textarea
            value={form.notes}
            onChange={(event) => setForm({ ...form, notes: event.target.value })}
            placeholder="Noter (valgfrit)"
            className="min-h-20 rounded-xl border border-[#E8E3D9] bg-white px-3 py-2 text-sm text-[#2A2722] outline-none focus:border-[#1E7A56] focus:ring-4 focus:ring-[#1E7A56]/20"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={saveRecipe}
              className={mp.btnPrimary}
            >
              {editingId ? "Gem ændringer" : "Tilføj opskrift"}
            </button>
            {editingId ? (
              <button
                type="button"
                onClick={resetForm}
                className={mp.btnSecondary}
              >
                Annuller
              </button>
            ) : null}
          </div>
        </div>
      </div>
      </MadplanSection>
    </>
  );
}
