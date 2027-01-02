import { DEFAULT_BUSY_DAYS } from "./calendar";
import { cheapestDealForItem } from "./cheapest-store";
import { DEFAULT_FREEZERS } from "./freezer-defaults";
import { DEFAULT_PANTRY } from "./pantry-defaults";
import {
  canonicalizeDishIngredient,
  isSharedWeekStaple,
  shoppingItemKey,
  stripIngredientQuantity,
} from "./ingredients";
import {
  estimateGroceryPrice,
  formatCaKr,
  parsePackQuantity,
} from "./price-estimate";
import { DEFAULT_WEEKLY_STAPLES } from "./weekly-staples";
import {
  dishPantryMatchCount,
  ingredientPantryCoverage,
  pantryItemsInStock,
  splitIngredientParts,
  titleCaseIngredient,
} from "./pantry";
import {
  cachedDishTags,
  dishMap,
  inferFreezerKeys,
  plannerDishes,
  tasteScoreFromWeights,
  tasteWeights,
} from "./recipes";
import { DEFAULT_STORE_IDS, labelsForStores } from "./stores";
import type {
  Dish,
  DishIngredient,
  EatenFreezerDecrement,
  EatenRecords,
  DayServingsMap,
  DishRatings,
  ExtraPurchase,
  FamilyRecipe,
  FreezerItem,
  FreezerUnit,
  FridgeUseSoonItem,
  HealthReport,
  MadplanState,
  PantryItem,
  PantryShelf,
  RecipeFilter,
  RecentlyEatenDish,
  ShoppingGroupBy,
  ShoppingRow,
  StoreId,
  WeekdayId,
  WeekPlan,
  WeeklyStaple,
} from "./types";
import {
  dayCookScale,
  leftoverDayIds,
  roundScaledQuantity,
  scaleAmountText,
  groupShoppingRows,
} from "./beta";
import {
  FRIDGE_ON_HAND_NOTE,
  dishFridgeMatches,
  matchingFridgeItems,
} from "./fridge";
import {
  forgetRecentlyEaten,
  recentlyEatenDishIdSet,
  recordRecentlyEaten,
} from "./ratings";

export const DEFAULT_PLAN_DAYS = 7;
export const DEFAULT_HOUSEHOLD_SIZE = 4;
export const MIN_HOUSEHOLD_SIZE = 1;
export const MAX_HOUSEHOLD_SIZE = 12;
/** Recipes in this planner are authored for 4 people. */
export const RECIPE_BASE_SERVINGS = 4;

export function clampPlanDays(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return DEFAULT_PLAN_DAYS;
  return Math.max(1, Math.min(7, Math.round(parsed)));
}

export function clampHouseholdSize(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return DEFAULT_HOUSEHOLD_SIZE;
  return Math.max(
    MIN_HOUSEHOLD_SIZE,
    Math.min(MAX_HOUSEHOLD_SIZE, Math.round(parsed)),
  );
}

export function householdServingsText(size: unknown): string {
  const count = clampHouseholdSize(size);
  return count === 1 ? "1 person" : `${count} personer`;
}

export function recipeServingsLabel(servings: number): string {
  const count = Math.max(1, Math.round(servings));
  return count === 1 ? "Til 1 person" : `Til ${count} personer`;
}

export function householdCookScale(householdSize: unknown): number {
  return clampHouseholdSize(householdSize) / RECIPE_BASE_SERVINGS;
}

export function activeWeekdays(planDays: unknown = DEFAULT_PLAN_DAYS) {
  return WEEKDAYS.slice(0, clampPlanDays(planDays));
}

export function isActivePlanDay(
  dayId: WeekdayId,
  planDays: unknown = DEFAULT_PLAN_DAYS,
): boolean {
  return activeWeekdays(planDays).some((day) => day.id === dayId);
}

export const WEEKDAYS: Array<{ id: WeekdayId; label: string }> = [
  { id: "mandag", label: "Mandag" },
  { id: "tirsdag", label: "Tirsdag" },
  { id: "onsdag", label: "Onsdag" },
  { id: "torsdag", label: "Torsdag" },
  { id: "fredag", label: "Fredag" },
  { id: "lordag", label: "Lørdag" },
  { id: "sondag", label: "Søndag" },
];

export const EMPTY_WEEK: WeekPlan = {
  mandag: null,
  tirsdag: null,
  onsdag: null,
  torsdag: null,
  fredag: null,
  lordag: null,
  sondag: null,
};

export const DEFAULT_RECIPE_FILTER: RecipeFilter = {
  minHealth: 0,
  tags: [],
  favoritesOnly: false,
  catalogOnly: false,
};

export function recipeFilterActiveCount(filter: RecipeFilter): number {
  return (
    (filter.minHealth > 0 ? 1 : 0) +
    filter.tags.length +
    (filter.favoritesOnly ? 1 : 0) +
    (filter.catalogOnly ? 1 : 0)
  );
}

export function recipeFilterIsActive(filter: RecipeFilter): boolean {
  return recipeFilterActiveCount(filter) > 0;
}

export function dishHealthScore(dish: Dish): number {
  return Math.round(
    (dish.health.vegetables +
      dish.health.fish +
      dish.health.leanProtein +
      dish.health.wholegrain) /
      4,
  );
}

export function dishMatchesRecipeFilter(
  dish: Dish,
  filter: RecipeFilter,
  healthScore = dishHealthScore(dish),
  tags = cachedDishTags(dish),
): boolean {
  if (filter.minHealth > 0 && healthScore < filter.minHealth) {
    return false;
  }
  if (filter.favoritesOnly && !dish.favorite) return false;
  if (filter.catalogOnly && dish.source !== "catalog") return false;
  if (filter.tags.length > 0) {
    if (!filter.tags.some((tag) => tags.includes(tag))) return false;
  }
  return true;
}

export type PlannerDishIndexEntry = {
  dish: Dish;
  healthScore: number;
  tags: string[];
};

const plannerDishIndexCache = new WeakMap<FamilyRecipe[], PlannerDishIndexEntry[]>();

export function plannerDishIndex(
  recipes: FamilyRecipe[],
): PlannerDishIndexEntry[] {
  const cached = plannerDishIndexCache.get(recipes);
  if (cached) return cached;
  const index = plannerDishes(recipes).map((dish) => ({
    dish,
    healthScore: dishHealthScore(dish),
    tags: cachedDishTags(dish),
  }));
  plannerDishIndexCache.set(recipes, index);
  return index;
}

export function matchingPlannerDishes(
  recipes: FamilyRecipe[],
  filter: RecipeFilter,
): Dish[] {
  return plannerDishIndex(recipes)
    .filter((entry) =>
      dishMatchesRecipeFilter(
        entry.dish,
        filter,
        entry.healthScore,
        entry.tags,
      ),
    )
    .map((entry) => entry.dish);
}

function leftoverSuggestionDays(state: MadplanState): Set<WeekdayId> {
  return new Set(
    leftoverDayIds(state.week, state.doublePortionDays, state.planDays),
  );
}

function lockedOrEatenDays(state: MadplanState): Set<WeekdayId> {
  return new Set([...(state.lockedDays ?? []), ...(state.eatenDays ?? [])]);
}

function isPreservedSuggestionDay(
  state: MadplanState,
  dayId: WeekdayId,
  lockedOrEaten: Set<WeekdayId>,
  leftoverDays: Set<WeekdayId>,
): boolean {
  if (leftoverDays.has(dayId)) return true;
  return lockedOrEaten.has(dayId) && Boolean(state.week[dayId]);
}

export function suggestionSlotsNeeded(state: MadplanState): number {
  const lockedOrEaten = lockedOrEatenDays(state);
  const leftoverDays = leftoverSuggestionDays(state);
  return activeWeekdays(state.planDays).filter(
    (day) =>
      !isPreservedSuggestionDay(state, day.id, lockedOrEaten, leftoverDays),
  ).length;
}

export const FREEZER_KEY_LABELS: Record<string, string> = {
  "hakket-okse": "hakket oksekød",
  "hakket-kylling": "hakket kylling",
  "hakket-kalvgris": "hakket kalv/gris",
  kyllingefilet: "kyllingefilet",
  koteletter: "koteletter",
  laks: "laks",
  rejer: "rejer",
  "fiske-nuggets": "fiske nuggets",
  "fish-chips": "fish & chips",
  pommes: "pommes frites",
  aerter: "ærter",
  baer: "bær",
  rugbroed: "rugbrød",
  boller: "boller",
  smoer: "smør",
  is: "is",
  fryseret: "fryseret",
  sorbet: "sorbet",
};

export function freezerKeyLabel(key: string): string {
  return FREEZER_KEY_LABELS[key] ?? key;
}

export function formatKr(value: number): string {
  return `${new Intl.NumberFormat("da-DK", {
    maximumFractionDigits: 0,
  }).format(value)} kr`;
}

export function createDefaultState(): MadplanState {
  const state: MadplanState = {
    version: 2,
    storeIds: [...DEFAULT_STORE_IDS],
    freezers: structuredClone(DEFAULT_FREEZERS),
    pantry: structuredClone(DEFAULT_PANTRY),
    week: { ...EMPTY_WEEK },
    lockedDays: [],
    suggestionSeed: 0,
    autoRefresh: true,
    emptyFreezerFirst: false,
    recipes: [],
    recipeFilter: { ...DEFAULT_RECIPE_FILTER, tags: [] },
    busyDays: [...DEFAULT_BUSY_DAYS],
    eatenDays: [],
    eatenRecords: {},
    weeklyStaples: DEFAULT_WEEKLY_STAPLES.map((item) => ({ ...item })),
    extraPurchases: [],
    planDays: DEFAULT_PLAN_DAYS,
    omittedShoppingKeys: [],
    householdSize: DEFAULT_HOUSEHOLD_SIZE,
    betaMode: false,
    doublePortionDays: [],
    dayServings: {},
    shoppingGroupBy: "standard",
    fridgeUseSoon: [],
    dishRatings: {},
    recentlyEatenDishIds: [],
    weeklyBudgetDkk: null,
  };
  return applySuggestions(state, false);
}

export function allFreezerItems(freezers: FreezerUnit[]): FreezerItem[] {
  return freezers.flatMap((freezer) =>
    freezer.drawers.flatMap((drawer) => drawer.items),
  );
}

export function freezerQuantity(
  freezers: FreezerUnit[],
  keys: string[],
): number {
  if (keys.length === 0) return 0;
  return allFreezerItems(freezers)
    .filter((item) => keys.includes(item.freezerKey))
    .reduce((sum, item) => sum + item.qty, 0);
}

export function freezerSummary(freezers: FreezerUnit[]) {
  const items = allFreezerItems(freezers);
  const categories = new Map<string, number>();
  let totalQty = 0;
  for (const item of items) {
    totalQty += item.qty;
    categories.set(item.category, (categories.get(item.category) ?? 0) + item.qty);
  }
  return {
    itemKinds: items.length,
    totalQty,
    categories: [...categories.entries()].sort((a, b) =>
      a[0].localeCompare(b[0], "da"),
    ),
  };
}

export type DishFreezerMatch = {
  matchedKeys: string[];
  matchedLabels: string[];
  matchedCount: number;
  requiredCount: number;
  availableQty: number;
  coverage: number;
  missingStoreItems: number;
};

function remainingFreezer(freezers: FreezerUnit[]): Map<string, number> {
  const remaining = new Map<string, number>();
  for (const item of allFreezerItems(freezers)) {
    remaining.set(
      item.freezerKey,
      (remaining.get(item.freezerKey) ?? 0) + item.qty,
    );
  }
  return remaining;
}

export function dishFreezerMatch(
  dish: Dish,
  freezers: FreezerUnit[],
  remaining = remainingFreezer(freezers),
  pantry: PantryShelf[] = [],
  pantryItems: PantryItem[] = pantryItemsInStock(pantry),
): DishFreezerMatch {
  const matchedKeys: string[] = [];
  let availableQty = 0;
  for (const key of dish.freezerKeys) {
    const qty = remaining.get(key) ?? 0;
    if (qty > 0) {
      matchedKeys.push(key);
      availableQty += qty;
    }
  }

  let missingStoreItems = 0;
  for (const ingredient of dish.ingredients) {
    const keys = ingredient.freezerKeys ?? [];
    const covered = keys.some((key) => (remaining.get(key) ?? 0) > 0);
    const pantryCovered =
      ingredientPantryCoverage(ingredient.name, pantry, pantryItems) === "full";
    if (!covered && !pantryCovered) missingStoreItems += 1;
  }

  const requiredCount = dish.freezerKeys.length;
  const matchedCount = matchedKeys.length;
  return {
    matchedKeys,
    matchedLabels: matchedKeys.map(freezerKeyLabel),
    matchedCount,
    requiredCount,
    availableQty,
    coverage: requiredCount === 0 ? 0 : matchedCount / requiredCount,
    missingStoreItems,
  };
}

export function freezerUsageLabel(count: number): string {
  if (count <= 0) return "Bruger ingen aktuelle fryservarer";
  if (count === 1) return "Bruger 1 fryservare";
  return `Bruger ${count} fryservarer`;
}

export type BetaRankOptions = {
  fridgeUseSoon?: FridgeUseSoonItem[];
  dishRatings?: DishRatings;
  recentlyEatenDishIds?: RecentlyEatenDish[];
  keepAvoidDishes?: boolean;
};

export function betaRankFromState(
  state: MadplanState,
): BetaRankOptions | undefined {
  if (!state.betaMode) return undefined;
  return {
    fridgeUseSoon: state.fridgeUseSoon ?? [],
    dishRatings: state.dishRatings ?? {},
    recentlyEatenDishIds: state.recentlyEatenDishIds ?? [],
  };
}

function betaScoreAdjust(dish: Dish, betaRank?: BetaRankOptions): number {
  if (!betaRank) return 0;
  let score = 0;
  const fridgeHits = dishFridgeMatches(dish, betaRank.fridgeUseSoon ?? []);
  for (const item of fridgeHits) {
    score += item.urgency === "today" || item.daysLeft === 0 ? 70 : 50;
  }
  const rating = betaRank.dishRatings?.[dish.id];
  if (rating === "hit") score += 28;
  if (rating === "ok") score += 4;
  if (rating === "avoid") score -= 200;
  if (recentlyEatenDishIdSet(betaRank.recentlyEatenDishIds ?? []).has(dish.id)) {
    score -= 80;
  }
  return score;
}

function dishScore(
  dish: Dish,
  remaining: Map<string, number>,
  storeIds: StoreId[],
  weights: Map<string, number>,
  emptyFreezerFirst = false,
  pantry: PantryShelf[] = [],
  pantryItems: PantryItem[] = pantryItemsInStock(pantry),
  betaRank?: BetaRankOptions,
): number {
  const match = dishFreezerMatch(dish, [], remaining, pantry, pantryItems);
  const pantryHits = dishPantryMatchCount(
    dish.ingredients.map((ingredient) => ingredient.name),
    pantry,
    pantryItems,
  );
  const offerHits = dish.offerStoreIds.filter((id) => storeIds.includes(id)).length;
  const catalogBoost = dish.source === "catalog" ? (dish.favorite ? 18 : 10) : 0;
  const taste = tasteScoreFromWeights(dish, weights);
  const betaAdjust = betaScoreAdjust(dish, betaRank);
  if (emptyFreezerFirst) {
    const catalogFreezerBoost =
      dish.source === "catalog" && match.matchedCount > 0
        ? dish.favorite
          ? 55
          : 40
        : 0;
    return (
      match.coverage * 90 +
      match.matchedCount * 45 +
      match.availableQty * 8 +
      pantryHits * 10 +
      (match.requiredCount > 0 && match.coverage === 1 ? 25 : 0) -
      match.missingStoreItems * 16 +
      catalogFreezerBoost +
      taste +
      dish.health.vegetables / 20 +
      betaAdjust
    );
  }
  return (
    match.matchedCount * 12 +
    pantryHits * 6 +
    offerHits * 4 +
    dish.health.vegetables / 10 +
    taste * 3 +
    catalogBoost +
    betaAdjust
  );
}

function rotateDishes(dishes: Dish[], seed: number): Dish[] {
  if (dishes.length === 0) return dishes;
  const offset = ((seed % dishes.length) + dishes.length) % dishes.length;
  return [...dishes.slice(offset), ...dishes.slice(0, offset)];
}

export function rankedDishes(
  freezers: FreezerUnit[],
  storeIds: StoreId[],
  seed = 0,
  recipes: FamilyRecipe[] = [],
  emptyFreezerFirst = false,
  pantry: PantryShelf[] = [],
  recipeFilter: RecipeFilter = DEFAULT_RECIPE_FILTER,
  betaRank?: BetaRankOptions,
): Dish[] {
  const remaining = remainingFreezer(freezers);
  const weights = tasteWeights(recipes);
  const pantryItems = pantryItemsInStock(pantry);
  const ranked = plannerDishIndex(recipes)
    .filter((entry) =>
      dishMatchesRecipeFilter(
        entry.dish,
        recipeFilter,
        entry.healthScore,
        entry.tags,
      ),
    )
    .map((entry) => ({
      dish: entry.dish,
      score: dishScore(
        entry.dish,
        remaining,
        storeIds,
        weights,
        emptyFreezerFirst,
        pantry,
        pantryItems,
        betaRank,
      ),
      freezerHits: dishFreezerMatch(
        entry.dish,
        freezers,
        remaining,
        pantry,
        pantryItems,
      ).matchedCount,
    }))
    .sort((a, b) => {
      const scoreDiff = b.score - a.score;
      if (scoreDiff !== 0) return scoreDiff;
      return a.dish.title.localeCompare(b.dish.title, "da");
    });
  if (ranked.length === 0) return [];
  const preferred =
    betaRank && !betaRank.keepAvoidDishes
      ? ranked.filter((entry) => betaRank.dishRatings?.[entry.dish.id] !== "avoid")
      : ranked;
  const usable = preferred.length > 0 ? preferred : ranked;
  const dishes = usable.map((entry) => entry.dish);
  if (!emptyFreezerFirst) return rotateDishes(dishes, seed);

  const freezerHeavy = usable
    .filter((entry) => entry.freezerHits > 0)
    .map((entry) => entry.dish);
  const rest = usable
    .filter((entry) => entry.freezerHits === 0)
    .map((entry) => entry.dish);
  if (freezerHeavy.length === 0) return rotateDishes(dishes, seed);
  return [...rotateDishes(freezerHeavy, seed), ...rest];
}

function consumeDish(
  remaining: Map<string, number>,
  dish: Dish,
): number {
  let hits = 0;
  for (const key of dish.freezerKeys) {
    const qty = remaining.get(key) ?? 0;
    if (qty > 0) {
      remaining.set(key, qty - 1);
      hits += 1;
    }
  }
  return hits;
}

export function isQuickDish(dish: Dish): boolean {
  if (typeof dish.prepMinutes === "number" && dish.prepMinutes <= 20) return true;
  const tags = cachedDishTags(dish);
  if (tags.includes("Hurtig")) return true;
  return /nugget|fish|pita|tortilla|toast|hurtig/i.test(
    `${dish.title} ${dish.summary}`,
  );
}

function preferFreshDishes(
  dishes: Dish[],
  previousUnlockedDishIds: Set<string>,
): Dish[] {
  if (previousUnlockedDishIds.size === 0) return dishes;
  const fresh = dishes.filter((dish) => !previousUnlockedDishIds.has(dish.id));
  return fresh.length > 0 ? fresh : dishes;
}

function pickFromBusyPool(
  pool: Dish[],
  usesFreezer: (dish: Dish) => boolean,
): Dish | undefined {
  return (
    pool.find((dish) => isQuickDish(dish) && usesFreezer(dish)) ??
    pool.find((dish) => isQuickDish(dish)) ??
    pool.find(usesFreezer) ??
    pool[0]
  );
}

function pickSuggestedDish(
  ranked: Dish[],
  used: Set<string>,
  remaining: Map<string, number>,
  busy: boolean,
  emptyFreezerFirst: boolean,
  cycle = false,
  previousUnlockedDishIds: Set<string> = new Set(),
): Dish | undefined {
  const unused = ranked.filter((dish) => !used.has(dish.id));
  const usesFreezer = (dish: Dish) =>
    dish.freezerKeys.some((key) => (remaining.get(key) ?? 0) > 0);
  if (emptyFreezerFirst) {
    const freezerPool = unused.filter(usesFreezer);
    const pool = freezerPool.length > 0 ? freezerPool : unused;
    if (cycle) {
      const cyclePool = preferFreshDishes(pool, previousUnlockedDishIds);
      if (busy) return pickFromBusyPool(cyclePool, usesFreezer);
      return cyclePool[0];
    }
    const scored = pool.map((dish) => ({
      dish,
      match: dishFreezerMatch(dish, [], remaining),
    }));
    const bestCoverage = Math.max(...scored.map((entry) => entry.match.coverage), 0);
    const best = scored.filter((entry) => entry.match.coverage === bestCoverage);
    const fewestMissing = Math.min(
      ...best.map((entry) => entry.match.missingStoreItems),
    );
    const tight = best.filter(
      (entry) => entry.match.missingStoreItems === fewestMissing,
    );
    if (busy) {
      return tight.find((entry) => isQuickDish(entry.dish))?.dish ?? tight[0]?.dish;
    }
    return tight[0]?.dish;
  }
  const pool = cycle
    ? preferFreshDishes(unused, previousUnlockedDishIds)
    : unused;
  if (busy) return pickFromBusyPool(pool, usesFreezer);
  return pool.find(usesFreezer) ?? pool[0];
}

function cloneFreezers(freezers: FreezerUnit[]): FreezerUnit[] {
  return freezers.map((freezer) => ({
    ...freezer,
    drawers: freezer.drawers.map((drawer) => ({
      ...drawer,
      items: drawer.items.map((item) => ({ ...item })),
    })),
  }));
}

function restoreFreezerDecrements(
  freezers: FreezerUnit[],
  decrements: EatenFreezerDecrement[],
): FreezerUnit[] {
  const next = cloneFreezers(freezers);

  for (const decrement of decrements) {
    const restoreQty = decrement.qty > 0 ? decrement.qty : 1;
    let restored = false;

    for (const freezer of next) {
      for (const drawer of freezer.drawers) {
        const item = drawer.items.find((entry) => entry.id === decrement.itemId);
        if (!item) continue;
        item.qty += restoreQty;
        restored = true;
        break;
      }
      if (restored) break;
    }
    if (restored) continue;

    const originalFreezer = next.find((freezer) => freezer.id === decrement.freezerId);
    const originalDrawer = originalFreezer?.drawers.find(
      (drawer) => drawer.id === decrement.drawerId,
    );
    const fallbackDrawer =
      originalDrawer ?? originalFreezer?.drawers[0] ?? next[0]?.drawers[0];
    if (!fallbackDrawer) continue;
    fallbackDrawer.items.push({
      ...decrement.item,
      qty: restoreQty,
    });
  }

  return next;
}

export function eatPlannedDish(
  state: MadplanState,
  dayId: WeekdayId,
): MadplanState {
  if ((state.eatenDays ?? []).includes(dayId)) return state;
  const dishId = state.week[dayId];
  const dish = dishId ? dishMap(state.recipes).get(dishId) : null;
  if (!dish) return state;

  const remainingKeys = [...dish.freezerKeys];
  const decrements: EatenFreezerDecrement[] = [];
  const freezers = state.freezers.map((freezer) => ({
    ...freezer,
    drawers: freezer.drawers.map((drawer) => ({
      ...drawer,
      items: drawer.items
        .map((item) => {
          const index = remainingKeys.indexOf(item.freezerKey);
          if (index === -1 || item.qty <= 0) return item;
          remainingKeys.splice(index, 1);
          decrements.push({
            freezerId: freezer.id,
            drawerId: drawer.id,
            itemId: item.id,
            qty: 1,
            item: { ...item },
          });
          return { ...item, qty: item.qty - 1 };
        })
        .filter((item) => item.qty > 0),
    })),
  }));

  return {
    ...state,
    freezers,
    eatenDays: [...(state.eatenDays ?? []), dayId],
    eatenRecords: {
      ...(state.eatenRecords ?? {}),
      [dayId]: {
        dishId: dish.id,
        decrements,
        wasLocked: state.lockedDays.includes(dayId),
      },
    },
    lockedDays: state.lockedDays.includes(dayId)
      ? state.lockedDays
      : [...state.lockedDays, dayId],
    recentlyEatenDishIds: state.betaMode
      ? recordRecentlyEaten(state.recentlyEatenDishIds ?? [], dish.id)
      : state.recentlyEatenDishIds,
  };
}

function swapDayMembership(
  days: WeekdayId[],
  from: WeekdayId,
  to: WeekdayId,
): WeekdayId[] {
  const hasFrom = days.includes(from);
  const hasTo = days.includes(to);
  if (hasFrom === hasTo) return days;
  return days.map((id) => (id === from ? to : id === to ? from : id));
}

export function swapPlannedDays(
  state: MadplanState,
  from: WeekdayId,
  to: WeekdayId,
): MadplanState {
  if (from === to) return state;

  const eatenRecords: EatenRecords = { ...(state.eatenRecords ?? {}) };
  const fromRecord = eatenRecords[from];
  const toRecord = eatenRecords[to];
  if (toRecord) eatenRecords[from] = toRecord;
  else delete eatenRecords[from];
  if (fromRecord) eatenRecords[to] = fromRecord;
  else delete eatenRecords[to];

  return {
    ...state,
    week: {
      ...state.week,
      [from]: state.week[to],
      [to]: state.week[from],
    },
    lockedDays: swapDayMembership(state.lockedDays ?? [], from, to),
    eatenDays: swapDayMembership(state.eatenDays ?? [], from, to),
    eatenRecords,
    doublePortionDays: swapDayMembership(state.doublePortionDays ?? [], from, to),
    dayServings: swapDayServings(state.dayServings ?? {}, from, to),
  };
}

function swapDayServings(
  servings: DayServingsMap,
  from: WeekdayId,
  to: WeekdayId,
): DayServingsMap {
  const next: DayServingsMap = { ...servings };
  const fromValue = next[from];
  const toValue = next[to];
  if (toValue === undefined) delete next[from];
  else next[from] = toValue;
  if (fromValue === undefined) delete next[to];
  else next[to] = fromValue;
  return next;
}

export function uneatPlannedDish(
  state: MadplanState,
  dayId: WeekdayId,
): MadplanState {
  if (!(state.eatenDays ?? []).includes(dayId)) return state;
  const record = state.eatenRecords?.[dayId];
  const eatenRecords: EatenRecords = { ...(state.eatenRecords ?? {}) };
  delete eatenRecords[dayId];

  const dishId = record?.dishId ?? state.week[dayId];
  return {
    ...state,
    freezers: record
      ? restoreFreezerDecrements(state.freezers, record.decrements)
      : state.freezers,
    eatenDays: (state.eatenDays ?? []).filter((id) => id !== dayId),
    eatenRecords,
    lockedDays:
      record && !record.wasLocked
        ? state.lockedDays.filter((id) => id !== dayId)
        : state.lockedDays,
    recentlyEatenDishIds:
      state.betaMode && dishId
        ? forgetRecentlyEaten(state.recentlyEatenDishIds ?? [], dishId)
        : state.recentlyEatenDishIds,
  };
}

export function applySuggestions(
  state: MadplanState,
  cycle: boolean,
): MadplanState {
  const days = activeWeekdays(state.planDays);
  const lockedOrEaten = lockedOrEatenDays(state);
  const leftoverDays = leftoverSuggestionDays(state);
  const unlockedDays = days.filter(
    (day) =>
      !isPreservedSuggestionDay(state, day.id, lockedOrEaten, leftoverDays),
  );
  const seed = cycle
    ? state.suggestionSeed + Math.max(1, unlockedDays.length)
    : 0;
  const ranked = rankedDishes(
    state.freezers,
    state.storeIds,
    seed,
    state.recipes,
    state.emptyFreezerFirst,
    state.pantry ?? [],
    state.recipeFilter ?? DEFAULT_RECIPE_FILTER,
    betaRankFromState(state),
  );
  const dishes = dishMap(state.recipes);
  const busy = new Set(state.busyDays ?? []);
  const used = new Set(
    days
      .filter(
        (day) =>
          isPreservedSuggestionDay(
            state,
            day.id,
            lockedOrEaten,
            leftoverDays,
          ) && state.week[day.id],
      )
      .map((day) => state.week[day.id] as string),
  );
  const previousUnlockedDishIds = new Set(
    cycle
      ? unlockedDays
          .map((day) => state.week[day.id])
          .filter((id): id is string => Boolean(id))
      : [],
  );
  const remaining = remainingFreezer(state.freezers);
  const week = { ...state.week };

  for (const day of days) {
    if (
      !isPreservedSuggestionDay(state, day.id, lockedOrEaten, leftoverDays)
    ) {
      continue;
    }
    const keptDish = week[day.id] ? dishes.get(week[day.id] as string) : null;
    if (keptDish) consumeDish(remaining, keptDish);
  }

  for (const day of days) {
    if (isPreservedSuggestionDay(state, day.id, lockedOrEaten, leftoverDays)) {
      continue;
    }
    const next = pickSuggestedDish(
      ranked,
      used,
      remaining,
      busy.has(day.id),
      state.emptyFreezerFirst,
      cycle,
      previousUnlockedDishIds,
    );
    week[day.id] = next?.id ?? null;
    if (next) {
      used.add(next.id);
      consumeDish(remaining, next);
    }
  }

  return { ...state, week, suggestionSeed: seed };
}

export function fillEmptyPlanDays(state: MadplanState): MadplanState {
  const occupied = activeWeekdays(state.planDays)
    .filter((day) => Boolean(state.week[day.id]))
    .map((day) => day.id);
  const filled = applySuggestions(
    {
      ...state,
      lockedDays: [...new Set([...(state.lockedDays ?? []), ...occupied])],
    },
    false,
  );
  return { ...filled, lockedDays: state.lockedDays };
}

export function setPlanDays(state: MadplanState, planDays: number): MadplanState {
  const nextDays = clampPlanDays(planDays);
  const next = { ...state, planDays: nextDays };
  if (nextDays <= clampPlanDays(state.planDays)) return next;
  return fillEmptyPlanDays(next);
}

export function setHouseholdSize(
  state: MadplanState,
  householdSize: number,
): MadplanState {
  return { ...state, householdSize: clampHouseholdSize(householdSize) };
}

export function selectedDishIds(
  week: WeekPlan,
  planDays: unknown = DEFAULT_PLAN_DAYS,
): string[] {
  return activeWeekdays(planDays)
    .map((day) => week[day.id])
    .filter((id): id is string => Boolean(id));
}

export function selectedDishes(
  week: WeekPlan,
  recipes: FamilyRecipe[] = [],
  planDays: unknown = DEFAULT_PLAN_DAYS,
): Dish[] {
  const dishes = dishMap(recipes);
  return selectedDishIds(week, planDays)
    .map((id) => dishes.get(id))
    .filter((dish): dish is Dish => Boolean(dish));
}

function isFullyOnHand(row: ShoppingRow): boolean {
  return (
    row.freezerNote === "Har i fryseren" ||
    row.freezerNote === "Har på tørlager" ||
    row.freezerNote === FRIDGE_ON_HAND_NOTE
  );
}

function isOmittedRow(row: ShoppingRow): boolean {
  return row.omitted || row.freezerNote === "Undlades";
}

function isActiveBuyRow(row: ShoppingRow): boolean {
  return !isFullyOnHand(row) && !isOmittedRow(row);
}

function shoppingNote(
  inFreezer: boolean,
  pantryCoverage: "full" | "partial" | "none",
  inFridge = false,
): string {
  if (inFreezer) return "Har i fryseren";
  if (pantryCoverage === "full") return "Har på tørlager";
  if (inFridge) return FRIDGE_ON_HAND_NOTE;
  if (pantryCoverage === "partial") return "Delvist på tørlager";
  return "Skal købes";
}

function expandShoppingIngredientsList(
  ingredients: DishIngredient[],
): DishIngredient[] {
  return ingredients.flatMap(expandShoppingIngredients).flatMap((ingredient) => {
    const canonical = canonicalizeDishIngredient(ingredient);
    if (!canonical) return [];
    const inferred = inferFreezerKeys([canonical.name, ingredient.name]);
    return [
      {
        ...canonical,
        freezerKeys:
          canonical.freezerKeys && canonical.freezerKeys.length > 0
            ? canonical.freezerKeys
            : inferred.length > 0
              ? inferred
              : canonical.freezerKeys,
      },
    ];
  });
}

function expandShoppingIngredients(ingredient: DishIngredient): DishIngredient[] {
  if ((ingredient.storeIds && ingredient.storeIds.length > 0) || ingredient.offerPrice) {
    return [ingredient];
  }
  const parts = splitIngredientParts(ingredient.name);
  if (parts.length <= 1) return [ingredient];
  return parts.map((part, index) => {
    const inferred = inferFreezerKeys([part]);
    const originalKeys = ingredient.freezerKeys ?? [];
    const freezerKeys =
      originalKeys.length > 0
        ? originalKeys.filter((key) => inferred.includes(key))
        : inferred;
    return {
      ...ingredient,
      name: titleCaseIngredient(part),
      freezerKeys: freezerKeys.length > 0 ? freezerKeys : undefined,
      numericPrice: index === 0 ? ingredient.numericPrice : undefined,
      staple: true,
    };
  });
}

function shoppingDisplayName(name: string, quantity: number): string {
  if (quantity > 1) {
    const label = Number.isInteger(quantity)
      ? String(quantity)
      : String(quantity).replace(".", ",");
    return `${label}× ${name}`;
  }
  return name;
}

function applyDealToRow(
  row: ShoppingRow,
  storeIds: StoreId[],
): ReturnType<typeof cheapestDealForItem> {
  const deal = cheapestDealForItem(row.name, storeIds);
  row.cheapestStoreLabel = deal.label;
  row.cheapestStoreId = deal.storeId;
  row.cheapestStoreIds = deal.storeIds;
  row.otherStoreNote = deal.otherStoreNote;
  return deal;
}

function priceBuyRow(
  row: ShoppingRow,
  storeIds: StoreId[],
  customPrice: number | null = null,
  allowFractional = false,
): void {
  const dealPrice = applyDealToRow(row, storeIds).price;
  const quantity = allowFractional
    ? Math.max(0.5, row.quantity)
    : Math.max(1, row.quantity);
  row.quantity = quantity;
  row.displayName = shoppingDisplayName(row.name, quantity);

  if (dealPrice !== null) {
    const lineTotal = Math.round(dealPrice * quantity);
    row.priceKind = "offer";
    row.unitPrice = dealPrice;
    row.numericPrice = lineTotal;
    row.priceLabel =
      quantity > 1
        ? `${quantity} × ${formatKr(dealPrice)} = ${formatKr(lineTotal)}`
        : formatKr(dealPrice);
    return;
  }

  const unitPrice =
    customPrice && customPrice > 0
      ? Math.round(customPrice)
      : estimateGroceryPrice(row.name);
  const lineTotal = allowFractional
    ? Math.round(unitPrice * quantity)
    : unitPrice * quantity;
  row.priceKind = "estimate";
  row.unitPrice = unitPrice;
  row.numericPrice = lineTotal;
  row.priceLabel = formatCaKr(lineTotal);
}

function emptyShoppingRow(
  partial: Pick<ShoppingRow, "id" | "name" | "amount" | "quantity"> &
    Partial<ShoppingRow>,
): ShoppingRow {
  return {
    displayName: shoppingDisplayName(partial.name, partial.quantity),
    dishIds: [],
    dishTitles: [],
    dayIds: [],
    omitted: false,
    inFreezer: false,
    inPantry: false,
    freezerNote: "Skal købes",
    storeLabel: "Valgte butikker",
    priceLabel: "",
    numericPrice: null,
    unitPrice: null,
    priceKind: "estimate",
    staple: false,
    weeklyStaple: false,
    extraPurchase: false,
    cheapestStoreLabel: "",
    cheapestStoreId: null,
    cheapestStoreIds: [],
    otherStoreNote: null,
    ...partial,
  };
}

function ingredientBuyQuantity(ingredient: DishIngredient): number {
  const fromAmount = parsePackQuantity(ingredient.amount);
  const stripped = stripIngredientQuantity(ingredient.name);
  return Math.max(fromAmount, stripped.packCount);
}

function mergeBuyQuantity(
  existing: ShoppingRow,
  quantity: number,
  sharedStaple: boolean,
): void {
  existing.quantity = sharedStaple
    ? Math.max(existing.quantity, quantity)
    : existing.quantity + quantity;
  existing.displayName = shoppingDisplayName(existing.name, existing.quantity);
}

export type ShoppingBuildOptions = {
  betaMode?: boolean;
  doublePortionDays?: WeekdayId[];
  dayServings?: DayServingsMap;
  fridgeUseSoon?: FridgeUseSoonItem[];
  householdSize?: number;
};

function consumeFreezerKeys(
  remaining: Map<string, number>,
  keys: string[],
  count: number,
): void {
  let left = Math.max(1, count);
  for (const key of keys) {
    while (left > 0 && (remaining.get(key) ?? 0) > 0) {
      remaining.set(key, (remaining.get(key) ?? 0) - 1);
      left -= 1;
    }
    if (left <= 0) break;
  }
}

function mergeWeeklyStapleIntoRecipeRow(
  recipeRow: ShoppingRow,
  staple: WeeklyStaple,
  storeIds: StoreId[],
): void {
  const stapleQuantity = Math.max(1, staple.quantity);
  const stapleRow = emptyShoppingRow({
    id: `weekly:${staple.id}`,
    name: staple.name,
    amount: `${stapleQuantity} stk.`,
    quantity: stapleQuantity,
    dishTitles: ["Faste ugevarer"],
    weeklyStaple: true,
  });
  priceBuyRow(stapleRow, storeIds, staple.customPrice);
  const recipePrice = recipeRow.numericPrice ?? 0;
  const staplePrice = stapleRow.numericPrice ?? 0;
  recipeRow.recipeNumericPrice = recipePrice;
  recipeRow.stapleNumericPrice = staplePrice;
  recipeRow.mergedWeekly = true;
  recipeRow.quantity += stapleQuantity;
  recipeRow.displayName = shoppingDisplayName(recipeRow.name, recipeRow.quantity);
  recipeRow.amount = recipeRow.amount.includes("fast ugevare")
    ? recipeRow.amount
    : `${recipeRow.amount} + ${stapleQuantity} stk. fast ugevare`;
  recipeRow.dishTitles = [
    ...recipeRow.dishTitles.filter((title) => title !== "Faste ugevarer"),
    "Retter + fast ugevare",
  ];
  recipeRow.numericPrice = recipePrice + staplePrice;
  recipeRow.priceKind =
    recipeRow.priceKind === "offer" && stapleRow.priceKind === "offer"
      ? "offer"
      : "estimate";
  recipeRow.priceLabel =
    recipeRow.priceKind === "offer"
      ? formatKr(recipeRow.numericPrice)
      : formatCaKr(recipeRow.numericPrice);
}

export function buildShoppingRows(
  week: WeekPlan,
  freezers: FreezerUnit[],
  storeIds: StoreId[],
  recipes: FamilyRecipe[] = [],
  pantry: PantryShelf[] = [],
  weeklyStaples: WeeklyStaple[] = [],
  planDays: unknown = DEFAULT_PLAN_DAYS,
  extraPurchases: ExtraPurchase[] = [],
  omittedShoppingKeys: string[] = [],
  options: ShoppingBuildOptions = {},
): ShoppingRow[] {
  const remaining = remainingFreezer(freezers);
  const dishes = dishMap(recipes);
  const rows = new Map<string, ShoppingRow>();
  const omitted = new Set(omittedShoppingKeys);
  const betaOn = Boolean(options.betaMode);
  const householdSize = clampHouseholdSize(options.householdSize);
  const householdScale = householdCookScale(householdSize);
  const fridgeItems = betaOn ? options.fridgeUseSoon ?? [] : [];
  const clampedDays = clampPlanDays(planDays);
  const leftoverDays = new Set(
    betaOn
      ? leftoverDayIds(week, options.doublePortionDays, clampedDays)
      : [],
  );

  for (const day of activeWeekdays(planDays)) {
    if (leftoverDays.has(day.id)) continue;
    const dishId = week[day.id];
    if (!dishId) continue;
    const dish = dishes.get(dishId);
    if (!dish) continue;
    const scale = betaOn
      ? dayCookScale(
          day.id,
          week,
          options.doublePortionDays,
          options.dayServings,
          clampedDays,
          householdSize,
        )
      : householdScale;
    if (scale <= 0) continue;
    const scaleShopping = betaOn || householdScale !== 1;

    for (const ingredient of expandShoppingIngredientsList(dish.ingredients)) {
      const keys = ingredient.freezerKeys ?? [];
      const available = keys.reduce(
        (sum, key) => sum + (remaining.get(key) ?? 0),
        0,
      );
      const inFreezer = available > 0;
      if (inFreezer) {
        if (betaOn) {
          consumeFreezerKeys(remaining, keys, Math.max(1, Math.ceil(scale)));
        } else {
          for (const key of keys) {
            const qty = remaining.get(key) ?? 0;
            if (qty > 0) {
              remaining.set(key, qty - 1);
              break;
            }
          }
        }
      }
      const pantryCoverage = inFreezer
        ? "none"
        : ingredientPantryCoverage(ingredient.name, pantry);
      const inPantry = pantryCoverage === "full";
      const inFridge =
        !inFreezer &&
        !inPantry &&
        matchingFridgeItems(ingredient.name, fridgeItems).length > 0;
      const note = shoppingNote(inFreezer, pantryCoverage, inFridge);
      const onHand = inFreezer || inPantry || inFridge;
      const baseQuantity = ingredientBuyQuantity(ingredient);
      const quantity = scaleShopping
        ? roundScaledQuantity(baseQuantity * scale)
        : baseQuantity;
      const amount = scaleShopping
        ? scaleAmountText(ingredient.amount, scale)
        : ingredient.amount;
      const itemKey = shoppingItemKey(ingredient.name);
      const rowId = `recipe:${itemKey}`;
      const sharedStaple = isSharedWeekStaple(ingredient.name);

      const selectedOfferStores = (ingredient.storeIds ?? []).filter((id) =>
        storeIds.includes(id),
      );
      const existing = rows.get(itemKey);
      if (!existing) {
        const row = emptyShoppingRow({
          id: rowId,
          name: ingredient.name,
          amount,
          quantity,
          dishIds: [dish.id],
          dishTitles: [dish.title],
          dayIds: [day.id],
          inFreezer,
          inPantry,
          freezerNote: note,
          storeLabel:
            selectedOfferStores.length > 0
              ? labelsForStores(selectedOfferStores)
              : ingredient.staple
                ? "Basisvare"
                : "Valgte butikker",
          staple: Boolean(ingredient.staple) || sharedStaple,
          priceKind: onHand ? "onhand" : "estimate",
          numericPrice: onHand ? 0 : null,
          priceLabel: inFreezer
            ? "Har i fryseren"
            : inPantry
              ? "Har på tørlager"
              : inFridge
                ? FRIDGE_ON_HAND_NOTE
                : "",
        });
        if (!onHand) priceBuyRow(row, storeIds, null, scaleShopping);
        else applyDealToRow(row, storeIds);
        rows.set(itemKey, row);
        continue;
      }

      existing.amount = existing.amount.includes(amount)
        ? existing.amount
        : `${existing.amount} + ${amount}`;
      mergeBuyQuantity(existing, quantity, sharedStaple);
      if (!existing.dishIds.includes(dish.id)) {
        existing.dishIds.push(dish.id);
        existing.dishTitles.push(dish.title);
      }
      if (!existing.dayIds.includes(day.id)) {
        existing.dayIds.push(day.id);
      }
      const existingOnHand =
        existing.freezerNote === "Har i fryseren" ||
        existing.freezerNote === "Har på tørlager" ||
        existing.freezerNote === FRIDGE_ON_HAND_NOTE;
      if (existing.inFreezer !== inFreezer) {
        existing.inFreezer = false;
        existing.inPantry = false;
        existing.freezerNote = "Delvist i fryseren";
        priceBuyRow(existing, storeIds, null, scaleShopping);
      } else if (existing.inPantry !== inPantry && !existing.inFreezer) {
        existing.inPantry = false;
        existing.freezerNote = "Delvist på tørlager";
        priceBuyRow(existing, storeIds, null, scaleShopping);
      } else if (
        existingOnHand &&
        existing.freezerNote === FRIDGE_ON_HAND_NOTE &&
        !inFridge
      ) {
        existing.freezerNote = "Skal købes";
        priceBuyRow(existing, storeIds, null, scaleShopping);
      } else if (!inFreezer && !inPantry && !inFridge) {
        priceBuyRow(existing, storeIds, null, scaleShopping);
      }
    }
  }

  for (const staple of weeklyStaples) {
    if (!staple.enabled) continue;
    const quantity = Math.max(1, staple.quantity);
    if (betaOn) {
      const recipeRow = rows.get(shoppingItemKey(staple.name));
      if (
        recipeRow &&
        !recipeRow.weeklyStaple &&
        !recipeRow.extraPurchase &&
        isActiveBuyRow(recipeRow)
      ) {
        mergeWeeklyStapleIntoRecipeRow(recipeRow, staple, storeIds);
        continue;
      }
    }
    const row = emptyShoppingRow({
      id: `weekly:${staple.id}`,
      name: staple.name,
      amount: `${quantity} stk.`,
      quantity,
      dishIds: [],
      dishTitles: ["Faste ugevarer"],
      freezerNote: "Skal købes",
      storeLabel: "Fast ugevarer",
      staple: true,
      weeklyStaple: true,
    });
    priceBuyRow(row, storeIds, staple.customPrice);
    rows.set(row.id, row);
  }

  for (const extra of extraPurchases) {
    const quantity = Math.max(1, extra.quantity);
    const row = emptyShoppingRow({
      id: `extra:${extra.id}`,
      name: extra.name,
      amount: `${quantity} stk.`,
      quantity,
      dishIds: [],
      dishTitles: ["Ekstra tilkøb"],
      freezerNote: "Skal købes",
      storeLabel: "Ekstra tilkøb",
      staple: true,
      extraPurchase: true,
    });
    priceBuyRow(row, storeIds, extra.customPrice);
    rows.set(row.id, row);
  }

  for (const row of rows.values()) {
    if (row.weeklyStaple || row.extraPurchase || isFullyOnHand(row)) continue;
    if (!omitted.has(row.id) && !omitted.has(shoppingItemKey(row.name))) continue;
    row.omitted = true;
    row.freezerNote = "Undlades";
    row.priceKind = "omitted";
  }

  return [...rows.values()].sort((a, b) => {
    const aOnHand = isFullyOnHand(a);
    const bOnHand = isFullyOnHand(b);
    if (aOnHand !== bOnHand) return aOnHand ? 1 : -1;
    const aOmitted = isOmittedRow(a);
    const bOmitted = isOmittedRow(b);
    if (aOmitted !== bOmitted) return aOmitted ? 1 : -1;
    if (a.extraPurchase !== b.extraPurchase) return a.extraPurchase ? 1 : -1;
    if (a.weeklyStaple !== b.weeklyStaple) return a.weeklyStaple ? 1 : -1;
    return a.name.localeCompare(b.name, "da");
  });
}

function sumPrices(rows: ShoppingRow[]): number {
  return rows.reduce((sum, row) => sum + (row.numericPrice ?? 0), 0);
}

export function shoppingTotals(rows: ShoppingRow[]) {
  const toBuy = rows.filter(isActiveBuyRow);
  const fromFreezer = rows.filter((row) => row.freezerNote === "Har i fryseren");
  const fromPantry = rows.filter((row) => row.freezerNote === "Har på tørlager");
  const fromFridge = rows.filter((row) => row.freezerNote === FRIDGE_ON_HAND_NOTE);
  const recipeRows = toBuy.filter(
    (row) => !row.weeklyStaple && !row.extraPurchase,
  );
  const weeklyRows = toBuy.filter((row) => row.weeklyStaple);
  const extraRows = toBuy.filter((row) => row.extraPurchase);
  const offerTotal = toBuy
    .filter((row) => row.priceKind === "offer")
    .reduce((sum, row) => sum + (row.numericPrice ?? 0), 0);
  const estimateTotal = toBuy
    .filter((row) => row.priceKind !== "offer")
    .reduce((sum, row) => sum + (row.numericPrice ?? 0), 0);
  const mergedStapleTotal = recipeRows.reduce(
    (sum, row) => sum + (row.mergedWeekly ? row.stapleNumericPrice ?? 0 : 0),
    0,
  );
  const recipeTotal = sumPrices(recipeRows) - mergedStapleTotal;
  const weeklyTotal = sumPrices(weeklyRows) + mergedStapleTotal;
  const extraTotal = sumPrices(extraRows);
  const buyTotal = offerTotal + estimateTotal;
  const savedFreezer = fromFreezer.reduce(
    (sum, row) => sum + (row.numericPrice || estimateGroceryPrice(row.name) || 28),
    0,
  );
  const savedPantry = fromPantry.reduce(
    (sum, row) => sum + (row.numericPrice || estimateGroceryPrice(row.name) || 18),
    0,
  );
  const savedFridge = fromFridge.reduce(
    (sum, row) => sum + (row.numericPrice || estimateGroceryPrice(row.name) || 12),
    0,
  );
  return {
    buyCount: toBuy.length,
    freezerCount: fromFreezer.length,
    pantryCount: fromPantry.length,
    fridgeCount: fromFridge.length,
    buyTotal,
    offerTotal,
    estimateTotal,
    recipeTotal,
    weeklyTotal,
    extraTotal,
    saved: savedFreezer + savedPantry + savedFridge,
    savedFreezer,
    savedPantry,
    savedFridge,
  };
}

export function formatBuyBreakdown(
  totals: ReturnType<typeof shoppingTotals>,
): string {
  const parts = [
    `Retter: ${formatCaKr(totals.recipeTotal)}`,
    `Faste ugevarer: ${formatCaKr(totals.weeklyTotal)}`,
  ];
  if (totals.extraTotal > 0) {
    parts.push(`Ekstra tilkøb: ${formatCaKr(totals.extraTotal)}`);
  }
  return parts.join(" · ");
}

function splitAmount(total: number, parts: number): number[] {
  if (parts <= 0) return [];
  const base = Math.floor(total / parts);
  let remainder = total - base * parts;
  return Array.from({ length: parts }, () => {
    const extra = remainder > 0 ? 1 : 0;
    remainder -= extra;
    return base + extra;
  });
}

export function dayBuyCosts(
  week: WeekPlan,
  rows: ShoppingRow[],
  planDays: unknown = DEFAULT_PLAN_DAYS,
): Partial<Record<WeekdayId, number>> {
  const costs: Partial<Record<WeekdayId, number>> = {};
  for (const day of activeWeekdays(planDays)) {
    if (week[day.id]) costs[day.id] = 0;
  }
  for (const row of rows) {
    if (!isActiveBuyRow(row) || row.weeklyStaple || row.extraPurchase) continue;
    const days = row.dayIds.filter((dayId) => week[dayId]);
    if (days.length === 0) continue;
    const recipePrice = row.mergedWeekly
      ? row.recipeNumericPrice ?? 0
      : row.numericPrice ?? 0;
    const shares = splitAmount(recipePrice, days.length);
    days.forEach((dayId, index) => {
      costs[dayId] = (costs[dayId] ?? 0) + (shares[index] ?? 0);
    });
  }
  return costs;
}

export function isShoppingRowOnHand(row: ShoppingRow): boolean {
  return isFullyOnHand(row);
}

export function isShoppingRowOmitted(row: ShoppingRow): boolean {
  return isOmittedRow(row);
}

export function isShoppingRowActiveBuy(row: ShoppingRow): boolean {
  return isActiveBuyRow(row);
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function healthForDishes(dishes: Dish[]): HealthReport {
  const vegetables = average(dishes.map((dish) => dish.health.vegetables));
  const fish = average(dishes.map((dish) => dish.health.fish));
  const leanProtein = average(dishes.map((dish) => dish.health.leanProtein));
  const wholegrain = average(dishes.map((dish) => dish.health.wholegrain));
  const score = Math.max(
    1,
    Math.min(
      10,
      Math.round((vegetables + fish + leanProtein + wholegrain) / 4),
    ),
  );
  const grade = healthGrade(score);
  const summary =
    score >= 8
      ? "Ugen ser sund og varieret ud, med plads til både fisk og grønt."
      : score >= 6
        ? "Planen er fin til en familieuge. Lidt mere fisk eller grønt vil løfte den."
        : "Planen mætter, men kan blive sundere med mere fisk, grønt eller fuldkorn.";
  return {
    score,
    grade,
    vegetables: Math.round(vegetables * 10) / 10,
    fish: Math.round(fish * 10) / 10,
    leanProtein: Math.round(leanProtein * 10) / 10,
    wholegrain: Math.round(wholegrain * 10) / 10,
    summary,
  };
}

export function healthGrade(score: number): string {
  return score >= 9 ? "A" : score >= 7 ? "B" : score >= 5 ? "C" : score >= 3 ? "D" : "E";
}

function pillarLabel(value: number): string {
  if (value >= 8) return "højt";
  if (value >= 6) return "middel";
  if (value >= 4) return "lavt";
  return "meget lavt";
}

export function dishHealthExplanation(dish: Dish): {
  score: number;
  grade: string;
  pillars: Array<{ label: string; value: number; level: string }>;
  reason: string;
} {
  const score = dishHealthScore(dish);
  const grade = healthGrade(score);
  const { vegetables, fish, leanProtein, wholegrain } = dish.health;
  const pillars = [
    { label: "Grøntsager", value: vegetables, level: pillarLabel(vegetables) },
    { label: "Fisk", value: fish, level: pillarLabel(fish) },
    { label: "Magert protein", value: leanProtein, level: pillarLabel(leanProtein) },
    { label: "Fuldkorn", value: wholegrain, level: pillarLabel(wholegrain) },
  ];

  let reason: string;
  if (fish >= 8 && vegetables >= 6) {
    reason = `${dish.title} får ${grade}, fordi fisk og grønt trækker gennemsnittet op, selv om fuldkorn kan være lavere.`;
  } else if (vegetables >= 8 && leanProtein >= 7) {
    reason = `${dish.title} får ${grade}, fordi retten har meget grønt og et solidt proteinindhold.`;
  } else if (fish <= 2 && vegetables <= 5) {
    reason = `${dish.title} får ${grade}, fordi der er lidt fisk og kun begrænset grønt, så de fire dele ikke løfter hinanden.`;
  } else if (fish <= 2) {
    reason = `${dish.title} får ${grade}: protein og grønt er okay, men uden fisk bliver gennemsnittet kun middel.`;
  } else {
    reason = `${dish.title} får ${grade} ud fra gennemsnittet af grøntsager, fisk, magert protein og fuldkorn.`;
  }

  return { score, grade, pillars, reason };
}

export function weekHealthExplanation(
  dishes: Dish[],
  health: HealthReport,
): {
  fishDays: number;
  vegetableDays: number;
  uniqueDishes: number;
  tip: string;
  reason: string;
} {
  const fishDays = dishes.filter((dish) => dish.health.fish >= 7).length;
  const vegetableDays = dishes.filter((dish) => dish.health.vegetables >= 7).length;
  const uniqueDishes = new Set(dishes.map((dish) => dish.id)).size;
  const weakest =
    health.fish <= health.vegetables && health.fish <= health.wholegrain
      ? "fisk"
      : health.vegetables <= health.wholegrain
        ? "grønt"
        : "fuldkorn";
  const tip =
    health.score >= 8
      ? "Ugen ligger allerede højt. Hold variationen med både fisk og grønt."
      : weakest === "fisk"
        ? "1 ekstra fiskeret eller mere grønt løfter karakteren."
        : weakest === "grønt"
          ? "Mere grønt i de valgte retter, eller en ekstra grøntsagsrig dag, løfter karakteren."
          : "En ret med mere fuldkorn, fx rugbrød eller fuldkornspasta, kan løfte karakteren.";
  const reason =
    dishes.length === 0
      ? "Der er ingen retter valgt endnu, så ugens karakter kan ikke beregnes meningsfuldt."
      : `Ugens ${health.score}/10 (${health.grade}) er gennemsnittet af de fire dele på tværs af ${dishes.length} valgte retter: grøntsager ${health.vegetables}, fisk ${health.fish}, magert protein ${health.leanProtein} og fuldkorn ${health.wholegrain}. Der er ${fishDays} fiskedag${fishDays === 1 ? "" : "e"}, ${vegetableDays} dag${vegetableDays === 1 ? "" : "e"} med højt grønt og ${uniqueDishes} forskellige retter.`;

  return { fishDays, vegetableDays, uniqueDishes, tip, reason };
}

function keepOfferStoreLabel(row: ShoppingRow): string | null {
  if (row.cheapestStoreIds.length === 0) return null;
  const label = labelsForStores(row.cheapestStoreIds).trim();
  return label || null;
}

function shoppingListLine(row: ShoppingRow): string {
  const name = (row.displayName || row.name).replace(/\s+/g, " ").trim();
  if (!name) return "";
  if (row.priceKind === "offer" && row.numericPrice !== null) {
    const store = keepOfferStoreLabel(row);
    const price = formatKr(row.numericPrice);
    return store ? `${name} (${price} · ${store})` : `${name} (${price})`;
  }
  if (row.numericPrice !== null) {
    return `${name} (${formatCaKr(row.numericPrice)})`;
  }
  return name;
}

export function shoppingListPlainText(
  rows: ShoppingRow[],
  totals: ReturnType<typeof shoppingTotals>,
  groupBy: ShoppingGroupBy = "standard",
): string {
  const toBuy = rows.filter(isActiveBuyRow);
  const recipeBuy = toBuy.filter(
    (row) => !row.weeklyStaple && !row.extraPurchase,
  );
  const weeklyBuy = toBuy.filter((row) => row.weeklyStaple);
  const extraBuy = toBuy.filter((row) => row.extraPurchase);
  const ordered = [...recipeBuy, ...weeklyBuy, ...extraBuy];
  const lines: string[] = [];
  if (groupBy === "standard") {
    lines.push(
      ...ordered.map(shoppingListLine).filter((line) => line.length > 0),
    );
  } else {
    for (const [group, groupRows] of groupShoppingRows(ordered, groupBy)) {
      if (!group || groupRows.length === 0) continue;
      lines.push(`${group}:`);
      lines.push(
        ...groupRows.map(shoppingListLine).filter((line) => line.length > 0),
      );
    }
  }
  lines.push(formatBuyBreakdown(totals));
  lines.push(`I alt: ${formatCaKr(totals.buyTotal)}`);
  return lines.join("\n");
}

export function parseRetterParam(
  value: string | null,
  recipes: FamilyRecipe[] = [],
): Array<string | null> | null {
  if (value === null) return null;
  if (value.trim() === "") return [];
  const dishes = dishMap(recipes);
  const parts = value.split(",").map((part) => part.trim());
  const positional =
    parts.length >= WEEKDAYS.length || parts.some((part) => part === "");
  if (positional) {
    return WEEKDAYS.map((_, index) => {
      const id = parts[index] ?? "";
      return id && dishes.has(id) ? id : null;
    });
  }
  return parts.filter((id) => dishes.has(id));
}

export function weekFromDishIds(ids: Array<string | null>): WeekPlan {
  const week = { ...EMPTY_WEEK };
  WEEKDAYS.forEach((day, index) => {
    week[day.id] = ids[index] ?? null;
  });
  return week;
}

export function retterQuery(week: WeekPlan): string {
  return WEEKDAYS.map((day) => week[day.id] ?? "").join(",");
}

function shoppingOptionsForState(state: MadplanState): ShoppingBuildOptions {
  const householdSize = clampHouseholdSize(state.householdSize);
  if (!state.betaMode) return { householdSize };
  return {
    betaMode: true,
    doublePortionDays: state.doublePortionDays,
    dayServings: state.dayServings,
    fridgeUseSoon: state.fridgeUseSoon ?? [],
    householdSize,
  };
}

export function shoppingRowsForState(state: MadplanState): ShoppingRow[] {
  return buildShoppingRows(
    state.week,
    state.freezers,
    state.storeIds,
    state.recipes,
    state.pantry,
    state.weeklyStaples,
    state.planDays,
    state.extraPurchases,
    state.omittedShoppingKeys,
    shoppingOptionsForState(state),
  );
}

export type BudgetAdaptResult = {
  state: MadplanState;
  swappedDays: WeekdayId[];
  startTotal: number;
  endTotal: number;
  reachedTarget: boolean;
  message: string;
};

export function adaptPlanToBudget(state: MadplanState): BudgetAdaptResult {
  const budget = state.weeklyBudgetDkk;
  const startRows = shoppingRowsForState(state);
  const startTotal = shoppingTotals(startRows).buyTotal;
  if (typeof budget !== "number") {
    return {
      state,
      swappedDays: [],
      startTotal,
      endTotal: startTotal,
      reachedTarget: true,
      message: "Sæt først et ugebudget.",
    };
  }
  if (startTotal <= budget) {
    return {
      state,
      swappedDays: [],
      startTotal,
      endTotal: startTotal,
      reachedTarget: true,
      message: `Planen er allerede inden for budgettet på ${budget} kr.`,
    };
  }

  const ranked = rankedDishes(
    state.freezers,
    state.storeIds,
    state.suggestionSeed,
    state.recipes,
    true,
    state.pantry ?? [],
    state.recipeFilter ?? DEFAULT_RECIPE_FILTER,
    betaRankFromState(state),
  );
  const leftoverDays = new Set(
    leftoverDayIds(state.week, state.doublePortionDays, state.planDays),
  );
  const locked = new Set([
    ...(state.lockedDays ?? []),
    ...(state.eatenDays ?? []),
  ]);

  let next = { ...state, week: { ...state.week } };
  let currentTotal = startTotal;
  const swappedDays: WeekdayId[] = [];

  for (let pass = 0; pass < 12 && currentTotal > budget; pass += 1) {
    const rows = shoppingRowsForState(next);
    const costs = dayBuyCosts(next.week, rows, next.planDays);
    const candidates = activeWeekdays(next.planDays)
      .map((day) => day.id)
      .filter(
        (dayId) =>
          Boolean(next.week[dayId]) &&
          !locked.has(dayId) &&
          !leftoverDays.has(dayId) &&
          !(next.eatenDays ?? []).includes(dayId),
      )
      .sort((a, b) => (costs[b] ?? 0) - (costs[a] ?? 0));

    let improved = false;
    for (const dayId of candidates) {
      const currentDishId = next.week[dayId];
      const used = new Set(
        activeWeekdays(next.planDays)
          .map((day) => next.week[day.id])
          .filter((id): id is string => Boolean(id) && id !== currentDishId),
      );
      const pool = ranked.filter((dish) => {
        if (used.has(dish.id) || dish.id === currentDishId) return false;
        if (next.dishRatings?.[dish.id] === "avoid") return false;
        const freezerHit = dish.freezerKeys.some((key) =>
          allFreezerItems(next.freezers).some(
            (item) => item.freezerKey === key && item.qty > 0,
          ),
        );
        const offerHit = dish.offerStoreIds.some((id) =>
          next.storeIds.includes(id),
        );
        return freezerHit || offerHit || dish.estimatedCost <= 60;
      });
      const cheaperFirst = [...pool].sort(
        (a, b) => a.estimatedCost - b.estimatedCost,
      );

      let bestDish: Dish | null = null;
      let bestTotal = currentTotal;
      for (const dish of cheaperFirst.slice(0, 18)) {
        const trialWeek = { ...next.week, [dayId]: dish.id };
        const trialTotal = shoppingTotals(
          shoppingRowsForState({ ...next, week: trialWeek }),
        ).buyTotal;
        if (trialTotal < bestTotal) {
          bestTotal = trialTotal;
          bestDish = dish;
        }
      }
      if (bestDish && bestTotal < currentTotal) {
        next = { ...next, week: { ...next.week, [dayId]: bestDish.id } };
        currentTotal = bestTotal;
        if (!swappedDays.includes(dayId)) swappedDays.push(dayId);
        improved = true;
        break;
      }
    }
    if (!improved) break;
  }

  const reachedTarget = currentTotal <= budget;
  const swappedLabels = swappedDays
    .map((dayId) => WEEKDAYS.find((day) => day.id === dayId)?.label ?? dayId)
    .join(", ");
  const message = reachedTarget
    ? swappedDays.length > 0
      ? `Tilpasset til budget: ${Math.round(startTotal)} kr → ${Math.round(currentTotal)} kr ved at skifte ${swappedLabels}.`
      : `Planen er inden for budgettet på ${budget} kr.`
    : swappedDays.length > 0
      ? `Kunne ikke komme under ${budget} kr. Totalen faldt fra ${Math.round(startTotal)} kr til ${Math.round(currentTotal)} kr efter at skifte ${swappedLabels}.`
      : `Kunne ikke sænke indkøbet under ${budget} kr. Nuværende total er ${Math.round(currentTotal)} kr. Lås færre dage op, eller hæv budgettet.`;

  return {
    state: next,
    swappedDays,
    startTotal,
    endTotal: currentTotal,
    reachedTarget,
    message,
  };
}
