import { DEFAULT_BUSY_DAYS } from "./calendar";
import {
  DEFAULT_RECIPE_FILTER,
  clampHouseholdSize,
  clampPlanDays,
  createDefaultState,
} from "./logic";
import { DEFAULT_PANTRY } from "./pantry-defaults";
import { isRecipeTag } from "./recipes";
import { asExtraPurchases } from "./extra-purchases";
import { asWeeklyStaples } from "./weekly-staples";
import { asDayServingsMap, asShoppingGroupBy } from "./beta";
import { asWeeklyBudgetDkk } from "./budget";
import { asFridgeUseSoon } from "./fridge";
import { asDishRatings, asRecentlyEaten } from "./ratings";
import type {
  EatenDayRecord,
  EatenFreezerDecrement,
  EatenRecords,
  FreezerItem,
  MadplanState,
  PantryShelf,
  RecipeFilter,
  RecipeTag,
  WeekdayId,
} from "./types";

export const STORAGE_KEY = "raadtilpenge-madplan-v2";
const CHANGE_EVENT = "raadtilpenge-madplan-change";
const SYNC_EVENT = "raadtilpenge-madplan-sync";

export type SyncStatus = "local" | "syncing" | "synced";

let syncStatus: SyncStatus = "local";
let pushTimer: number | null = null;
let pullStarted = false;

function isState(value: unknown): value is MadplanState {
  if (!value || typeof value !== "object") return false;
  const state = value as MadplanState;
  return (
    state.version === 2 &&
    Array.isArray(state.storeIds) &&
    Array.isArray(state.freezers) &&
    typeof state.week === "object"
  );
}

function asWeekdays(value: unknown, fallback: WeekdayId[]): WeekdayId[] {
  if (!Array.isArray(value)) return [...fallback];
  return value.filter((entry): entry is WeekdayId => typeof entry === "string") as WeekdayId[];
}

function asPantry(value: unknown): PantryShelf[] {
  if (!Array.isArray(value) || value.length === 0) {
    return structuredClone(DEFAULT_PANTRY);
  }
  return value as PantryShelf[];
}

function asRecipeFilter(value: unknown): RecipeFilter {
  if (!value || typeof value !== "object") {
    return { ...DEFAULT_RECIPE_FILTER, tags: [] };
  }
  const raw = value as Partial<RecipeFilter>;
  const minHealth =
    typeof raw.minHealth === "number" && Number.isFinite(raw.minHealth)
      ? Math.max(0, Math.min(10, Math.round(raw.minHealth)))
      : 0;
  const tags = Array.isArray(raw.tags)
    ? [
        ...new Set(
          raw.tags.filter(
            (tag): tag is RecipeTag => typeof tag === "string" && isRecipeTag(tag),
          ),
        ),
      ]
    : [];
  return {
    minHealth,
    tags,
    favoritesOnly: Boolean(raw.favoritesOnly),
    catalogOnly: Boolean(raw.catalogOnly),
  };
}

function isFreezerItem(value: unknown): value is FreezerItem {
  if (!value || typeof value !== "object") return false;
  const item = value as FreezerItem;
  return (
    typeof item.id === "string" &&
    typeof item.name === "string" &&
    typeof item.qty === "number" &&
    typeof item.unit === "string" &&
    typeof item.freezerKey === "string" &&
    typeof item.category === "string"
  );
}

function asDecrement(value: unknown): EatenFreezerDecrement | null {
  if (!value || typeof value !== "object") return null;
  const decrement = value as EatenFreezerDecrement;
  if (
    (decrement.freezerId !== "1" && decrement.freezerId !== "2") ||
    typeof decrement.drawerId !== "string" ||
    typeof decrement.itemId !== "string" ||
    typeof decrement.qty !== "number" ||
    !isFreezerItem(decrement.item)
  ) {
    return null;
  }
  return {
    freezerId: decrement.freezerId,
    drawerId: decrement.drawerId,
    itemId: decrement.itemId,
    qty: decrement.qty,
    item: decrement.item,
  };
}

function asEatenRecord(value: unknown): EatenDayRecord | null {
  if (!value || typeof value !== "object") return null;
  const record = value as EatenDayRecord;
  if (typeof record.dishId !== "string" || !Array.isArray(record.decrements)) {
    return null;
  }
  return {
    dishId: record.dishId,
    wasLocked: Boolean(record.wasLocked),
    decrements: record.decrements
      .map(asDecrement)
      .filter((entry): entry is EatenFreezerDecrement => Boolean(entry)),
  };
}

function asEatenRecords(value: unknown): EatenRecords {
  if (!value || typeof value !== "object") return {};
  const records: EatenRecords = {};
  for (const [day, record] of Object.entries(value as Record<string, unknown>)) {
    const parsed = asEatenRecord(record);
    if (parsed) records[day as WeekdayId] = parsed;
  }
  return records;
}

export function withDefaults(state: MadplanState): MadplanState {
  return {
    ...state,
    recipes: Array.isArray(state.recipes) ? state.recipes : [],
    recipeFilter: asRecipeFilter(state.recipeFilter),
    emptyFreezerFirst: Boolean(state.emptyFreezerFirst),
    busyDays: asWeekdays(state.busyDays, DEFAULT_BUSY_DAYS),
    eatenDays: asWeekdays(state.eatenDays, []),
    eatenRecords: asEatenRecords(state.eatenRecords),
    pantry: asPantry(state.pantry),
    weeklyStaples: asWeeklyStaples(state.weeklyStaples),
    extraPurchases: asExtraPurchases(state.extraPurchases),
    planDays: clampPlanDays(state.planDays),
    omittedShoppingKeys: asOmittedShoppingKeys(state.omittedShoppingKeys),
    householdSize: clampHouseholdSize(state.householdSize),
    betaMode: Boolean(state.betaMode),
    doublePortionDays: asWeekdays(state.doublePortionDays, []),
    dayServings: asDayServingsMap(state.dayServings),
    shoppingGroupBy: asShoppingGroupBy(state.shoppingGroupBy),
    fridgeUseSoon: asFridgeUseSoon(state.fridgeUseSoon),
    dishRatings: asDishRatings(state.dishRatings),
    recentlyEatenDishIds: asRecentlyEaten(state.recentlyEatenDishIds),
    weeklyBudgetDkk: asWeeklyBudgetDkk(state.weeklyBudgetDkk),
  };
}

function asOmittedShoppingKeys(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(
      value
        .filter((entry): entry is string => typeof entry === "string")
        .map((entry) => entry.trim())
        .filter(Boolean),
    ),
  ];
}

export function serializeState(state: MadplanState): string {
  return JSON.stringify(state);
}

let parsedCacheRaw: string | null = null;
let parsedCacheState: MadplanState | null = null;

export function parseState(raw: string | null): MadplanState {
  if (raw && parsedCacheRaw === raw && parsedCacheState) return parsedCacheState;
  if (!raw) {
    const fallback = createDefaultState();
    parsedCacheRaw = raw;
    parsedCacheState = fallback;
    return fallback;
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (isState(parsed)) {
      const next = withDefaults(parsed);
      parsedCacheRaw = raw;
      parsedCacheState = next;
      return next;
    }
  } catch {
    // Ignore broken local copies and fall back to the starter inventory.
  }
  const fallback = createDefaultState();
  parsedCacheRaw = raw;
  parsedCacheState = fallback;
  return fallback;
}

function emitChange() {
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function emitSync() {
  window.dispatchEvent(new Event(SYNC_EVENT));
}

function setSyncStatus(next: SyncStatus) {
  syncStatus = next;
  emitSync();
}

export function getSyncStatus(): SyncStatus {
  return syncStatus;
}

export function getSyncServerStatus(): SyncStatus {
  return "local";
}

export function subscribeSync(onStoreChange: () => void) {
  window.addEventListener(SYNC_EVENT, onStoreChange);
  return () => window.removeEventListener(SYNC_EVENT, onStoreChange);
}

export function subscribeMadplan(onStoreChange: () => void) {
  const handler = () => onStoreChange();
  window.addEventListener("storage", handler);
  window.addEventListener(CHANGE_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(CHANGE_EVENT, handler);
  };
}

export function getMadplanSnapshot(): string {
  return localStorage.getItem(STORAGE_KEY) ?? serializeState(createDefaultState());
}

export function getMadplanServerSnapshot(): string {
  return serializeState(createDefaultState());
}

async function pushRemote(state: MadplanState) {
  setSyncStatus("syncing");
  try {
    const response = await fetch("/api/madplan/state", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state }),
    });
    if (response.status === 503) {
      setSyncStatus("local");
      return;
    }
    if (!response.ok) {
      setSyncStatus("local");
      return;
    }
    setSyncStatus("synced");
  } catch {
    setSyncStatus("local");
  }
}

function schedulePush(state: MadplanState) {
  if (typeof window === "undefined") return;
  if (pushTimer) window.clearTimeout(pushTimer);
  pushTimer = window.setTimeout(() => {
    void pushRemote(state);
  }, 700);
}

export async function pullRemoteMadplan(): Promise<void> {
  if (typeof window === "undefined" || pullStarted) return;
  pullStarted = true;
  setSyncStatus("syncing");
  try {
    const response = await fetch("/api/madplan/state", { cache: "no-store" });
    if (response.status === 503) {
      setSyncStatus("local");
      return;
    }
    if (!response.ok) {
      setSyncStatus("local");
      return;
    }
    const payload = (await response.json()) as {
      ok?: boolean;
      state?: MadplanState | null;
      updatedAt?: string | null;
    };
    const local = parseState(localStorage.getItem(STORAGE_KEY));
    if (payload.state && isState(payload.state)) {
      const remote = withDefaults(payload.state);
      const remoteTime = Date.parse(payload.updatedAt ?? remote.updatedAt ?? "") || 0;
      const localTime = Date.parse(local.updatedAt ?? "") || 0;
      if (!local.updatedAt || remoteTime >= localTime) {
        localStorage.setItem(STORAGE_KEY, serializeState(remote));
        emitChange();
      } else {
        schedulePush(local);
      }
      setSyncStatus("synced");
      return;
    }
    schedulePush(local);
    setSyncStatus("synced");
  } catch {
    setSyncStatus("local");
  }
}

export function saveMadplan(state: MadplanState) {
  const next = { ...withDefaults(state), updatedAt: new Date().toISOString() };
  localStorage.setItem(STORAGE_KEY, serializeState(next));
  emitChange();
  schedulePush(next);
}

export function downloadJson(state: MadplanState) {
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "madplan-backup.json";
  link.click();
  URL.revokeObjectURL(url);
}
