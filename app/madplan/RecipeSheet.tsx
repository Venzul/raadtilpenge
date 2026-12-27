"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { scaleAmountText } from "./beta";
import {
  detectStepTimers,
  formatCountdown,
  playTimerChime,
  wakeLockSupported,
} from "./cooking";
import { matchingFridgeItems } from "./fridge";
import { freezerQuantity } from "./logic";
import { ingredientPantryCoverage } from "./pantry";
import { inferDishTags } from "./recipes";
import type { Dish, FreezerUnit, FridgeUseSoonItem, PantryShelf } from "./types";

type RecipeSheetProps = {
  dish: Dish;
  dayLabel: string;
  freezers: FreezerUnit[];
  pantry: PantryShelf[];
  onClose: () => void;
  servingsLabel?: string;
  amountScale?: number;
  betaMode?: boolean;
  fridgeUseSoon?: FridgeUseSoonItem[];
};

type WakeLockSentinelLike = {
  release: () => Promise<void>;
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
  servingsLabel,
  amountScale = 1,
  betaMode = false,
  fridgeUseSoon = [],
}: RecipeSheetProps) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const tags = inferDishTags(dish);
  const steps = (dish.steps ?? []).map((step) =>
    servingsLabel
      ? step.replace(/til 4 personer/gi, servingsLabel.replace(/^Til /i, "til "))
      : step,
  );
  const catalog = dish.source === "catalog";
  const externalLink = dish.link?.trim() ?? "";
  const [checkedIngredients, setCheckedIngredients] = useState<Record<string, boolean>>({});
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [timerSeconds, setTimerSeconds] = useState<number | null>(null);
  const [timerTotal, setTimerTotal] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerDone, setTimerDone] = useState(false);
  const [manualMinutes, setManualMinutes] = useState(10);
  const [wakeOn, setWakeOn] = useState(false);
  const [wakeError, setWakeError] = useState<string | null>(null);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);
  const detectedAnyTimer = steps.some((step) => detectStepTimers(step).length > 0);
  const canWakeLock = wakeLockSupported();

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

  useEffect(() => {
    if (!betaMode || !timerRunning) return;
    const interval = window.setInterval(() => {
      setTimerSeconds((current) => {
        if (current === null) return current;
        if (current <= 1) {
          window.setTimeout(() => {
            setTimerRunning(false);
            setTimerDone(true);
            playTimerChime();
            window.alert("Færdig! Timeren er slut.");
          }, 0);
          return 0;
        }
        return current - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [betaMode, timerRunning]);

  useEffect(() => {
    return () => {
      const sentinel = wakeLockRef.current;
      wakeLockRef.current = null;
      if (sentinel) void sentinel.release();
    };
  }, []);

  function startTimer(minutes: number) {
    const seconds = Math.max(1, Math.round(minutes * 60));
    setTimerTotal(seconds);
    setTimerSeconds(seconds);
    setTimerRunning(true);
    setTimerDone(false);
  }

  async function toggleWakeLock() {
    if (!canWakeLock) return;
    try {
      if (wakeOn && wakeLockRef.current) {
        await wakeLockRef.current.release();
        wakeLockRef.current = null;
        setWakeOn(false);
        return;
      }
      const nav = navigator as Navigator & {
        wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> };
      };
      const sentinel = await nav.wakeLock?.request("screen");
      if (!sentinel) {
        setWakeError("Kunne ikke holde skærmen tændt.");
        return;
      }
      wakeLockRef.current = sentinel;
      setWakeOn(true);
      setWakeError(null);
    } catch {
      setWakeError("Kunne ikke holde skærmen tændt.");
      setWakeOn(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Luk opskrift"
        className="absolute inset-0 bg-[#2A2722]/45"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-xl sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E8E3D9] bg-[#FAF8F3] px-4 py-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1E7A56]">
              {dayLabel} · Se opskrift
            </p>
            <h2 id={titleId} className="mt-1 text-lg font-semibold text-[#2A2722]">
              {dish.title}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[#E8E3D9] bg-white text-sm font-medium text-[#2A2722]"
          >
            Luk
          </button>
        </div>

        <div className="overflow-y-auto px-4 py-4">
          <p className="text-sm leading-6 text-[#6B645A]">{dish.summary}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {typeof dish.prepMinutes === "number" ? (
              <span className="rounded-full bg-[#F3EFE6] px-2.5 py-1 text-xs font-medium text-[#5C564C]">
                {dish.prepMinutes} min.
              </span>
            ) : null}
            <span className="rounded-full bg-[#F3EFE6] px-2.5 py-1 text-xs font-medium text-[#5C564C]">
              {servingsLabel ?? "Til 4 personer"}
            </span>
            {tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-[#ECF7F1] px-2.5 py-1 text-xs font-medium text-[#1E7A56]"
              >
                {tag}
              </span>
            ))}
          </div>

          {betaMode ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={wakeOn}
                disabled={!canWakeLock}
                title={
                  canWakeLock
                    ? "Hold skærmen tændt mens I laver mad"
                    : "Denne browser understøtter ikke at holde skærmen tændt"
                }
                onClick={() => void toggleWakeLock()}
                className={`min-h-11 rounded-xl px-3 text-xs font-semibold ${
                  wakeOn
                    ? "bg-[#1E7A56] text-white"
                    : "border border-[#E8E3D9] bg-white text-[#5C564C] disabled:opacity-50"
                }`}
              >
                Hold skærm tændt
              </button>
              {wakeError ? (
                <span className="text-xs text-[#D96B38]">{wakeError}</span>
              ) : null}
            </div>
          ) : null}

          {betaMode && (timerSeconds !== null || !detectedAnyTimer) ? (
            <div className="mt-3 rounded-2xl border border-[#E8E3D9] bg-[#FAF8F3] px-3 py-3">
              {timerDone ? (
                <p className="mb-2 rounded-xl bg-[#ECF7F1] px-3 py-2 text-sm font-semibold text-[#1E7A56]">
                  Færdig!
                </p>
              ) : null}
              {timerSeconds !== null ? (
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-lg font-semibold tabular-nums text-[#2A2722]">
                    {formatCountdown(timerSeconds)}
                  </p>
                  <button
                    type="button"
                    onClick={() => setTimerRunning((current) => !current)}
                    className="min-h-11 rounded-xl border border-[#E8E3D9] bg-white px-3 text-xs font-semibold"
                    disabled={timerSeconds <= 0}
                  >
                    {timerRunning ? "Pause" : "Fortsæt"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTimerSeconds(timerTotal);
                      setTimerRunning(false);
                      setTimerDone(false);
                    }}
                    className="min-h-11 rounded-xl border border-[#E8E3D9] bg-white px-3 text-xs font-semibold"
                  >
                    Nulstil
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-xs font-medium text-[#6B645A]" htmlFor="manual-timer">
                    Hurtig timer
                  </label>
                  <input
                    id="manual-timer"
                    type="number"
                    min={1}
                    max={180}
                    value={manualMinutes}
                    onChange={(event) => setManualMinutes(Number(event.target.value) || 1)}
                    className="min-h-11 w-20 rounded-xl border border-[#E8E3D9] px-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => startTimer(manualMinutes)}
                    className="min-h-11 rounded-xl bg-[#1E7A56] px-3 text-xs font-semibold text-white"
                  >
                    Start {manualMinutes} min
                  </button>
                </div>
              )}
            </div>
          ) : null}

          <section className="mt-5">
            <h3 className="text-sm font-semibold text-[#2A2722]">Ingredienser</h3>
            <ul className="mt-2 divide-y divide-[#E8E3D9] overflow-hidden rounded-2xl border border-[#E8E3D9]">
              {dish.ingredients.map((ingredient) => {
                const key = `${ingredient.name}-${ingredient.amount}`;
                const inFreezer = ingredientInFreezer(ingredient.freezerKeys, freezers);
                const pantryCoverage = ingredientPantryCoverage(ingredient.name, pantry);
                const inPantry = pantryCoverage === "full" || pantryCoverage === "partial";
                const inFridge =
                  betaMode &&
                  matchingFridgeItems(ingredient.name, fridgeUseSoon).length > 0;
                const checked = Boolean(checkedIngredients[key]);
                return (
                  <li key={key} className="px-3 py-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      {betaMode ? (
                        <label className="flex min-h-11 min-w-0 flex-1 items-start gap-2">
                          <input
                            type="checkbox"
                            className="mt-1 h-5 w-5 accent-[#1E7A56]"
                            checked={checked}
                            onChange={() =>
                              setCheckedIngredients((current) => ({
                                ...current,
                                [key]: !current[key],
                              }))
                            }
                          />
                          <p
                            className={`font-medium ${
                              checked
                                ? "text-[#8A8175] line-through"
                                : "text-[#2A2722]"
                            }`}
                          >
                            {ingredient.name}
                          </p>
                        </label>
                      ) : (
                        <p className="font-medium text-[#2A2722]">{ingredient.name}</p>
                      )}
                      <p className="text-sm text-[#6B645A]">
                        {scaleAmountText(ingredient.amount, amountScale)}
                      </p>
                    </div>
                    {inFreezer || inPantry || inFridge ? (
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {inFreezer ? (
                          <span className="rounded-full bg-[#EBF6FA] px-2 py-0.5 text-[11px] font-medium text-[#1E6B87]">
                            Fryser
                          </span>
                        ) : null}
                        {inPantry ? (
                          <span className="rounded-full bg-[#FDF5E6] px-2 py-0.5 text-[11px] font-medium text-[#9A5B13]">
                            Tørlager
                          </span>
                        ) : null}
                        {inFridge ? (
                          <span className="rounded-full bg-[#ECF7F1] px-2 py-0.5 text-[11px] font-medium text-[#1E7A56]">
                            Køleskab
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
              <h3 className="text-sm font-semibold text-[#2A2722]">Familieopskrift</h3>
              {dish.notes?.trim() ? (
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#5C564C]">
                  {dish.notes}
                </p>
              ) : (
                <p className="mt-2 text-sm text-[#6B645A]">
                  Der er ingen ekstra noter gemt til denne opskrift.
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                {externalLink ? (
                  <a
                    href={externalLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center rounded-xl bg-[#1E7A56] px-3 py-2 text-sm font-medium text-white"
                  >
                    Åbn opskriftslink
                  </a>
                ) : null}
                <Link
                  href="/madplan/opskrifter"
                  className="inline-flex min-h-11 items-center rounded-xl border border-[#E8E3D9] px-3 py-2 text-sm font-medium text-[#2A2722]"
                >
                  Rediger i Opskriftskartotek
                </Link>
              </div>
            </section>
          ) : null}

          <section className="mt-5 pb-2">
            <h3 className="text-sm font-semibold text-[#2A2722]">Fremgangsmåde</h3>
            {steps.length > 0 ? (
              <ol className="mt-2 space-y-3">
                {steps.map((step, index) => {
                  const timers = betaMode ? detectStepTimers(step) : [];
                  const checked = Boolean(checkedSteps[index]);
                  return (
                    <li key={`${index}-${step}`} className="flex gap-3 text-sm leading-6 text-[#5C564C]">
                      {betaMode ? (
                        <label className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center">
                          <input
                            type="checkbox"
                            className="h-5 w-5 accent-[#1E7A56]"
                            checked={checked}
                            onChange={() =>
                              setCheckedSteps((current) => ({
                                ...current,
                                [index]: !current[index],
                              }))
                            }
                            aria-label={`Trin ${index + 1} klaret`}
                          />
                        </label>
                      ) : (
                        <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1E7A56] text-xs font-semibold text-white">
                          {index + 1}
                        </span>
                      )}
                      <span className={checked ? "line-through text-[#8A8175]" : undefined}>
                        {betaMode ? (
                          <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#1E7A56] text-xs font-semibold text-white">
                            {index + 1}
                          </span>
                        ) : null}
                        {step}
                        {timers.length > 0 ? (
                          <span className="mt-2 flex flex-wrap gap-2">
                            {timers.map((timer) => (
                              <button
                                key={`${timer.raw}-${timer.minutes}`}
                                type="button"
                                onClick={() => startTimer(timer.minutes)}
                                className="inline-flex min-h-9 items-center rounded-full bg-[#FFF1EA] px-2.5 text-xs font-semibold text-[#D96B38]"
                              >
                                {timer.label}
                              </button>
                            ))}
                          </span>
                        ) : null}
                      </span>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="mt-2 text-sm text-[#6B645A]">
                Der er ingen gemt fremgangsmåde til denne ret.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
