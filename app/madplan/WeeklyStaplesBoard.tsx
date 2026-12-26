"use client";

import { useState } from "react";
import { formatKr } from "./logic";
import { estimateGroceryPrice, formatCaKr } from "./price-estimate";
import { mp } from "./theme";
import type { WeeklyStaple } from "./types";
import { clampStapleQuantity, newWeeklyStapleId } from "./weekly-staples";

type WeeklyStaplesBoardProps = {
  staples: WeeklyStaple[];
  onChange: (staples: WeeklyStaple[]) => void;
};

function stapleUnitPrice(staple: WeeklyStaple): number {
  if (staple.customPrice && staple.customPrice > 0) return staple.customPrice;
  return estimateGroceryPrice(staple.name);
}

export default function WeeklyStaplesBoard({
  staples,
  onChange,
}: WeeklyStaplesBoardProps) {
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [customPrice, setCustomPrice] = useState("");

  function updateStaple(id: string, patch: Partial<WeeklyStaple>) {
    onChange(
      staples.map((staple) =>
        staple.id === id ? { ...staple, ...patch } : staple,
      ),
    );
  }

  function addStaple() {
    const trimmed = name.trim();
    if (!trimmed) return;
    const parsedPrice = Number(customPrice.replace(",", "."));
    const next: WeeklyStaple = {
      id: newWeeklyStapleId(),
      name: trimmed,
      quantity: clampStapleQuantity(Number(quantity) || 1),
      enabled: true,
      customPrice:
        customPrice.trim() && Number.isFinite(parsedPrice) && parsedPrice > 0
          ? Math.round(parsedPrice)
          : null,
    };
    const existing = staples.find(
      (staple) => staple.name.toLowerCase() === trimmed.toLowerCase(),
    );
    if (existing) {
      updateStaple(existing.id, {
        enabled: true,
        quantity: clampStapleQuantity(existing.quantity + next.quantity),
        customPrice: next.customPrice ?? existing.customPrice,
      });
    } else {
      onChange([...staples, next]);
    }
    setName("");
    setQuantity("1");
    setCustomPrice("");
  }

  return (
    <section className={`${mp.card} mt-4 p-4`}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#2A2722]">Faste ugevarer</h3>
          <p className="mt-1 text-sm leading-6 text-[#6B645A]">
            Varer I ofte køber hver uge. Slå dem til, ret antallet, og de kommer
            med under Skal købes.
          </p>
        </div>
      </div>

      {staples.length === 0 ? (
        <p className="mt-3 text-sm text-[#8A8175]">
          Ingen faste ugevarer endnu. Tilføj fx mælk eller yoghurt.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-[#E8E3D9] overflow-hidden rounded-2xl border border-[#E8E3D9]">
          {staples.map((staple) => {
            const unitPrice = stapleUnitPrice(staple);
            const lineTotal = unitPrice * staple.quantity;
            return (
              <li
                key={staple.id}
                className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 px-3 py-2.5 sm:flex sm:flex-wrap ${
                  staple.enabled ? "bg-white" : "bg-[#FAF8F3]"
                }`}
              >
                <label className="flex min-h-11 items-center gap-2 text-sm text-[#2A2722]">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-[#1E7A56]"
                    checked={staple.enabled}
                    onChange={() =>
                      updateStaple(staple.id, { enabled: !staple.enabled })
                    }
                  />
                  <span className={staple.enabled ? "font-medium" : "text-[#8A8175]"}>
                    {staple.quantity}× {staple.name}
                  </span>
                </label>
                <div className="flex items-center justify-end gap-1">
                  <button
                    type="button"
                    className="min-h-10 min-w-10 rounded-xl border border-[#E8E3D9] bg-white text-lg"
                    onClick={() =>
                      updateStaple(staple.id, {
                        quantity: clampStapleQuantity(staple.quantity - 1),
                      })
                    }
                    aria-label={`Fjern én ${staple.name}`}
                  >
                    −
                  </button>
                  <span className="w-8 text-center text-sm font-semibold">
                    {staple.quantity}
                  </span>
                  <button
                    type="button"
                    className="min-h-10 min-w-10 rounded-xl border border-[#E8E3D9] bg-white text-lg"
                    onClick={() =>
                      updateStaple(staple.id, {
                        quantity: clampStapleQuantity(staple.quantity + 1),
                      })
                    }
                    aria-label={`Tilføj én ${staple.name}`}
                  >
                    +
                  </button>
                </div>
                <span className="justify-self-start rounded-full bg-[#F3EFE6] px-2.5 py-1 text-xs font-semibold text-[#6B645A] sm:ml-auto">
                  {staple.customPrice
                    ? formatKr(lineTotal)
                    : formatCaKr(lineTotal)}
                </span>
                <button
                  type="button"
                  className="min-h-10 justify-self-end rounded-xl px-2 text-sm text-[#B42318]"
                  onClick={() =>
                    onChange(staples.filter((item) => item.id !== staple.id))
                  }
                >
                  Fjern
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <form
        className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_5.5rem_7.5rem_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          addStaple();
        }}
      >
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Ny fast ugevare, fx æg"
          className={mp.input}
          aria-label="Navn på fast ugevare"
        />
        <input
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          inputMode="numeric"
          className={mp.input}
          aria-label="Antal"
        />
        <input
          value={customPrice}
          onChange={(event) => setCustomPrice(event.target.value)}
          inputMode="decimal"
          placeholder="Pris valgfri"
          className={mp.input}
          aria-label="Valgfri stykpris i kroner"
        />
        <button type="submit" className={mp.btnSecondary}>
          Tilføj
        </button>
      </form>
    </section>
  );
}
