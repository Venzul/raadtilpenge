"use client";

import { useMemo, useState } from "react";
import {
  COMMON_PANTRY_ITEMS,
  pantryTemplateForName,
  slugPantryKey,
} from "./pantry-defaults";
import { allPantryItems, pantrySummary } from "./pantry";
import type { PantryItem, PantryShelf } from "./types";

type PantryBoardProps = {
  pantry: PantryShelf[];
  onChange: (pantry: PantryShelf[]) => void;
};

function newId() {
  return `pantry-${Math.random().toString(36).slice(2, 10)}`;
}

export default function PantryBoard({ pantry, onChange }: PantryBoardProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [targetShelfId, setTargetShelfId] = useState(pantry[0]?.id ?? "p-s6");
  const summary = useMemo(() => pantrySummary(pantry), [pantry]);
  const normalizedQuery = query.trim().toLowerCase();

  const suggestions = COMMON_PANTRY_ITEMS.filter((item) =>
    normalizedQuery.length === 0
      ? true
      : item.name.toLowerCase().includes(normalizedQuery) ||
        item.aliases.some((alias) => alias.includes(normalizedQuery)),
  ).slice(0, 10);

  const existingMatches = allPantryItems(pantry).filter((item) =>
    normalizedQuery.length === 0
      ? false
      : item.name.toLowerCase().includes(normalizedQuery),
  );

  function updateShelf(shelfId: string, next: PantryShelf) {
    onChange(pantry.map((shelf) => (shelf.id === shelfId ? next : shelf)));
  }

  function addItem(shelfId: string, name: string) {
    const trimmed = name.trim();
    if (!trimmed) return;
    const template = pantryTemplateForName(trimmed);
    const destinationId = template?.shelfId ?? shelfId;
    onChange(
      pantry.map((shelf) => {
        if (shelf.id !== destinationId && shelf.id !== shelfId) return shelf;
        if (shelf.id !== (template ? destinationId : shelfId)) return shelf;
        const existing = shelf.items.find(
          (item) =>
            item.pantryKey === (template?.pantryKey ?? slugPantryKey(trimmed)) ||
            item.name.toLowerCase() === trimmed.toLowerCase(),
        );
        if (existing) {
          return {
            ...shelf,
            items: shelf.items.map((item) =>
              item.id === existing.id ? { ...item, qty: item.qty + 1 } : item,
            ),
          };
        }
        const created: PantryItem = {
          id: newId(),
          name: template?.name ?? trimmed,
          qty: 1,
          unit: template?.unit ?? "stk.",
          pantryKey: template?.pantryKey ?? slugPantryKey(trimmed),
          category: template?.category ?? shelf.name,
        };
        return { ...shelf, items: [...shelf.items, created] };
      }),
    );
    setQuery("");
  }

  function addTypicalStaples() {
    let next = pantry.map((shelf) => ({
      ...shelf,
      items: [...shelf.items],
    }));
    for (const template of COMMON_PANTRY_ITEMS) {
      next = next.map((shelf) => {
        if (shelf.id !== template.shelfId) return shelf;
        const existing = shelf.items.find(
          (item) => item.pantryKey === template.pantryKey,
        );
        if (existing) return shelf;
        const created: PantryItem = {
          id: newId(),
          name: template.name,
          qty: 1,
          unit: template.unit,
          pantryKey: template.pantryKey,
          category: template.category,
        };
        return { ...shelf, items: [...shelf.items, created] };
      });
    }
    onChange(next);
  }

  return (
    <section className="mt-4">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border border-[#EBD7B0] bg-[#FDF5E6] px-4 py-3 text-left shadow-[0_8px_24px_rgba(154,91,19,0.06)]"
      >
        <span>
          <span className="block text-sm font-semibold text-[#9A5B13]">
            Tørlager ({summary.totalQty} varer)
          </span>
          <span className="mt-0.5 block text-xs text-[#A67A3A]">
            {open ? "Skjul hylder og indhold" : "Åbn for at rette indhold"}
          </span>
        </span>
        <span
          aria-hidden="true"
          className={`text-lg text-[#9A5B13] transition-transform ${
            open ? "rotate-180" : ""
          }`}
        >
          ▾
        </span>
      </button>

      {open ? (
        <>
          <div className="mb-3 mt-3 flex flex-wrap items-end justify-between gap-3">
            <p className="text-sm leading-6 text-[#6B645A]">
              Hylder til dåsemad, mel, pasta og andet tørt. Omdøb hylderne og
              ret indholdet, så indkøbslisten kun viser det, der mangler.
            </p>
            <button
              type="button"
              onClick={addTypicalStaples}
              className="min-h-11 rounded-xl border border-[#EBD7B0] bg-[#FDF5E6] px-3 py-2 text-sm font-medium text-[#9A5B13]"
            >
              Tilføj typiske basisvarer
            </button>
          </div>

          <div className="mb-4 rounded-2xl border border-[#EBD7B0] bg-[#FDF5E6] p-3 sm:p-4">
            <label className="block text-sm font-medium text-[#9A5B13]">
              Søg eller tilføj tørvarer
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="fx hakkede tomater, ris, ketchup, tortillas"
                className="mt-2 min-h-11 w-full rounded-xl border border-[#EBD7B0] bg-white px-3 py-2 text-sm text-[#2A2722]"
              />
            </label>
            <div className="mt-3 flex flex-wrap gap-2">
              {suggestions.map((item) => (
                <button
                  key={item.pantryKey}
                  type="button"
                  onClick={() => addItem(item.shelfId, item.name)}
                  className="min-h-10 rounded-full bg-white px-3 py-1 text-xs font-medium text-[#9A5B13] ring-1 ring-[#EBD7B0]"
                >
                  + {item.name}
                </button>
              ))}
            </div>
            {existingMatches.length > 0 ? (
              <p className="mt-3 text-sm text-[#9A5B13]">
                Fundet på tørlageret:{" "}
                {existingMatches
                  .map((item) => `${item.qty}× ${item.name}`)
                  .join(", ")}
              </p>
            ) : null}
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <select
                value={targetShelfId}
                onChange={(event) => setTargetShelfId(event.target.value)}
                className="min-h-11 rounded-xl border border-[#EBD7B0] bg-white px-3 text-sm"
                aria-label="Hylde til ny vare"
              >
                {pantry.map((shelf) => (
                  <option key={shelf.id} value={shelf.id}>
                    {shelf.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => addItem(targetShelfId, query)}
                className="min-h-11 rounded-xl bg-[#9A5B13] px-3 py-2 text-sm font-medium text-white"
              >
                Tilføj søgning
              </button>
            </div>
            <p className="mt-3 text-sm text-[#9A5B13]">
              I alt {summary.totalQty} varer fordelt på {summary.itemKinds}{" "}
              slags.
            </p>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {pantry.map((shelf, index) => {
              const visibleItems = shelf.items.filter((item) =>
                normalizedQuery.length === 0
                  ? true
                  : item.name.toLowerCase().includes(normalizedQuery),
              );
              return (
                <article
                  key={shelf.id}
                  className="rounded-2xl border border-[#EBD7B0] bg-white p-3 shadow-[0_8px_24px_rgba(154,91,19,0.05)]"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[#9A5B13]">
                      Hylde {index + 1}
                    </span>
                    <input
                      value={shelf.name}
                      onChange={(event) =>
                        updateShelf(shelf.id, {
                          ...shelf,
                          name: event.target.value,
                        })
                      }
                      className="min-h-10 flex-1 rounded-xl border border-[#EBD7B0] px-2 py-1 text-sm font-medium text-[#2A2722]"
                      aria-label={`Navn på hylde ${index + 1}`}
                    />
                  </div>

                  {visibleItems.length === 0 ? (
                    <p className="mt-2 text-sm text-[#6B645A]">Tom hylde</p>
                  ) : (
                    <ul className="mt-2 space-y-2">
                      {visibleItems.map((item) => (
                        <li
                          key={item.id}
                          className="flex flex-wrap items-center gap-2 rounded-xl bg-[#FDF5E6] px-2 py-2"
                        >
                          <input
                            value={item.name}
                            onChange={(event) =>
                              updateShelf(shelf.id, {
                                ...shelf,
                                items: shelf.items.map((row) =>
                                  row.id === item.id
                                    ? { ...row, name: event.target.value }
                                    : row,
                                ),
                              })
                            }
                            className="min-h-10 min-w-0 flex-1 rounded-xl border border-[#EBD7B0] bg-white px-2 py-1 text-sm"
                          />
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              className="min-h-10 min-w-10 rounded-xl border border-[#EBD7B0] bg-white text-lg"
                              onClick={() =>
                                updateShelf(shelf.id, {
                                  ...shelf,
                                  items: shelf.items
                                    .map((row) =>
                                      row.id === item.id
                                        ? {
                                            ...row,
                                            qty: Math.max(0, row.qty - 1),
                                          }
                                        : row,
                                    )
                                    .filter((row) => row.qty > 0),
                                })
                              }
                              aria-label={`Fjern én ${item.name}`}
                            >
                              −
                            </button>
                            <span className="w-8 text-center text-sm font-semibold">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              className="min-h-10 min-w-10 rounded-xl border border-[#EBD7B0] bg-white text-lg"
                              onClick={() =>
                                updateShelf(shelf.id, {
                                  ...shelf,
                                  items: shelf.items.map((row) =>
                                    row.id === item.id
                                      ? { ...row, qty: row.qty + 1 }
                                      : row,
                                  ),
                                })
                              }
                              aria-label={`Tilføj én ${item.name}`}
                            >
                              +
                            </button>
                            <button
                              type="button"
                              className="min-h-10 rounded-xl px-2 text-sm text-[#B42318]"
                              onClick={() =>
                                updateShelf(shelf.id, {
                                  ...shelf,
                                  items: shelf.items.filter(
                                    (row) => row.id !== item.id,
                                  ),
                                })
                              }
                            >
                              Fjern
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-2 flex flex-wrap gap-2">
                    {COMMON_PANTRY_ITEMS.filter(
                      (item) => item.shelfId === shelf.id,
                    )
                      .slice(0, 4)
                      .map((item) => (
                        <button
                          key={`${shelf.id}-${item.pantryKey}`}
                          type="button"
                          onClick={() => addItem(shelf.id, item.name)}
                          className="min-h-10 rounded-full border border-[#EBD7B0] bg-white px-3 text-xs font-medium text-[#9A5B13]"
                        >
                          + {item.name}
                        </button>
                      ))}
                  </div>
                </article>
              );
            })}
          </div>
        </>
      ) : null}
    </section>
  );
}
