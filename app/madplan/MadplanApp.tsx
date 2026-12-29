"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { busyNoteForDay, plannedWeekInfo } from "./calendar";
import {
  DAY_SERVINGS_OPTIONS,
  canCookDouble,
  dayCookScale,
  leftoverSourceDay,
  leftoverTitle,
  servingsForDay,
  thawBadgeText,
  thawFreezerLabels,
  thawReminderLines,
  groupShoppingRows,
} from "./beta";
import ViewModeSwitcher from "./ViewModeSwitcher";
import { parseViewMode } from "./view-mode";
import { useMadplanViewMode } from "./useMadplanViewMode";
import DayMoveControls from "./DayMoveControls";
import DishHealthBadge from "./DishHealthBadge";
import FreezerBoard from "./FreezerBoard";
import FridgeBoard from "./FridgeBoard";
import ShareWeekMenu from "./ShareWeekMenu";
import WeekBudget from "./WeekBudget";
import HealthInfo, { NutritionGrid } from "./HealthInfo";
import OnlineCartPanel from "./OnlineCartPanel";
import PantryBoard from "./PantryBoard";
import MadplanNav from "./MadplanNav";
import RecipeFilterBar from "./RecipeFilterBar";
import RecipeSheet from "./RecipeSheet";
import SyncStatusBadge from "./SyncStatusBadge";
import ExtraPurchasesBoard from "./ExtraPurchasesBoard";
import VerifiedOffersBoard from "./VerifiedOffersBoard";
import WeeklyStaplesBoard from "./WeeklyStaplesBoard";
import {
  WEEKDAYS,
  DEFAULT_RECIPE_FILTER,
  MAX_HOUSEHOLD_SIZE,
  MIN_HOUSEHOLD_SIZE,
  activeWeekdays,
  applySuggestions,
  buildShoppingRows,
  clampHouseholdSize,
  clampPlanDays,
  dayBuyCosts,
  householdCookScale,
  householdServingsText,
  recipeServingsLabel,
  dishFreezerMatch,
  eatPlannedDish,
  uneatPlannedDish,
  formatBuyBreakdown,
  formatKr,
  freezerKeyLabel,
  freezerUsageLabel,
  healthForDishes,
  isActivePlanDay,
  weekHealthExplanation,
  isQuickDish,
  matchingPlannerDishes,
  parseRetterParam,
  isShoppingRowActiveBuy,
  isShoppingRowOnHand,
  isShoppingRowOmitted,
  rankedDishes,
  recipeFilterIsActive,
  retterQuery,
  selectedDishes,
  setHouseholdSize,
  setPlanDays,
  adaptPlanToBudget,
  shoppingListPlainText,
  shoppingTotals,
  suggestionSlotsNeeded,
  swapPlannedDays,
  weekFromDishIds,
} from "./logic";
import { setActiveVerifiedOffers, storeGroupLabel } from "./cheapest-store";
import { averageNutrition } from "./nutrition";
import { formatCaKr } from "./price-estimate";
import { dishMap, plannerDishes, suggestionReason } from "./recipes";
import { dishFridgeMatches, fridgeBadgeText } from "./fridge";
import { weekShareDays } from "./share-week";
import { DEFAULT_WEEKLY_BUDGET_DKK, asWeeklyBudgetDkk } from "./budget";
import type { DishRating } from "./types";
import { downloadJson, parseState, saveMadplan } from "./storage";
import {
  DEFAULT_STORE_IDS,
  STORE_FLYERS,
  STORES,
  flyerValidityLabel,
} from "./stores";
import { mp } from "./theme";
import type {
  DayServings,
  Dish,
  MadplanState,
  RecipeFilter,
  ShoppingGroupBy,
  StoreId,
  WeekdayId,
  WeeklyStaple,
  ExtraPurchase,
} from "./types";
import { useMadplanState } from "./useMadplanState";
import { useMadplanOffers } from "./useMadplanOffers";
import { formatOffersUpdatedLabel } from "./live-offers";

function groupedBuyRows(rows: ReturnType<typeof buildShoppingRows>) {
  const groups = new Map<string, typeof rows>();
  for (const row of rows.filter(
    (entry) =>
      isShoppingRowActiveBuy(entry) &&
      !entry.weeklyStaple &&
      !entry.extraPurchase,
  )) {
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

const DayDishSelect = memo(
  function DayDishSelect({
    dayId,
    value,
    dishes,
    onChange,
  }: {
    dayId: WeekdayId;
    value: string;
    dishes: Dish[];
    onChange: (dayId: WeekdayId, dishId: string | null) => void;
  }) {
    return (
      <select
        className="mt-3 min-h-11 w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F3] px-3 text-sm text-[#2A2722]"
        value={value}
        onClick={(event) => event.stopPropagation()}
        onPointerDown={(event) => event.stopPropagation()}
        onChange={(event) => onChange(dayId, event.target.value || null)}
      >
        <option value="">Ingen ret valgt</option>
        {dishes.map((option) => (
          <option key={option.id} value={option.id}>
            {option.title}
          </option>
        ))}
      </select>
    );
  },
  (prev, next) =>
    prev.dayId === next.dayId &&
    prev.value === next.value &&
    prev.dishes === next.dishes,
);

function ShoppingListItem({
  row,
  onToggleOmit,
}: {
  row: ReturnType<typeof buildShoppingRows>[number];
  onToggleOmit?: (row: ReturnType<typeof buildShoppingRows>[number]) => void;
}) {
  const onHand = isShoppingRowOnHand(row);
  const omitted = isShoppingRowOmitted(row);
  const canOmit =
    Boolean(onToggleOmit) &&
    !row.weeklyStaple &&
    !row.extraPurchase &&
    !onHand;
  return (
    <li className={`px-4 py-3.5 ${omitted ? "bg-[#FAF8F3]" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p
          className={`font-medium ${
            omitted ? "text-[#8A8175] line-through" : "text-[#2A2722]"
          }`}
        >
          {row.displayName}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
              omitted
                ? "bg-[#F3EFE6] text-[#6B645A]"
                : row.freezerNote === "Har i fryseren"
                  ? "bg-[#EBF6FA] text-[#1E6B87]"
                  : row.freezerNote === "Har på tørlager"
                    ? "bg-[#FDF5E6] text-[#9A5B13]"
                    : row.freezerNote === "Har i køleskabet (brug snart)"
                      ? "bg-[#ECF7F1] text-[#1E7A56]"
                    : row.freezerNote === "Delvist i fryseren" ||
                        row.freezerNote === "Delvist på tørlager"
                      ? "bg-[#F3EEF8] text-[#5B3D86]"
                      : "bg-[#FFF1EA] text-[#D96B38]"
            }`}
          >
            {omitted ? "Undlades" : row.freezerNote}
          </span>
          {canOmit ? (
            <button
              type="button"
              onClick={() => onToggleOmit?.(row)}
              className="inline-flex min-h-11 items-center rounded-xl border border-[#E8E3D9] bg-white px-3 text-xs font-semibold text-[#5C564C] hover:bg-[#FAF8F3]"
            >
              {omitted ? "Medtag" : "Undlad"}
            </button>
          ) : null}
        </div>
      </div>
      <p className={`mt-1 text-sm ${omitted ? "text-[#A39A8C]" : "text-[#6B645A]"}`}>
        {row.amount}
      </p>
      {!onHand ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {row.cheapestStoreLabel ? (
            <p
              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                omitted
                  ? "bg-[#F3EFE6] text-[#8A8175]"
                  : row.priceKind === "offer"
                    ? "bg-[#FFF1EA] text-[#D96B38]"
                    : "bg-[#F3EFE6] text-[#6B645A]"
              }`}
            >
              {row.cheapestStoreLabel}
            </p>
          ) : null}
          {row.priceLabel &&
          (row.priceKind === "estimate" ||
            row.priceKind === "omitted" ||
            row.quantity > 1) ? (
            <p
              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                omitted
                  ? "bg-[#F3EFE6] text-[#8A8175]"
                  : row.priceKind === "offer"
                    ? "bg-[#FFF1EA] text-[#D96B38]"
                    : "bg-[#ECF7F1] text-[#1E7A56]"
              }`}
            >
              {row.priceLabel}
            </p>
          ) : null}
        </div>
      ) : null}
      {!onHand && row.otherStoreNote ? (
        <p className="mt-1 text-xs text-[#8A8175]">{row.otherStoreNote}</p>
      ) : null}
      <p className="mt-1 text-xs text-[#8A8175]">
        {[row.dishTitles.join(" · "), row.storeLabel].filter(Boolean).join(" · ")}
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

function weekHasVisibleChange(
  previous: MadplanState,
  next: MadplanState,
): boolean {
  return activeWeekdays(previous.planDays).some(
    (day) => previous.week[day.id] !== next.week[day.id],
  );
}

function syncRetterUrl(pathname: string, week: MadplanState["week"]) {
  const nextUrl = `${pathname}?retter=${encodeURIComponent(retterQuery(week))}`;
  window.history.replaceState(null, "", nextUrl);
}

export default function MadplanApp() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const stored = useMadplanState();
  const liveOffers = useMadplanOffers();
  const [viewMode, setViewMode] = useMadplanViewMode();
  const simpelMode = viewMode === "simpel";
  const advancedMode = viewMode !== "simpel";
  const retterParam = searchParams.get("retter");
  const urlDishIds = useMemo(
    () => parseRetterParam(retterParam, stored.recipes),
    [retterParam, stored.recipes],
  );
  const dishesById = useMemo(() => dishMap(stored.recipes), [stored.recipes]);
  // Share links may open with ?retter=. After the first local persist, stored.week
  // is the source of truth so a stale query string cannot freeze the day cards.
  const [followUrlWeek, setFollowUrlWeek] = useState(true);
  const state: MadplanState = useMemo(
    () =>
      followUrlWeek && urlDishIds
        ? { ...stored, week: weekFromDishIds(urlDishIds) }
        : stored,
    [followUrlWeek, stored, urlDishIds],
  );

  const [toast, setToast] = useState<string | null>(null);
  const [undoState, setUndoState] = useState<MadplanState | null>(null);
  const [copied, setCopied] = useState<"list" | "link" | "keep" | null>(null);
  const [storesOpen, setStoresOpen] = useState(false);
  const [busyOpen, setBusyOpen] = useState(false);
  const [onHandOpen, setOnHandOpen] = useState(false);
  const [listView, setListView] = useState<"all" | "store">("all");
  const [weekHealthOpen, setWeekHealthOpen] = useState(false);
  const [thawOpen, setThawOpen] = useState(true);
  const [cartOpen, setCartOpen] = useState(false);
  const [budgetMessage, setBudgetMessage] = useState<string | null>(null);
  const [recipeDay, setRecipeDay] = useState<WeekdayId | null>(null);
  const [desktopDrag, setDesktopDrag] = useState(false);
  const [dragDay, setDragDay] = useState<WeekdayId | null>(null);
  const [dropDay, setDropDay] = useState<WeekdayId | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const skipRecipeClick = useRef(false);
  const toastTimerRef = useRef<number | null>(null);
  const persistedFilter = stored.recipeFilter ?? DEFAULT_RECIPE_FILTER;
  const [draftFilter, setDraftFilter] = useState<RecipeFilter | null>(null);
  const recipeFilter = draftFilter ?? persistedFilter;
  const draftFilterRef = useRef(draftFilter);
  const stateRef = useRef(state);
  const filterPersistTimer = useRef<number | null>(null);
  useEffect(() => {
    draftFilterRef.current = draftFilter;
    stateRef.current = state;
  }, [draftFilter, state]);

  useEffect(() => {
    const fromUrl = parseViewMode(searchParams.get("visning"));
    if (fromUrl) setViewMode(fromUrl);
  }, [searchParams, setViewMode]);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px) and (pointer: fine)");
    const update = () => setDesktopDrag(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const flush = () => {
      const draft = draftFilterRef.current;
      if (!draft) return;
      if (filterPersistTimer.current) {
        window.clearTimeout(filterPersistTimer.current);
        filterPersistTimer.current = null;
      }
      saveMadplan({ ...stateRef.current, recipeFilter: draft });
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  const planDays = clampPlanDays(state.planDays);
  const householdSize = clampHouseholdSize(state.householdSize);
  const plannedDays = useMemo(() => activeWeekdays(planDays), [planDays]);
  const weekInfo = useMemo(() => plannedWeekInfo(), []);
  const betaMode = viewMode === "beta";
  const dishes = useMemo(() => {
    if (!betaMode) return selectedDishes(state.week, state.recipes, planDays);
    const leftoverDays = new Set(
      plannedDays
        .map((day) => day.id)
        .filter((dayId) =>
          leftoverSourceDay(
            dayId,
            state.week,
            state.doublePortionDays,
            planDays,
          ),
        ),
    );
    return plannedDays
      .filter((day) => state.week[day.id] && !leftoverDays.has(day.id))
      .map((day) => dishesById.get(state.week[day.id] as string))
      .filter((dish): dish is Dish => Boolean(dish));
  }, [
    betaMode,
    plannedDays,
    planDays,
    state.week,
    state.recipes,
    state.doublePortionDays,
    dishesById,
  ]);
  const rows = useMemo(() => {
    setActiveVerifiedOffers(
      liveOffers.source === "live" ? liveOffers.offers : null,
    );
    return buildShoppingRows(
      state.week,
      state.freezers,
      state.storeIds,
      state.recipes,
      state.pantry,
      state.weeklyStaples,
      planDays,
      state.extraPurchases,
      state.omittedShoppingKeys,
      {
        householdSize,
        ...(betaMode
          ? {
              betaMode: true,
              doublePortionDays: state.doublePortionDays,
              dayServings: state.dayServings,
              fridgeUseSoon: state.fridgeUseSoon,
            }
          : {}),
      },
    );
  }, [
    state.week,
    state.freezers,
    state.storeIds,
    state.recipes,
    state.pantry,
    state.weeklyStaples,
    planDays,
    state.extraPurchases,
    state.omittedShoppingKeys,
    householdSize,
    betaMode,
    state.doublePortionDays,
    state.dayServings,
    state.fridgeUseSoon,
    liveOffers.offers,
    liveOffers.source,
  ]);
  const totals = useMemo(() => shoppingTotals(rows), [rows]);
  const dayCosts = useMemo(
    () => dayBuyCosts(state.week, rows, planDays),
    [state.week, rows, planDays],
  );
  const health = useMemo(() => healthForDishes(dishes), [dishes]);
  const weekHealth = useMemo(
    () => weekHealthExplanation(dishes, health),
    [dishes, health],
  );
  const weekNutrition = useMemo(() => averageNutrition(dishes), [dishes]);
  const plannerDishCount = useMemo(
    () => plannerDishes(state.recipes).length,
    [state.recipes],
  );
  const matchingDishCount = useMemo(
    () => matchingPlannerDishes(state.recipes, recipeFilter).length,
    [state.recipes, recipeFilter],
  );
  const slotsNeeded = suggestionSlotsNeeded(state);
  const filterTooStrict =
    recipeFilterIsActive(recipeFilter) && matchingDishCount < slotsNeeded;
  const rankedForPlan = useMemo(
    () =>
      rankedDishes(
        state.freezers,
        state.storeIds,
        state.suggestionSeed,
        state.recipes,
        state.emptyFreezerFirst,
        state.pantry,
        recipeFilter,
        betaMode
          ? {
              fridgeUseSoon: state.fridgeUseSoon,
              dishRatings: state.dishRatings,
              recentlyEatenDishIds: state.recentlyEatenDishIds,
            }
          : undefined,
      ),
    [
      state.freezers,
      state.storeIds,
      state.suggestionSeed,
      state.recipes,
      state.emptyFreezerFirst,
      state.pantry,
      recipeFilter,
      betaMode,
      state.fridgeUseSoon,
      state.dishRatings,
      state.recentlyEatenDishIds,
    ],
  );
  const extraSuggestions = useMemo(
    () =>
      rankedForPlan.filter(
        (dish) => !dishes.some((selected) => selected.id === dish.id),
      ),
    [rankedForPlan, dishes],
  );
  const dropdownDishes = useMemo(
    () =>
      rankedDishes(
        state.freezers,
        state.storeIds,
        0,
        state.recipes,
        state.emptyFreezerFirst,
        state.pantry,
        undefined,
        betaMode
          ? {
              fridgeUseSoon: state.fridgeUseSoon,
              dishRatings: state.dishRatings,
              recentlyEatenDishIds: state.recentlyEatenDishIds,
              keepAvoidDishes: true,
            }
          : undefined,
      ),
    [
      state.freezers,
      state.storeIds,
      state.recipes,
      state.emptyFreezerFirst,
      state.pantry,
      betaMode,
      state.fridgeUseSoon,
      state.dishRatings,
      state.recentlyEatenDishIds,
    ],
  );
  const selectedStoreLabels = STORES.filter((store) =>
    state.storeIds.includes(store.id),
  ).map((store) => store.label);
  const recipeDishId = recipeDay ? state.week[recipeDay] : null;
  const recipeDish = recipeDishId ? dishesById.get(recipeDishId) ?? null : null;
  const recipeDayLabel =
    WEEKDAYS.find((day) => day.id === recipeDay)?.label ?? "";
  const buyRows = rows.filter(isShoppingRowActiveBuy);
  const recipeBuyRows = buyRows.filter(
    (row) => !row.weeklyStaple && !row.extraPurchase,
  );
  const omittedRecipeRows = rows.filter(
    (row) =>
      isShoppingRowOmitted(row) && !row.weeklyStaple && !row.extraPurchase,
  );
  const weeklyBuyRows = buyRows.filter((row) => row.weeklyStaple);
  const extraBuyRows = buyRows.filter((row) => row.extraPurchase);
  const onHandRows = rows.filter(isShoppingRowOnHand);
  const shoppingGroupBy: ShoppingGroupBy = betaMode
    ? state.shoppingGroupBy ?? "standard"
    : "standard";
  const groupedBuyList =
    shoppingGroupBy === "standard"
      ? []
      : groupShoppingRows(buyRows, shoppingGroupBy);
  const thawLines = useMemo(() => {
    if (!betaMode) return [];
    return thawReminderLines(
      plannedDays.map((day) => {
        const leftoverFrom = leftoverSourceDay(
          day.id,
          state.week,
          state.doublePortionDays,
          planDays,
        );
        if (leftoverFrom) return { dayId: day.id, labels: [] };
        const dishId = state.week[day.id];
        const dish = dishId ? dishesById.get(dishId) : null;
        const match = dish ? dishFreezerMatch(dish, state.freezers) : null;
        return { dayId: day.id, labels: thawFreezerLabels(match) };
      }),
    );
  }, [
    betaMode,
    plannedDays,
    state.week,
    state.doublePortionDays,
    state.freezers,
    planDays,
    dishesById,
  ]);

  function persist(next: MadplanState, syncUrl = true) {
    const recipeFilterToSave = draftFilterRef.current ?? next.recipeFilter;
    if (filterPersistTimer.current) {
      window.clearTimeout(filterPersistTimer.current);
      filterPersistTimer.current = null;
    }
    setFollowUrlWeek(false);
    saveMadplan({ ...next, recipeFilter: recipeFilterToSave });
    if (syncUrl) {
      syncRetterUrl(pathname, next.week);
    }
  }

  function refreshSuggestions(cycle: boolean) {
    const next = applySuggestions({ ...state, recipeFilter }, cycle);
    persist(next);
    if (!weekHasVisibleChange(state, next)) {
      showToast(
        cycle
          ? "Ingen andre retter matcher de nuværende filtre, så de ulåste dage er uændrede."
          : "Madplanen matcher allerede lager, butikker og filtre.",
      );
      return;
    }
    showToast(cycle ? "Nye forslag klar" : "Madplanen er genberegnet");
  }

  function showToast(message: string, undo: MadplanState | null = null) {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(message);
    setUndoState(undo);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      setUndoState(null);
      toastTimerRef.current = null;
    }, undo ? 7000 : 3200);
  }

  function toggleBusyDay(dayId: WeekdayId) {
    const busyDays = state.busyDays.includes(dayId)
      ? state.busyDays.filter((id) => id !== dayId)
      : [...state.busyDays, dayId];
    const next = { ...state, busyDays, recipeFilter };
    persist(next.autoRefresh ? applySuggestions(next, false) : next);
  }

  function toggleEaten(dayId: WeekdayId) {
    const leftoverFrom = betaMode
      ? leftoverSourceDay(
          dayId,
          state.week,
          state.doublePortionDays,
          planDays,
        )
      : null;
    if (!state.week[dayId] && !leftoverFrom) return;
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
    if (!isActivePlanDay(from, planDays) || !isActivePlanDay(to, planDays)) {
      return;
    }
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
    const next = { ...state, storeIds, recipeFilter };
    persist(next.autoRefresh ? applySuggestions(next, false) : next);
  }

  function updateFreezers(freezers: MadplanState["freezers"]) {
    const next = { ...state, freezers, recipeFilter };
    persist(next.autoRefresh ? applySuggestions(next, false) : next);
  }

  function updatePantry(pantry: MadplanState["pantry"]) {
    const next = { ...state, pantry, recipeFilter };
    persist(next.autoRefresh ? applySuggestions(next, false) : next);
  }

  function updateFridgeUseSoon(fridgeUseSoon: MadplanState["fridgeUseSoon"]) {
    const next = { ...state, fridgeUseSoon, recipeFilter };
    persist(next.autoRefresh ? applySuggestions(next, false) : next);
  }

  function setDishRating(dishId: string, rating: DishRating | null) {
    const dishRatings = { ...(state.dishRatings ?? {}) };
    if (!rating || dishRatings[dishId] === rating) delete dishRatings[dishId];
    else dishRatings[dishId] = rating;
    persist({ ...state, dishRatings, recipeFilter }, false);
  }

  function toggleWeeklyBudget() {
    const weeklyBudgetDkk =
      typeof state.weeklyBudgetDkk === "number" ? null : DEFAULT_WEEKLY_BUDGET_DKK;
    persist({ ...state, weeklyBudgetDkk, recipeFilter }, false);
    setBudgetMessage(null);
  }

  function updateWeeklyBudget(value: number) {
    persist(
      {
        ...state,
        weeklyBudgetDkk: asWeeklyBudgetDkk(value) ?? DEFAULT_WEEKLY_BUDGET_DKK,
        recipeFilter,
      },
      false,
    );
  }

  function adaptToBudget() {
    const result = adaptPlanToBudget({ ...state, recipeFilter });
    persist(result.state);
    setBudgetMessage(result.message);
    showToast(result.message);
  }

  function updateWeeklyStaples(weeklyStaples: WeeklyStaple[]) {
    persist({ ...state, weeklyStaples, recipeFilter }, false);
  }

  function updatePlanDays(nextDays: number) {
    persist(setPlanDays({ ...state, recipeFilter }, nextDays), false);
  }

  function updateHouseholdSize(nextSize: number) {
    persist(setHouseholdSize({ ...state, recipeFilter }, nextSize), false);
  }

  function updateExtraPurchases(extraPurchases: ExtraPurchase[]) {
    persist({ ...state, extraPurchases, recipeFilter }, false);
  }

  function toggleOmitShopping(row: ReturnType<typeof buildShoppingRows>[number]) {
    const current = state.omittedShoppingKeys ?? [];
    const omittedShoppingKeys = current.includes(row.id)
      ? current.filter((key) => key !== row.id)
      : [...current, row.id];
    persist({ ...state, omittedShoppingKeys, recipeFilter }, false);
  }

  function updateRecipeFilter(nextFilter: RecipeFilter) {
    draftFilterRef.current = nextFilter;
    setDraftFilter(nextFilter);
    if (filterPersistTimer.current) {
      window.clearTimeout(filterPersistTimer.current);
    }
    filterPersistTimer.current = window.setTimeout(() => {
      filterPersistTimer.current = null;
      saveMadplan({ ...stateRef.current, recipeFilter: nextFilter });
    }, 400);
  }

  function resetRecipeFilter() {
    updateRecipeFilter({ ...DEFAULT_RECIPE_FILTER, tags: [] });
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

  function toggleDoublePortion(dayId: WeekdayId) {
    const current = state.doublePortionDays ?? [];
    const doublePortionDays = current.includes(dayId)
      ? current.filter((id) => id !== dayId)
      : [...current, dayId];
    persist({ ...state, doublePortionDays, recipeFilter }, false);
  }

  function clearLeftovers(dayId: WeekdayId) {
    const source = leftoverSourceDay(
      dayId,
      state.week,
      state.doublePortionDays,
      planDays,
    );
    if (!source) return;
    persist(
      {
        ...state,
        doublePortionDays: (state.doublePortionDays ?? []).filter(
          (id) => id !== source,
        ),
        recipeFilter,
      },
      false,
    );
  }

  function updateDayServings(dayId: WeekdayId, servings: DayServings) {
    persist(
      {
        ...state,
        dayServings: { ...(state.dayServings ?? {}), [dayId]: servings },
        recipeFilter,
      },
      false,
    );
  }

  function updateShoppingGroupBy(next: ShoppingGroupBy) {
    persist({ ...state, shoppingGroupBy: next, recipeFilter }, false);
  }

  async function handleCopyList() {
    const ok = await copyText(
      shoppingListPlainText(rows, totals, shoppingGroupBy),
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
      shoppingListPlainText(rows, totals, shoppingGroupBy),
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
    <main className={mp.page}>
      <header
        className={`mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between ${
          simpelMode ? "sm:items-center" : ""
        }`}
      >
        <div className="min-w-0">
          {!simpelMode ? (
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1E7A56]">
              Familiens køkken
            </p>
          ) : null}
          <h1 className={`${simpelMode ? "" : "mt-1"} ${mp.title}`}>
            Ugens madplan
          </h1>
          {!simpelMode ? (
            <p className="mt-1 text-sm text-[#6B645A]">
              {weekInfo.headerLabel} · {householdServingsText(householdSize)}
            </p>
          ) : null}
        </div>
        <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:items-end">
          <div
            className={`flex w-full flex-col gap-2 ${
              simpelMode ? "sm:flex-row sm:items-center sm:justify-end" : ""
            }`}
          >
            {simpelMode ? (
              <MadplanNav
                recipeCount={state.recipes.length}
                className="mb-0 w-full sm:max-w-[17rem]"
              />
            ) : null}
            <ViewModeSwitcher value={viewMode} onChange={setViewMode} />
          </div>
          <SyncStatusBadge />
        </div>
      </header>

      {betaMode ? (
        <p className="mb-4 rounded-2xl border border-[#CDE8D8] bg-[#ECF7F1] px-3 py-2 text-xs leading-5 text-[#1E7A56]">
          Beta er slået til: dobbeltportioner, tø-op-huskeliste, sammenlagte
          ugevarer, indkøbsgrupper, kuverter pr. dag, Nemlig/BilkaToGo,
          brug-snart-køleskab, vurderinger, madlavningstilstand, ugebudget og
          deling af ugeplanen.
        </p>
      ) : null}

      {advancedMode ? (
        <MadplanNav recipeCount={state.recipes.length} />
      ) : null}

      <section
        aria-live="polite"
        className="sticky top-0 z-20 -mx-4 mb-4 border-y border-[#E8E3D9] bg-[#FAF8F3] px-4 py-2 sm:mx-0 sm:rounded-2xl sm:border"
      >
        {simpelMode ? (
          <p className="mb-2 text-center text-xs font-medium text-[#6B645A]">
            {weekInfo.headerLabel} · {planDays} dage ·{" "}
            {householdServingsText(householdSize)}
          </p>
        ) : null}
        <div
          className={`grid grid-cols-2 gap-2 text-center ${
            simpelMode ? "" : "sm:grid-cols-4"
          }`}
        >
          <div className="rounded-2xl bg-white px-1 py-2 shadow-[0_4px_14px_rgba(62,48,28,0.04)]">
            <div className="flex items-center justify-center gap-1">
              <button
                type="button"
                className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-xl border border-[#E8E3D9] bg-white text-base font-semibold text-[#2A2722] disabled:cursor-not-allowed disabled:opacity-40"
                onClick={() => updatePlanDays(planDays - 1)}
                disabled={planDays <= 1}
                aria-label="Færre planlagte dage"
              >
                −
              </button>
              <p className="min-w-6 text-lg font-semibold text-[#2A2722]">{planDays}</p>
              <button
                type="button"
                className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-xl border border-[#E8E3D9] bg-white text-base font-semibold text-[#2A2722] disabled:cursor-not-allowed disabled:opacity-40"
                onClick={() => updatePlanDays(planDays + 1)}
                disabled={planDays >= 7}
                aria-label="Flere planlagte dage"
              >
                +
              </button>
            </div>
            <p className="text-[11px] font-medium text-[#6B645A]">Valgte dage</p>
          </div>
          <div className="rounded-2xl bg-white px-1 py-2 shadow-[0_4px_14px_rgba(62,48,28,0.04)]">
            <div className="flex items-center justify-center gap-1">
              <button
                type="button"
                className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-xl border border-[#E8E3D9] bg-white text-base font-semibold text-[#2A2722] disabled:cursor-not-allowed disabled:opacity-40"
                onClick={() => updateHouseholdSize(householdSize - 1)}
                disabled={householdSize <= MIN_HOUSEHOLD_SIZE}
                aria-label="Færre personer i husstanden"
              >
                −
              </button>
              <p
                className="min-w-6 text-lg font-semibold text-[#2A2722]"
                aria-live="polite"
              >
                {householdSize}
              </p>
              <button
                type="button"
                className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-xl border border-[#E8E3D9] bg-white text-base font-semibold text-[#2A2722] disabled:cursor-not-allowed disabled:opacity-40"
                onClick={() => updateHouseholdSize(householdSize + 1)}
                disabled={householdSize >= MAX_HOUSEHOLD_SIZE}
                aria-label="Flere personer i husstanden"
              >
                +
              </button>
            </div>
            <p className="text-[11px] font-medium text-[#6B645A]">
              {householdSize === 1 ? "1 person" : "Personer"}
            </p>
          </div>
          {!simpelMode ? (
            <div className="rounded-2xl bg-white px-2 py-2 shadow-[0_4px_14px_rgba(62,48,28,0.04)]">
              <p className="text-lg font-semibold text-[#D96B38]">
                {formatCaKr(totals.buyTotal)}
              </p>
              <p className="text-[11px] font-medium text-[#6B645A]">Est. indkøb</p>
            </div>
          ) : null}
          {!simpelMode ? (
            <div className="rounded-2xl bg-[#ECF7F1] px-1 py-2">
              <div className="flex items-center justify-center">
                <p className="whitespace-nowrap text-base font-semibold text-[#1E7A56] sm:text-lg">
                  {health.score}/10 · {health.grade}
                </p>
                <button
                  type="button"
                  aria-expanded={weekHealthOpen}
                  aria-controls="week-health-info"
                  onClick={() => setWeekHealthOpen((current) => !current)}
                  className="inline-flex min-h-11 min-w-9 items-center justify-center rounded-full text-sm font-semibold text-[#1E7A56]"
                  aria-label={
                    weekHealthOpen
                      ? "Skjul forklaring: Ugens sundhed"
                      : "Vis forklaring: Ugens sundhed"
                  }
                >
                  ⓘ
                </button>
              </div>
              <p className="text-[11px] font-medium text-[#1E7A56]">Ugens sundhed</p>
            </div>
          ) : null}
        </div>
        {advancedMode && weekHealthOpen ? (
          <div
            id="week-health-info"
            className="mt-3 rounded-2xl border border-[#CDE8D8] bg-[#ECF7F1] px-3 py-2 text-left text-sm text-[#163d2c]"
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

      {advancedMode ? (
      <div className="mb-5 grid gap-2">
        <section className={`${mp.card} px-3 py-2`}>
          <button
            type="button"
            aria-expanded={storesOpen}
            onClick={() => setStoresOpen((current) => !current)}
            className="flex min-h-11 w-full items-center justify-between gap-3 text-left"
          >
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-[#2A2722]">Butikker</span>
              <span className="block truncate text-xs text-[#6B645A]">
                {selectedStoreLabels.length > 0
                  ? selectedStoreLabels.join(", ")
                  : "Ingen valgt"}
              </span>
            </span>
            <span className="shrink-0 rounded-full bg-[#ECF7F1] px-3 py-1 text-xs font-semibold text-[#1E7A56]">
              {storesOpen ? "Luk" : "Ændr"}
            </span>
          </button>
          {storesOpen ? (
            <div className="mt-2 grid gap-2 pb-2">
              {STORES.map((store) => {
                const active = state.storeIds.includes(store.id);
                const flyer = STORE_FLYERS[store.id];
                return (
                  <div
                    key={store.id}
                    className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E8E3D9] bg-[#FAF8F3] px-2 py-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => toggleStore(store.id)}
                      className={`${mp.pill} ${
                        active ? mp.pillActive : mp.pillIdle
                      }`}
                    >
                      {store.label}
                    </button>
                    <span className="min-w-0 flex-1 text-[11px] leading-4 text-[#6B645A] sm:text-xs sm:leading-5">
                      {flyerValidityLabel(
                        flyer.releaseWeekday,
                        new Date(),
                        liveOffers.catalogs.find(
                          (catalog) => catalog.storeId === store.id,
                        )?.validTo,
                      )}
                    </span>
                    <a
                      href={flyer.flyerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(event) => event.stopPropagation()}
                      onPointerDown={(event) => event.stopPropagation()}
                      className="ml-auto inline-flex min-h-11 shrink-0 items-center rounded-full px-2.5 text-xs font-semibold text-[#1E7A56] hover:bg-[#ECF7F1]"
                    >
                      Tilbudsavis ↗
                    </a>
                  </div>
                );
              })}
            </div>
          ) : null}
        </section>

        <section className={`${mp.card} px-3 py-2`}>
          <button
            type="button"
            aria-expanded={busyOpen}
            onClick={() => setBusyOpen((current) => !current)}
            className="flex min-h-11 w-full items-center justify-between gap-3 text-left"
          >
            <span>
              <span className="block text-sm font-semibold text-[#2A2722]">Travle dage</span>
              <span className="block text-xs text-[#6B645A]">
                {state.busyDays.length > 0
                  ? state.busyDays
                      .map((dayId) => WEEKDAYS.find((day) => day.id === dayId)?.label)
                      .join(", ")
                  : "Hurtig ret på travle dage"}
              </span>
            </span>
            <span className="shrink-0 rounded-full bg-[#FFF1EA] px-3 py-1 text-xs font-semibold text-[#D96B38]">
              {busyOpen ? "Luk" : "Vælg"}
            </span>
          </button>
          {busyOpen ? (
            <div className="pb-2">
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
                      className={`${mp.pill} ${
                        active
                          ? "bg-[#D96B38] text-white"
                          : mp.pillIdle
                      }`}
                      title={note ?? undefined}
                    >
                      {day.label.slice(0, 3)}
                    </button>
                  );
                })}
              </div>
              {state.busyDays.length > 0 ? (
                <p className="mt-2 text-xs text-[#6B645A]">
                  {state.busyDays
                    .map((dayId) => {
                      const label = WEEKDAYS.find((day) => day.id === dayId)?.label;
                      const note = busyNoteForDay(dayId);
                      return note ? `${label}: ${note}` : label;
                    })
                    .join(" · ")}
                </p>
              ) : null}
            </div>
          ) : null}
        </section>

        <RecipeFilterBar
          filter={recipeFilter}
          matchCount={matchingDishCount}
          totalCount={plannerDishCount}
          onChange={updateRecipeFilter}
        />
      </div>
      ) : null}

      <section className="scroll-mt-36">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className={mp.heading}>Ugens madplan</h2>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm leading-6 text-[#6B645A]">
              <span className="inline-flex rounded-full bg-[#ECF7F1] px-2.5 py-1 text-xs font-semibold text-[#1E7A56]">
                Uge {weekInfo.weekNumber}
              </span>
              <span>{weekInfo.rangeLabel}</span>
            </p>
            {!simpelMode ? (
              <p className="mt-1 text-sm leading-6 text-[#6B645A]">
                {state.emptyFreezerFirst
                  ? "Tøm fryseren først: forslagene prioriterer retter fra Fryser 1 og 2."
                  : "Tryk på en ret for opskriften. Flyt med pilene."}
              </p>
            ) : (
              <p className="mt-1 text-sm leading-6 text-[#6B645A]">
                Tryk på en ret for at se opskriften.
              </p>
            )}
            {formatOffersUpdatedLabel(liveOffers.updatedAt) ? (
              <p className="mt-1 text-xs font-medium text-[#1E7A56]">
                {formatOffersUpdatedLabel(liveOffers.updatedAt)}
              </p>
            ) : null}
          </div>
          <div
            className={
              simpelMode
                ? "w-full sm:w-auto"
                : "grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap"
            }
          >
            {betaMode ? (
              <ShareWeekMenu
                weekNumber={weekInfo.weekNumber}
                days={weekShareDays(
                  state.week,
                  plannedDays,
                  dishesById,
                  weekInfo,
                  Object.fromEntries(
                    plannedDays.flatMap((day) => {
                      const leftoverFrom = leftoverSourceDay(
                        day.id,
                        state.week,
                        state.doublePortionDays,
                        planDays,
                      );
                      const leftoverDishId = leftoverFrom
                        ? state.week[leftoverFrom]
                        : null;
                      const leftoverDish = leftoverDishId
                        ? dishesById.get(leftoverDishId)
                        : null;
                      return leftoverFrom && leftoverDish
                        ? [[day.id, leftoverTitle(leftoverFrom, leftoverDish.title)]]
                        : [];
                    }),
                  ),
                )}
                onCopied={() => showToast("Ugeoversigten er kopieret.")}
              />
            ) : null}
            {advancedMode ? (
              <button
                type="button"
                aria-pressed={state.emptyFreezerFirst}
                onClick={() => {
                  const next = {
                    ...state,
                    emptyFreezerFirst: !state.emptyFreezerFirst,
                    recipeFilter,
                  };
                  persist(applySuggestions(next, false));
                  showToast(
                    next.emptyFreezerFirst
                      ? "Tøm fryseren først er slået til. Madplanen er opdateret."
                      : "Normal rangering er slået til igen.",
                  );
                }}
                className={`col-span-2 min-h-11 rounded-xl px-3 py-2 text-sm font-semibold sm:col-span-1 ${
                  state.emptyFreezerFirst
                    ? "bg-[#1E6B87] text-white"
                    : "bg-[#EBF6FA] text-[#1E6B87]"
                }`}
              >
                Tøm fryseren først
              </button>
            ) : null}
            {advancedMode ? (
              <button
                type="button"
                onClick={() => refreshSuggestions(false)}
                title="Vælger de bedste retter ud fra nuværende fryser, tørlager, butikker og filtre. Dage med Behold, Spist eller rester bliver stående."
                className={`${mp.btnPrimary} whitespace-normal px-2 text-center leading-tight sm:whitespace-nowrap sm:px-4`}
              >
                Genberegn ud fra lager
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => refreshSuggestions(true)}
              title={
                simpelMode
                  ? "Forslår nye retter til ugen."
                  : "Skifter de ulåste dage til nye retforslag. Dage med Behold, Spist eller rester bliver stående."
              }
              className={`${
                simpelMode ? `${mp.btnPrimary} w-full` : mp.btnSecondary
              } whitespace-normal px-2 text-center leading-tight sm:whitespace-nowrap sm:px-4`}
            >
              Nye forslag
            </button>
          </div>
        </div>

        {advancedMode ? (
        <label className="mb-4 flex min-h-11 items-center gap-2 text-sm text-[#5C564C]">
          <input
            type="checkbox"
            className="h-5 w-5 accent-[#1E7A56]"
            checked={state.autoRefresh}
            onChange={(event) =>
              persist({ ...state, autoRefresh: event.target.checked }, false)
            }
          />
          Opdater forslag automatisk, når fryser, tørlager eller butikker ændres
        </label>
        ) : null}

        {advancedMode && filterTooStrict ? (
          <div className="mb-4 rounded-2xl border border-[#F0D8CC] bg-[#FFF1EA] px-3 py-3 text-sm text-[#8A3E1C]">
            <p>
              Filteret matcher kun {matchingDishCount}{" "}
              {matchingDishCount === 1 ? "ret" : "retter"}, men der skal bruges{" "}
              {slotsNeeded} til de dage, der ikke er låst. Løsn filteret, eller
              nulstil det, så forslagene kan fylde ugen.
            </p>
            <button
              type="button"
              onClick={resetRecipeFilter}
              className={`${mp.btnSecondary} mt-2`}
            >
              Nulstil filtre
            </button>
          </div>
        ) : null}

        <div className="grid items-start gap-3 md:grid-cols-2">
          {WEEKDAYS.map((day) => {
            const active = isActivePlanDay(day.id, planDays);
            const dishId = active ? state.week[day.id] : null;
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
            const leftoverFrom = betaMode
              ? leftoverSourceDay(
                  day.id,
                  state.week,
                  state.doublePortionDays,
                  planDays,
                )
              : null;
            const leftoverDishId = leftoverFrom ? state.week[leftoverFrom] : null;
            const leftoverDish = leftoverDishId
              ? dishesById.get(leftoverDishId) ?? null
              : null;
            const isLeftover = Boolean(leftoverFrom && leftoverDish);
            const thawLabels = betaMode && !isLeftover
              ? thawFreezerLabels(freezerMatch)
              : [];
            const thawText = thawBadgeText(thawLabels);
            const showDouble =
              betaMode &&
              canCookDouble(
                day.id,
                state.week,
                state.doublePortionDays,
                planDays,
              );
            const doubleOn = (state.doublePortionDays ?? []).includes(day.id);
            const dayServings = servingsForDay(
              state.dayServings,
              day.id,
              householdSize,
            );
            const isDropTarget = dropDay === day.id && dragDay !== day.id;
            if (!active) {
              return (
                <article
                  key={day.id}
                  className="rounded-2xl border border-dashed border-[#E8E3D9] bg-[#FAF8F3] px-4 py-3"
                >
                  <div className="flex items-center gap-2">
                    <span className="inline-flex rounded-full bg-[#F3EFE6] px-2.5 py-1 text-[11px] font-semibold text-[#8A8175]">
                      {day.label} {weekInfo.dateByDay[day.id]}
                    </span>
                    <h3 className="text-sm font-semibold text-[#8A8175]">
                      Fri / spiser ude
                    </h3>
                  </div>
                </article>
              );
            }
            return (
              <article
                key={day.id}
                draggable={
                  advancedMode && desktopDrag && Boolean(dish) && !isLeftover
                }
                className={`overflow-hidden rounded-2xl border shadow-[0_8px_24px_rgba(62,48,28,0.05)] ${
                  isDropTarget
                    ? "border-[#1E7A56] bg-white ring-2 ring-[#CDE8D8]"
                    : eaten
                      ? "border-[#CDE8D8] bg-[#F4FBF7]"
                      : "border-[#E8E3D9] bg-white"
                } ${dish ? "cursor-pointer" : ""} ${
                  dragDay === day.id ? "opacity-60" : ""
                } ${advancedMode && desktopDrag && dish ? "md:cursor-grab" : ""}`}
                onClick={() => {
                  if (isLeftover && leftoverFrom) {
                    openRecipe(leftoverFrom);
                    return;
                  }
                  openRecipe(day.id);
                }}
                onDragStart={(event) => {
                  const target = event.target as HTMLElement;
                  if (
                    !advancedMode ||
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
                  if (
                    !advancedMode ||
                    !desktopDrag ||
                    !dragDay ||
                    dragDay === day.id
                  ) {
                    return;
                  }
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
                <div className="p-4 pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      className="min-h-11 min-w-0 flex-1 text-left"
                      onClick={(event) => {
                        event.stopPropagation();
                        if (isLeftover && leftoverFrom) {
                          openRecipe(leftoverFrom);
                          return;
                        }
                        openRecipe(day.id);
                      }}
                      disabled={!dish && !isLeftover}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex rounded-full bg-[#ECF7F1] px-2.5 py-1 text-[11px] font-semibold text-[#1E7A56]">
                          {day.label} {weekInfo.dateByDay[day.id]}
                        </span>
                        {advancedMode && busy ? (
                          <span className="rounded-full bg-[#FFF1EA] px-2 py-1 text-[11px] font-medium text-[#D96B38]">
                            Travl dag
                          </span>
                        ) : null}
                        {advancedMode && eaten ? (
                          <span className="rounded-full bg-[#ECF7F1] px-2 py-1 text-[11px] font-medium text-[#1E7A56]">
                            Spist
                          </span>
                        ) : null}
                      </div>
                      {isLeftover && leftoverFrom && leftoverDish ? (
                        <h3 className="mt-2 text-base font-semibold leading-6 text-[#2A2722]">
                          {leftoverTitle(leftoverFrom, leftoverDish.title)}
                        </h3>
                      ) : dish ? (
                        <h3 className="mt-2 text-base font-semibold leading-6 text-[#2A2722]">
                          {dish.title}
                        </h3>
                      ) : (
                        <h3 className="mt-2 text-base font-semibold text-[#8A8175]">
                          Ingen ret valgt
                        </h3>
                      )}
                    </button>
                    <label
                      className="flex min-h-11 shrink-0 items-center gap-2 text-sm text-[#5C564C]"
                      onClick={(event) => event.stopPropagation()}
                      title="Behold retten, når forslag opdateres"
                    >
                      <input
                        type="checkbox"
                        className="h-5 w-5 accent-[#1E7A56]"
                        checked={locked}
                        onChange={() => toggleLock(day.id)}
                      />
                      Behold
                    </label>
                  </div>

                  {isLeftover ? (
                    <div className="mt-2">
                      <div className="flex w-full flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#6B645A]">
                        <span>0 min.</span>
                        <span className="rounded-full bg-[#F3EFE6] px-2 py-0.5 font-medium text-[#6B645A]">
                          Rester
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-[#6B645A]">Ca. {formatKr(0)}</p>
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          clearLeftovers(day.id);
                        }}
                        className="mt-3 inline-flex min-h-11 items-center rounded-xl border border-[#E8E3D9] bg-white px-3 text-sm font-semibold text-[#5C564C]"
                      >
                        Fjern rester
                      </button>
                    </div>
                  ) : dish ? (
                    <div className="mt-2">
                      <div className="flex w-full flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#6B645A]">
                        {typeof dish.prepMinutes === "number" ? (
                          <span>{dish.prepMinutes} min.</span>
                        ) : null}
                        {advancedMode && freezerMatch ? (
                          <span
                            className={`rounded-full px-2 py-0.5 font-medium ${
                              freezerMatch.matchedCount > 0
                                ? "bg-[#EBF6FA] text-[#1E6B87]"
                                : "bg-[#F3EFE6] text-[#6B645A]"
                            }`}
                          >
                            {freezerUsageLabel(freezerMatch.matchedCount)}
                          </span>
                        ) : null}
                        {advancedMode && matchingOffers.length > 0 ? (
                          <span className="rounded-full bg-[#FFF1EA] px-2 py-0.5 font-medium text-[#D96B38]">
                            Tilbud
                          </span>
                        ) : null}
                        {advancedMode && dish && isQuickDish(dish) ? (
                          <span className="rounded-full bg-[#FDF5E6] px-2 py-0.5 font-medium text-[#9A5B13]">
                            Hurtig ret
                          </span>
                        ) : null}
                        {betaMode && dish && state.dishRatings?.[dish.id] === "hit" ? (
                          <span className="rounded-full bg-[#ECF7F1] px-2 py-0.5 font-medium text-[#1E7A56]">
                            Børnefavorit
                          </span>
                        ) : null}
                        {betaMode && dish
                          ? (() => {
                              const fridgeText = fridgeBadgeText(
                                dishFridgeMatches(dish, state.fridgeUseSoon ?? []),
                              );
                              return fridgeText ? (
                                <span className="rounded-full bg-[#ECF7F1] px-2 py-0.5 font-medium text-[#1E7A56]">
                                  {fridgeText}
                                </span>
                              ) : null;
                            })()
                          : null}
                        {advancedMode && dish ? (
                          <DishHealthBadge dish={dish} />
                        ) : null}
                        {advancedMode ? (
                          <span className="ml-auto text-[#1E7A56]">
                            Se opskrift ›
                          </span>
                        ) : null}
                      </div>
                      {thawText ? (
                        <p className="mt-2 inline-flex rounded-full bg-[#EBF6FA] px-2.5 py-1 text-xs font-semibold text-[#1E6B87]">
                          {thawText}
                        </p>
                      ) : null}
                      {betaMode ? (
                        <div
                          className="mt-3 flex flex-wrap items-center gap-2"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <div className="inline-flex rounded-full border border-[#E8E3D9] bg-[#FAF8F3] p-0.5">
                            {DAY_SERVINGS_OPTIONS.map((servings) => (
                              <button
                                key={servings}
                                type="button"
                                aria-pressed={dayServings === servings}
                                onClick={() => updateDayServings(day.id, servings)}
                                className={`min-h-9 rounded-full px-2.5 text-xs font-semibold ${
                                  dayServings === servings
                                    ? "bg-[#1E7A56] text-white"
                                    : "text-[#5C564C]"
                                }`}
                              >
                                {servings}
                              </button>
                            ))}
                            <span className="self-center px-2 text-[11px] font-medium text-[#6B645A]">
                              pers.
                            </span>
                          </div>
                          {showDouble ? (
                            <button
                              type="button"
                              aria-pressed={doubleOn}
                              onClick={() => toggleDoublePortion(day.id)}
                              className={`min-h-11 rounded-xl px-3 text-xs font-semibold ${
                                doubleOn
                                  ? "bg-[#D96B38] text-white"
                                  : "border border-[#E8E3D9] bg-white text-[#5C564C]"
                              }`}
                            >
                              Lav dobbelt (rester i morgen)
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                      <p className="mt-2 text-xs text-[#6B645A]">
                        Ca. {formatKr(dayCosts[day.id] ?? 0)}
                        {advancedMode && reason ? ` · ${reason}` : ""}
                        {advancedMode && matchingOffers.length > 0
                          ? ` · ${matchingOffers
                              .map(
                                (id) =>
                                  STORES.find((store) => store.id === id)?.label,
                              )
                              .join(", ")}`
                          : ""}
                        {advancedMode && dish.freezerKeys.length > 0
                          ? ` · ${dish.freezerKeys.map(freezerKeyLabel).join(", ")}`
                          : ""}
                      </p>
                      {advancedMode && desktopDrag ? (
                        <p className="mt-1 hidden text-xs text-[#A39A8C] md:block">
                          Træk kortet for at flytte retten
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  {advancedMode && !isLeftover ? (
                    <DayDishSelect
                      dayId={day.id}
                      value={dishId ?? ""}
                      dishes={dropdownDishes}
                      onChange={setDayDish}
                    />
                  ) : null}
                </div>

                {advancedMode ? (
                <div
                  className="flex flex-wrap items-center gap-2 border-t border-[#E8E3D9] bg-[#FAF8F3] px-3 py-2"
                  onClick={(event) => event.stopPropagation()}
                >
                  {dish || isLeftover ? (
                    <button
                      type="button"
                      aria-pressed={eaten}
                      onClick={(event) => {
                        event.stopPropagation();
                        toggleEaten(day.id);
                      }}
                      className={`min-h-11 shrink-0 rounded-xl px-3 py-2 text-sm font-semibold ${
                        eaten
                          ? "border border-[#1E7A56] bg-[#ECF7F1] text-[#1E7A56]"
                          : "bg-[#1E7A56] text-white hover:bg-[#166547]"
                      }`}
                    >
                      {eaten ? "Spist ✓" : "Markér spist"}
                    </button>
                  ) : null}
                  {dish || isLeftover ? null : (
                    <span className="min-h-11 shrink-0 px-1 text-xs text-[#8A8175]">
                      Vælg en ret
                    </span>
                  )}
                  <DayMoveControls
                    dayId={day.id}
                    dayLabel={day.label}
                    days={plannedDays}
                    onMove={(to) => moveDish(day.id, to)}
                  />
                </div>
                ) : null}
                {betaMode && eaten && (dish || leftoverDish) ? (
                  <div
                    className="flex flex-wrap gap-2 border-t border-[#E8E3D9] bg-[#FAF8F3] px-3 py-2"
                    onClick={(event) => event.stopPropagation()}
                  >
                    {(
                      [
                        ["hit", "Hit hos børnene"],
                        ["ok", "Ok"],
                        ["avoid", "Ikke igen"],
                      ] as const
                    ).map(([id, label]) => {
                      const ratedId = (leftoverDish ?? dish)?.id;
                      const active = ratedId
                        ? state.dishRatings?.[ratedId] === id
                        : false;
                      return (
                        <button
                          key={id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            if (ratedId) setDishRating(ratedId, id);
                          }}
                          className={`min-h-11 rounded-xl px-3 text-xs font-semibold ${
                            active
                              ? id === "avoid"
                                ? "bg-[#D96B38] text-white"
                                : "bg-[#1E7A56] text-white"
                              : "border border-[#E8E3D9] bg-white text-[#5C564C]"
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>

        {advancedMode && extraSuggestions.length > 0 ? (
          <p className="mt-3 text-sm text-[#8A8175]">
            Flere idéer i puljen:{" "}
            {extraSuggestions
              .slice(0, 5)
              .map((dish) => dish.title)
              .join(" · ")}
          </p>
        ) : null}

        {betaMode && thawLines.length > 0 ? (
          <div className="mt-4 overflow-hidden rounded-2xl border border-[#C9E4EF] bg-[#EBF6FA]">
            <button
              type="button"
              aria-expanded={thawOpen}
              onClick={() => setThawOpen((current) => !current)}
              className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-left"
            >
              <span>
                <span className="block text-sm font-semibold text-[#1E6B87]">
                  Tø-op-huskeliste
                </span>
                <span className="block text-xs text-[#3D6F82]">
                  {thawLines.length} frostvare
                  {thawLines.length === 1 ? "" : "r"} skal tages op aftenen før
                </span>
              </span>
              <span className="text-sm font-medium text-[#1E6B87]">
                {thawOpen ? "Skjul" : "Vis"}
              </span>
            </button>
            {thawOpen ? (
              <p className="border-t border-[#C9E4EF] px-4 py-3 text-sm leading-6 text-[#1E6B87]">
                {thawLines.join(" · ")}
              </p>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="mt-8 scroll-mt-36">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className={mp.heading}>Indkøbsliste</h2>
            <p className="mt-1 text-sm leading-6 text-[#6B645A]">
              {totals.buyCount} varer at købe. Varer fra fryseren og tørlageret
              er samlet for sig, så I kun køber det, der mangler.
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <button
              type="button"
              onClick={handleKeep}
              className={`${mp.btnWarm} w-full sm:w-auto`}
            >
              {copied === "keep" ? "Listen er kopieret" : "Send til Google Keep"}
            </button>
            {betaMode ? (
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className={`${mp.btnSecondary} w-full sm:w-auto`}
              >
                Handl hos Nemlig / BilkaToGo
              </button>
            ) : null}
          </div>
        </div>

        <div
          className={`mt-3 grid items-start gap-3 ${
            simpelMode ? "" : "sm:grid-cols-2"
          }`}
        >
          <div className={mp.cardPad}>
            <p className="text-sm text-[#6B645A]">Ca. indkøb</p>
            <p className="mt-1 text-xl font-semibold text-[#D96B38]">
              {formatCaKr(totals.buyTotal)}
            </p>
            {!simpelMode ? (
              <>
                <p className="mt-1 text-sm leading-6 text-[#6B645A]">
                  {formatBuyBreakdown(totals)}
                </p>
                <p className="mt-1 text-sm leading-6 text-[#6B645A]">
                  heraf {formatKr(totals.offerTotal)} på tilbud ·{" "}
                  {formatCaKr(totals.estimateTotal)} estimeret
                </p>
                <p className="mt-1 text-sm leading-6 text-[#6B645A]">
                  {formatKr(totals.saved)} sparet via fryser og tørlager (
                  {totals.freezerCount} frostvarer, {totals.pantryCount}{" "}
                  tørlagervarer
                  {betaMode && (totals.fridgeCount ?? 0) > 0
                    ? `, ${totals.fridgeCount} køleskabsvarer`
                    : ""}
                  ).
                </p>
              </>
            ) : (
              <p className="mt-1 text-sm leading-6 text-[#6B645A]">
                {totals.buyCount} varer at købe
              </p>
            )}
          </div>
          {advancedMode ? (
            <div className={`${mp.cardPad} bg-[#ECF7F1]`}>
              <div className="flex flex-wrap items-center gap-1">
                <p className="text-sm text-[#1E7A56]">Sundhed</p>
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
              <p className="mt-1 text-xl font-semibold text-[#1E7A56]">
                {health.score}/10 · {health.grade}
              </p>
              <p className="mt-1 text-sm leading-6 text-[#3F6B56]">
                {health.summary}
              </p>
            </div>
          ) : null}
        </div>

        {betaMode ? (
          <WeekBudget
            buyTotal={totals.buyTotal}
            budget={
              typeof state.weeklyBudgetDkk === "number"
                ? state.weeklyBudgetDkk
                : null
            }
            adaptMessage={budgetMessage}
            onToggle={toggleWeeklyBudget}
            onChange={updateWeeklyBudget}
            onAdapt={adaptToBudget}
          />
        ) : null}

        {betaMode ? (
          <div className="mt-3 grid grid-cols-3 gap-1 rounded-full border border-[#E8E3D9] bg-white p-1">
            {(
              [
                ["standard", "Standard"],
                ["category", "Varekategori"],
                ["store", "Butik"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={shoppingGroupBy === id}
                onClick={() => updateShoppingGroupBy(id)}
                className={`min-h-11 rounded-full px-2 text-xs font-semibold sm:text-sm ${
                  shoppingGroupBy === id
                    ? "bg-[#1E7A56] text-white"
                    : "text-[#5C564C]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        ) : advancedMode ? (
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
                className={`min-h-11 rounded-full px-4 py-2 text-sm font-medium ${
                  listView === id
                    ? "bg-[#1E7A56] text-white"
                    : "border border-[#E8E3D9] bg-white text-[#2A2722]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}

        <div className="mt-4">
          <h3 className="mb-2 text-sm font-semibold text-[#2A2722]">Skal købes</h3>
          {betaMode && shoppingGroupBy !== "standard" ? (
            <div className="space-y-3">
              {groupedBuyList.map(([group, groupRows]) => (
                <div
                  key={group}
                  className="overflow-hidden rounded-2xl border border-[#E8E3D9] bg-white"
                >
                  <p className="border-b border-[#E8E3D9] bg-[#FAF8F3] px-4 py-2 text-sm font-semibold text-[#2A2722]">
                    {group}
                  </p>
                  <ul className="divide-y divide-[#E8E3D9]">
                    {groupRows.map((row) => (
                      <ShoppingListItem
                        key={row.id}
                        row={row}
                        onToggleOmit={toggleOmitShopping}
                      />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#8A8175]">
            Skal købes til retter
          </p>
          {recipeBuyRows.length === 0 && omittedRecipeRows.length === 0 ? (
            <p className="rounded-2xl border border-[#E8E3D9] bg-white px-4 py-3 text-sm text-[#8A8175]">
              Ingen varer fra retterne at købe.
            </p>
          ) : listView === "store" ? (
            <div className="space-y-3">
              {groupedBuyRows(rows).map(([store, storeRows]) => (
                <div
                  key={store}
                  className="overflow-hidden rounded-2xl border border-[#E8E3D9] bg-white"
                >
                  <p className="border-b border-[#F0D8CC] bg-[#FFF1EA] px-4 py-2 text-sm font-semibold text-[#D96B38]">
                    {store}
                  </p>
                  <ul className="divide-y divide-[#E8E3D9]">
                    {storeRows.map((row) => (
                      <ShoppingListItem
                        key={row.id}
                        row={row}
                        onToggleOmit={toggleOmitShopping}
                      />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <ul className="divide-y divide-[#E8E3D9] overflow-hidden rounded-2xl border border-[#E8E3D9] bg-white">
              {recipeBuyRows.map((row) => (
                <ShoppingListItem
                  key={row.id}
                  row={row}
                  onToggleOmit={toggleOmitShopping}
                />
              ))}
            </ul>
          )}
            </>
          )}
          {omittedRecipeRows.length > 0 ? (
            <ul className="mt-3 divide-y divide-[#E8E3D9] overflow-hidden rounded-2xl border border-[#E8E3D9] bg-white">
              {omittedRecipeRows.map((row) => (
                <ShoppingListItem
                  key={row.id}
                  row={row}
                  onToggleOmit={toggleOmitShopping}
                />
              ))}
            </ul>
          ) : null}
          <WeeklyStaplesBoard
            staples={state.weeklyStaples}
            pricedRows={weeklyBuyRows}
            onChange={updateWeeklyStaples}
          />
          <ExtraPurchasesBoard
            items={state.extraPurchases}
            pricedRows={extraBuyRows}
            onChange={updateExtraPurchases}
          />
          <div className={`${mp.cardPad} mt-3 bg-[#FFF1EA]`}>
            <p className="text-sm text-[#8A3E1C]">I alt for Skal købes</p>
            <p className="mt-1 text-2xl font-semibold text-[#D96B38]">
              {formatCaKr(totals.buyTotal)}
            </p>
            <p className="mt-1 text-sm leading-6 text-[#8A3E1C]">
              {formatBuyBreakdown(totals)}
            </p>
            <p className="mt-1 text-sm leading-6 text-[#8A3E1C]">
              heraf {formatKr(totals.offerTotal)} på tilbud ·{" "}
              {formatCaKr(totals.estimateTotal)} estimeret
            </p>
          </div>
        </div>

        {advancedMode && onHandRows.length > 0 ? (
          <div className="mt-4 overflow-hidden rounded-2xl border border-[#E8E3D9] bg-white">
            <button
              type="button"
              aria-expanded={onHandOpen}
              onClick={() => setOnHandOpen((current) => !current)}
              className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-left"
            >
              <span>
                <span className="block text-sm font-semibold text-[#2A2722]">
                  {betaMode
                    ? "Har allerede (fryser, tørlager & køleskab)"
                    : "Har allerede (fryser & tørlager)"}
                </span>
                <span className="block text-xs text-[#6B645A]">
                  {onHandRows.length} varer I ikke behøver at købe
                </span>
              </span>
              <span className="text-sm font-medium text-[#1E7A56]">
                {onHandOpen ? "Skjul" : "Vis"}
              </span>
            </button>
            {onHandOpen ? (
              <ul className="divide-y divide-[#E8E3D9] border-t border-[#E8E3D9]">
                {onHandRows.map((row) => (
                  <ShoppingListItem key={row.id} row={row} />
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        {advancedMode ? (
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopyList}
              className={mp.btnSecondary}
            >
              {copied === "list" ? "Listen er kopieret" : "Kopiér indkøbsliste"}
            </button>
            <button
              type="button"
              onClick={handleCopyLink}
              className={mp.btnSecondary}
            >
              {copied === "link" ? "Linket er kopieret" : "Kopiér link med valg"}
            </button>
          </div>
        ) : simpelMode ? (
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopyList}
              className={mp.btnSecondary}
            >
              {copied === "list" ? "Listen er kopieret" : "Kopiér til Google Keep"}
            </button>
            <a
              href="https://keep.google.com/"
              target="_blank"
              rel="noopener noreferrer"
              className={`${mp.btnSecondary} inline-flex min-h-11 items-center`}
            >
              Åbn Google Keep
            </a>
          </div>
        ) : null}
      </section>

      {betaMode ? (
        <FridgeBoard
          items={state.fridgeUseSoon ?? []}
          onChange={updateFridgeUseSoon}
        />
      ) : null}
      {advancedMode ? (
        <FreezerBoard freezers={state.freezers} onChange={updateFreezers} />
      ) : null}
      {advancedMode ? (
        <PantryBoard pantry={state.pantry} onChange={updatePantry} />
      ) : null}

      {advancedMode ? (
        <div className="mt-6 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => downloadJson(state)}
            className={mp.btnSecondary}
          >
            Eksportér backup
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className={mp.btnSecondary}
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
            className={mp.btnSecondary}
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
      ) : null}

      <VerifiedOffersBoard
        storeIds={state.storeIds}
        offers={liveOffers.offers}
        offersValid={liveOffers.offersValid}
        updatedAt={liveOffers.updatedAt}
        compact={simpelMode}
      />

      {recipeDish ? (
        <RecipeSheet
          dish={recipeDish}
          dayLabel={recipeDayLabel}
          freezers={state.freezers}
          pantry={state.pantry}
          onClose={() => setRecipeDay(null)}
          servingsLabel={recipeServingsLabel(
            recipeDay
              ? betaMode
                ? servingsForDay(state.dayServings, recipeDay, householdSize) *
                  ((state.doublePortionDays ?? []).includes(recipeDay) ? 2 : 1)
                : householdSize
              : householdSize,
          )}
          amountScale={
            recipeDay
              ? betaMode
                ? dayCookScale(
                    recipeDay,
                    state.week,
                    state.doublePortionDays,
                    state.dayServings,
                    planDays,
                    householdSize,
                  )
                : householdCookScale(householdSize)
              : householdCookScale(householdSize)
          }
          betaMode={betaMode}
          fridgeUseSoon={betaMode ? state.fridgeUseSoon ?? [] : []}
        />
      ) : null}

      {betaMode && cartOpen ? (
        <OnlineCartPanel rows={buyRows} onClose={() => setCartOpen(false)} />
      ) : null}

      {toast ? (
        <div className="fixed inset-x-4 bottom-4 z-30 mx-auto flex max-w-lg items-center justify-between gap-3 rounded-2xl bg-[#2A2722] px-4 py-3 text-sm text-white shadow-lg">
          <p>{toast}</p>
          {undoState ? (
            <button
              type="button"
              onClick={undoLastChange}
              className="min-h-10 shrink-0 rounded-xl bg-white px-3 text-sm font-medium text-[#2A2722]"
            >
              Fortryd
            </button>
          ) : null}
        </div>
      ) : null}
    </main>
  );
}
