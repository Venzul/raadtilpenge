import { dishHealthScore } from "./logic";
import { nutritionForDish } from "./nutrition";
import { cachedDishTags, recipeSearchText, recipeToDish } from "./recipes";
import type {
  CatalogSort,
  Dish,
  FamilyRecipe,
  NutritionEstimate,
  RecipeFilter,
} from "./types";

export type CatalogRecipeIndexEntry = {
  recipe: FamilyRecipe;
  dish: Dish;
  healthScore: number;
  tags: string[];
  searchText: string;
  nutrition: NutritionEstimate;
  prepMinutes: number;
};

const catalogIndexCache = new WeakMap<FamilyRecipe[], CatalogRecipeIndexEntry[]>();

export function catalogRecipeIndex(
  recipes: FamilyRecipe[],
): CatalogRecipeIndexEntry[] {
  const cached = catalogIndexCache.get(recipes);
  if (cached) return cached;
  const index = recipes.map((recipe) => {
    const dish = recipeToDish(recipe);
    return {
      recipe,
      dish,
      healthScore: dishHealthScore(dish),
      tags: cachedDishTags(dish),
      searchText: recipeSearchText(recipe),
      nutrition: nutritionForDish(dish),
      prepMinutes:
        typeof recipe.prepMinutes === "number" ? recipe.prepMinutes : 999,
    };
  });
  catalogIndexCache.set(recipes, index);
  return index;
}

export function catalogRecipeMatchesFilter(
  entry: CatalogRecipeIndexEntry,
  filter: RecipeFilter,
  query: string,
): boolean {
  if (query && !entry.searchText.includes(query)) return false;
  if (filter.minHealth > 0 && entry.healthScore < filter.minHealth) return false;
  if (filter.favoritesOnly && !entry.recipe.favorite) return false;
  if (filter.tags.length > 0) {
    if (!filter.tags.some((tag) => entry.tags.includes(tag))) return false;
  }
  return true;
}

export function sortCatalogRecipes(
  entries: CatalogRecipeIndexEntry[],
  sort: CatalogSort,
): CatalogRecipeIndexEntry[] {
  const next = [...entries];
  next.sort((a, b) => {
    if (sort === "health") {
      if (b.healthScore !== a.healthScore) return b.healthScore - a.healthScore;
      return a.recipe.title.localeCompare(b.recipe.title, "da");
    }
    if (sort === "quick") {
      if (a.prepMinutes !== b.prepMinutes) return a.prepMinutes - b.prepMinutes;
      return a.recipe.title.localeCompare(b.recipe.title, "da");
    }
    if (a.recipe.favorite !== b.recipe.favorite) {
      return a.recipe.favorite ? -1 : 1;
    }
    return a.recipe.title.localeCompare(b.recipe.title, "da");
  });
  return next;
}
