import { normalizeFoodName } from "./pantry";
import { STORE_LABELS } from "./stores";
import type {
  DayServings,
  DayServingsMap,
  GroceryCategory,
  ShoppingGroupBy,
  ShoppingRow,
  StoreId,
  WeekdayId,
  WeekPlan,
} from "./types";

export const DEFAULT_DAY_SERVINGS: DayServings = 4;
export const DAY_SERVINGS_OPTIONS: DayServings[] = [2, 4, 6];

export const GROCERY_CATEGORIES: GroceryCategory[] = [
  "Grønt & frugt",
  "Mejeri & æg",
  "Kød & fisk",
  "Brød & kolonial",
  "Frost & øvrige",
  "Husholdning",
];

export const OTHER_STORE_GROUP = "Øvrige (intet aktuelt tilbud)";

const WEEKDAY_ORDER: WeekdayId[] = [
  "mandag",
  "tirsdag",
  "onsdag",
  "torsdag",
  "fredag",
  "lordag",
  "sondag",
];

const WEEKDAY_LABELS: Record<WeekdayId, string> = {
  mandag: "Mandag",
  tirsdag: "Tirsdag",
  onsdag: "Onsdag",
  torsdag: "Torsdag",
  fredag: "Fredag",
  lordag: "Lørdag",
  sondag: "Søndag",
};

const WEEKDAY_SHORT: Record<WeekdayId, string> = {
  mandag: "Man",
  tirsdag: "Tir",
  onsdag: "Ons",
  torsdag: "Tor",
  fredag: "Fre",
  lordag: "Lør",
  sondag: "Søn",
};

const SKIP_THAW_KEYS = new Set(["smoer", "is", "sorbet"]);

const CATEGORY_KEYWORDS: Array<{ category: GroceryCategory; words: string[] }> = [
  {
    category: "Husholdning",
    words: [
      "toiletpapir",
      "køkkenrulle",
      "opvask",
      "vaskemiddel",
      "skyllemiddel",
      "håndsæbe",
      "bleer",
      "tandpasta",
      "shampoo",
      "affaldspose",
      "skraldepose",
      "rengøring",
    ],
  },
  {
    category: "Frost & øvrige",
    words: [
      "pommes",
      "fritter",
      "nuggets",
      "fish chips",
      "fish & chips",
      "fryseret",
      "is",
      "sorbet",
      "frosne",
      "frost",
    ],
  },
  {
    category: "Kød & fisk",
    words: [
      "kylling",
      "okse",
      "kalv",
      "gris",
      "kød",
      "kotelet",
      "mørbrad",
      "bacon",
      "pølse",
      "leverpostej",
      "laks",
      "torsk",
      "reje",
      "fisk",
      "tun",
      "culotte",
      "ribeye",
      "hakket",
    ],
  },
  {
    category: "Mejeri & æg",
    words: [
      "mælk",
      "yoghurt",
      "ymer",
      "skyr",
      "æg",
      "smør",
      "fløde",
      "fraiche",
      "ost",
      "mozzarella",
      "parmesan",
      "cheddar",
      "kærnemælk",
    ],
  },
  {
    category: "Grønt & frugt",
    words: [
      "kartoffel",
      "kartofler",
      "løg",
      "gulerod",
      "tomat",
      "agurk",
      "salat",
      "broccoli",
      "squash",
      "peberfrugt",
      "champignon",
      "asparges",
      "avocado",
      "citron",
      "hvidløg",
      "persille",
      "dild",
      "ært",
      "majs",
      "spinat",
      "porre",
      "selleri",
      "kål",
      "æble",
      "banan",
      "bær",
      "frugt",
      "grønt",
      "råkost",
      "wokgrønt",
    ],
  },
  {
    category: "Brød & kolonial",
    words: [
      "rugbrød",
      "toast",
      "bolle",
      "pita",
      "tortilla",
      "flute",
      "spaghetti",
      "pasta",
      "ris",
      "nudler",
      "havregryn",
      "mel",
      "sukker",
      "bønner",
      "kokos",
      "ketchup",
      "remoulade",
      "soya",
      "sovs",
      "bouillon",
      "karry",
      "olie",
      "salt",
      "peber",
    ],
  },
];

export type DishFreezerMatchLike = {
  matchedKeys: string[];
  matchedLabels: string[];
};

export function isDayServings(value: unknown): value is DayServings {
  return value === 2 || value === 4 || value === 6;
}

export function asDayServingsMap(value: unknown): DayServingsMap {
  if (!value || typeof value !== "object") return {};
  const next: DayServingsMap = {};
  for (const [day, servings] of Object.entries(value as Record<string, unknown>)) {
    if (!WEEKDAY_ORDER.includes(day as WeekdayId)) continue;
    if (isDayServings(servings)) next[day as WeekdayId] = servings;
  }
  return next;
}

export function asShoppingGroupBy(value: unknown): ShoppingGroupBy {
  return value === "category" || value === "store" ? value : "standard";
}

function clampHouseholdServings(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return DEFAULT_DAY_SERVINGS;
  return Math.max(1, Math.min(12, Math.round(parsed)));
}

export function servingsForDay(
  dayServings: DayServingsMap | undefined,
  dayId: WeekdayId,
  householdSize: number = DEFAULT_DAY_SERVINGS,
): number {
  const value = dayServings?.[dayId];
  return isDayServings(value) ? value : clampHouseholdServings(householdSize);
}

export function servingsScale(servings: number): number {
  return servings / DEFAULT_DAY_SERVINGS;
}

export function activePlanWeekdays(
  planDays: number,
): Array<{ id: WeekdayId; label: string }> {
  return WEEKDAY_ORDER.slice(0, Math.max(1, Math.min(7, planDays))).map((id) => ({
    id,
    label: WEEKDAY_LABELS[id],
  }));
}

export function nextActiveDay(
  dayId: WeekdayId,
  planDays: number,
): WeekdayId | null {
  const days = activePlanWeekdays(planDays);
  const index = days.findIndex((day) => day.id === dayId);
  if (index < 0 || index >= days.length - 1) return null;
  return days[index + 1]?.id ?? null;
}

export function previousActiveDay(
  dayId: WeekdayId,
  planDays: number,
): WeekdayId | null {
  const days = activePlanWeekdays(planDays);
  const index = days.findIndex((day) => day.id === dayId);
  if (index <= 0) return null;
  return days[index - 1]?.id ?? null;
}

export function leftoverSourceDay(
  dayId: WeekdayId,
  week: WeekPlan,
  doublePortionDays: WeekdayId[] | undefined,
  planDays: number,
): WeekdayId | null {
  const previous = previousActiveDay(dayId, planDays);
  if (!previous) return null;
  if (!(doublePortionDays ?? []).includes(previous)) return null;
  if (!week[previous]) return null;
  return previous;
}

export function leftoverDayIds(
  week: WeekPlan,
  doublePortionDays: WeekdayId[] | undefined,
  planDays: number,
): WeekdayId[] {
  return activePlanWeekdays(planDays)
    .map((day) => day.id)
    .filter((dayId) => leftoverSourceDay(dayId, week, doublePortionDays, planDays));
}

export function canCookDouble(
  dayId: WeekdayId,
  week: WeekPlan,
  doublePortionDays: WeekdayId[] | undefined,
  planDays: number,
): boolean {
  if (!week[dayId]) return false;
  if (leftoverSourceDay(dayId, week, doublePortionDays, planDays)) return false;
  return nextActiveDay(dayId, planDays) !== null;
}

export function dayCookScale(
  dayId: WeekdayId,
  week: WeekPlan,
  doublePortionDays: WeekdayId[] | undefined,
  dayServings: DayServingsMap | undefined,
  planDays: number,
  householdSize: number = DEFAULT_DAY_SERVINGS,
): number {
  if (leftoverSourceDay(dayId, week, doublePortionDays, planDays)) return 0;
  const servings = servingsScale(
    servingsForDay(dayServings, dayId, householdSize),
  );
  const doubled = (doublePortionDays ?? []).includes(dayId) ? 2 : 1;
  return servings * doubled;
}

export function roundScaledQuantity(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  const rounded = Math.round(value * 2) / 2;
  return Math.max(0.5, rounded);
}

export function formatScaledNumber(value: number): string {
  const rounded =
    value >= 10 ? Math.round(value) : Math.round(value * 10) / 10;
  return String(rounded).replace(".", ",");
}

export function scaleAmountText(amount: string, factor: number): string {
  if (!amount || factor === 1) return amount;
  return amount.replace(/(\d+(?:[.,]\d+)?)/g, (raw) => {
    const numeric = Number(raw.replace(",", "."));
    if (!Number.isFinite(numeric)) return raw;
    return formatScaledNumber(numeric * factor);
  });
}

export function thawFreezerLabels(match: DishFreezerMatchLike | null): string[] {
  if (!match) return [];
  const labels: string[] = [];
  match.matchedKeys.forEach((key, index) => {
    if (SKIP_THAW_KEYS.has(key)) return;
    const label = match.matchedLabels[index];
    if (label) labels.push(label);
  });
  return labels;
}

export function thawBadgeText(labels: string[]): string | null {
  if (labels.length === 0) return null;
  const pretty = labels.map(
    (label) => label.charAt(0).toUpperCase() + label.slice(1),
  );
  return `❄️ Tag op aftenen før: ${pretty.join(", ")}`;
}

export function previousEveningLabel(dayId: WeekdayId): string {
  const index = WEEKDAY_ORDER.indexOf(dayId);
  const previous = WEEKDAY_ORDER[(index + WEEKDAY_ORDER.length - 1) % WEEKDAY_ORDER.length];
  return `${WEEKDAY_SHORT[previous]} aften`;
}

export function thawReminderLines(
  days: Array<{
    dayId: WeekdayId;
    labels: string[];
  }>,
): string[] {
  return days
    .filter((day) => day.labels.length > 0)
    .map((day) => {
      const items = day.labels
        .map((label) => label.charAt(0).toUpperCase() + label.slice(1))
        .join(", ");
      return `${previousEveningLabel(day.dayId)} → ${items} (til ${WEEKDAY_LABELS[day.dayId].toLowerCase()})`;
    });
}

export function groceryCategoryForItem(name: string): GroceryCategory {
  const haystack = normalizeFoodName(name);
  for (const entry of CATEGORY_KEYWORDS) {
    if (entry.words.some((word) => haystack.includes(normalizeFoodName(word)))) {
      return entry.category;
    }
  }
  return "Frost & øvrige";
}

export function storeGroupForRow(row: ShoppingRow): string {
  if (row.cheapestStoreId) {
    return STORE_LABELS[row.cheapestStoreId] ?? OTHER_STORE_GROUP;
  }
  if (row.cheapestStoreIds.length > 0) {
    const labels = row.cheapestStoreIds
      .map((id: StoreId) => STORE_LABELS[id])
      .filter(Boolean);
    if (labels.length > 0) return labels.join(" / ");
  }
  return OTHER_STORE_GROUP;
}

export function groupShoppingRows(
  rows: ShoppingRow[],
  groupBy: ShoppingGroupBy,
): Array<[string, ShoppingRow[]]> {
  if (groupBy === "standard") return [["", rows]];
  const groups = new Map<string, ShoppingRow[]>();
  const order =
    groupBy === "category"
      ? [...GROCERY_CATEGORIES]
      : [];
  for (const row of rows) {
    const key =
      groupBy === "category"
        ? groceryCategoryForItem(row.name)
        : storeGroupForRow(row);
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }
  if (groupBy === "store") {
    const keys = [...groups.keys()].sort((a, b) => {
      if (a === OTHER_STORE_GROUP) return 1;
      if (b === OTHER_STORE_GROUP) return -1;
      return a.localeCompare(b, "da");
    });
    return keys.map((key) => [key, groups.get(key) ?? []]);
  }
  const extras = [...groups.keys()].filter((key) => !order.includes(key as GroceryCategory));
  return [...order, ...extras]
    .filter((key) => (groups.get(key) ?? []).length > 0)
    .map((key) => [key, groups.get(key) ?? []]);
}

export function cartSearchQuery(row: ShoppingRow): string {
  return row.name.replace(/\s+/g, " ").trim();
}

export function nemligSearchUrl(item: string): string {
  return `https://www.nemlig.com/?search=${encodeURIComponent(item)}`;
}

export function bilkaToGoSearchUrl(item: string): string {
  return `https://www.bilkatogo.dk/s?query=${encodeURIComponent(item)}`;
}

export function leftoverTitle(sourceDay: WeekdayId, dishTitle: string): string {
  return `Rester fra ${WEEKDAY_LABELS[sourceDay]}: ${dishTitle}`;
}


