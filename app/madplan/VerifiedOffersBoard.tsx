"use client";

import { useState } from "react";
import {
  discountBadgeLabel,
  kronerSavedLabel,
  normalPriceContext,
  topKronerDeals,
  visibleOfferDeals,
  type OfferDeal,
} from "./offer-discount";
import { formatLowestSeenHint } from "../lib/madplan-offer-history";
import { formatOffersUpdatedLabel } from "./live-offers";
import { OFFERS_VALID, VERIFIED_OFFERS } from "./offers";
import { mp } from "./theme";
import type { StoreId, VerifiedOffer } from "./types";

const TOP_SAVINGS_LIMITS = [5, 10, 20] as const;
type TopSavingsLimit = (typeof TOP_SAVINGS_LIMITS)[number];

function DiscountPill({ deal }: { deal: OfferDeal }) {
  const label = discountBadgeLabel(deal);
  const tone = !deal.hasDiscount
    ? "bg-[#F3EFE6] text-[#6B645A]"
    : deal.strongDiscount
      ? "bg-[#1E7A56] text-white"
      : "bg-[#F4E1D4] text-[#9A4A24]";
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold tracking-tight ${tone}`}
    >
      {label}
    </span>
  );
}

function NormalPriceMeta({ deal }: { deal: OfferDeal }) {
  const normal = normalPriceContext(deal);
  if (!normal) return null;
  return <p className="mt-0.5 text-[11px] leading-4 text-[#8A8175]">{normal}</p>;
}

function HistoryBadge({ deal }: { deal: OfferDeal }) {
  const verdict = deal.offer.history?.verdict;
  if (!verdict) return null;
  const tone =
    verdict === "godt tilbud"
      ? "bg-[#1E7A56] text-white"
      : verdict === "dyrere end normalt"
        ? "bg-[#F4E1D4] text-[#9A4A24]"
        : "bg-[#F3EFE6] text-[#6B645A]";
  const label =
    verdict === "godt tilbud"
      ? "Godt tilbud"
      : verdict === "dyrere end normalt"
        ? "Dyrere end normalt"
        : "Normalt tilbud";
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold tracking-tight ${tone}`}
    >
      {label}
    </span>
  );
}

function HistoryHint({
  deal,
  compact,
}: {
  deal: OfferDeal;
  compact: boolean;
}) {
  const history = deal.offer.history;
  if (!history) return null;
  if (compact) {
    return history.verdict === "godt tilbud" ? <HistoryBadge deal={deal} /> : null;
  }
  const lowest = formatLowestSeenHint(history);
  return (
    <div className="mt-1 flex flex-wrap items-center gap-2">
      <HistoryBadge deal={deal} />
      {lowest ? (
        <p className="text-[11px] leading-4 text-[#8A8175]">{lowest}</p>
      ) : null}
    </div>
  );
}

function TopSavings({
  deals,
  compact,
}: {
  deals: OfferDeal[];
  compact: boolean;
}) {
  const [limit, setLimit] = useState<TopSavingsLimit>(5);
  const top = topKronerDeals(deals, limit);
  if (top.length === 0) return null;
  return (
    <div className="mt-3 rounded-xl border border-[#E8E3D9] bg-[#FAF8F3] px-3 py-2.5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8A8175]">
          Størst besparelse i kr (top {limit})
        </p>
        <div
          className="inline-flex w-fit rounded-full border border-[#E8E3D9] bg-white p-0.5"
          role="group"
          aria-label="Antal tilbud i størst besparelse"
        >
          {TOP_SAVINGS_LIMITS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={limit === option}
              onClick={() => setLimit(option)}
              className={`min-h-9 rounded-full px-2.5 text-xs font-semibold ${
                limit === option
                  ? "bg-[#1E7A56] text-white"
                  : "text-[#5C564C]"
              }`}
            >
              Top {option}
            </button>
          ))}
        </div>
      </div>
      <ol className="mt-2 grid gap-2">
        {top.map((deal, index) => (
          <li
            key={`top-${deal.offer.store}-${deal.offer.item}`}
            className="rounded-lg border border-[#F3EFE6] bg-white px-2.5 py-2 sm:flex sm:items-start sm:justify-between sm:gap-4"
          >
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#2A2722]">
                {index + 1}. {deal.offer.item}
              </p>
              <p className="mt-0.5 text-[11px] text-[#8A8175]">
                {deal.offer.store}
              </p>
              <NormalPriceMeta deal={deal} />
              <HistoryHint deal={deal} compact={compact} />
            </div>
            <div className="mt-1.5 flex items-start justify-between gap-3 sm:mt-0 sm:block sm:shrink-0 sm:text-right">
              <p className="text-sm font-semibold text-[#D96B38]">
                {deal.offer.price}
              </p>
              <div className="text-right">
                {kronerSavedLabel(deal) ? (
                  <p className="text-xs font-semibold text-[#1E7A56] sm:mt-0.5">
                    {kronerSavedLabel(deal)}
                  </p>
                ) : null}
                <p className="text-[11px] text-[#8A8175]">
                  {discountBadgeLabel(deal)}
                </p>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function VerifiedOffersBoard({
  storeIds,
  offers = VERIFIED_OFFERS,
  offersValid = OFFERS_VALID,
  updatedAt = null,
  compact = false,
}: {
  storeIds: StoreId[];
  offers?: VerifiedOffer[];
  offersValid?: string;
  updatedAt?: string | null;
  compact?: boolean;
}) {
  const deals = visibleOfferDeals(offers, storeIds);
  const updatedLabel = formatOffersUpdatedLabel(updatedAt);

  return (
    <details className={`mt-8 ${mp.cardPad}`}>
      <summary className="flex min-h-11 cursor-pointer items-center text-base font-semibold text-[#2A2722]">
        Verificerede tilbud i de valgte butikker
      </summary>
      {updatedLabel ? (
        <p className="mt-2 text-xs font-medium text-[#1E7A56]">{updatedLabel}</p>
      ) : null}
      <p className="mt-2 text-sm leading-6 text-[#6B645A]">
        Tilbuddene er tjekket for {offersValid}. Størst rabat står øverst.
        Procenter med “ca.” er estimeret ud fra typiske normalpriser, når avisen
        ikke viser en før-pris. Butikker uden verificerede tilbud i denne uge
        vises stadig i vælgeren.
      </p>
      {deals.length === 0 ? (
        <p className="mt-3 text-sm text-[#6B645A]">
          Ingen verificerede tilbud for de valgte butikker.
        </p>
      ) : (
        <>
          <TopSavings deals={deals} compact={compact} />
          <ul className="mt-3 grid gap-2">
            {deals.map((deal) => (
              <li
                key={`${deal.offer.store}-${deal.offer.item}`}
                className="rounded-xl border border-[#F3EFE6] bg-white px-3 py-2.5 sm:flex sm:items-start sm:justify-between sm:gap-4"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <DiscountPill deal={deal} />
                    <p className="text-sm font-medium text-[#2A2722]">
                      {deal.offer.item}
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-[#8A8175]">{deal.offer.store}</p>
                  <NormalPriceMeta deal={deal} />
                  <HistoryHint deal={deal} compact={compact} />
                </div>
                <div className="mt-2 flex items-center justify-between gap-3 sm:mt-0 sm:block sm:text-right">
                  <p className="text-sm font-semibold text-[#D96B38]">
                    {deal.offer.price}
                  </p>
                  {kronerSavedLabel(deal) ? (
                    <p className="text-xs font-semibold text-[#1E7A56] sm:mt-0.5">
                      {kronerSavedLabel(deal)}
                    </p>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </details>
  );
}
