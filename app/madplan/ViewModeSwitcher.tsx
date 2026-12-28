"use client";

import type { MadplanViewMode } from "./view-mode";

const MODES: { id: MadplanViewMode; label: string }[] = [
  { id: "simpel", label: "Simpel" },
  { id: "avanceret", label: "Avanceret" },
  { id: "beta", label: "Beta" },
];

type ViewModeSwitcherProps = {
  value: MadplanViewMode;
  onChange: (mode: MadplanViewMode) => void;
};

export default function ViewModeSwitcher({
  value,
  onChange,
}: ViewModeSwitcherProps) {
  return (
    <div
      role="group"
      aria-label="Visning"
      className="inline-flex max-w-full rounded-full border border-[#E8E3D9] bg-white p-0.5 shadow-[0_4px_14px_rgba(62,48,28,0.04)]"
    >
      {MODES.map(({ id, label }) => {
        const active = value === id;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(id)}
            className={`min-h-9 rounded-full px-2.5 text-[11px] font-semibold transition sm:px-3 sm:text-xs ${
              active
                ? id === "beta"
                  ? "bg-[#1E7A56] text-white shadow-sm"
                  : "bg-[#2A2722] text-white shadow-sm"
                : "text-[#6B645A] hover:bg-[#FAF8F3]"
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}