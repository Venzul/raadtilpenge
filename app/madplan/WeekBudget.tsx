"use client";

import {
  DEFAULT_WEEKLY_BUDGET_DKK,
  MAX_WEEKLY_BUDGET_DKK,
  MIN_WEEKLY_BUDGET_DKK,
  budgetStatus,
} from "./budget";
import { mp } from "./theme";

type WeekBudgetProps = {
  buyTotal: number;
  budget: number | null;
  adaptMessage: string | null;
  onToggle: () => void;
  onChange: (value: number) => void;
  onAdapt: () => void;
};

export default function WeekBudget({
  buyTotal,
  budget,
  adaptMessage,
  onToggle,
  onChange,
  onAdapt,
}: WeekBudgetProps) {
  const active = typeof budget === "number";
  const status = active ? budgetStatus(buyTotal, budget) : null;
  const fill = status ? Math.min(100, Math.round(status.ratio * 100)) : 0;

  return (
    <div className={`${mp.cardPad} mt-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-[#2A2722]">Ugebudget</p>
          <p className="text-xs text-[#6B645A]">
            Sæt et mål for Ca. indkøb, og tilpas planen hvis I er over.
          </p>
        </div>
        <button
          type="button"
          aria-pressed={active}
          onClick={onToggle}
          className={`min-h-11 rounded-xl px-3 text-sm font-semibold ${
            active
              ? "bg-[#1E7A56] text-white"
              : "border border-[#E8E3D9] bg-white text-[#5C564C]"
          }`}
        >
          {active ? "Budget slået til" : "Sæt ugebudget"}
        </button>
      </div>

      {active && status ? (
        <div className="mt-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-medium text-[#6B645A]" htmlFor="weekly-budget">
              Mål
            </label>
            <input
              id="weekly-budget"
              type="range"
              min={MIN_WEEKLY_BUDGET_DKK}
              max={MAX_WEEKLY_BUDGET_DKK}
              step={10}
              value={budget}
              onChange={(event) => onChange(Number(event.target.value))}
              className="min-h-11 flex-1"
            />
            <input
              type="number"
              min={MIN_WEEKLY_BUDGET_DKK}
              max={MAX_WEEKLY_BUDGET_DKK}
              step={10}
              value={budget}
              onChange={(event) => onChange(Number(event.target.value))}
              className="min-h-11 w-24 rounded-xl border border-[#E8E3D9] px-2 text-sm"
              aria-label="Ugebudget i kroner"
            />
            <span className="text-sm font-semibold text-[#2A2722]">kr</span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#F3EFE6]">
            <div
              className={`h-full rounded-full ${
                status.over ? "bg-[#D96B38]" : "bg-[#1E7A56]"
              }`}
              style={{ width: `${Math.min(100, fill)}%` }}
            />
          </div>
          <p
            className={`mt-2 text-sm font-semibold ${
              status.over ? "text-[#D96B38]" : "text-[#1E7A56]"
            }`}
          >
            {status.label}
          </p>
          {status.over ? (
            <button
              type="button"
              onClick={onAdapt}
              className={`${mp.btnWarm} mt-3`}
            >
              Tilpas til budget
            </button>
          ) : null}
          {adaptMessage ? (
            <p className="mt-2 text-sm leading-6 text-[#6B645A]">{adaptMessage}</p>
          ) : null}
        </div>
      ) : (
        <p className="mt-2 text-xs text-[#8A8175]">
          Standardmål er {DEFAULT_WEEKLY_BUDGET_DKK} kr, når budgettet slås til.
        </p>
      )}
    </div>
  );
}
