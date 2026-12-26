import { createDefaultState } from "./logic";
import type { MadplanState } from "./types";

export const STORAGE_KEY = "raadtilpenge-madplan-v2";
const CHANGE_EVENT = "raadtilpenge-madplan-change";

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

function withRecipes(state: MadplanState): MadplanState {
  return {
    ...state,
    recipes: Array.isArray(state.recipes) ? state.recipes : [],
  };
}

export function serializeState(state: MadplanState): string {
  return JSON.stringify(state);
}

export function parseState(raw: string | null): MadplanState {
  if (!raw) return createDefaultState();
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (isState(parsed)) return withRecipes(parsed);
  } catch {
    // Ignore broken local copies and fall back to the starter inventory.
  }
  return createDefaultState();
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

export function saveMadplan(state: MadplanState) {
  localStorage.setItem(STORAGE_KEY, serializeState(state));
  window.dispatchEvent(new Event(CHANGE_EVENT));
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
