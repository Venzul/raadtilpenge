"use client";

import {
  discountBadgeLabel,
  kronerSavedLabel,
  normalPriceContext,
  topKronerDeals,
  visibleOfferDeals,
  type OfferDeal,
} from "./offer-discount";
import { OFFERS_VALID, VERIFIED_OFFERS } from "./offers";
import { mp } from "./theme";
import type { StoreId } from "./types";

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

function TopSavings({ deals }: { deals: OfferDeal[] }) {
  const top = topKronerDeals(deals, 5);
  if (top.length === 0) return null;
  return (
    <div className="mt-3 rounded-xl border border-[#E8E3D9] bg-[#FAF8F3] px-3 py-2.5">
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8A8175]">
        Størst besparelse i kr (top 5)
      </p>
      <ol className="mt-2 grid gap-1.5">
        {top.map((deal, index) => (
          <li
            key={`top-${deal.offer.store}-${deal.offer.item}`}
            className="flex items-start justify-between gap-3 text-sm"
          >
            <span className="min-w-0">
              <span className="font-medium text-[#2A2722]">
                {index + 1}. {deal.offer.item}
              </span>
              <span className="mt-0.5 block text-[11px] text-[#8A8175]">
                {deal.offer.store}
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block text-xs font-semibold text-[#1E7A56]">
                {kronerSavedLabel(deal)}
              </span>
              <span className="block text-[11px] text-[#8A8175]">
                {discountBadgeLabel(deal)}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function VerifiedOffersBoard({
  storeIds,
}: {
  storeIds: StoreId[];
}) {
  const deals = visibleOfferDeals(VERIFIED_OFFERS, storeIds);

  return (
    <details className={`mt-8 ${mp.cardPad}`}>
      <summary className="flex min-h-11 cursor-pointer items-center text-base font-semibold text-[#2A2722]">
        Verificerede tilbud i de valgte butikker
      </summary>
      <p className="mt-2 text-sm leading-6 text-[#6B645A]">
        Tilbuddene er tjekket for {OFFERS_VALID}. Størst rabat står øverst.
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
          <TopSavings deals={deals} />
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
