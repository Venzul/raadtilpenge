"use client";

const STORAGE_KEY = "raadtilpenge-madplan-sections-v1";
const CHANGE_EVENT = "raadtilpenge-madplan-sections-change";

export const MADPLAN_SECTION_IDS = [
  "stores",
  "busy-days",
  "filters",
  "week-plan",
  "thaw-list",
  "shopping",
  "shopping-buy",
  "shopping-omitted",
  "shopping-staples",
  "shopping-extra",
  "shopping-onhand",
  "health",
  "budget",
  "offers",
  "top-savings",
  "fridge",
  "freezers",
  "pantry",
  "backup",
  "ai-recipes",
  "recipe-catalog",
  "recipe-import",
  "recipe-form",
] as const;

export type MadplanSectionId = (typeof MADPLAN_SECTION_IDS)[number];

type SectionMap = Partial<Record<string, boolean>>;

function readMap(): SectionMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    return parsed as SectionMap;
  } catch {
    return {};
  }
}

function writeMap(next: SectionMap) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function isMadplanSectionExpanded(id: string): boolean {
  const value = readMap()[id];
  return value !== false;
}

export function setMadplanSectionExpanded(id: string, expanded: boolean) {
  const next = { ...readMap(), [id]: expanded };
  writeMap(next);
}

export function setAllMadplanSectionsExpanded(expanded: boolean) {
  const next: SectionMap = { ...readMap() };
  for (const id of MADPLAN_SECTION_IDS) next[id] = expanded;
  writeMap(next);
}

export function subscribeMadplanSections(onStoreChange: () => void): () => void {
  const handler = () => onStoreChange();
  window.addEventListener(CHANGE_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(CHANGE_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

export function getMadplanSectionsSnapshot(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(STORAGE_KEY) ?? "";
}

export function getMadplanSectionsServerSnapshot(): string {
  return "";
}
