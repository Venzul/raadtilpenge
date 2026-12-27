import type {
  DishRating,
  DishRatings,
  RecentlyEatenDish,
} from "./types";

export const REPEAT_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

export function isDishRating(value: unknown): value is DishRating {
  return value === "hit" || value === "ok" || value === "avoid";
}

export function asDishRatings(value: unknown): DishRatings {
  if (!value || typeof value !== "object") return {};
  const ratings: DishRatings = {};
  for (const [dishId, rating] of Object.entries(
    value as Record<string, unknown>,
  )) {
    if (!dishId || !isDishRating(rating)) continue;
    ratings[dishId] = rating;
  }
  return ratings;
}

export function asRecentlyEaten(value: unknown): RecentlyEatenDish[] {
  if (!Array.isArray(value)) return [];
  const items: RecentlyEatenDish[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Partial<RecentlyEatenDish>;
    if (typeof raw.dishId !== "string" || typeof raw.eatenAt !== "string") {
      continue;
    }
    if (!raw.dishId.trim() || Number.isNaN(Date.parse(raw.eatenAt))) continue;
    items.push({ dishId: raw.dishId, eatenAt: raw.eatenAt });
  }
  return pruneRecentlyEaten(items);
}

export function pruneRecentlyEaten(
  entries: RecentlyEatenDish[],
  now = Date.now(),
): RecentlyEatenDish[] {
  const cutoff = now - REPEAT_WINDOW_MS * 2;
  return entries
    .filter((entry) => Date.parse(entry.eatenAt) >= cutoff)
    .slice(-60);
}

export function recentlyEatenDishIdSet(
  entries: RecentlyEatenDish[],
  now = Date.now(),
): Set<string> {
  const cutoff = now - REPEAT_WINDOW_MS;
  return new Set(
    entries
      .filter((entry) => Date.parse(entry.eatenAt) >= cutoff)
      .map((entry) => entry.dishId),
  );
}

export function recordRecentlyEaten(
  entries: RecentlyEatenDish[],
  dishId: string,
  eatenAt = new Date().toISOString(),
): RecentlyEatenDish[] {
  return pruneRecentlyEaten([...entries, { dishId, eatenAt }]);
}

export function forgetRecentlyEaten(
  entries: RecentlyEatenDish[],
  dishId: string,
): RecentlyEatenDish[] {
  const index = [...entries]
    .map((entry, i) => ({ entry, i }))
    .reverse()
    .find(({ entry }) => entry.dishId === dishId)?.i;
  if (index === undefined) return entries;
  return entries.filter((_, i) => i !== index);
}

export function ratingLabel(rating: DishRating): string {
  if (rating === "hit") return "Hit hos børnene";
  if (rating === "ok") return "Ok";
  return "Ikke igen";
}
