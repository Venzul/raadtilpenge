export type StoreId =
  | "rema1000"
  | "superbrugsen"
  | "kvickly"
  | "netto"
  | "lidl"
  | "nemlig"
  | "foetex"
  | "bilka"
  | "meny"
  | "365discount"
  | "spar"
  | "minkobmand"
  | "lovbjerg"
  | "brugsen"
  | "abclavpris";

export type StoreOption = {
  id: StoreId;
  label: string;
};

export type HealthPillars = {
  vegetables: number;
  fish: number;
  leanProtein: number;
  wholegrain: number;
};

export type NutritionEstimate = {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  estimated: boolean;
  sourceNote: string;
};

export type DishIngredient = {
  name: string;
  amount: string;
  freezerKeys?: string[];
  storeIds?: StoreId[];
  offerPrice?: string;
  numericPrice?: number;
  staple?: boolean;
};

export type Dish = {
  id: string;
  title: string;
  summary: string;
  freezerKeys: string[];
  offerStoreIds: StoreId[];
  estimatedCost: number;
  health: HealthPillars;
  nutrition?: NutritionEstimate;
  ingredients: DishIngredient[];
  tags?: string[];
  source?: "builtin" | "catalog";
  favorite?: boolean;
  prepMinutes?: number;
  steps?: string[];
  notes?: string;
  link?: string;
  recipeId?: string;
};

export const RECIPE_TAGS = [
  "Børnevenlig",
  "Hurtig",
  "Pasta",
  "Dansk klassisk",
  "Asiatisk",
  "Ovnret",
  "Fisk",
  "Kylling",
  "Oksekød",
  "Vegetar",
] as const;

export type RecipeTag = (typeof RECIPE_TAGS)[number];

export type RecipeFilter = {
  minHealth: number;
  tags: RecipeTag[];
  favoritesOnly: boolean;
  catalogOnly: boolean;
};

export type CatalogSort = "standard" | "health" | "quick";

export type FamilyRecipe = {
  id: string;
  title: string;
  tags: RecipeTag[];
  ingredients: string[];
  link: string;
  notes: string;
  favorite: boolean;
  prepMinutes?: number;
};

export type OfferHistoryVerdict =
  | "godt tilbud"
  | "normalt tilbud"
  | "dyrere end normalt";

export type OfferHistoryHint = {
  lowestUnitPrice: number;
  lowestUnitPriceAt: string;
  typicalUnitPrice: number;
  unit: string;
  observationCount: number;
  weekCount: number;
  scope: "store" | "all-stores";
  verdict: OfferHistoryVerdict;
};

export type VerifiedOffer = {
  store: string;
  storeIds: StoreId[];
  item: string;
  price: string;
  /** Flyer-stated regular/normal price in kroner, when the avis lists a før-pris. */
  normalPrice?: number;
  /** Present only when stored history is rich enough to judge the offer. */
  history?: OfferHistoryHint;
};

export type FreezerItem = {
  id: string;
  name: string;
  qty: number;
  unit: string;
  freezerKey: string;
  category: string;
};

export type FreezerDrawer = {
  id: string;
  name: string;
  items: FreezerItem[];
};

export type FreezerUnit = {
  id: "1" | "2";
  name: string;
  drawers: FreezerDrawer[];
};

export type PantryItem = {
  id: string;
  name: string;
  qty: number;
  unit: string;
  pantryKey: string;
  category: string;
};

export type PantryShelf = {
  id: string;
  name: string;
  items: PantryItem[];
};

export type WeekdayId =
  | "mandag"
  | "tirsdag"
  | "onsdag"
  | "torsdag"
  | "fredag"
  | "lordag"
  | "sondag";

export type WeekPlan = Record<WeekdayId, string | null>;

export type DayServings = 2 | 4 | 6;

export type DayServingsMap = Partial<Record<WeekdayId, DayServings>>;

export type ShoppingGroupBy = "standard" | "category" | "store";

export type GroceryCategory =
  | "Grønt & frugt"
  | "Mejeri & æg"
  | "Kød & fisk"
  | "Brød & kolonial"
  | "Frost & øvrige"
  | "Husholdning";

export type EatenFreezerDecrement = {
  freezerId: "1" | "2";
  drawerId: string;
  itemId: string;
  qty: number;
  item: FreezerItem;
};

export type EatenDayRecord = {
  dishId: string;
  decrements: EatenFreezerDecrement[];
  wasLocked: boolean;
};

export type EatenRecords = Partial<Record<WeekdayId, EatenDayRecord>>;

export type WeeklyStaple = {
  id: string;
  name: string;
  quantity: number;
  enabled: boolean;
  customPrice: number | null;
};

export type ExtraPurchase = {
  id: string;
  name: string;
  quantity: number;
  customPrice: number | null;
};

export type FridgeUrgency = "today" | "soon" | "week";

export type FridgeUseSoonItem = {
  id: string;
  name: string;
  note?: string;
  daysLeft?: number;
  urgency?: FridgeUrgency;
};

export type DishRating = "hit" | "ok" | "avoid";

export type DishRatings = Record<string, DishRating>;

export type RecentlyEatenDish = {
  dishId: string;
  eatenAt: string;
};

export type MadplanState = {
  version: 2;
  storeIds: StoreId[];
  freezers: FreezerUnit[];
  pantry: PantryShelf[];
  week: WeekPlan;
  lockedDays: WeekdayId[];
  suggestionSeed: number;
  autoRefresh: boolean;
  emptyFreezerFirst: boolean;
  recipes: FamilyRecipe[];
  recipeFilter: RecipeFilter;
  busyDays: WeekdayId[];
  eatenDays: WeekdayId[];
  eatenRecords: EatenRecords;
  weeklyStaples: WeeklyStaple[];
  extraPurchases: ExtraPurchase[];
  planDays: number;
  omittedShoppingKeys: string[];
  /** Household size used to scale recipes authored for 4 people. Default 4. */
  householdSize: number;
  /** Experimental features. Missing/false keeps the classic madplan. */
  betaMode: boolean;
  doublePortionDays: WeekdayId[];
  dayServings: DayServingsMap;
  shoppingGroupBy: ShoppingGroupBy;
  /** Fresh/open fridge items to use soon. Ignored unless betaMode is on. */
  fridgeUseSoon: FridgeUseSoonItem[];
  /** Per-dish taste ratings from Beta "Spist" flow. */
  dishRatings: DishRatings;
  /** Dishes marked eaten, used to avoid repeats in Beta suggestions. */
  recentlyEatenDishIds: RecentlyEatenDish[];
  /** Weekly grocery budget in DKK. Null/undefined means the target is off. */
  weeklyBudgetDkk?: number | null;
  updatedAt?: string;
};

export type BusyDayNote = {
  day: WeekdayId;
  note: string;
};

export type ShoppingPriceKind = "offer" | "estimate" | "onhand" | "omitted";

export type ShoppingRow = {
  id: string;
  name: string;
  displayName: string;
  amount: string;
  quantity: number;
  dishIds: string[];
  dishTitles: string[];
  dayIds: WeekdayId[];
  omitted: boolean;
  inFreezer: boolean;
  inPantry: boolean;
  freezerNote: string | null;
  storeLabel: string;
  priceLabel: string;
  numericPrice: number | null;
  unitPrice: number | null;
  priceKind: ShoppingPriceKind;
  staple: boolean;
  weeklyStaple: boolean;
  extraPurchase: boolean;
  cheapestStoreLabel: string;
  cheapestStoreId: StoreId | null;
  cheapestStoreIds: StoreId[];
  otherStoreNote: string | null;
  mergedWeekly?: boolean;
  recipeNumericPrice?: number | null;
  stapleNumericPrice?: number | null;
};

export type HealthReport = {
  score: number;
  grade: string;
  vegetables: number;
  fish: number;
  leanProtein: number;
  wholegrain: number;
  summary: string;
};
