import { DEFAULT_BUSY_DAYS } from "./calendar";
import { createDefaultState } from "./logic";
import { DEFAULT_PANTRY } from "./pantry-defaults";
import type { MadplanState, PantryShelf, WeekdayId } from "./types";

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

export function withDefaults(state: MadplanState): MadplanState {
  return {
    ...state,
    recipes: Array.isArray(state.recipes) ? state.recipes : [],
    emptyFreezerFirst: Boolean(state.emptyFreezerFirst),
    busyDays: asWeekdays(state.busyDays, DEFAULT_BUSY_DAYS),
    eatenDays: asWeekdays(state.eatenDays, []),
    pantry: asPantry(state.pantry),
  };
}

export function serializeState(state: MadplanState): string {
  return JSON.stringify(state);
}

export function parseState(raw: string | null): MadplanState {
  if (!raw) return createDefaultState();
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (isState(parsed)) return withDefaults(parsed);
  } catch {
    // Ignore broken local copies and fall back to the starter inventory.
  }
  return createDefaultState();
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
  }, 350);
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
