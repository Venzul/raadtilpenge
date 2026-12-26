"use client";

import { useId, useState, type ReactNode } from "react";

type HealthInfoProps = {
  title: string;
  children: ReactNode | (() => ReactNode);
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
      <p className="text-xs font-semibold tracking-wide text-[#1E7A56]">
        {label}
      </p>
      <dl className="mt-1 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
        {cells.map(([name, value]) => (
          <div key={name} className="rounded-xl bg-white/90 px-2 py-1.5">
            <dt className="text-[11px] text-[#1E7A56]">{name}</dt>
            <dd className="text-sm font-semibold text-[#163d2c]">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-1 text-xs text-[#1E7A56]">{note}</p>
    </div>
  );
}

export default function HealthInfo({ title, children }: HealthInfoProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((current) => !current);
        }}
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-sm font-semibold text-[#1E7A56]"
        aria-label={open ? `Skjul forklaring: ${title}` : `Vis forklaring: ${title}`}
      >
        ⓘ
      </button>
      {open ? (
        <div
          id={panelId}
          className="mt-1 w-full max-w-full basis-full overflow-x-hidden rounded-2xl border border-[#CDE8D8] bg-[#ECF7F1] px-3 py-2 text-left text-sm text-[#163d2c]"
        >
          {typeof children === "function" ? children() : children}
        </div>
      ) : null}
    </>
  );
}
