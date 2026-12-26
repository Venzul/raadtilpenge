"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { busyNoteForDay } from "./calendar";
import DayMoveControls from "./DayMoveControls";
import FreezerBoard from "./FreezerBoard";
import HealthInfo, { NutritionGrid } from "./HealthInfo";
import PantryBoard from "./PantryBoard";
import MadplanNav from "./MadplanNav";
import RecipeSheet from "./RecipeSheet";
import SyncStatusBadge from "./SyncStatusBadge";
import {
  WEEKDAYS,
  applySuggestions,
  buildShoppingRows,
  dishFreezerMatch,
  dishHealthExplanation,
  dishHealthScore,
  eatPlannedDish,
  uneatPlannedDish,
  formatKr,
  freezerKeyLabel,
  freezerUsageLabel,
  healthForDishes,
  healthGrade,
  weekHealthExplanation,
  isQuickDish,
  parseRetterParam,
  isShoppingRowOnHand,
  rankedDishes,
  retterQuery,
  selectedDishes,
  shoppingListPlainText,
  shoppingTotals,
  swapPlannedDays,
  weekFromDishIds,
} from "./logic";
import { storeGroupLabel } from "./cheapest-store";
import { averageNutrition, nutritionForDish } from "./nutrition";
import { dishMap, suggestionReason } from "./recipes";
import { OFFERS_VALID, PLAN_PERIOD, PLAN_SERVINGS, VERIFIED_OFFERS } from "./offers";
import { downloadJson, parseState, saveMadplan } from "./storage";
import { DEFAULT_STORE_IDS, STORES } from "./stores";
import type { MadplanState, StoreId, WeekdayId } from "./types";
import { useMadplanState } from "./useMadplanState";

function groupedBuyRows(rows: ReturnType<typeof buildShoppingRows>) {
  const groups = new Map<string, typeof rows>();
  for (const row of rows.filter((entry) => !isShoppingRowOnHand(entry))) {
    const keys =
      row.cheapestStoreIds.length > 0
        ? row.cheapestStoreIds.map((id) => storeGroupLabel(id))
        : [storeGroupLabel(null)];
    for (const key of keys) {
      const list = groups.get(key) ?? [];
      list.push(row);
      groups.set(key, list);
    }
  }
  return [...groups.entries()];
}

function ShoppingListItem({
  row,
}: {
  row: ReturnType<typeof buildShoppingRows>[number];
}) {
  const onHand = isShoppingRowOnHand(row);
  return (
    <li className="px-3 py-3 sm:px-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium text-zinc-900">{row.name}</p>
        <span
          className={`rounded-full px-2 py-1 text-xs font-semibold ${
            row.freezerNote === "Har i fryseren"
              ? "bg-sky-100 text-sky-900"
              : row.freezerNote === "Har på tørlager"
                ? "bg-amber-100 text-amber-950"
                : row.freezerNote === "Delvist i fryseren" ||
                    row.freezerNote === "Delvist på tørlager"
                  ? "bg-violet-100 text-violet-900"
                  : "bg-amber-100 text-amber-900"
          }`}
        >
          {row.freezerNote}
        </span>
      </div>
      <p className="mt-1 text-sm text-zinc-600">{row.amount}</p>
      {!onHand && row.cheapestStoreLabel ? (
        <p className="mt-1 text-sm font-medium text-emerald-800">
          {row.cheapestStoreLabel}
        </p>
      ) : null}
      {!onHand && row.otherStoreNote ? (
        <p className="mt-0.5 text-xs text-zinc-500">{row.otherStoreNote}</p>
      ) : null}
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
  );
}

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
  const stored = useMadplanState();
  const urlDishIds = parseRetterParam(
    searchParams.get("retter"),
    stored.recipes,
  );
  const dishesById = dishMap(stored.recipes);
  const state: MadplanState = urlDishIds
    ? { ...stored, week: weekFromDishIds(urlDishIds) }
    : stored;

  const [toast, setToast] = useState<string | null>(null);
  const [undoState, setUndoState] = useState<MadplanState | null>(null);
  const [copied, setCopied] = useState<"list" | "link" | "keep" | null>(null);
  const [storesOpen, setStoresOpen] = useState(false);
  const [listView, setListView] = useState<"all" | "store">("all");
  const [weekHealthOpen, setWeekHealthOpen] = useState(false);
  const [recipeDay, setRecipeDay] = useState<WeekdayId | null>(null);
  const [desktopDrag, setDesktopDrag] = useState(false);
  const [dragDay, setDragDay] = useState<WeekdayId | null>(null);
  const [dropDay, setDropDay] = useState<WeekdayId | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const skipRecipeClick = useRef(false);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px) and (pointer: fine)");
    const update = () => setDesktopDrag(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const dishes = selectedDishes(state.week, state.recipes);
  const rows = useMemo(
    () =>
      buildShoppingRows(
        state.week,
        state.freezers,
        state.storeIds,
        state.recipes,
        state.pantry,
      ),
    [state.week, state.freezers, state.storeIds, state.recipes, state.pantry],
  );
  const totals = useMemo(() => shoppingTotals(rows), [rows]);
  const health = useMemo(() => healthForDishes(dishes), [dishes]);
  const weekHealth = useMemo(
    () => weekHealthExplanation(dishes, health),
    [dishes, health],
  );
  const weekNutrition = useMemo(() => averageNutrition(dishes), [dishes]);
  const visibleOffers = VERIFIED_OFFERS.filter((offer) =>
    offer.storeIds.some((id) => state.storeIds.includes(id)),
  );
  const extraSuggestions = rankedDishes(
    state.freezers,
    state.storeIds,
    state.suggestionSeed,
    state.recipes,
    state.emptyFreezerFirst,
    state.pantry,
  ).filter((dish) => !dishes.some((selected) => selected.id === dish.id));
  const selectedStoreLabels = STORES.filter((store) =>
    state.storeIds.includes(store.id),
  ).map((store) => store.label);
  const recipeDishId = recipeDay ? state.week[recipeDay] : null;
  const recipeDish = recipeDishId ? dishesById.get(recipeDishId) ?? null : null;
  const recipeDayLabel =
    WEEKDAYS.find((day) => day.id === recipeDay)?.label ?? "";

  function persist(next: MadplanState, syncUrl = true) {
    saveMadplan(next);
    if (syncUrl) {
      router.replace(`${pathname}?retter=${retterQuery(next.week)}`, {
        scroll: false,
      });
    }
  }

  function showToast(message: string, undo: MadplanState | null = null) {
    setToast(message);
    setUndoState(undo);
    window.setTimeout(() => {
      setToast(null);
      setUndoState(null);
    }, undo ? 7000 : 3200);
  }

  function toggleBusyDay(dayId: WeekdayId) {
    const busyDays = state.busyDays.includes(dayId)
      ? state.busyDays.filter((id) => id !== dayId)
      : [...state.busyDays, dayId];
    const next = { ...state, busyDays };
    persist(next.autoRefresh ? applySuggestions(next, false) : next);
  }

  function toggleEaten(dayId: WeekdayId) {
    if (!state.week[dayId]) return;
    if (state.eatenDays.includes(dayId)) {
      const restored = Boolean(state.eatenRecords?.[dayId]);
      persist(uneatPlannedDish(state, dayId));
      showToast(
        restored
          ? "Dagen er ikke længere markeret som spist, og fryseren er sat tilbage."
          : "Dagen er ikke længere markeret som spist.",
      );
      return;
    }
    persist(eatPlannedDish(state, dayId));
    showToast("Retten er markeret som spist, og fryseren er opdateret.");
  }

  function openRecipe(dayId: WeekdayId) {
    if (skipRecipeClick.current) {
      skipRecipeClick.current = false;
      return;
    }
    if (!state.week[dayId]) return;
    setRecipeDay(dayId);
  }

  function moveDish(from: WeekdayId, to: WeekdayId) {
    if (from === to) return;
    const fromLabel = WEEKDAYS.find((day) => day.id === from)?.label ?? from;
    const toLabel = WEEKDAYS.find((day) => day.id === to)?.label ?? to;
    const swapped = Boolean(state.week[from] && state.week[to]);
    persist(swapPlannedDays(state, from, to));
    showToast(
      swapped
        ? `Retterne på ${fromLabel} og ${toLabel} er byttet.`
        : `Retten er flyttet fra ${fromLabel} til ${toLabel}.`,
    );
  }

  function undoLastChange() {
    if (!undoState) return;
    persist(undoState);
    setUndoState(null);
    setToast("Fortrudt.");
    window.setTimeout(() => setToast(null), 2200);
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

  function updatePantry(pantry: MadplanState["pantry"]) {
    const next = { ...state, pantry };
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
      shoppingListPlainText(
        state.week,
        rows,
        totals,
        health,
        state.recipes,
        listView === "store",
      ),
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
      shoppingListPlainText(
        state.week,
        rows,
        totals,
        health,
        state.recipes,
        listView === "store",
      ),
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
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-20 sm:px-6 sm:py-8">
      <MadplanNav recipeCount={state.recipes.length} />
      <SyncStatusBadge />

      <header className="mb-3">
        <p className="text-sm font-medium text-emerald-800">Familiens madplan</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900">
          Ugens aftensmad
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          {PLAN_PERIOD} · {PLAN_SERVINGS}. Tilbud tjekket for {OFFERS_VALID}.
        </p>
      </header>

      <section
        aria-live="polite"
        className="sticky top-0 z-20 -mx-4 mb-4 border-y border-zinc-200 bg-zinc-50/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border"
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
            <div className="flex items-center justify-center gap-1">
              <p className="text-lg font-semibold text-zinc-900">
                {health.score}/10 · {health.grade}
              </p>
              <button
                type="button"
                aria-expanded={weekHealthOpen}
                aria-controls="week-health-info"
                onClick={() => setWeekHealthOpen((current) => !current)}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-sm font-semibold text-emerald-800"
                aria-label={
                  weekHealthOpen
                    ? "Skjul forklaring: Ugens sundhed"
                    : "Vis forklaring: Ugens sundhed"
                }
              >
                ⓘ
              </button>
            </div>
            <p className="text-xs text-zinc-500">sundhed</p>
          </div>
        </div>
        {weekHealthOpen ? (
          <div
            id="week-health-info"
            className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-left text-sm text-emerald-950"
          >
            <p className="font-medium">Sådan er ugens karakter sat</p>
            <p className="mt-1">{weekHealth.reason}</p>
            <p className="mt-1">{weekHealth.tip}</p>
            {weekNutrition ? (
              <NutritionGrid
                label="Gns. pr. aftensmåltid"
                kcal={weekNutrition.kcal}
                protein={weekNutrition.protein}
                carbs={weekNutrition.carbs}
                fat={weekNutrition.fat}
                fiber={weekNutrition.fiber}
                note={weekNutrition.sourceNote}
              />
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="mb-3 rounded-xl border border-zinc-200 bg-white px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium text-zinc-900">Travle dage</p>
          <p className="text-xs text-zinc-500">Hurtig ret på travle dage</p>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {WEEKDAYS.map((day) => {
            const active = state.busyDays.includes(day.id);
            const note = busyNoteForDay(day.id);
            return (
              <button
                key={day.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleBusyDay(day.id)}
                className={`min-h-11 rounded-full px-3 py-2 text-sm font-medium ${
                  active
                    ? "bg-amber-600 text-white"
                    : "border border-zinc-300 bg-white text-zinc-800"
                }`}
                title={note ?? undefined}
              >
                {day.label.slice(0, 3)}
              </button>
            );
          })}
        </div>
        {state.busyDays.length > 0 ? (
          <p className="mt-2 hidden text-xs text-zinc-500 sm:block">
            {state.busyDays
              .map((dayId) => {
                const label = WEEKDAYS.find((day) => day.id === dayId)?.label;
                const note = busyNoteForDay(dayId);
                return note ? `${label}: ${note}` : label;
              })
              .join(" · ")}
          </p>
        ) : null}
      </section>

      <section className="mt-5 scroll-mt-36">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-zinc-900">Madplan</h2>
            <p className="mt-1 text-sm text-zinc-600">
              {state.emptyFreezerFirst
                ? "Tøm fryseren først: forslagene prioriterer retter, der kan laves med det, der allerede ligger i Fryser 1 og Fryser 2."
                : "Forslagene starter med frostvarer og tilbud fra de valgte butikker."}
            </p>
            <p className="mt-1 text-sm text-zinc-600">
              Flyt retter med ↑ ↓, vælg Flyt til… eller træk kortet til en anden
              dag på computer. Ugedage og travle dage bliver, hvor de er.
            </p>
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <button
              type="button"
              aria-pressed={state.emptyFreezerFirst}
              onClick={() => {
                const next = {
                  ...state,
                  emptyFreezerFirst: !state.emptyFreezerFirst,
                };
                persist(applySuggestions(next, false));
                showToast(
                  next.emptyFreezerFirst
                    ? "Tøm fryseren først er slået til. Madplanen er opdateret."
                    : "Normal rangering er slået til igen.",
                );
              }}
              className={`min-h-11 flex-1 rounded-md px-3 py-2 text-sm font-semibold sm:flex-none ${
                state.emptyFreezerFirst
                  ? "bg-sky-950 text-white"
                  : "bg-sky-700 text-white"
              }`}
            >
              Tøm fryseren først
            </button>
            <button
              type="button"
              onClick={() => persist(applySuggestions(state, false))}
              className="min-h-11 flex-1 rounded-md bg-zinc-900 px-3 py-2 text-sm font-medium text-white sm:flex-none"
            >
              Opdater forslag
            </button>
            <button
              type="button"
              onClick={() => persist(applySuggestions(state, true))}
              className="min-h-11 flex-1 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-medium sm:flex-none"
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
          Opdater forslag automatisk, når fryser, tørlager eller butikker ændres
        </label>

        <div className="grid gap-3 md:grid-cols-2">
          {WEEKDAYS.map((day) => {
            const dishId = state.week[day.id];
            const dish = dishId ? dishesById.get(dishId) : null;
            const reason = dish ? suggestionReason(dish, state.recipes) : null;
            const freezerMatch = dish
              ? dishFreezerMatch(dish, state.freezers)
              : null;
            const locked = state.lockedDays.includes(day.id);
            const eaten = state.eatenDays.includes(day.id);
            const busy = state.busyDays.includes(day.id);
            const matchingOffers = dish
              ? dish.offerStoreIds.filter((id) => state.storeIds.includes(id))
              : [];
            const isDropTarget = dropDay === day.id && dragDay !== day.id;
            return (
              <article
                key={day.id}
                draggable={desktopDrag && Boolean(dish)}
                className={`rounded-xl border bg-white p-4 ${
                  isDropTarget
                    ? "border-emerald-500 ring-2 ring-emerald-200"
                    : eaten
                      ? "border-emerald-300"
                      : "border-zinc-200"
                } ${dish ? "cursor-pointer" : ""} ${
                  dragDay === day.id ? "opacity-60" : ""
                } ${desktopDrag && dish ? "md:cursor-grab" : ""}`}
                onClick={() => openRecipe(day.id)}
                onDragStart={(event) => {
                  const target = event.target as HTMLElement;
                  if (
                    !desktopDrag ||
                    !dish ||
                    target.closest("button, select, input, label, a")
                  ) {
                    event.preventDefault();
                    return;
                  }
                  skipRecipeClick.current = true;
                  setDragDay(day.id);
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", day.id);
                }}
                onDragEnd={() => {
                  setDragDay(null);
                  setDropDay(null);
                  window.setTimeout(() => {
                    skipRecipeClick.current = false;
                  }, 0);
                }}
                onDragOver={(event) => {
                  if (!desktopDrag || !dragDay || dragDay === day.id) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  setDropDay(day.id);
                }}
                onDragLeave={(event) => {
                  if (
                    event.relatedTarget instanceof Node &&
                    event.currentTarget.contains(event.relatedTarget)
                  ) {
                    return;
                  }
                  setDropDay((current) => (current === day.id ? null : current));
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  const from =
                    (event.dataTransfer.getData("text/plain") as WeekdayId) ||
                    dragDay;
                  setDragDay(null);
                  setDropDay(null);
                  if (from) moveDish(from, day.id);
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    className="min-h-11 text-left"
                    onClick={(event) => {
                      event.stopPropagation();
                      openRecipe(day.id);
                    }}
                    disabled={!dish}
                  >
                    <h3 className="font-semibold text-zinc-900">{day.label}</h3>
                    {dish ? (
                      <p className="text-sm font-medium text-emerald-800">
                        {dish.title}
                      </p>
                    ) : null}
                    {busy ? (
                      <p className="text-xs font-medium text-amber-800">Travl dag</p>
                    ) : null}
                    {dish ? (
                      <p className="text-xs text-zinc-500">Tryk for at se opskriften</p>
                    ) : null}
                    {desktopDrag && dish ? (
                      <p className="hidden text-xs text-zinc-400 md:block">
                        Træk kortet for at flytte retten
                      </p>
                    ) : null}
                  </button>
                  <label
                    className="flex items-center gap-2 text-sm text-zinc-600"
                    onClick={(event) => event.stopPropagation()}
                  >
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
                  onClick={(event) => event.stopPropagation()}
                  onPointerDown={(event) => event.stopPropagation()}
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
                    state.emptyFreezerFirst,
                    state.pantry,
                  ).map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.title}
                    </option>
                  ))}
                </select>
                <DayMoveControls
                  dayId={day.id}
                  dayLabel={day.label}
                  onMove={(to) => moveDish(day.id, to)}
                />
                {dish ? (
                  <div className="mt-3 text-sm text-zinc-600">
                    <div className="mb-2 flex flex-wrap gap-2">
                      {reason ? (
                        <p className="inline-flex rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-800">
                          {reason}
                        </p>
                      ) : null}
                      {freezerMatch ? (
                        <p
                          className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${
                            freezerMatch.matchedCount > 0
                              ? "bg-sky-100 text-sky-900"
                              : "bg-zinc-100 text-zinc-600"
                          }`}
                        >
                          {freezerUsageLabel(freezerMatch.matchedCount)}
                        </p>
                      ) : null}
                      {busy ? (
                        <p className="inline-flex rounded-full bg-amber-50 px-2 py-1 text-xs font-medium text-amber-900">
                          Travl dag
                        </p>
                      ) : null}
                      {dish && isQuickDish(dish) ? (
                        <p className="inline-flex rounded-full bg-amber-100 px-2 py-1 text-xs font-medium text-amber-950">
                          Hurtig ret
                        </p>
                      ) : null}
                      {eaten ? (
                        <p className="inline-flex rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-800">
                          Spist
                        </p>
                      ) : null}
                    </div>
                    <p>{dish.summary}</p>
                    {freezerMatch && freezerMatch.matchedLabels.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {freezerMatch.matchedLabels.map((label) => (
                          <span
                            key={label}
                            className="rounded-full bg-sky-50 px-2 py-1 text-xs font-medium text-sky-900"
                          >
                            {label}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    <p className="mt-2">
                      Fryser:{" "}
                      {dish.freezerKeys.length > 0
                        ? dish.freezerKeys.map(freezerKeyLabel).join(", ")
                        : "ingen frostvarer påkrævet"}
                    </p>
                    <p>
                      Tilbud:{" "}
                      {matchingOffers.length > 0
                        ? matchingOffers
                            .map(
                              (id) =>
                                STORES.find((store) => store.id === id)?.label,
                            )
                            .join(", ")
                        : "ingen match i de valgte butikker"}
                    </p>
                    <div
                      className="mt-1 flex flex-wrap items-center gap-1"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <p>
                        Ca. {formatKr(dish.estimatedCost)} · sundhed{" "}
                        {dishHealthScore(dish)}/10 ·{" "}
                      {healthGrade(dishHealthScore(dish))}
                      </p>
                      <HealthInfo title={`Sundhed for ${dish.title}`}>
                        {(() => {
                          const explanation = dishHealthExplanation(dish);
                          const nutrition = nutritionForDish(dish);
                          return (
                            <>
                              <p className="font-medium">
                                {explanation.score}/10 · {explanation.grade}
                              </p>
                              <ul className="mt-1 grid grid-cols-2 gap-1 text-xs">
                                {explanation.pillars.map((pillar) => (
                                  <li key={pillar.label}>
                                    {pillar.label}: {pillar.value}/10 ({pillar.level})
                                  </li>
                                ))}
                              </ul>
                              <p className="mt-2">{explanation.reason}</p>
                              <NutritionGrid
                                label="Ca. pr. portion"
                                kcal={nutrition.kcal}
                                protein={nutrition.protein}
                                carbs={nutrition.carbs}
                                fat={nutrition.fat}
                                fiber={nutrition.fiber}
                                note={nutrition.sourceNote}
                              />
                            </>
                          );
                        })()}
                      </HealthInfo>
                    </div>
                    <button
                      type="button"
                      aria-pressed={eaten}
                      onClick={(event) => {
                        event.stopPropagation();
                        toggleEaten(day.id);
                      }}
                      className={`mt-3 min-h-11 rounded-md px-3 py-2 text-sm font-medium ${
                        eaten
                          ? "border border-emerald-700 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                          : "bg-emerald-800 text-white hover:bg-emerald-900"
                      }`}
                    >
                      {eaten ? "Spist ✓" : "Markér spist"}
                    </button>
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

      <section className="mt-8 scroll-mt-36">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-zinc-900">Indkøbsliste</h2>
            <p className="mt-1 text-sm text-zinc-600">
              Varer fra fryseren og tørlageret er markeret, så I kun køber det,
              der mangler.
            </p>
          </div>
          <button
            type="button"
            onClick={handleKeep}
            className="min-h-11 rounded-md bg-amber-500 px-3 py-2 text-sm font-medium text-zinc-950"
          >
            {copied === "keep" ? "Listen er kopieret" : "Send til Google Keep"}
          </button>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-zinc-200 bg-white p-4">
            <p className="text-sm text-zinc-500">Ca. indkøb</p>
            <p className="mt-1 text-xl font-semibold text-zinc-900">
              {formatKr(totals.buyTotal)}
            </p>
            <p className="mt-1 text-sm text-zinc-600">
              {formatKr(totals.saved)} sparet via fryser og tørlager (
              {totals.freezerCount} frostvarer, {totals.pantryCount}{" "}
              tørlagervarer).
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-4">
            <div className="flex items-center gap-1">
              <p className="text-sm text-zinc-500">Sundhed</p>
              <HealthInfo title="Ugens sundhed">
                <p className="font-medium">Sådan er ugens karakter sat</p>
                <p className="mt-1">{weekHealth.reason}</p>
                <p className="mt-1">{weekHealth.tip}</p>
                {weekNutrition ? (
                  <NutritionGrid
                    label="Gns. pr. aftensmåltid"
                    kcal={weekNutrition.kcal}
                    protein={weekNutrition.protein}
                    carbs={weekNutrition.carbs}
                    fat={weekNutrition.fat}
                    fiber={weekNutrition.fiber}
                    note={weekNutrition.sourceNote}
                  />
                ) : null}
              </HealthInfo>
            </div>
            <p className="mt-1 text-xl font-semibold text-zinc-900">
              {health.score}/10 · {health.grade}
            </p>
            <p className="mt-1 text-sm text-zinc-600">{health.summary}</p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {(
            [
              ["all", "Samlet liste"],
              ["store", "Pr. billigste butik"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setListView(id)}
              className={`min-h-11 rounded-md px-3 py-2 text-sm font-medium ${
                listView === id
                  ? "bg-zinc-900 text-white"
                  : "border border-zinc-300 bg-white text-zinc-800"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {listView === "store" ? (
          <div className="mt-3 space-y-3">
            {groupedBuyRows(rows).map(([store, storeRows]) => (
              <div
                key={store}
                className="overflow-hidden rounded-xl border border-zinc-200 bg-white"
              >
                <p className="border-b border-zinc-200 bg-zinc-50 px-4 py-2 text-sm font-semibold text-zinc-900">
                  {store}
                </p>
                <ul className="divide-y divide-zinc-200">
                  {storeRows.map((row) => (
                    <ShoppingListItem key={row.name} row={row} />
                  ))}
                </ul>
              </div>
            ))}
            {rows.filter(isShoppingRowOnHand).length > 0 ? (
              <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
                <p className="border-b border-zinc-200 bg-zinc-50 px-4 py-2 text-sm font-semibold text-zinc-900">
                  Allerede hjemme
                </p>
                <ul className="divide-y divide-zinc-200">
                  {rows.filter(isShoppingRowOnHand).map((row) => (
                    <ShoppingListItem key={row.name} row={row} />
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white">
            {rows.map((row) => (
              <ShoppingListItem key={row.name} row={row} />
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8 rounded-xl border border-zinc-200 bg-white px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm text-zinc-700">
            <span className="font-medium text-zinc-900">Butikker: </span>
            {selectedStoreLabels.length > 0
              ? selectedStoreLabels.join(", ")
              : "Ingen valgt"}
          </p>
          <button
            type="button"
            aria-expanded={storesOpen}
            onClick={() => setStoresOpen((current) => !current)}
            className="min-h-11 shrink-0 rounded-md border border-zinc-300 px-3 text-sm font-medium"
          >
            {storesOpen ? "Luk" : "Ændr"}
          </button>
        </div>
        {storesOpen ? (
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
        ) : null}
      </section>

      <FreezerBoard freezers={state.freezers} onChange={updateFreezers} />
      <PantryBoard pantry={state.pantry} onChange={updatePantry} />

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

      {recipeDish ? (
        <RecipeSheet
          dish={recipeDish}
          dayLabel={recipeDayLabel}
          freezers={state.freezers}
          pantry={state.pantry}
          onClose={() => setRecipeDay(null)}
        />
      ) : null}

      {toast ? (
        <div className="fixed inset-x-4 bottom-4 z-30 mx-auto flex max-w-lg items-center justify-between gap-3 rounded-xl bg-zinc-900 px-4 py-3 text-sm text-white shadow-lg">
          <p>{toast}</p>
          {undoState ? (
            <button
              type="button"
              onClick={undoLastChange}
              className="min-h-10 shrink-0 rounded-md bg-white px-3 text-sm font-medium text-zinc-900"
            >
              Fortryd
            </button>
          ) : null}
        </div>
      ) : null}
    </main>
  );
}
