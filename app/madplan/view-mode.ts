export type MadplanViewMode = "simpel" | "avanceret" | "beta";

export const VIEW_MODE_STORAGE_KEY = "raadtilpenge-madplan-view-mode-v1";
const CHANGE_EVENT = "raadtilpenge-madplan-view-mode-change";

export function parseViewMode(value: string | null): MadplanViewMode | null {
  if (value === "simpel" || value === "avanceret" || value === "beta") {
    return value;
  }
  return null;
}

function readStored(): MadplanViewMode {
  if (typeof window === "undefined") return "simpel";
  return parseViewMode(localStorage.getItem(VIEW_MODE_STORAGE_KEY)) ?? "simpel";
}

let clientSnapshot: MadplanViewMode = "simpel";

export function getViewModeServerSnapshot(): MadplanViewMode {
  return "simpel";
}

export function getViewModeSnapshot(): MadplanViewMode {
  if (typeof window === "undefined") return getViewModeServerSnapshot();
  return clientSnapshot;
}

export function subscribeViewMode(onStoreChange: () => void): () => void {
  const handler = () => {
    clientSnapshot = readStored();
    onStoreChange();
  };
  clientSnapshot = readStored();
  window.addEventListener(CHANGE_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(CHANGE_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

export function setViewMode(mode: MadplanViewMode): void {
  localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
  clientSnapshot = mode;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}