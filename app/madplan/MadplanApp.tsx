"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import FreezerBoard from "./FreezerBoard";
import RecipeCatalog from "./RecipeCatalog";
import {
  WEEKDAYS,
  applySuggestions,
  buildShoppingRows,
  dishHealthScore,
  formatKr,
  freezerKeyLabel,
  healthForDishes,
  parseRetterParam,
  rankedDishes,
  retterQuery,
  selectedDishes,
  shoppingListPlainText,
  shoppingTotals,
  weekFromDishIds,
} from "./logic";
import { dishMap, suggestionReason } from "./recipes";
import { OFFERS_VALID, PLAN_PERIOD, PLAN_SERVINGS, VERIFIED_OFFERS } from "./offers";
import {
  downloadJson,
  getMadplanServerSnapshot,
  getMadplanSnapshot,
  parseState,
  saveMadplan,
  subscribeMadplan,
} from "./storage";
import { DEFAULT_STORE_IDS, STORES } from "./stores";
import type { FamilyRecipe, MadplanState, StoreId, WeekdayId } from "./types";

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
  const rawState = useSyncExternalStore(
    subscribeMadplan,
    getMadplanSnapshot,
    getMadplanServerSnapshot,
  );
  const stored = useMemo(() => parseState(rawState), [rawState]);
  const urlDishIds = parseRetterParam(
    searchParams.get("retter"),
    stored.recipes,
  );
  const dishesById = dishMap(stored.recipes);
  const state: MadplanState = urlDishIds
    ? { ...stored, week: weekFromDishIds(urlDishIds) }
    : stored;

  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState<"list" | "link" | "keep" | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const dishes = selectedDishes(state.week, state.recipes);
  const rows = useMemo(
    () =>
      buildShoppingRows(
        state.week,
        state.freezers,
        state.storeIds,
        state.recipes,
      ),
    [state.week, state.freezers, state.storeIds, state.recipes],
  );
  const totals = useMemo(() => shoppingTotals(rows), [rows]);
  const health = useMemo(() => healthForDishes(dishes), [dishes]);
  const visibleOffers = VERIFIED_OFFERS.filter((offer) =>
    offer.storeIds.some((id) => state.storeIds.includes(id)),
  );
  const extraSuggestions = rankedDishes(
    state.freezers,
    state.storeIds,
    state.suggestionSeed,
    state.recipes,
  ).filter((dish) => !dishes.some((selected) => selected.id === dish.id));

  function persist(next: MadplanState, syncUrl = true) {
    saveMadplan(next);
    if (syncUrl) {
      router.replace(`${pathname}?retter=${retterQuery(next.week)}`, {
        scroll: false,
      });
    }
  }

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(null), 3200);
  }

  function toggleStore(id: StoreId) {
    const storeIds = state.storeIds.includes(id)
      ? state.storeIds.filter((storeId) => storeId !== id)
      : [...state.storeIds, id];
    const next = { ...state, storeIds };
    persist(next.autoRefresh ? applySuggestions(next, false) : next);
  }

  function updateFreezers(freezers: MadplanState["freezers"]) {
    const next = { ...state, freezers };
    persist(next.autoRefresh ? applySuggestions(next, false) : next);
  }

  function updateRecipes(recipes: FamilyRecipe[]) {
    const next = { ...state, recipes };
    persist(next.autoRefresh ? applySuggestions(next, false) : next);
  }

  function setDayDish(dayId: WeekdayId, dishId: string | null) {
    persist({
      ...state,
      week: { ...state.week, [dayId]: dishId },
      lockedDays: state.lockedDays.includes(dayId)
        ? state.lockedDays
        : [...state.lockedDays, dayId],
    });
  }

  function toggleLock(dayId: WeekdayId) {
    persist({
      ...state,
      lockedDays: state.lockedDays.includes(dayId)
        ? state.lockedDays.filter((id) => id !== dayId)
        : [...state.lockedDays, dayId],
    });
  }

  async function handleCopyList() {
    const ok = await copyText(
      shoppingListPlainText(state.week, rows, totals, health, state.recipes),
    );
    if (ok) {
      setCopied("list");
      showToast("Indkøbslisten er kopieret.");
    }
  }

  async function handleCopyLink() {
    const url = `${window.location.origin}${pathname}?retter=${retterQuery(state.week)}`;
    const ok = await copyText(url);
    if (ok) {
      setCopied("link");
      showToast("Linket med ugens valg er kopieret.");
    }
  }

  async function handleKeep() {
    const ok = await copyText(
      shoppingListPlainText(state.week, rows, totals, health, state.recipes),
    );
    window.open("https://keep.google.com/", "_blank", "noopener,noreferrer");
    if (ok) {
      setCopied("keep");
      showToast(
        "Indkøbslisten er kopieret – indsæt den i din Indkøb-note i Google Keep",
      );
    }
  }

  async function handleImport(file: File) {
    const text = await file.text();
    persist(parseState(text));
    showToast("Backup er indlæst.");
  }

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-20 sm:px-6 sm:py-8">
      <header className="mb-5">
        <p className="text-sm font-medium text-emerald-800">Familiens madplan</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
          Madplan, tilbud og fryser
        </h1>
        <p className="mt-2 text-sm leading-6 text-zinc-600 sm:text-base">
          {PLAN_PERIOD} · {PLAN_SERVINGS}
        </p>
        <p className="mt-1 text-sm text-zinc-500">
          Vælg butikker, ret fryseren og lad siden foreslå aftensmad ud fra det,
          I allerede har hjemme. Tilbud er tjekket for {OFFERS_VALID}.
        </p>
      </header>

      <section
        aria-live="polite"
        className="sticky top-0 z-20 -mx-4 mb-5 border-y border-zinc-200 bg-zinc-50/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border"
      >
        <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
          <div>
            <p className="text-lg font-semibold text-zinc-900">{dishes.length}</p>
            <p className="text-xs text-zinc-500">dage med mad</p>
          </div>
          <div>
            <p className="text-lg font-semibold text-zinc-900">{totals.buyCount}</p>
            <p className="text-xs text-zinc-500">varer at købe</p>
          </div>
          <div>
            <p className="text-lg font-semibold text-zinc-900">
              {formatKr(totals.buyTotal)}
            </p>
            <p className="text-xs text-zinc-500">ca. indkøb</p>
          </div>
          <div>
            <p className="text-lg font-semibold text-zinc-900">
              {health.score}/10 · {health.grade}
            </p>
            <p className="text-xs text-zinc-500">sundhed</p>
          </div>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold text-zinc-900">Tilbudsaviser</h2>
        <p className="mt-1 text-sm text-zinc-600">
          Vælg de butikker, I handler i. Rema 1000, SuperBrugsen, Kvickly, Netto
          og Lidl er valgt fra start.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {STORES.map((store) => {
            const active = state.storeIds.includes(store.id);
            return (
              <button
                key={store.id}
                type="button"
                onClick={() => toggleStore(store.id)}
                className={`min-h-11 rounded-full px-3 py-2 text-sm font-medium ${
                  active
                    ? "bg-emerald-800 text-white"
                    : "border border-zinc-300 bg-white text-zinc-800"
                }`}
              >
                {store.label}
              </button>
            );
          })}
        </div>
      </section>

      <FreezerBoard freezers={state.freezers} onChange={updateFreezers} />

      <RecipeCatalog recipes={state.recipes} onChange={updateRecipes} />

      <section className="mt-8">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-zinc-900">
              Ugens madplan
            </h2>
            <p className="mt-1 text-sm text-zinc-600">
              Forslagene starter med frostvarer og tilbud fra de valgte
              butikker. Lås de dage, I vil beholde.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => persist(applySuggestions(state, false))}
              className="min-h-11 rounded-md bg-zinc-900 px-3 py-2 text-sm font-medium text-white"
            >
              Opdater forslag
            </button>
            <button
              type="button"
              onClick={() => persist(applySuggestions(state, true))}
              className="min-h-11 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-medium"
            >
              Få flere forslag
            </button>
          </div>
        </div>

        <label className="mb-4 flex min-h-11 items-center gap-2 text-sm text-zinc-700">
          <input
            type="checkbox"
            className="h-5 w-5 accent-emerald-700"
            checked={state.autoRefresh}
            onChange={(event) =>
              persist({ ...state, autoRefresh: event.target.checked }, false)
            }
          />
          Opdater forslag automatisk, når fryser eller butikker ændres
        </label>

        <div className="grid gap-3 md:grid-cols-2">
          {WEEKDAYS.map((day) => {
            const dishId = state.week[day.id];
            const dish = dishId ? dishesById.get(dishId) : null;
            const reason = dish ? suggestionReason(dish, state.recipes) : null;
            const locked = state.lockedDays.includes(day.id);
            const matchingOffers = dish
              ? dish.offerStoreIds.filter((id) => state.storeIds.includes(id))
              : [];
            const verifiedStoreIds = new Set(
              VERIFIED_OFFERS.flatMap((offer) => offer.storeIds),
            );
            const verifiedMatches = matchingOffers.filter((id) =>
              verifiedStoreIds.has(id),
            );
            return (
              <article
                key={day.id}
                className="rounded-xl border border-zinc-200 bg-white p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-zinc-900">{day.label}</h3>
                  <label className="flex items-center gap-2 text-sm text-zinc-600">
                    <input
                      type="checkbox"
                      className="h-6 w-6 accent-emerald-700"
                      checked={locked}
                      onChange={() => toggleLock(day.id)}
                    />
                    Behold
                  </label>
                </div>
                <select
                  className="mt-3 min-h-11 w-full rounded-md border border-zinc-300 bg-white px-3 text-sm"
                  value={dishId ?? ""}
                  onChange={(event) =>
                    setDayDish(day.id, event.target.value || null)
                  }
                >
                  <option value="">Ingen ret valgt</option>
                  {rankedDishes(
                    state.freezers,
                    state.storeIds,
                    0,
                    state.recipes,
                  ).map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.title}
                    </option>
                  ))}
                </select>
                {dish ? (
                  <div className="mt-3 text-sm text-zinc-600">
                    {reason ? (
                      <p className="mb-2 inline-flex rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-800">
                        {reason}
                      </p>
                    ) : null}
                    <p>{dish.summary}</p>
                    <p className="mt-2">
                      Fryser:{" "}
                      {dish.freezerKeys.length > 0
                        ? dish.freezerKeys.map(freezerKeyLabel).join(", ")
                        : "ingen frostvarer påkrævet"}
                    </p>
                    <p>
                      Valgte butikker:{" "}
                      {matchingOffers.length > 0
                        ? matchingOffers
                            .map(
                              (id) =>
                                STORES.find((store) => store.id === id)?.label,
                            )
                            .join(", ")
                        : "ingen match"}
                    </p>
                    <p>
                      Verificerede tilbud:{" "}
                      {verifiedMatches.length > 0
                        ? verifiedMatches
                            .map(
                              (id) =>
                                STORES.find((store) => store.id === id)?.label,
                            )
                            .join(", ")
                        : "ingen i de valgte butikker"}
                    </p>
                    <p>
                      Ca. {formatKr(dish.estimatedCost)} · sundhed{" "}
                      {dishHealthScore(dish)}/10
                    </p>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>

        {extraSuggestions.length > 0 ? (
          <p className="mt-3 text-sm text-zinc-500">
            Flere idéer i puljen:{" "}
            {extraSuggestions
              .slice(0, 5)
              .map((dish) => dish.title)
              .join(" · ")}
          </p>
        ) : null}
      </section>

      <section className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div>
          <h2 className="text-lg font-semibold text-zinc-900">Indkøbsliste</h2>
          <p className="mt-1 text-sm text-zinc-600">
            Varer, der allerede ligger i fryseren, er markeret, så I kun køber
            det, der mangler.
          </p>
          <ul className="mt-3 divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white">
            {rows.map((row) => (
              <li key={row.name} className="px-3 py-3 sm:px-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-zinc-900">{row.name}</p>
                  <span
                    className={`rounded-full px-2 py-1 text-xs font-semibold ${
                      row.freezerNote === "Har i fryseren"
                        ? "bg-sky-100 text-sky-900"
                        : row.freezerNote === "Delvist i fryseren"
                          ? "bg-violet-100 text-violet-900"
                          : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {row.freezerNote}
                  </span>
                </div>
                <p className="mt-1 text-sm text-zinc-600">{row.amount}</p>
                <p className="mt-1 text-xs text-zinc-500">
                  {[
                    row.dishTitles.join(" · "),
                    row.storeLabel,
                    row.priceLabel !== row.storeLabel ? row.priceLabel : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-zinc-200 bg-white p-4">
            <h2 className="text-lg font-semibold text-zinc-900">Pris</h2>
            <p className="mt-2 text-sm text-zinc-700">
              Ca. {formatKr(totals.buyTotal)} for det, der skal købes.
            </p>
            <p className="mt-1 text-sm text-zinc-700">
              Ca. {formatKr(totals.saved)} sparet ved at bruge fryseren (
              {totals.freezerCount} varer).
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-4">
            <h2 className="text-lg font-semibold text-zinc-900">
              Sundhedsvurdering
            </h2>
            <p className="mt-2 text-2xl font-semibold text-zinc-900">
              {health.score}/10 · {health.grade}
            </p>
            <p className="mt-2 text-sm text-zinc-600">{health.summary}</p>
            <ul className="mt-3 space-y-1 text-sm text-zinc-700">
              <li>Grøntsager: {health.vegetables}/10</li>
              <li>Fisk: {health.fish}/10</li>
              <li>Magert protein og variation: {health.leanProtein}/10</li>
              <li>Fuldkorn: {health.wholegrain}/10</li>
            </ul>
          </div>
        </div>
      </section>

      <div className="mt-6 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleCopyList}
          className="min-h-11 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-medium"
        >
          {copied === "list" ? "Listen er kopieret" : "Kopiér indkøbsliste"}
        </button>
        <button
          type="button"
          onClick={handleCopyLink}
          className="min-h-11 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-medium"
        >
          {copied === "link" ? "Linket er kopieret" : "Kopiér link med valg"}
        </button>
        <button
          type="button"
          onClick={handleKeep}
          className="min-h-11 rounded-md bg-amber-500 px-3 py-2 text-sm font-medium text-zinc-950"
        >
          Send til Google Keep
        </button>
        <button
          type="button"
          onClick={() => downloadJson(state)}
          className="min-h-11 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-medium"
        >
          Eksportér backup
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="min-h-11 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-medium"
        >
          Importér backup
        </button>
        <button
          type="button"
          onClick={() =>
            persist({
              ...state,
              storeIds: [...DEFAULT_STORE_IDS],
            })
          }
          className="min-h-11 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-medium"
        >
          Nulstil butikker
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void handleImport(file);
            event.target.value = "";
          }}
        />
      </div>

      <details className="mt-8 rounded-xl border border-zinc-200 bg-white p-4">
        <summary className="flex min-h-11 cursor-pointer items-center text-base font-semibold text-zinc-900">
          Verificerede tilbud i de valgte butikker
        </summary>
        <p className="mt-2 text-sm text-zinc-600">
          Tilbuddene er tjekket for {OFFERS_VALID}. Butikker uden verificerede
          tilbud i denne uge vises stadig i vælgeren.
        </p>
        {visibleOffers.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-600">
            Ingen verificerede tilbud for de valgte butikker.
          </p>
        ) : (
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
                {visibleOffers.map((offer) => (
                  <tr
                    key={`${offer.store}-${offer.item}`}
                    className="border-b border-zinc-100 last:border-0"
                  >
                    <td className="py-2 pr-3 align-top">{offer.store}</td>
                    <td className="py-2 pr-3 align-top">{offer.item}</td>
                    <td className="py-2 align-top font-medium">{offer.price}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </details>

      {toast ? (
        <div className="fixed inset-x-4 bottom-4 z-30 mx-auto max-w-lg rounded-xl bg-zinc-900 px-4 py-3 text-sm text-white shadow-lg">
          {toast}
        </div>
      ) : null}
    </main>
  );
}
