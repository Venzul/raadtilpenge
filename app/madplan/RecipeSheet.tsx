"use client";

import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { freezerQuantity } from "./logic";
import { PLAN_SERVINGS } from "./offers";
import { ingredientPantryCoverage } from "./pantry";
import { inferDishTags } from "./recipes";
import type { Dish, FreezerUnit, PantryShelf } from "./types";

type RecipeSheetProps = {
  dish: Dish;
  dayLabel: string;
  freezers: FreezerUnit[];
  pantry: PantryShelf[];
  onClose: () => void;
};

function ingredientInFreezer(dishIngredientKeys: string[] | undefined, freezers: FreezerUnit[]) {
  const keys = dishIngredientKeys ?? [];
  return keys.length > 0 && freezerQuantity(freezers, keys) > 0;
}

export default function RecipeSheet({
  dish,
  dayLabel,
  freezers,
  pantry,
  onClose,
}: RecipeSheetProps) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const tags = inferDishTags(dish);
  const steps = dish.steps ?? [];
  const catalog = dish.source === "catalog";
  const externalLink = dish.link?.trim() ?? "";

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onCloseRef.current();
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Luk opskrift"
        className="absolute inset-0 bg-zinc-950/50"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-zinc-200 px-4 py-3">
          <div>
            <p className="text-xs font-medium text-emerald-800">{dayLabel} · Se opskrift</p>
            <h2 id={titleId} className="mt-1 text-lg font-semibold text-zinc-900">
              {dish.title}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-zinc-300 text-sm font-medium text-zinc-800"
          >
            Luk
          </button>
        </div>

        <div className="overflow-y-auto px-4 py-4">
          <p className="text-sm text-zinc-600">{dish.summary}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {typeof dish.prepMinutes === "number" ? (
              <span className="rounded-full bg-zinc-100 px-2 py-1 text-xs font-medium text-zinc-700">
                {dish.prepMinutes} min.
              </span>
            ) : null}
            <span className="rounded-full bg-zinc-100 px-2 py-1 text-xs font-medium text-zinc-700">
              {PLAN_SERVINGS}
            </span>
            {tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-800"
              >
                {tag}
              </span>
            ))}
          </div>

          <section className="mt-5">
            <h3 className="text-sm font-semibold text-zinc-900">Ingredienser</h3>
            <ul className="mt-2 divide-y divide-zinc-100 rounded-xl border border-zinc-200">
              {dish.ingredients.map((ingredient) => {
                const inFreezer = ingredientInFreezer(ingredient.freezerKeys, freezers);
                const pantryCoverage = ingredientPantryCoverage(ingredient.name, pantry);
                const inPantry = pantryCoverage === "full" || pantryCoverage === "partial";
                return (
                  <li key={`${ingredient.name}-${ingredient.amount}`} className="px-3 py-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="font-medium text-zinc-900">{ingredient.name}</p>
                      <p className="text-sm text-zinc-600">{ingredient.amount}</p>
                    </div>
                    {inFreezer || inPantry ? (
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {inFreezer ? (
                          <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-900">
                            Fryser
                          </span>
                        ) : null}
                        {inPantry ? (
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-950">
                            Tørlager
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>

          {catalog ? (
            <section className="mt-5">
              <h3 className="text-sm font-semibold text-zinc-900">Familieopskrift</h3>
              {dish.notes?.trim() ? (
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-zinc-700">
                  {dish.notes}
                </p>
              ) : (
                <p className="mt-2 text-sm text-zinc-600">
                  Der er ingen ekstra noter gemt til denne opskrift.
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                {externalLink ? (
                  <a
                    href={externalLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center rounded-md bg-emerald-800 px-3 py-2 text-sm font-medium text-white"
                  >
                    Åbn opskriftslink
                  </a>
                ) : null}
                <Link
                  href="/madplan/opskrifter"
                  className="inline-flex min-h-11 items-center rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-800"
                >
                  Rediger i Opskriftskartotek
                </Link>
              </div>
            </section>
          ) : null}

          <section className="mt-5 pb-2">
            <h3 className="text-sm font-semibold text-zinc-900">Fremgangsmåde</h3>
            {steps.length > 0 ? (
              <ol className="mt-2 space-y-3">
                {steps.map((step, index) => (
                  <li key={`${index}-${step}`} className="flex gap-3 text-sm leading-6 text-zinc-700">
                    <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-800 text-xs font-semibold text-white">
                      {index + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-2 text-sm text-zinc-600">
                Der er ingen gemt fremgangsmåde til denne ret.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
