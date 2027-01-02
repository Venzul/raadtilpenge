"use client";

import AiRecipeFinder from "./AiRecipeFinder";
import MadplanNav from "./MadplanNav";
import MadplanSection, { MadplanFoldControls } from "./MadplanSection";
import RecipeCatalog from "./RecipeCatalog";
import SyncStatusBadge from "./SyncStatusBadge";
import { applySuggestions } from "./logic";
import { saveMadplan } from "./storage";
import { mp } from "./theme";
import type { FamilyRecipe, MadplanState } from "./types";
import { useMadplanState } from "./useMadplanState";

export default function RecipesApp() {
  const state = useMadplanState();

  function persist(next: MadplanState) {
    saveMadplan(next.autoRefresh ? applySuggestions(next, false) : next);
  }

  function updateRecipes(recipes: FamilyRecipe[]) {
    persist({ ...state, recipes });
  }

  return (
    <main className={`${mp.page} max-w-3xl`}>
      <header className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1E7A56]">
            Familiens køkken
          </p>
          <h1 className={`mt-1 ${mp.title}`}>Opskrifter</h1>
          <p className="mt-1 max-w-xl text-sm leading-6 text-[#6B645A]">
            Gem familiens egne retter. Favoritter, tags og frostvarer bruges,
            når madplanen foreslår aftensmad.
          </p>
        </div>
        <SyncStatusBadge />
      </header>
      <MadplanNav recipeCount={state.recipes.length} />
      <MadplanFoldControls />
      <MadplanSection
        id="ai-recipes"
        title="Få 10 AI-opskriftsforslag ud fra dine ingredienser"
        tone="green"
      >
        <AiRecipeFinder state={state} onPersist={persist} />
      </MadplanSection>
      <RecipeCatalog recipes={state.recipes} onChange={updateRecipes} />
    </main>
  );
}
