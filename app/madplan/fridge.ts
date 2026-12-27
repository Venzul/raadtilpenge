import { stripIngredientQuantity } from "./ingredients";
import { normalizeFoodName } from "./pantry";
import type { Dish, FridgeUrgency, FridgeUseSoonItem } from "./types";

export const FRIDGE_ON_HAND_NOTE = "Har i køleskabet (brug snart)";

export const FRIDGE_URGENCY_OPTIONS: Array<{
  id: FridgeUrgency;
  label: string;
  daysLeft: number;
}> = [
  { id: "today", label: "I dag", daysLeft: 0 },
  { id: "soon", label: "1–2 dage", daysLeft: 2 },
  { id: "week", label: "Denne uge", daysLeft: 7 },
];

const FRIDGE_STOP_WORDS = new Set([
  "halv",
  "halvt",
  "halve",
  "aben",
  "åben",
  "aaben",
  "rest",
  "rester",
  "lidt",
  "en",
  "et",
  "den",
  "det",
  "de",
  "og",
  "med",
  "fra",
  "til",
  "stk",
  "pk",
]);

const FRIDGE_ALIASES: Record<string, string[]> = {
  madfløde: ["fløde"],
  piskefløde: ["fløde"],
  madlavningsfløde: ["fløde"],
  gulerødder: ["gulerod"],
  spidskål: ["kål"],
  hvidkål: ["kål"],
  rødkål: ["kål"],
};

const PLURAL_FOLDS: Record<string, string> = {
  gulerødder: "gulerod",
  gulerodder: "gulerod",
  tomater: "tomat",
  kartofler: "kartoffel",
  løg: "løg",
};

export function isFridgeUrgency(value: unknown): value is FridgeUrgency {
  return value === "today" || value === "soon" || value === "week";
}

export function fridgeUrgencyLabel(item: FridgeUseSoonItem): string | null {
  if (item.urgency && isFridgeUrgency(item.urgency)) {
    return (
      FRIDGE_URGENCY_OPTIONS.find((option) => option.id === item.urgency)
        ?.label ?? null
    );
  }
  if (typeof item.daysLeft === "number" && Number.isFinite(item.daysLeft)) {
    if (item.daysLeft <= 0) return "I dag";
    if (item.daysLeft <= 2) return "1–2 dage";
    return "Denne uge";
  }
  return null;
}

export function asFridgeUseSoon(value: unknown): FridgeUseSoonItem[] {
  if (!Array.isArray(value)) return [];
  const items: FridgeUseSoonItem[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Partial<FridgeUseSoonItem>;
    if (typeof raw.id !== "string" || typeof raw.name !== "string") continue;
    const name = raw.name.trim();
    if (!name) continue;
    const item: FridgeUseSoonItem = { id: raw.id, name };
    if (typeof raw.note === "string" && raw.note.trim()) {
      item.note = raw.note.trim();
    }
    if (typeof raw.daysLeft === "number" && Number.isFinite(raw.daysLeft)) {
      item.daysLeft = Math.max(0, Math.round(raw.daysLeft));
    }
    if (isFridgeUrgency(raw.urgency)) item.urgency = raw.urgency;
    items.push(item);
  }
  return items;
}

function foldToken(token: string): string {
  return PLURAL_FOLDS[token] ?? token;
}

export function fridgeMatchTokens(name: string): string[] {
  const stripped = stripIngredientQuantity(name).name;
  const normalized = normalizeFoodName(stripped);
  const tokens = new Set<string>();
  for (const word of normalized.split(" ")) {
    if (word.length < 3 || FRIDGE_STOP_WORDS.has(word) || /^\d+$/.test(word)) {
      continue;
    }
    tokens.add(word);
    tokens.add(foldToken(word));
    for (const alias of FRIDGE_ALIASES[word] ?? []) {
      tokens.add(normalizeFoodName(alias));
    }
  }
  if (normalized.includes("fløde")) {
    tokens.add("fløde");
  }
  return [...tokens].filter((token) => token.length >= 3);
}

function haystackHasToken(haystack: string, token: string): boolean {
  const hay = ` ${normalizeFoodName(haystack)} `;
  const needle = ` ${normalizeFoodName(token)} `;
  if (hay.includes(needle)) return true;
  const foldedHay = normalizeFoodName(haystack);
  const foldedToken = normalizeFoodName(token);
  return foldedToken.length >= 4 && foldedHay.includes(foldedToken);
}

export function textMatchesFridgeItem(
  text: string,
  item: FridgeUseSoonItem,
): boolean {
  const tokens = fridgeMatchTokens(item.name);
  if (tokens.length === 0) {
    const fallback = normalizeFoodName(item.name);
    return fallback.length >= 3 && haystackHasToken(text, fallback);
  }
  return tokens.some((token) => haystackHasToken(text, token));
}

export function matchingFridgeItems(
  text: string,
  items: FridgeUseSoonItem[],
): FridgeUseSoonItem[] {
  return items.filter((item) => textMatchesFridgeItem(text, item));
}

export function dishFridgeMatches(
  dish: Dish,
  items: FridgeUseSoonItem[],
): FridgeUseSoonItem[] {
  if (items.length === 0) return [];
  const haystacks = [
    dish.title,
    dish.summary,
    ...dish.ingredients.map((ingredient) => ingredient.name),
  ];
  return items.filter((item) =>
    haystacks.some((text) => textMatchesFridgeItem(text, item)),
  );
}

export function fridgeBadgeText(matches: FridgeUseSoonItem[]): string | null {
  if (matches.length === 0) return null;
  const labels = matches.map((item) => {
    const tokens = fridgeMatchTokens(item.name);
    const pretty = tokens[0] ?? item.name;
    return pretty;
  });
  return `Bruger fra køleskab: ${[...new Set(labels)].join(", ")}`;
}

export function newFridgeItemId(): string {
  return `fridge-${Math.random().toString(36).slice(2, 10)}`;
}
