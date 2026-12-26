import { withBuiltinRecipeDetails } from "./dish-recipes";
import { DISHES } from "./dishes";
import {
  RECIPE_TAGS,
  type Dish,
  type FamilyRecipe,
  type HealthPillars,
  type RecipeTag,
} from "./types";

const INGREDIENT_KEYS: Array<{ pattern: RegExp; key: string }> = [
  { pattern: /hakket okse|oksekød|hakkebøf|bolognese/i, key: "hakket-okse" },
  { pattern: /hakket kylling/i, key: "hakket-kylling" },
  { pattern: /kalv\/gris|hakket gris|frikadelle/i, key: "hakket-kalvgris" },
  { pattern: /kyllingefilet|kyllingebryst|kylling/i, key: "kyllingefilet" },
  { pattern: /kotelet/i, key: "koteletter" },
  { pattern: /laks/i, key: "laks" },
  { pattern: /reje/i, key: "rejer" },
  { pattern: /fiske.?nugget|fiskenugget/i, key: "fiske-nuggets" },
  { pattern: /fish\s*&\s*chips|fish and chips/i, key: "fish-chips" },
  { pattern: /pommes|fritter/i, key: "pommes" },
  { pattern: /ærter/i, key: "aerter" },
  { pattern: /bær/i, key: "baer" },
  { pattern: /rugbrød/i, key: "rugbroed" },
  { pattern: /bolle/i, key: "boller" },
  { pattern: /smør/i, key: "smoer" },
];

export function inferFreezerKeys(ingredients: string[]): string[] {
  const keys = new Set<string>();
  for (const ingredient of ingredients) {
    for (const entry of INGREDIENT_KEYS) {
      if (entry.pattern.test(ingredient)) keys.add(entry.key);
    }
  }
  return [...keys];
}

function healthFromTags(tags: string[]): HealthPillars {
  return {
    vegetables: tags.includes("Vegetar") ? 8 : 6,
    fish: tags.includes("Fisk") ? 9 : 2,
    leanProtein: tags.includes("Kylling") || tags.includes("Fisk") ? 8 : 6,
    wholegrain: tags.includes("Dansk klassisk") ? 5 : 4,
  };
}

export function recipeDishId(recipeId: string): string {
  return `recipe:${recipeId}`;
}

function catalogSteps(recipe: FamilyRecipe): string[] {
  const notes = recipe.notes.trim();
  if (notes) {
    const lines = notes
      .split(/\n+/)
      .map((line) => line.replace(/^\d+[\).\s-]+/, "").trim())
      .filter(Boolean);
    if (lines.length >= 2) return lines;
  }
  return [
    "Find ingredienserne frem, og tjek hvad I allerede har i fryser og tørlager.",
    notes ||
      "Følg familiens egen fremgangsmåde, eller åbn linket til opskriften, hvis I har gemt et.",
    "Tilbered retten til 4 personer, og smag til undervejs.",
    "Server, når maden er gennemvarm og klar.",
  ];
}

const recipeDishCache = new WeakMap<FamilyRecipe, Dish>();

export function recipeToDish(recipe: FamilyRecipe): Dish {
  const cached = recipeDishCache.get(recipe);
  if (cached) return cached;
  const freezerKeys = inferFreezerKeys(recipe.ingredients);
  const dish: Dish = {
    id: recipeDishId(recipe.id),
    title: recipe.title,
    summary:
      recipe.notes.trim() ||
      `Familieopskrift med ${recipe.ingredients.slice(0, 3).join(", ") || "egne ingredienser"}.`,
    freezerKeys,
    offerStoreIds: [],
    estimatedCost: 55,
    health: healthFromTags(recipe.tags),
    ingredients: recipe.ingredients.map((name) => ({
      name,
      amount: "Til 4 pers.",
      freezerKeys: inferFreezerKeys([name]),
      staple: inferFreezerKeys([name]).length === 0,
    })),
    tags: recipe.tags,
    source: "catalog",
    favorite: recipe.favorite,
    prepMinutes: recipe.prepMinutes,
    steps: catalogSteps(recipe),
    notes: recipe.notes,
    link: recipe.link,
    recipeId: recipe.id,
  };
  recipeDishCache.set(recipe, dish);
  return dish;
}

export function inferDishTags(dish: Dish): string[] {
  if (dish.tags && dish.tags.length > 0) return dish.tags;
  const haystack = `${dish.title} ${dish.summary} ${dish.freezerKeys.join(" ")}`.toLowerCase();
  const tags: string[] = [];
  if (/børne|mild|nugget|pita|tortilla|burger/.test(haystack)) tags.push("Børnevenlig");
  if (/hurtig|pasta|wok|tortilla/.test(haystack)) tags.push("Hurtig");
  if (/pasta|spaghetti|lasagne|bolognese/.test(haystack)) tags.push("Pasta");
  if (/frikadelle|hakkebøf|millionbøf|brun sovs|kotelet|farsbrød/.test(haystack)) {
    tags.push("Dansk klassisk");
  }
  if (/karry|wok|asiat/.test(haystack)) tags.push("Asiatisk");
  if (/ovn|fad|lasagne|farsbrød/.test(haystack)) tags.push("Ovnret");
  if (dish.freezerKeys.some((key) => ["laks", "rejer", "fiske-nuggets", "fish-chips"].includes(key)) || /fisk|torsk|laks|reje/.test(haystack)) {
    tags.push("Fisk");
  }
  if (dish.freezerKeys.some((key) => key.includes("kylling")) || /kylling/.test(haystack)) {
    tags.push("Kylling");
  }
  if (dish.freezerKeys.includes("hakket-okse") || /okse|bøf|burger/.test(haystack)) {
    tags.push("Oksekød");
  }
  if (/vegetar|tomatsuppe/.test(haystack)) tags.push("Vegetar");
  return tags;
}

const BUILTIN_PLANNER_DISHES: Dish[] = DISHES.map(withBuiltinRecipeDetails);
const plannerDishesCache = new WeakMap<FamilyRecipe[], Dish[]>();
const dishMapCache = new WeakMap<FamilyRecipe[], Map<string, Dish>>();
const tasteWeightsCache = new WeakMap<FamilyRecipe[], Map<string, number>>();
const dishTagsCache = new WeakMap<Dish, string[]>();

export function plannerDishes(recipes: FamilyRecipe[]): Dish[] {
  const cached = plannerDishesCache.get(recipes);
  if (cached) return cached;
  const dishes = [...BUILTIN_PLANNER_DISHES, ...recipes.map(recipeToDish)];
  plannerDishesCache.set(recipes, dishes);
  return dishes;
}

export function dishMap(recipes: FamilyRecipe[]): Map<string, Dish> {
  const cached = dishMapCache.get(recipes);
  if (cached) return cached;
  const map = new Map(plannerDishes(recipes).map((dish) => [dish.id, dish]));
  dishMapCache.set(recipes, map);
  return map;
}

export function tasteWeights(recipes: FamilyRecipe[]): Map<string, number> {
  const cached = tasteWeightsCache.get(recipes);
  if (cached) return cached;
  const weights = new Map<string, number>();
  for (const recipe of recipes) {
    const boost = recipe.favorite ? 3 : 1;
    for (const tag of recipe.tags) {
      weights.set(tag, (weights.get(tag) ?? 0) + boost);
    }
    for (const ingredient of recipe.ingredients) {
      const key = ingredient.trim().toLowerCase();
      if (key) weights.set(`ing:${key}`, (weights.get(`ing:${key}`) ?? 0) + boost);
    }
  }
  tasteWeightsCache.set(recipes, weights);
  return weights;
}

export function cachedDishTags(dish: Dish): string[] {
  const cached = dishTagsCache.get(dish);
  if (cached) return cached;
  const tags = inferDishTags(dish);
  dishTagsCache.set(dish, tags);
  return tags;
}

export function tasteScore(dish: Dish, recipes: FamilyRecipe[]): number {
  if (recipes.length === 0) return 0;
  return tasteScoreFromWeights(dish, tasteWeights(recipes));
}

export function tasteScoreFromWeights(
  dish: Dish,
  weights: Map<string, number>,
): number {
  if (weights.size === 0) return 0;
  let score = 0;
  for (const tag of cachedDishTags(dish)) {
    score += weights.get(tag) ?? 0;
  }
  for (const ingredient of dish.ingredients) {
    score += (weights.get(`ing:${ingredient.name.toLowerCase()}`) ?? 0) * 0.5;
  }
  return score;
}

export function suggestionReason(
  dish: Dish,
  recipes: FamilyRecipe[],
): "Fra dit kartotek" | "Matcher din smag" | null {
  if (dish.source === "catalog") return "Fra dit kartotek";
  if (tasteScore(dish, recipes) >= 2) return "Matcher din smag";
  return null;
}

export function recipeSearchText(recipe: FamilyRecipe): string {
  return [recipe.title, recipe.notes, recipe.link, recipe.tags.join(" "), recipe.ingredients.join(" ")]
    .join(" ")
    .toLowerCase();
}

export function isRecipeTag(value: string): value is RecipeTag {
  return (RECIPE_TAGS as readonly string[]).includes(value);
}
