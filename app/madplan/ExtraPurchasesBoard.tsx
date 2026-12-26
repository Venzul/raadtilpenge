"use client";

import { useState } from "react";
import { mp } from "./theme";
import type { ExtraPurchase, ShoppingRow } from "./types";
import {
  clampExtraQuantity,
  newExtraPurchaseId,
} from "./extra-purchases";

type ExtraPurchasesBoardProps = {
  items: ExtraPurchase[];
  pricedRows: ShoppingRow[];
  onChange: (items: ExtraPurchase[]) => void;
};

function parseOptionalPrice(value: string): number | null {
  const parsed = Number(value.replace(",", "."));
  return value.trim() && Number.isFinite(parsed) && parsed > 0
    ? Math.round(parsed)
    : null;
}

export default function ExtraPurchasesBoard({
  items,
  pricedRows,
  onChange,
}: ExtraPurchasesBoardProps) {
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [customPrice, setCustomPrice] = useState("");
  const pricedById = new Map(
    pricedRows.map((row) => [row.id.replace(/^extra:/, ""), row]),
  );

  function updateItem(id: string, patch: Partial<ExtraPurchase>) {
    onChange(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function addItem() {
    const trimmed = name.trim();
    if (!trimmed) return;
    const next: ExtraPurchase = {
      id: newExtraPurchaseId(),
      name: trimmed,
      quantity: clampExtraQuantity(Number(quantity) || 1),
      customPrice: parseOptionalPrice(customPrice),
    };
    const existing = items.find(
      (item) => item.name.toLowerCase() === trimmed.toLowerCase(),
    );
    if (existing) {
      updateItem(existing.id, {
        quantity: clampExtraQuantity(existing.quantity + next.quantity),
        customPrice: next.customPrice ?? existing.customPrice,
      });
    } else {
      onChange([...items, next]);
    }
    setName("");
    setQuantity("1");
    setCustomPrice("");
  }

  return (
    <section className="mt-6 border-t border-[#E8E3D9] pt-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#2A2722]">Ekstra tilkøb</h3>
          <p className="mt-1 text-sm leading-6 text-[#6B645A]">
            Engangsvarer til turen i supermarkedet, fx toiletpapir eller
            køkkenrulle. De tæller med i totalen og på Keep-listen.
          </p>
        </div>
        {items.length > 0 ? (
          <button
            type="button"
            className="min-h-10 rounded-xl px-2 text-sm font-medium text-[#B42318]"
            onClick={() => onChange([])}
          >
            Ryd ekstra
          </button>
        ) : null}
      </div>

      {items.length === 0 ? (
        <p className="mt-3 text-sm text-[#8A8175]">
          Ingen ekstra tilkøb endnu. Tilføj fx toiletpapir eller opvasketabs.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-[#E8E3D9] overflow-hidden rounded-2xl border border-[#E8E3D9] bg-white">
          {items.map((item) => {
            const priced = pricedById.get(item.id);
            return (
              <li
                key={item.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 bg-white px-3 py-2.5 sm:flex sm:flex-wrap"
              >
                <p className="min-h-11 content-center text-sm font-medium text-[#2A2722]">
                  {item.quantity}× {item.name}
                </p>
                <div className="flex items-center justify-end gap-1">
                  <button
                    type="button"
                    className="min-h-10 min-w-10 rounded-xl border border-[#E8E3D9] bg-white text-lg"
                    onClick={() =>
                      updateItem(item.id, {
                        quantity: clampExtraQuantity(item.quantity - 1),
                      })
                    }
                    aria-label={`Fjern én ${item.name}`}
                  >
                    −
                  </button>
                  <span className="w-8 text-center text-sm font-semibold">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    className="min-h-10 min-w-10 rounded-xl border border-[#E8E3D9] bg-white text-lg"
                    onClick={() =>
                      updateItem(item.id, {
                        quantity: clampExtraQuantity(item.quantity + 1),
                      })
                    }
                    aria-label={`Tilføj én ${item.name}`}
                  >
                    +
                  </button>
                </div>
                <span
                  className={`justify-self-start rounded-full px-2.5 py-1 text-xs font-semibold sm:ml-auto ${
                    priced?.priceKind === "offer"
                      ? "bg-[#FFF1EA] text-[#D96B38]"
                      : "bg-[#ECF7F1] text-[#1E7A56]"
                  }`}
                >
                  {priced?.priceLabel ?? ""}
                </span>
                <button
                  type="button"
                  className="min-h-10 justify-self-end rounded-xl px-2 text-sm text-[#B42318]"
                  onClick={() =>
                    onChange(items.filter((entry) => entry.id !== item.id))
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
          addItem();
        }}
      >
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Fx toiletpapir, køkkenrulle..."
          className={mp.input}
          aria-label="Navn på ekstra tilkøb"
        />
        <input
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          inputMode="numeric"
          className={mp.input}
          aria-label="Antal ekstra tilkøb"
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
