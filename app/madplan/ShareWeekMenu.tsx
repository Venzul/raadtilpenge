"use client";

import { useState } from "react";
import { downloadIcsFile, weekShareIcs, weekShareText, type ShareDay } from "./share-week";
import { mp } from "./theme";

type ShareWeekMenuProps = {
  weekNumber: number;
  days: ShareDay[];
  onCopied: () => void;
};

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.left = "-9999px";
    document.body.appendChild(field);
    field.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(field);
    return ok;
  }
}

export default function ShareWeekMenu({
  weekNumber,
  days,
  onCopied,
}: ShareWeekMenuProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  async function copySummary() {
    const ok = await copyText(weekShareText(weekNumber, days));
    if (!ok) return;
    setCopied(true);
    onCopied();
    window.setTimeout(() => setCopied(false), 2200);
  }

  function downloadCalendar() {
    downloadIcsFile(
      `madplan-uge-${weekNumber}.ics`,
      weekShareIcs(weekNumber, days),
    );
  }

  return (
    <div className="relative col-span-2 sm:col-span-1">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className={`${mp.btnSecondary} w-full sm:w-auto`}
      >
        Del ugeplan
      </button>
      {open ? (
        <div className="absolute left-0 z-20 mt-2 w-[min(18rem,calc(100vw-2rem))] rounded-2xl border border-[#E8E3D9] bg-white p-2 shadow-[0_12px_30px_rgba(62,48,28,0.12)] sm:left-auto sm:right-0">
          <button
            type="button"
            onClick={() => void copySummary()}
            className="flex min-h-11 w-full items-center rounded-xl px-3 text-left text-sm font-medium text-[#2A2722] hover:bg-[#FAF8F3]"
          >
            {copied ? "Kopieret ✓" : "Kopiér ugeoversigt (SMS/besked)"}
          </button>
          <button
            type="button"
            onClick={downloadCalendar}
            className="flex min-h-11 w-full items-center rounded-xl px-3 text-left text-sm font-medium text-[#2A2722] hover:bg-[#FAF8F3]"
          >
            Download til kalender (.ics)
          </button>
        </div>
      ) : null}
    </div>
  );
}
