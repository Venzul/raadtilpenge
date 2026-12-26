"use client";

import { useMemo, useState } from "react";
import {
  bilkaToGoSearchUrl,
  cartSearchQuery,
  nemligSearchUrl,
} from "./beta";
import { mp } from "./theme";
import type { ShoppingRow } from "./types";

type CartStore = "nemlig" | "bilka";

type OnlineCartPanelProps = {
  rows: ShoppingRow[];
  onClose: () => void;
};

export default function OnlineCartPanel({ rows, onClose }: OnlineCartPanelProps) {
  const [store, setStore] = useState<CartStore>("nemlig");
  const [checked, setChecked] = useState<string[]>([]);
  const checkedSet = useMemo(() => new Set(checked), [checked]);
  const total = rows.length;
  const done = rows.filter((row) => checkedSet.has(row.id)).length;

  function toggleChecked(id: string) {
    setChecked((current) =>
      current.includes(id)
        ? current.filter((entry) => entry !== id)
        : [...current, id],
    );
  }

  function markChecked(id: string) {
    setChecked((current) => (current.includes(id) ? current : [...current, id]));
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Luk hurtigkurv"
        className="absolute inset-0 bg-[#2A2722]/45"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="online-cart-title"
        className="relative z-10 flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-xl sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E8E3D9] bg-[#FAF8F3] px-4 py-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1E7A56]">
              Beta
            </p>
            <h2
              id="online-cart-title"
              className="mt-1 text-lg font-semibold text-[#2A2722]"
            >
              Handl hos Nemlig / BilkaToGo
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[#E8E3D9] bg-white text-sm font-medium text-[#2A2722]"
          >
            Luk
          </button>
        </div>

        <div className="overflow-y-auto px-4 py-4">
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["nemlig", "Nemlig.com"],
                ["bilka", "BilkaToGo"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={store === id}
                onClick={() => setStore(id)}
                className={`min-h-11 rounded-xl px-3 text-sm font-semibold ${
                  store === id
                    ? "bg-[#1E7A56] text-white"
                    : "border border-[#E8E3D9] bg-white text-[#2A2722]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="mt-3 text-sm leading-6 text-[#6B645A]">
            Nemlig og BilkaToGo tillader ikke direkte kurv-tilføjelse udefra –
            klik på hver vare for at åbne den direkte i søgningen og kryds af,
            når den er i kurven.
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-[#2A2722]">
              {done} / {total} lagt i kurv
            </p>
            <button
              type="button"
              onClick={() => setChecked([])}
              className={mp.btnSecondary}
            >
              Nulstil afkrydsning
            </button>
          </div>

          {rows.length === 0 ? (
            <p className="mt-4 text-sm text-[#8A8175]">
              Ingen varer at lægge i kurv.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[#E8E3D9] overflow-hidden rounded-2xl border border-[#E8E3D9]">
              {rows.map((row) => {
                const query = cartSearchQuery(row);
                const href =
                  store === "nemlig"
                    ? nemligSearchUrl(query)
                    : bilkaToGoSearchUrl(query);
                const inCart = checkedSet.has(row.id);
                return (
                  <li
                    key={row.id}
                    className={`px-3 py-3 ${inCart ? "bg-[#ECF7F1]" : "bg-white"}`}
                  >
                    <div className="flex items-start gap-3">
                      <label className="flex min-h-11 items-center gap-2 text-sm text-[#2A2722]">
                        <input
                          type="checkbox"
                          className="h-5 w-5 accent-[#1E7A56]"
                          checked={inCart}
                          onChange={() => toggleChecked(row.id)}
                        />
                        <span className="sr-only">Lagt i kurv</span>
                      </label>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`font-medium ${
                            inCart ? "text-[#1E7A56]" : "text-[#2A2722]"
                          }`}
                        >
                          {row.displayName || row.name}
                        </p>
                        <p className="text-xs text-[#6B645A]">{row.amount}</p>
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => markChecked(row.id)}
                          className="mt-2 inline-flex min-h-11 items-center rounded-xl border border-[#E8E3D9] bg-[#FAF8F3] px-3 text-sm font-semibold text-[#1E7A56]"
                        >
                          {store === "nemlig"
                            ? "Søg på Nemlig ↗"
                            : "Søg i BilkaToGo ↗"}
                        </a>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
