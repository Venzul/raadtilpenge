"use client";

import { useMemo, useState } from "react";
import { recipeSearchText } from "./recipes";
import { RECIPE_TAGS, type FamilyRecipe, type RecipeTag } from "./types";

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
};

function newId() {
  return `r-${Math.random().toString(36).slice(2, 10)}`;
}

export default function RecipeCatalog({ recipes, onChange }: RecipeCatalogProps) {
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = needle
      ? recipes.filter((recipe) => recipeSearchText(recipe).includes(needle))
      : recipes;
    return [...filtered].sort((a, b) => {
      if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
      return a.title.localeCompare(b.title, "da");
    });
  }, [query, recipes]);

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
    });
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
        },
      ]);
    }
    resetForm();
  }

  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold text-zinc-900">Opskriftskartotek</h2>
      <p className="mt-1 text-sm text-zinc-600">
        Gem familiens egne retter. Favoritter og tags bruges til at foreslå mad,
        I plejer at kunne lide.
      </p>

      <label className="mt-3 block text-sm font-medium text-zinc-800">
        Søg i kartoteket
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="fx pasta, kylling, børnevenlig"
          className="mt-2 min-h-11 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm"
        />
      </label>

      <div className="mt-4 rounded-xl border border-zinc-200 bg-white p-4">
        <h3 className="font-medium text-zinc-900">
          {editingId ? "Ret opskrift" : "Tilføj opskrift"}
        </h3>
        <div className="mt-3 grid gap-3">
          <input
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
            placeholder="Titel"
            className="min-h-11 rounded-md border border-zinc-300 px-3 text-sm"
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
                      ? "bg-emerald-800 text-white"
                      : "border border-zinc-300 bg-white text-zinc-700"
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
            className="min-h-11 rounded-md border border-zinc-300 px-3 text-sm"
          />
          <input
            value={form.link}
            onChange={(event) => setForm({ ...form, link: event.target.value })}
            placeholder="Link (valgfrit)"
            className="min-h-11 rounded-md border border-zinc-300 px-3 text-sm"
          />
          <textarea
            value={form.notes}
            onChange={(event) => setForm({ ...form, notes: event.target.value })}
            placeholder="Noter (valgfrit)"
            className="min-h-20 rounded-md border border-zinc-300 px-3 py-2 text-sm"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={saveRecipe}
              className="min-h-11 rounded-md bg-zinc-900 px-3 py-2 text-sm font-medium text-white"
            >
              {editingId ? "Gem ændringer" : "Tilføj opskrift"}
            </button>
            {editingId ? (
              <button
                type="button"
                onClick={resetForm}
                className="min-h-11 rounded-md border border-zinc-300 px-3 py-2 text-sm"
              >
                Annuller
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-zinc-300 bg-white p-4 text-sm text-zinc-600">
          Ingen opskrifter endnu. Tilføj familiens favoritter, så madplanen kan
          bruge dem.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {visible.map((recipe) => (
            <li
              key={recipe.id}
              className="rounded-xl border border-zinc-200 bg-white p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-zinc-900">{recipe.title}</p>
                  <p className="mt-1 text-xs text-zinc-500">
                    {recipe.tags.join(" · ") || "Ingen tags"}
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
                  className={`min-h-10 rounded-md px-3 text-sm font-medium ${
                    recipe.favorite
                      ? "bg-amber-100 text-amber-900"
                      : "border border-zinc-300 text-zinc-700"
                  }`}
                >
                  {recipe.favorite ? "Favorit" : "Markér favorit"}
                </button>
              </div>
              <p className="mt-2 text-sm text-zinc-600">
                {recipe.ingredients.join(", ") || "Ingen ingredienser angivet"}
              </p>
              {recipe.notes ? (
                <p className="mt-1 text-sm text-zinc-500">{recipe.notes}</p>
              ) : null}
              {recipe.link ? (
                <a
                  href={recipe.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-block text-sm text-emerald-800 underline"
                >
                  Åbn link
                </a>
              ) : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => startEdit(recipe)}
                  className="min-h-10 rounded-md border border-zinc-300 px-3 text-sm"
                >
                  Rediger
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChange(recipes.filter((entry) => entry.id !== recipe.id))
                  }
                  className="min-h-10 rounded-md px-3 text-sm text-rose-700"
                >
                  Slet
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
