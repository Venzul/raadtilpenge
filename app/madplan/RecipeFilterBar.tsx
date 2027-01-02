"use client";

import {
  DEFAULT_RECIPE_FILTER,
  healthGrade,
  recipeFilterIsActive,
} from "./logic";
import { mp } from "./theme";
import {
  RECIPE_TAGS,
  type CatalogSort,
  type RecipeFilter,
  type RecipeTag,
} from "./types";

type RecipeFilterBarProps = {
  filter: RecipeFilter;
  matchCount: number;
  totalCount: number;
  onChange: (filter: RecipeFilter) => void;
  variant?: "planner" | "catalog";
  sort?: CatalogSort;
  onSortChange?: (sort: CatalogSort) => void;
};

const CATALOG_SORTS: Array<{ id: CatalogSort; label: string }> = [
  { id: "standard", label: "Standard" },
  { id: "health", label: "Sundeste først" },
  { id: "quick", label: "Hurtigste først" },
];

function healthLabel(minHealth: number): string {
  if (minHealth <= 0) return "Alle";
  return `Min. sundhed: ${minHealth}/10 (${healthGrade(minHealth)} og op)`;
}

export default function RecipeFilterBar({
  filter,
  matchCount,
  totalCount,
  onChange,
  variant = "planner",
  sort = "standard",
  onSortChange,
}: RecipeFilterBarProps) {
  const minHealth = filter.minHealth;
  const catalog = variant === "catalog";
  const sortActive = catalog && sort !== "standard";
  const active = recipeFilterIsActive(
    catalog ? { ...filter, catalogOnly: false } : filter,
  ) || sortActive;
  const matchLabel = catalog
    ? `Viser ${matchCount} af ${totalCount} opskrifter`
    : matchCount === 1
      ? "1 ret matcher"
      : `${matchCount} retter matcher`;

  function toggleTag(tag: RecipeTag) {
    onChange({
      ...filter,
      tags: filter.tags.includes(tag)
        ? filter.tags.filter((entry) => entry !== tag)
        : [...filter.tags, tag],
    });
  }

  function resetFilters() {
    onChange({ ...DEFAULT_RECIPE_FILTER, tags: [] });
    onSortChange?.("standard");
  }

  return (
    <section>
        <div className="space-y-3 pb-2 pt-1">
          <div>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <label
                htmlFor={catalog ? "catalog-health-min" : "recipe-health-min"}
                className="text-sm font-medium text-[#2A2722]"
              >
                Sundhed
              </label>
              <p className="text-xs font-medium text-[#1E7A56]">
                {healthLabel(minHealth)}
              </p>
            </div>
            <input
              id={catalog ? "catalog-health-min" : "recipe-health-min"}
              type="range"
              min={0}
              max={10}
              step={1}
              value={minHealth}
              aria-valuemin={0}
              aria-valuemax={10}
              aria-valuenow={minHealth}
              aria-valuetext={healthLabel(minHealth)}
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
              Vælg ét eller flere tags. {catalog ? "Opskriften" : "Retten"} skal
              have mindst ét af dem.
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
              {catalog ? null : (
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
              )}
            </div>
          </div>

          {catalog && onSortChange ? (
            <div>
              <p className="text-sm font-medium text-[#2A2722]">Sortering</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {CATALOG_SORTS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={sort === option.id}
                    onClick={() => onSortChange(option.id)}
                    className={`${mp.pill} ${
                      sort === option.id ? mp.pillActive : mp.pillIdle
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {active ? (
            <button
              type="button"
              onClick={resetFilters}
              className={mp.btnSecondary}
            >
              Nulstil filtre
            </button>
          ) : null}
        </div>
    </section>
  );
}
