"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  buildShoppingList,
  formatDishRefs,
  formatKr,
  mealPlan,
  offerTotal,
  parseRetterParam,
  retterQuery,
  shoppingListPlainText,
  sortIds,
} from "./plan";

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

export default function MadplanApp() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedIds = useMemo(
    () => parseRetterParam(searchParams.get("retter")),
    [searchParams],
  );
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const shoppingList = useMemo(
    () => buildShoppingList(selectedIds),
    [selectedIds],
  );
  const total = useMemo(() => offerTotal(shoppingList), [shoppingList]);
  const [copied, setCopied] = useState<"list" | "link" | null>(null);

  const replaceSelection = useCallback(
    (ids: number[]) => {
      const next = sortIds(ids);
      router.replace(`${pathname}?retter=${retterQuery(next)}`, {
        scroll: false,
      });
    },
    [pathname, router],
  );

  useEffect(() => {
    if (searchParams.get("retter") === null) {
      replaceSelection(mealPlan.defaultSelectedIds);
    }
  }, [replaceSelection, searchParams]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  function toggleDish(id: number) {
    if (selectedSet.has(id)) {
      replaceSelection(selectedIds.filter((selectedId) => selectedId !== id));
      return;
    }
    replaceSelection([...selectedIds, id]);
  }

  async function handleCopyList() {
    const ok = await copyText(shoppingListPlainText(selectedIds));
    if (ok) setCopied("list");
  }

  async function handleCopyLink() {
    const url = `${window.location.origin}${pathname}?retter=${retterQuery(selectedIds)}`;
    const ok = await copyText(url);
    if (ok) setCopied("link");
  }

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-16 sm:px-6 sm:py-8">
      <header className="mb-5">
        <p className="text-sm font-medium text-emerald-800">Ugens madplan</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
          {mealPlan.title}
        </h1>
        <p className="mt-2 text-sm leading-6 text-zinc-600 sm:text-base">
          {mealPlan.period} · {mealPlan.servings}
        </p>
        <p className="mt-1 text-sm text-zinc-500">
          Tilbud gælder {mealPlan.offersValid}. Kryds de retter af, I vil lave,
          så opdateres indkøbslisten med det samme.
        </p>
      </header>

      <section
        aria-live="polite"
        className="sticky top-0 z-20 -mx-4 mb-5 border-y border-zinc-200 bg-zinc-50/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:px-4"
      >
        <div className="grid grid-cols-3 gap-2 text-center sm:gap-4">
          <div>
            <p className="text-lg font-semibold text-zinc-900 sm:text-xl">
              {selectedIds.length}
            </p>
            <p className="text-xs text-zinc-500 sm:text-sm">valgte retter</p>
          </div>
          <div>
            <p className="text-lg font-semibold text-zinc-900 sm:text-xl">
              {shoppingList.length}
            </p>
            <p className="text-xs text-zinc-500 sm:text-sm">varer på listen</p>
          </div>
          <div>
            <p className="text-lg font-semibold text-zinc-900 sm:text-xl">
              {formatKr(total)}
            </p>
            <p className="text-xs text-zinc-500 sm:text-sm">ca. tilbudsvarer</p>
          </div>
        </div>
      </section>

      <div className="mb-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() =>
            replaceSelection(mealPlan.dishes.map((dish) => dish.id))
          }
          className="min-h-11 rounded-md bg-zinc-900 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-700"
        >
          Vælg alle
        </button>
        <button
          type="button"
          onClick={() => replaceSelection(mealPlan.defaultSelectedIds)}
          className="min-h-11 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-50"
        >
          Nulstil
        </button>
        <button
          type="button"
          onClick={handleCopyList}
          className="min-h-11 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-50"
        >
          {copied === "list" ? "Listen er kopieret" : "Kopiér indkøbsliste"}
        </button>
        <button
          type="button"
          onClick={handleCopyLink}
          className="min-h-11 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-50"
        >
          {copied === "link" ? "Linket er kopieret" : "Kopiér link med valg"}
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <section>
          <h2 className="mb-3 text-lg font-semibold text-zinc-900">
            Aftensmad
          </h2>
          <ul className="space-y-3">
            {mealPlan.dishes.map((dish) => {
              const checked = selectedSet.has(dish.id);
              return (
                <li key={dish.id}>
                  <label
                    className={`flex cursor-pointer gap-3 rounded-xl border p-3 sm:p-4 ${
                      checked
                        ? "border-emerald-700 bg-emerald-50"
                        : "border-zinc-200 bg-white"
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5 h-6 w-6 shrink-0 accent-emerald-700"
                      checked={checked}
                      onChange={() => toggleDish(dish.id)}
                    />
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                        <span className="text-sm font-semibold text-emerald-800">
                          #{dish.id}
                        </span>
                        <span className="font-medium text-zinc-900">
                          {dish.title}
                        </span>
                      </span>
                      <span className="mt-1 block text-sm leading-6 text-zinc-600">
                        {dish.offerSummary}
                      </span>
                      <span className="mt-1 block text-xs text-zinc-500">
                        {dish.stores}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-zinc-900">
            Indkøbsliste
          </h2>
          {shoppingList.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-300 bg-white p-4 text-sm text-zinc-600">
              Vælg mindst én ret for at se indkøbslisten.
            </p>
          ) : (
            <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white">
              {shoppingList.map((item) => (
                <li key={item.name} className="px-3 py-3 sm:px-4">
                  <p className="font-medium text-zinc-900">{item.name}</p>
                  <p className="mt-1 text-sm font-medium text-zinc-800">
                    {item.isOffer ? item.offerPrices.join(" / ") : "Basisvare"}
                  </p>
                  <p className="mt-1 text-sm text-zinc-600">
                    {item.amounts.join(" + ")}
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    {formatDishRefs(item.dishIds)}
                    {item.stores.length > 0
                      ? ` · ${item.stores.join(" / ")}`
                      : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <details className="mt-8 rounded-xl border border-zinc-200 bg-white p-4">
        <summary className="flex min-h-11 cursor-pointer items-center text-base font-semibold text-zinc-900">
          Alle verificerede tilbud
        </summary>
        <p className="mt-2 text-sm text-zinc-600">
          Tilbuddene er tjekket for {mealPlan.offersValid}.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[28rem] text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-zinc-500">
                <th className="py-2 pr-3 font-medium">Butik</th>
                <th className="py-2 pr-3 font-medium">Vare</th>
                <th className="py-2 font-medium">Pris</th>
              </tr>
            </thead>
            <tbody>
              {mealPlan.verifiedOffers.map((offer) => (
                <tr
                  key={`${offer.store}-${offer.item}`}
                  className="border-b border-zinc-100 last:border-0"
                >
                  <td className="py-2 pr-3 align-top text-zinc-700">
                    {offer.store}
                  </td>
                  <td className="py-2 pr-3 align-top text-zinc-900">
                    {offer.item}
                  </td>
                  <td className="py-2 align-top font-medium text-zinc-900">
                    {offer.price}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </main>
  );
}
