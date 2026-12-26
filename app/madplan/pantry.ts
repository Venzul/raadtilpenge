import { COMMON_PANTRY_ITEMS } from "./pantry-defaults";
import type { PantryItem, PantryShelf } from "./types";

export function allPantryItems(pantry: PantryShelf[]): PantryItem[] {
  return pantry.flatMap((shelf) => shelf.items);
}

export function pantrySummary(pantry: PantryShelf[]) {
  const items = allPantryItems(pantry).filter((item) => item.qty > 0);
  let totalQty = 0;
  for (const item of items) totalQty += item.qty;
  return {
    itemKinds: items.length,
    totalQty,
  };
}

export function normalizeFoodName(value: string): string {
  return value
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/[^a-zæøå0-9]+/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const pantryAliasCache = new WeakMap<PantryItem, string[]>();

function aliasesForItem(item: PantryItem): string[] {
  const cached = pantryAliasCache.get(item);
  if (cached) return cached;
  const template = COMMON_PANTRY_ITEMS.find(
    (entry) => entry.pantryKey === item.pantryKey || entry.name === item.name,
  );
  const aliases = new Set<string>([
    normalizeFoodName(item.name),
    ...(template?.aliases.map(normalizeFoodName) ?? []),
  ]);
  const list = [...aliases].filter((alias) => alias.length >= 3);
  pantryAliasCache.set(item, list);
  return list;
}

function textHasAlias(text: string, alias: string): boolean {
  const hay = ` ${normalizeFoodName(text)} `;
  const needle = ` ${alias} `;
  if (hay.includes(needle)) return true;
  return normalizeFoodName(text).includes(alias) && alias.length >= 4;
}

export function pantryItemMatchesText(item: PantryItem, text: string): boolean {
  if (item.qty <= 0) return false;
  return aliasesForItem(item).some((alias) => textHasAlias(text, alias));
}

export function splitIngredientParts(name: string): string[] {
  return name
    .split(/,| og | eller /i)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function titleCaseIngredient(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return trimmed;
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

export type PantryCoverage = "full" | "partial" | "none";

export function pantryItemsInStock(pantry: PantryShelf[]): PantryItem[] {
  return allPantryItems(pantry).filter((item) => item.qty > 0);
}

export function ingredientPantryCoverage(
  ingredientName: string,
  pantry: PantryShelf[],
  items = pantryItemsInStock(pantry),
): PantryCoverage {
  if (items.length === 0) return "none";

  const parts = splitIngredientParts(ingredientName);
  const wholeMatch = items.some((item) => pantryItemMatchesText(item, ingredientName));
  if (parts.length <= 1) return wholeMatch ? "full" : "none";

  let matched = 0;
  for (const part of parts) {
    if (items.some((item) => pantryItemMatchesText(item, part))) matched += 1;
  }
  if (matched === 0) return wholeMatch ? "partial" : "none";
  if (matched === parts.length) return "full";
  return "partial";
}

export function dishPantryMatchCount(
  ingredientNames: string[],
  pantry: PantryShelf[],
  items = pantryItemsInStock(pantry),
): number {
  return ingredientNames.filter(
    (name) => ingredientPantryCoverage(name, pantry, items) !== "none",
  ).length;
}
