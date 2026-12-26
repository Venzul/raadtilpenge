import { normalizeFoodName, titleCaseIngredient } from "./pantry";
import { catalogCanonicalName } from "./price-estimate";
import type { DishIngredient } from "./types";

const QUANTITY =
  "(?:\\d+(?:[.,]\\d+)?|\\d+\\s*\\/\\s*\\d+|[½¼¾⅓⅔]|en|et|et\\s+halvt|et\\s+halv)";
const UNIT =
  "(?:kg|g|gram|mg|l|liter|dl|cl|ml|spsk|tsk|knsp|stk|pk|pakke|pakker|pose|poser|dåse|dåser|glas|flaske|flasker|bakke|bakker|fed|bundt|skive|skiver|håndfuld|nip|cm)";

const LEADING_QTY = new RegExp(
  `^(?:ca\\.?\\s*)?(${QUANTITY})\\s*(${UNIT})?\\b\\.?\\s*`,
  "i",
);

const PREP_ONLY = new Set([
  "hakket",
  "revet",
  "finthakket",
  "skåret",
  "frisk",
  "tørret",
  "kogt",
  "stegt",
  "presset",
  "revet ost",
]);

const PLURAL_FOLDS: Record<string, string> = {
  tomater: "tomat",
  kartofler: "kartoffel",
  gulerødder: "gulerod",
  løgene: "løg",
  ægget: "æg",
  bananer: "banan",
  æbler: "æble",
  porrer: "porre",
  pølser: "pølse",
  boller: "boller",
};

const SHARED_WEEK_STAPLES = new Set([
  "salt",
  "peber",
  "olie",
  "olivenolie",
  "karry",
  "ketchup",
  "remoulade",
  "soya",
  "bouillon",
  "hvedemel",
  "sukker",
  "tomatpuré",
  "tomatpure",
  "paprika",
  "oregano",
  "basilikum",
  "timian",
  "spidskommen",
  "chili",
  "kulør",
]);

export type ParsedIngredient = {
  name: string;
  amount: string | null;
  packCount: number;
};

export function isTapWater(name: string): boolean {
  const haystack = normalizeFoodName(name);
  if (!haystack) return false;
  if (
    haystack === "vand" ||
    haystack === "postevand" ||
    haystack === "hanevand" ||
    haystack === "kogevand"
  ) {
    return true;
  }
  return /^(koldt|kogende|varmt|lunkent|kogt) vand( fra hanen)?$/.test(haystack)
    || haystack === "vand fra hanen";
}

export function isPepperSpice(name: string): boolean {
  const haystack = normalizeFoodName(name);
  if (!haystack || haystack.includes("peberfrugt")) return false;
  return (
    haystack === "peber" ||
    haystack === "sort peber" ||
    haystack === "stødt peber" ||
    haystack === "kvaernet peber" ||
    haystack === "kværnet peber" ||
    haystack === "peberkorn" ||
    haystack.endsWith(" peber")
  );
}

export function isPrepOnlyIngredient(name: string): boolean {
  return PREP_ONLY.has(normalizeFoodName(name));
}

export function stripIngredientQuantity(raw: string): ParsedIngredient {
  const trimmed = raw.replace(/\s+/g, " ").trim();
  const match = trimmed.match(LEADING_QTY);
  if (!match) {
    return { name: trimmed, amount: null, packCount: 1 };
  }
  const quantityRaw = match[1] ?? "";
  const unit = (match[2] ?? "").toLowerCase();
  const rest = trimmed.slice(match[0].length).trim();
  if (!rest) {
    return { name: trimmed, amount: null, packCount: 1 };
  }
  const numeric = Number(quantityRaw.replace(",", "."));
  const packLike = /^(pk|pakke|pakker|stk|pose|poser|dåse|dåser|glas|flaske|flasker|bakke|bakker)$/i.test(
    unit,
  );
  const packCount =
    packLike && Number.isFinite(numeric) && numeric >= 1
      ? Math.min(20, Math.round(numeric))
      : 1;
  const amount = [quantityRaw, match[2]].filter(Boolean).join(" ");
  return { name: rest, amount, packCount };
}

function foldPlural(name: string): string {
  const haystack = normalizeFoodName(name);
  return PLURAL_FOLDS[haystack] ?? name;
}

export function canonicalShoppingName(raw: string): string {
  const stripped = stripIngredientQuantity(raw).name;
  if (isTapWater(stripped) || isTapWater(raw)) return "Vand";
  if (isPepperSpice(stripped) || isPepperSpice(raw)) return "Peber";
  const catalog = catalogCanonicalName(stripped) ?? catalogCanonicalName(raw);
  if (catalog) return titleCaseIngredient(catalog);
  return titleCaseIngredient(foldPlural(stripped));
}

export function shoppingItemKey(raw: string): string {
  return normalizeFoodName(canonicalShoppingName(raw));
}

export function isSharedWeekStaple(name: string): boolean {
  return SHARED_WEEK_STAPLES.has(shoppingItemKey(name));
}

export function shouldSkipShoppingIngredient(name: string): boolean {
  return isTapWater(name) || isPrepOnlyIngredient(name);
}

export function canonicalizeDishIngredient(
  ingredient: DishIngredient,
): DishIngredient | null {
  if (shouldSkipShoppingIngredient(ingredient.name)) return null;
  const stripped = stripIngredientQuantity(ingredient.name);
  if (shouldSkipShoppingIngredient(stripped.name)) return null;
  const name = canonicalShoppingName(ingredient.name);
  return {
    ...ingredient,
    name,
    amount: stripped.amount ?? ingredient.amount,
  };
}
