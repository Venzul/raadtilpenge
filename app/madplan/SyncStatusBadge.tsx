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
  const dotClass =
    status === "synced"
      ? "bg-[#1E7A56]"
      : status === "syncing"
        ? "bg-[#D96B38] animate-pulse"
        : "bg-[#C4B8A4]";

  return (
    <p
      className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-xs font-medium text-[#6B645A]"
      aria-live="polite"
    >
      <span className={`h-2 w-2 rounded-full ${dotClass}`} aria-hidden="true" />
      {label}
    </p>
  );
}
