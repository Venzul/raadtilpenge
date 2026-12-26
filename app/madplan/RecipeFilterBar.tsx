"use client";

import { useState } from "react";
import {
  DEFAULT_RECIPE_FILTER,
  healthGrade,
  recipeFilterActiveCount,
  recipeFilterIsActive,
} from "./logic";
import { mp } from "./theme";
import { RECIPE_TAGS, type RecipeFilter, type RecipeTag } from "./types";

type RecipeFilterBarProps = {
  filter: RecipeFilter;
  matchCount: number;
  totalCount: number;
  onChange: (filter: RecipeFilter) => void;
};

function healthLabel(minHealth: number): string {
  if (minHealth <= 0) return "Alle";
  return `Min. sundhed: ${minHealth}/10 (${healthGrade(minHealth)} og op)`;
}

export default function RecipeFilterBar({
  filter,
  matchCount,
  totalCount,
  onChange,
}: RecipeFilterBarProps) {
  const [open, setOpen] = useState(false);
  const activeCount = recipeFilterActiveCount(filter);
  const active = recipeFilterIsActive(filter);
  const matchLabel =
    matchCount === 1 ? "1 ret matcher" : `${matchCount} retter matcher`;
  const activeLabel = activeCount === 1 ? "1 aktiv" : `${activeCount} aktive`;

  function toggleTag(tag: RecipeTag) {
    onChange({
      ...filter,
      tags: filter.tags.includes(tag)
        ? filter.tags.filter((entry) => entry !== tag)
        : [...filter.tags, tag],
    });
  }

  return (
    <section className={`${mp.card} px-3 py-2`}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex min-h-11 w-full items-center justify-between gap-3 text-left"
      >
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-[#2A2722]">
            {active
              ? `Filter (${activeLabel} · ${matchLabel})`
              : "Opskriftsfilter"}
          </span>
          <span className="block truncate text-xs text-[#6B645A]">
            {active
              ? `${healthLabel(filter.minHealth)} · ${matchCount} af ${totalCount}`
              : `Alle retter · ${matchLabel}`}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {active ? (
            <span className="rounded-full bg-[#ECF7F1] px-2.5 py-1 text-[11px] font-semibold text-[#1E7A56]">
              {activeCount}
            </span>
          ) : null}
          <span className="rounded-full bg-[#ECF7F1] px-3 py-1 text-xs font-semibold text-[#1E7A56]">
            {open ? "Luk" : "Ændr"}
          </span>
        </span>
      </button>

      {open ? (
        <div className="space-y-3 pb-2 pt-1">
          <div>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <label
                htmlFor="recipe-health-min"
                className="text-sm font-medium text-[#2A2722]"
              >
                Sundhed
              </label>
              <p className="text-xs font-medium text-[#1E7A56]">
                {healthLabel(filter.minHealth)}
              </p>
            </div>
            <input
              id="recipe-health-min"
              type="range"
              min={0}
              max={10}
              step={1}
              value={filter.minHealth}
              aria-valuemin={0}
              aria-valuemax={10}
              aria-valuenow={filter.minHealth}
              aria-valuetext={healthLabel(filter.minHealth)}
              onChange={(event) =>
                onChange({
                  ...filter,
                  minHealth: Number(event.target.value),
                })
              }
              className="mt-2 h-11 w-full cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-[#8A8175]">
              <span>Alle</span>
              <span>10/10</span>
            </div>
            <p className="mt-1 text-xs text-[#6B645A]">{matchLabel}</p>
          </div>

          <div>
            <p className="text-sm font-medium text-[#2A2722]">Tags</p>
            <p className="mt-0.5 text-xs text-[#6B645A]">
              Vælg ét eller flere tags. Retten skal have mindst ét af dem.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {RECIPE_TAGS.map((tag) => {
                const selected = filter.tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleTag(tag)}
                    className={`${mp.pill} ${
                      selected ? mp.pillActive : mp.pillIdle
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-sm font-medium text-[#2A2722]">Kilde</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={filter.favoritesOnly}
                onClick={() =>
                  onChange({
                    ...filter,
                    favoritesOnly: !filter.favoritesOnly,
                  })
                }
                className={`${mp.pill} ${
                  filter.favoritesOnly ? mp.pillActive : mp.pillIdle
                }`}
              >
                Kun favoritter
              </button>
              <button
                type="button"
                aria-pressed={filter.catalogOnly}
                onClick={() =>
                  onChange({
                    ...filter,
                    catalogOnly: !filter.catalogOnly,
                  })
                }
                className={`${mp.pill} ${
                  filter.catalogOnly ? mp.pillActive : mp.pillIdle
                }`}
              >
                Kun fra kartoteket
              </button>
            </div>
          </div>

          {active ? (
            <button
              type="button"
              onClick={() => onChange({ ...DEFAULT_RECIPE_FILTER, tags: [] })}
              className={mp.btnSecondary}
            >
              Nulstil filtre
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
