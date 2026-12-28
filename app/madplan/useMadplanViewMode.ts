"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  getViewModeServerSnapshot,
  getViewModeSnapshot,
  setViewMode as persistViewMode,
  subscribeViewMode,
  type MadplanViewMode,
} from "./view-mode";

export function useMadplanViewMode(): readonly [
  MadplanViewMode,
  (mode: MadplanViewMode) => void,
] {
  const viewMode = useSyncExternalStore(
    subscribeViewMode,
    getViewModeSnapshot,
    getViewModeServerSnapshot,
  );
  const setMode = useCallback((mode: MadplanViewMode) => {
    persistViewMode(mode);
  }, []);
  return [viewMode, setMode] as const;
}