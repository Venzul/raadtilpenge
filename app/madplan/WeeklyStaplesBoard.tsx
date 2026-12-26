"use client";

import { useState } from "react";
import { formatKr } from "./logic";
import { estimateGroceryPrice, formatCaKr } from "./price-estimate";
import { mp } from "./theme";
import type { ShoppingRow, WeeklyStaple } from "./types";
import { clampStapleQuantity, newWeeklyStapleId } from "./weekly-staples";

type WeeklyStaplesBoardProps = {
  staples: WeeklyStaple[];
  pricedRows: ShoppingRow[];
  onChange: (staples: WeeklyStaple[]) => void;
};

function stapleUnitPrice(staple: WeeklyStaple): number {
  if (staple.customPrice && staple.customPrice > 0) return staple.customPrice;
  return estimateGroceryPrice(staple.name);
}

function parseOptionalPrice(value: string): number | null {
  const parsed = Number(value.replace(",", "."));
  return value.trim() && Number.isFinite(parsed) && parsed > 0
    ? Math.round(parsed)
    : null;
}

export default function WeeklyStaplesBoard({
  staples,
  pricedRows,
  onChange,
}: WeeklyStaplesBoardProps) {
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [customPrice, setCustomPrice] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const pricedById = new Map(
    pricedRows.map((row) => [row.id.replace(/^weekly:/, ""), row]),
  );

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
    const next: WeeklyStaple = {
      id: newWeeklyStapleId(),
      name: trimmed,
      quantity: clampStapleQuantity(Number(quantity) || 1),
      enabled: true,
      customPrice: parseOptionalPrice(customPrice),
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

  function startEdit(staple: WeeklyStaple) {
    setEditingId(staple.id);
    setEditName(staple.name);
    setEditPrice(staple.customPrice ? String(staple.customPrice) : "");
  }

  function saveEdit(id: string) {
    const trimmed = editName.trim();
    if (!trimmed) return;
    updateStaple(id, {
      name: trimmed,
      customPrice: parseOptionalPrice(editPrice),
    });
    setEditingId(null);
  }

  return (
    <section className="mt-6 border-t border-[#E8E3D9] pt-5">
      <h3 className="text-sm font-semibold text-[#2A2722]">Faste ugevarer</h3>
      <p className="mt-1 text-sm leading-6 text-[#6B645A]">
        Varer I ofte køber hver uge. Ret antal, rediger navn og pris, eller
        tilføj nye. Kun de tilvalgte tæller med i totalen.
      </p>

      {staples.length === 0 ? (
        <p className="mt-3 text-sm text-[#8A8175]">
          Ingen faste ugevarer endnu. Tilføj fx mælk eller yoghurt.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-[#E8E3D9] overflow-hidden rounded-2xl border border-[#E8E3D9] bg-white">
          {staples.map((staple) => {
            const priced = pricedById.get(staple.id);
            const unitPrice = stapleUnitPrice(staple);
            const lineTotal = unitPrice * staple.quantity;
            const priceText = !staple.enabled
              ? "Ikke med i denne uge"
              : priced?.priceLabel
                ? priced.priceLabel
                : staple.customPrice
                  ? formatKr(lineTotal)
                  : formatCaKr(lineTotal);
            const editing = editingId === staple.id;
            return (
              <li
                key={staple.id}
                className={`px-3 py-2.5 ${
                  staple.enabled ? "bg-white" : "bg-[#FAF8F3]"
                }`}
              >
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 sm:flex sm:flex-wrap">
                  <label className="flex min-h-11 items-center gap-2 text-sm text-[#2A2722]">
                    <input
                      type="checkbox"
                      className="h-5 w-5 accent-[#1E7A56]"
                      checked={staple.enabled}
                      onChange={() =>
                        updateStaple(staple.id, { enabled: !staple.enabled })
                      }
                    />
                    <span
                      className={
                        staple.enabled ? "font-medium" : "text-[#8A8175]"
                      }
                    >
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
                  <span
                    className={`justify-self-start rounded-full px-2.5 py-1 text-xs font-semibold sm:ml-auto ${
                      staple.enabled
                        ? priced?.priceKind === "offer"
                          ? "bg-[#FFF1EA] text-[#D96B38]"
                          : "bg-[#ECF7F1] text-[#1E7A56]"
                        : "bg-[#F3EFE6] text-[#8A8175]"
                    }`}
                  >
                    {priceText}
                  </span>
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      className="min-h-10 rounded-xl px-2 text-sm font-medium text-[#1E7A56]"
                      onClick={() =>
                        editing ? setEditingId(null) : startEdit(staple)
                      }
                    >
                      {editing ? "Luk" : "Rediger"}
                    </button>
                    <button
                      type="button"
                      className="min-h-10 rounded-xl px-2 text-sm text-[#B42318]"
                      onClick={() => {
                        if (editingId === staple.id) setEditingId(null);
                        onChange(
                          staples.filter((item) => item.id !== staple.id),
                        );
                      }}
                    >
                      Fjern
                    </button>
                  </div>
                </div>
                {editing ? (
                  <form
                    className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,1fr)_7.5rem_auto]"
                    onSubmit={(event) => {
                      event.preventDefault();
                      saveEdit(staple.id);
                    }}
                  >
                    <input
                      value={editName}
                      onChange={(event) => setEditName(event.target.value)}
                      className={mp.input}
                      aria-label={`Nyt navn for ${staple.name}`}
                    />
                    <input
                      value={editPrice}
                      onChange={(event) => setEditPrice(event.target.value)}
                      inputMode="decimal"
                      placeholder="Pris valgfri"
                      className={mp.input}
                      aria-label={`Valgfri stykpris for ${staple.name}`}
                    />
                    <button type="submit" className={mp.btnSecondary}>
                      Gem
                    </button>
                  </form>
                ) : null}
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
