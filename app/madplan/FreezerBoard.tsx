"use client";

import { useMemo, useState } from "react";
import { COMMON_FREEZER_ITEMS } from "./freezer-defaults";
import { allFreezerItems, freezerSummary } from "./logic";
import type { FreezerItem, FreezerUnit } from "./types";

type FreezerBoardProps = {
  freezers: FreezerUnit[];
  onChange: (freezers: FreezerUnit[]) => void;
};

function newId() {
  return `item-${Math.random().toString(36).slice(2, 10)}`;
}

export default function FreezerBoard({ freezers, onChange }: FreezerBoardProps) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"both" | "1" | "2">("both");
  const [query, setQuery] = useState("");
  const summary = useMemo(() => freezerSummary(freezers), [freezers]);
  const normalizedQuery = query.trim().toLowerCase();

  const suggestions = COMMON_FREEZER_ITEMS.filter((item) =>
    normalizedQuery.length === 0
      ? true
      : item.name.toLowerCase().includes(normalizedQuery),
  ).slice(0, 8);

  const existingMatches = allFreezerItems(freezers).filter((item) =>
    normalizedQuery.length === 0
      ? false
      : item.name.toLowerCase().includes(normalizedQuery),
  );

  function updateFreezer(freezerId: "1" | "2", next: FreezerUnit) {
    onChange(freezers.map((freezer) => (freezer.id === freezerId ? next : freezer)));
  }

  function addSuggestion(freezerId: "1" | "2", drawerId: string, name: string) {
    const template = COMMON_FREEZER_ITEMS.find((item) => item.name === name);
    if (!template) return;
    onChange(
      freezers.map((freezer) => {
        if (freezer.id !== freezerId) return freezer;
        return {
          ...freezer,
          drawers: freezer.drawers.map((drawer) => {
            if (drawer.id !== drawerId) return drawer;
            const existing = drawer.items.find(
              (item) => item.freezerKey === template.freezerKey,
            );
            if (existing) {
              return {
                ...drawer,
                items: drawer.items.map((item) =>
                  item.id === existing.id ? { ...item, qty: item.qty + 1 } : item,
                ),
              };
            }
            const created: FreezerItem = {
              id: newId(),
              name: template.name,
              qty: 1,
              unit: template.unit,
              freezerKey: template.freezerKey,
              category: template.category,
            };
            return { ...drawer, items: [...drawer.items, created] };
          }),
        };
      }),
    );
  }

  const visible = freezers.filter((freezer) =>
    view === "both" ? true : freezer.id === view,
  );

  return (
    <section className="mt-4">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border border-[#C9E4EE] bg-[#EBF6FA] px-4 py-3 text-left shadow-[0_8px_24px_rgba(30,107,135,0.06)]"
      >
        <span>
          <span className="block text-sm font-semibold text-[#1E6B87]">
            Frysere · Fryser 1 & 2 ({summary.totalQty} varer)
          </span>
          <span className="mt-0.5 block text-xs text-[#4E7F90]">
            {open ? "Skjul skuffer og indhold" : "Åbn for at rette indhold"}
          </span>
        </span>
        <span
          aria-hidden="true"
          className={`text-lg text-[#1E6B87] transition-transform ${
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
          To frysere med 6 skuffer hver. Omdøb skufferne og ret indholdet, så
          madplanen kan bruge det, I allerede har.
        </p>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["both", "Begge"],
              ["1", "Fryser 1"],
              ["2", "Fryser 2"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              className={`min-h-11 rounded-full px-3.5 py-2 text-sm font-medium ${
                view === id
                  ? "bg-[#1E6B87] text-white"
                  : "border border-[#C9E4EE] bg-white text-[#1E6B87]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-4 rounded-2xl border border-[#C9E4EE] bg-[#EBF6FA] p-3 sm:p-4">
        <label className="block text-sm font-medium text-[#1E6B87]">
          Søg eller tilføj frostvarer
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="fx hakket oksekød, laks, ærter, rugbrød"
            className="mt-2 min-h-11 w-full rounded-xl border border-[#C9E4EE] bg-white px-3 py-2 text-sm text-[#2A2722]"
          />
        </label>
        <div className="mt-3 flex flex-wrap gap-2">
          {suggestions.map((item) => (
            <span
              key={item.name}
              className="rounded-full bg-white px-3 py-1 text-xs font-medium text-[#1E6B87] ring-1 ring-[#C9E4EE]"
            >
              {item.name}
            </span>
          ))}
        </div>
        {existingMatches.length > 0 ? (
          <p className="mt-3 text-sm text-[#1E6B87]">
            Fundet i fryseren:{" "}
            {existingMatches
              .map((item) => `${item.qty}× ${item.name}`)
              .join(", ")}
          </p>
        ) : null}
        <p className="mt-3 text-sm text-[#1E6B87]">
          I alt {summary.totalQty} varer fordelt på {summary.itemKinds} slags.
          {summary.categories.length > 0
            ? ` ${summary.categories
                .map(([category, qty]) => `${category}: ${qty}`)
                .join(" · ")}`
            : ""}
        </p>
      </div>

      <div
        className={`grid gap-4 ${
          view === "both" ? "lg:grid-cols-2" : "grid-cols-1"
        }`}
      >
        {visible.map((freezer) => (
          <article
            key={freezer.id}
            className="overflow-hidden rounded-2xl border border-[#C9E4EE] bg-white shadow-[0_8px_24px_rgba(30,107,135,0.06)]"
          >
            <header className="border-b border-[#C9E4EE] bg-[#1E6B87] px-4 py-3 text-white">
              <h3 className="text-base font-semibold">{freezer.name}</h3>
              <p className="text-xs text-[#D5EEF5]">6 skuffer</p>
            </header>
            <div className="space-y-2 p-3">
              {freezer.drawers.map((drawer, index) => {
                const visibleItems = drawer.items.filter((item) =>
                  normalizedQuery.length === 0
                    ? true
                    : item.name.toLowerCase().includes(normalizedQuery),
                );
                return (
                  <div
                    key={drawer.id}
                    className="rounded-2xl border border-[#D7EBF2] bg-[#F7FCFE] p-3"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#1E6B87]">
                        Skuffe {index + 1}
                      </span>
                      <input
                        value={drawer.name}
                        onChange={(event) =>
                          updateFreezer(freezer.id, {
                            ...freezer,
                            drawers: freezer.drawers.map((entry) =>
                              entry.id === drawer.id
                                ? { ...entry, name: event.target.value }
                                : entry,
                            ),
                          })
                        }
                        className="min-h-10 flex-1 rounded-xl border border-[#C9E4EE] bg-white px-2 py-1 text-sm font-medium text-[#2A2722]"
                        aria-label={`Navn på skuffe ${index + 1} i ${freezer.name}`}
                      />
                    </div>

                    {visibleItems.length === 0 ? (
                      <p className="mt-2 text-sm text-[#6B645A]">Tom skuffe</p>
                    ) : (
                      <ul className="mt-2 space-y-2">
                        {visibleItems.map((item) => (
                          <li
                            key={item.id}
                            className="flex flex-wrap items-center gap-2 rounded-xl bg-white px-2 py-2 ring-1 ring-[#D7EBF2]"
                          >
                            <input
                              value={item.name}
                              onChange={(event) =>
                                updateFreezer(freezer.id, {
                                  ...freezer,
                                  drawers: freezer.drawers.map((entry) =>
                                    entry.id === drawer.id
                                      ? {
                                          ...entry,
                                          items: entry.items.map((row) =>
                                            row.id === item.id
                                              ? { ...row, name: event.target.value }
                                              : row,
                                          ),
                                        }
                                      : entry,
                                  ),
                                })
                              }
                              className="min-h-10 min-w-0 flex-1 rounded-xl border border-[#C9E4EE] bg-white px-2 py-1 text-sm"
                            />
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                className="min-h-10 min-w-10 rounded-xl border border-[#C9E4EE] bg-white text-lg"
                                onClick={() =>
                                  updateFreezer(freezer.id, {
                                    ...freezer,
                                    drawers: freezer.drawers.map((entry) =>
                                      entry.id === drawer.id
                                        ? {
                                            ...entry,
                                            items: entry.items
                                              .map((row) =>
                                                row.id === item.id
                                                  ? {
                                                      ...row,
                                                      qty: Math.max(0, row.qty - 1),
                                                    }
                                                  : row,
                                              )
                                              .filter((row) => row.qty > 0),
                                          }
                                        : entry,
                                    ),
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
                                className="min-h-10 min-w-10 rounded-xl border border-[#C9E4EE] bg-white text-lg"
                                onClick={() =>
                                  updateFreezer(freezer.id, {
                                    ...freezer,
                                    drawers: freezer.drawers.map((entry) =>
                                      entry.id === drawer.id
                                        ? {
                                            ...entry,
                                            items: entry.items.map((row) =>
                                              row.id === item.id
                                                ? { ...row, qty: row.qty + 1 }
                                                : row,
                                            ),
                                          }
                                        : entry,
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
                                  updateFreezer(freezer.id, {
                                    ...freezer,
                                    drawers: freezer.drawers.map((entry) =>
                                      entry.id === drawer.id
                                        ? {
                                            ...entry,
                                            items: entry.items.filter(
                                              (row) => row.id !== item.id,
                                            ),
                                          }
                                        : entry,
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
                      {suggestions.slice(0, 4).map((item) => (
                        <button
                          key={`${drawer.id}-${item.name}`}
                          type="button"
                          onClick={() =>
                            addSuggestion(freezer.id, drawer.id, item.name)
                          }
                          className="min-h-10 rounded-full border border-[#C9E4EE] bg-white px-3 text-xs font-medium text-[#1E6B87]"
                        >
                          + {item.name}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </article>
        ))}
      </div>
        </>
      ) : null}
    </section>
  );
}
