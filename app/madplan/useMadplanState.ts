"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import {
  getMadplanServerSnapshot,
  getMadplanSnapshot,
  getSyncServerStatus,
  getSyncStatus,
  parseState,
  pullRemoteMadplan,
  subscribeMadplan,
  subscribeSync,
  type SyncStatus,
} from "./storage";
import type { MadplanState } from "./types";

export function useMadplanState(): MadplanState {
  const rawState = useSyncExternalStore(
    subscribeMadplan,
    getMadplanSnapshot,
    getMadplanServerSnapshot,
  );
  useEffect(() => {
    void pullRemoteMadplan();
  }, []);
  return useMemo(() => parseState(rawState), [rawState]);
}

export function useMadplanSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    subscribeSync,
    getSyncStatus,
    getSyncServerStatus,
  );
}
