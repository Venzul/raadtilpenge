"use client";

import MadplanNav from "./MadplanNav";
import RecipeCatalog from "./RecipeCatalog";
import SyncStatusBadge from "./SyncStatusBadge";
import { applySuggestions } from "./logic";
import { saveMadplan } from "./storage";
import type { FamilyRecipe } from "./types";
import { useMadplanState } from "./useMadplanState";

export default function RecipesApp() {
  const state = useMadplanState();

  function updateRecipes(recipes: FamilyRecipe[]) {
    const next = { ...state, recipes };
    saveMadplan(next.autoRefresh ? applySuggestions(next, false) : next);
  }

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-5 pb-20 sm:px-6 sm:py-8">
      <MadplanNav recipeCount={state.recipes.length} />
      <SyncStatusBadge />
      <header className="mb-5">
        <p className="text-sm font-medium text-emerald-800">Familiens madplan</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900">
          Opskriftskartotek
        </h1>
        <p className="mt-2 text-sm leading-6 text-zinc-600">
          Gem familiens egne retter. Favoritter, tags og frostvarer i
          opskrifterne bruges, når madplanen foreslår aftensmad.
        </p>
      </header>
      <RecipeCatalog recipes={state.recipes} onChange={updateRecipes} />
    </main>
  );
}
