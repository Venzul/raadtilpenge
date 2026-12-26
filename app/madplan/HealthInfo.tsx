"use client";

import { useId, useState, type ReactNode } from "react";

type HealthInfoProps = {
  title: string;
  children: ReactNode;
  compact?: boolean;
};

export function NutritionGrid({
  label,
  kcal,
  protein,
  carbs,
  fat,
  fiber,
  note,
}: {
  label: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  note: string;
}) {
  const cells = [
    ["Energi", `${kcal} kcal`],
    ["Protein", `${protein} g`],
    ["Kulhydrat", `${carbs} g`],
    ["Fedt", `${fat} g`],
    ["Kostfibre", `${fiber} g`],
  ] as const;

  return (
    <div className="mt-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
        {label}
      </p>
      <dl className="mt-1 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
        {cells.map(([name, value]) => (
          <div key={name} className="rounded-md bg-white/80 px-2 py-1">
            <dt className="text-[11px] text-emerald-800">{name}</dt>
            <dd className="text-sm font-semibold text-emerald-950">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-1 text-xs text-emerald-800">{note}</p>
    </div>
  );
}

export default function HealthInfo({
  title,
  children,
  compact = false,
}: HealthInfoProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <div className={compact ? "inline-flex flex-col items-center" : "w-full"}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-sm font-semibold text-emerald-800"
        aria-label={open ? `Skjul forklaring: ${title}` : `Vis forklaring: ${title}`}
      >
        ⓘ
      </button>
      {open ? (
        <div
          id={panelId}
          className="mt-2 w-full rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-left text-sm text-emerald-950"
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}
