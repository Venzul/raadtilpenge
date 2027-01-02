"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import {
  getMadplanSectionsServerSnapshot,
  getMadplanSectionsSnapshot,
  isMadplanSectionExpanded,
  setAllMadplanSectionsExpanded,
  setMadplanSectionExpanded,
  subscribeMadplanSections,
} from "./section-state";
import { mp } from "./theme";

type MadplanSectionProps = {
  id: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
  tone?: "default" | "green" | "warm" | "ice" | "pantry";
};

const TONE_CLASS: Record<NonNullable<MadplanSectionProps["tone"]>, string> = {
  default: "border-[#E8E3D9] bg-white",
  green: "border-[#CDE8D8] bg-[#F4FBF7]",
  warm: "border-[#F0D8CC] bg-[#FFF8F4]",
  ice: "border-[#C9E4EE] bg-[#F4FBFD]",
  pantry: "border-[#EBD7B0] bg-[#FFFBF3]",
};

export function MadplanFoldControls() {
  useSyncExternalStore(
    subscribeMadplanSections,
    getMadplanSectionsSnapshot,
    getMadplanSectionsServerSnapshot,
  );
  return (
    <div className="mb-4 flex flex-wrap gap-2">
      <button
        type="button"
        onClick={() => setAllMadplanSectionsExpanded(false)}
        className={mp.btnSecondary}
      >
        Fold alle sammen
      </button>
      <button
        type="button"
        onClick={() => setAllMadplanSectionsExpanded(true)}
        className={mp.btnSecondary}
      >
        Fold alle ud
      </button>
    </div>
  );
}

export default function MadplanSection({
  id,
  title,
  subtitle,
  children,
  className = "",
  tone = "default",
}: MadplanSectionProps) {
  useSyncExternalStore(
    subscribeMadplanSections,
    getMadplanSectionsSnapshot,
    getMadplanSectionsServerSnapshot,
  );
  const expanded = isMadplanSectionExpanded(id);
  const panelId = `madplan-section-${id}`;

  return (
    <section
      className={`mt-4 overflow-hidden rounded-2xl border shadow-[0_8px_24px_rgba(62,48,28,0.05)] ${TONE_CLASS[tone]} ${className}`}
    >
      <h2 className="m-0">
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={() => setMadplanSectionExpanded(id, !expanded)}
          className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left"
        >
          <span className="min-w-0">
            <span className="block text-base font-semibold tracking-tight text-[#2A2722]">
              {title}
            </span>
            {subtitle ? (
              <span className="mt-0.5 block text-xs leading-5 text-[#6B645A]">
                {subtitle}
              </span>
            ) : null}
          </span>
          <span
            aria-hidden="true"
            className={`shrink-0 text-lg text-[#1E7A56] transition-transform ${
              expanded ? "rotate-180" : ""
            }`}
          >
            ▾
          </span>
        </button>
      </h2>
      {expanded ? (
        <div id={panelId} className="border-t border-[#E8E3D9]/80 px-4 py-3">
          {children}
        </div>
      ) : null}
    </section>
  );
}
