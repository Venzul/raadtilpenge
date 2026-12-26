"use client";

import { useMadplanSyncStatus } from "./useMadplanState";

export default function SyncStatusBadge() {
  const status = useMadplanSyncStatus();
  const label =
    status === "synced"
      ? "Synkroniseret"
      : status === "syncing"
        ? "Synkroniserer…"
        : "Gemt lokalt";

  return (
    <p className="mb-3 text-right text-xs text-zinc-500" aria-live="polite">
      {label}
    </p>
  );
}
