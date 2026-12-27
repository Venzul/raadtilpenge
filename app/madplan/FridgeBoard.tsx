"use client";

import { useState } from "react";
import {
  FRIDGE_URGENCY_OPTIONS,
  fridgeUrgencyLabel,
  newFridgeItemId,
} from "./fridge";
import { mp } from "./theme";
import type { FridgeUrgency, FridgeUseSoonItem } from "./types";

type FridgeBoardProps = {
  items: FridgeUseSoonItem[];
  onChange: (items: FridgeUseSoonItem[]) => void;
};

export default function FridgeBoard({ items, onChange }: FridgeBoardProps) {
  const [open, setOpen] = useState(true);
  const [name, setName] = useState("");
  const [urgency, setUrgency] = useState<FridgeUrgency>("soon");

  function addItem() {
    const trimmed = name.trim();
    if (!trimmed) return;
    const option = FRIDGE_URGENCY_OPTIONS.find((entry) => entry.id === urgency);
    onChange([
      ...items,
      {
        id: newFridgeItemId(),
        name: trimmed,
        urgency,
        daysLeft: option?.daysLeft,
      },
    ]);
    setName("");
  }

  return (
    <section className="mt-4">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border border-[#CDE8D8] bg-[#ECF7F1] px-4 py-3 text-left shadow-[0_8px_24px_rgba(30,122,86,0.06)]"
      >
        <span>
          <span className="block text-sm font-semibold text-[#1E7A56]">
            Brug snart (køleskab)
            {items.length > 0 ? ` · ${items.length}` : ""}
          </span>
          <span className="mt-0.5 block text-xs text-[#3F6B56]">
            {open
              ? "Friske eller åbne varer, der skal bruges snart"
              : items.length > 0
                ? items.map((item) => item.name).join(", ")
                : "Tilføj varer, så forslagene kan bruge dem"}
          </span>
        </span>
        <span
          aria-hidden="true"
          className={`text-lg text-[#1E7A56] transition-transform ${
            open ? "rotate-180" : ""
          }`}
        >
          ▾
        </span>
      </button>

      {open ? (
        <div className={`${mp.card} mt-3 p-4`}>
          <form
            className="grid gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              addItem();
            }}
          >
            <label className="text-xs font-medium text-[#6B645A]" htmlFor="fridge-use-soon-name">
              Vare i køleskabet
            </label>
            <input
              id="fridge-use-soon-name"
              className={mp.input}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder='Fx "Halv spidskål" eller "3 gulerødder"'
            />
            <div className="flex flex-wrap gap-2">
              {FRIDGE_URGENCY_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={urgency === option.id}
                  onClick={() => setUrgency(option.id)}
                  className={`min-h-11 rounded-full px-3 text-xs font-semibold ${
                    urgency === option.id
                      ? option.id === "today"
                        ? "bg-[#D96B38] text-white"
                        : "bg-[#1E7A56] text-white"
                      : "border border-[#E8E3D9] bg-white text-[#5C564C]"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <button type="submit" className={mp.btnPrimary}>
              Tilføj til brug snart
            </button>
          </form>

          {items.length === 0 ? (
            <p className="mt-3 text-sm text-[#8A8175]">
              Ingen køleskabsvarer endnu. Tilføj det, der skal bruges, før det bliver for gammelt.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[#E8E3D9] overflow-hidden rounded-2xl border border-[#E8E3D9]">
              {items.map((item) => {
                const urgencyLabel = fridgeUrgencyLabel(item);
                return (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[#2A2722]">{item.name}</p>
                      {urgencyLabel ? (
                        <p
                          className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            item.urgency === "today"
                              ? "bg-[#FFF1EA] text-[#D96B38]"
                              : "bg-[#FDF5E6] text-[#9A5B13]"
                          }`}
                        >
                          {urgencyLabel}
                        </p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onChange(items.filter((entry) => entry.id !== item.id))
                      }
                      className="inline-flex min-h-11 shrink-0 items-center rounded-xl border border-[#E8E3D9] bg-white px-3 text-xs font-semibold text-[#5C564C]"
                    >
                      Fjern
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}
    </section>
  );
}
