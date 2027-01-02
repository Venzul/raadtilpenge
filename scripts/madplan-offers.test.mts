import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeTjekUnitPrice,
  isCurrentCatalog,
  isGroceryOfferName,
  isLongRunningCatalog,
  normalizeOfferName,
  oreToKroner,
  parseNemligProduct,
  parseTjekOffer,
  type ParsedCatalog,
} from "../app/lib/madplan-offer-parse.ts";
import {
  formatLowestSeenHint,
  judgeOfferAgainstHistory,
  type HistoryObservation,
} from "../app/lib/madplan-offer-history.ts";
import { isCronAuthorized } from "../app/lib/cron-auth.ts";

const catalog: ParsedCatalog = {
  store: "Lidl",
  storeId: "lidl",
  catalogId: "cat-1",
  label: "Uge 53",
  validFrom: "2026-12-26T23:00:00.000Z",
  validTo: "2026-12-31T22:59:59.000Z",
  offerCount: 1,
  sourceUrl: "https://example.test/catalog",
};

describe("madplan offer parsing", () => {
  it("normalizes Danish offer names", () => {
    assert.equal(
      normalizeOfferName("Hakket oksekød 4–7% (1 kg)"),
      "hakket oksekød 4 7",
    );
  });

  it("keeps the store pre-price as normal price", () => {
    const parsed = parseTjekOffer(
      {
        id: "offer-1",
        heading: "TASTINO Briocheburgerboller",
        pricing: { price: 10, pre_price: 12.5, currency: "DKK" },
        quantity: {
          unit: { symbol: "g", si: { symbol: "kg", factor: 0.001 } },
          size: { from: 250, to: 250 },
          pieces: { from: 1, to: 1 },
        },
        run_from: catalog.validFrom ?? undefined,
        run_till: catalog.validTo ?? undefined,
        catalog_id: catalog.catalogId,
      },
      {
        storeId: "lidl",
        store: "Lidl",
        dealerId: "71c90",
        flyerUrl: "https://www.lidl.dk/tilbudsavis",
      },
      catalog,
    );
    assert.ok(parsed);
    assert.equal(parsed.normalPrice, 12.5);
    assert.equal(parsed.unitPrice, 40);
    assert.equal(parsed.unitPriceUnit, "kg");
  });

  it("converts Nemlig øre prices and keeps original price", () => {
    assert.equal(oreToKroner(10500), 105);
    const parsed = parseNemligProduct(
      {
        id: "5027568",
        title: "Hakket oksekød 4-7%",
        description: "1 kg / Danish Crown",
        price: 10500,
        priceOriginal: 11469,
        pricePerUnit: { value: 10500, unitType: "Weight" },
        unitOfMeasure: "Kg.",
      },
      {
        ...catalog,
        store: "Nemlig.com",
        storeId: "nemlig",
        catalogId: "nemlig-2026-12-29",
      },
      "Skarp pris",
    );
    assert.ok(parsed);
    assert.equal(parsed.offerPrice, 105);
    assert.equal(parsed.normalPrice, 114.69);
    assert.equal(parsed.brand, "Danish Crown");
  });

  it("skips toy catalogs and empty catalogs", () => {
    const now = new Date("2026-12-29T08:00:00.000Z");
    assert.equal(
      isCurrentCatalog(
        {
          id: "toys",
          label: "Legetøjskatalog",
          offer_count: 175,
          run_from: "2026-11-26T23:00:00+0000",
          run_till: "2026-12-31T22:59:59+0000",
        },
        now,
      ),
      false,
    );
    assert.equal(
      isCurrentCatalog(
        {
          id: "weekly",
          label: "Uge 53",
          offer_count: 159,
          run_from: "2026-12-26T23:00:00+0000",
          run_till: "2026-12-31T22:59:59+0000",
        },
        now,
      ),
      true,
    );
    assert.equal(
      isCurrentCatalog(
        {
          id: "wine",
          label: "Velsmagende Vin til Jul og Nytår",
          offer_count: 4,
          run_from: "2026-12-05T23:00:00+0000",
          run_till: "2026-12-31T22:59:59+0000",
        },
        now,
      ),
      false,
    );
  });

  it("treats long-running catalogs separately from weekly flyers", () => {
    assert.equal(
      isLongRunningCatalog(
        "2026-09-29T22:00:00.000Z",
        "2027-12-31T22:59:59.000Z",
      ),
      true,
    );
    assert.equal(
      isLongRunningCatalog(
        "2027-01-01T23:00:00.000Z",
        "2027-01-09T22:59:59.000Z",
      ),
      false,
    );
  });

  it("keeps grocery offers and drops obvious nonfood flyer items", () => {
    assert.equal(isGroceryOfferName("Hakket oksekød (400 g)"), true);
    assert.equal(isGroceryOfferName("Mørbradgryde (450 g)"), true);
    assert.equal(isGroceryOfferName("SILVERCREST Håndstøvsuger (1 pcs)"), false);
    assert.equal(isGroceryOfferName("CRIVIT Sportssko (1 pcs)"), false);
    assert.equal(
      isGroceryOfferName("Spar 720 kr. på internet fra eesyy (1 pcs)"),
      false,
    );
  });

  it("computes unit price from grams", () => {
    const unit = computeTjekUnitPrice(10, {
      quantity: {
        unit: { symbol: "g", si: { symbol: "kg", factor: 0.001 } },
        size: { from: 250, to: 250 },
      },
    });
    assert.deepEqual(unit, { value: 40, unit: "kg" });
  });
});

describe("history judgement", () => {
  const observations: HistoryObservation[] = [
    {
      storeId: "netto",
      normalizedName: "kyllingebrystfilet",
      unitPrice: 90,
      unitPriceUnit: "kg",
      observedAt: "2026-11-02T00:00:00.000Z",
      catalogId: "n1",
      offerId: "a",
    },
    {
      storeId: "netto",
      normalizedName: "kyllingebrystfilet",
      unitPrice: 80,
      unitPriceUnit: "kg",
      observedAt: "2026-11-16T00:00:00.000Z",
      catalogId: "n2",
      offerId: "b",
    },
    {
      storeId: "rema1000",
      normalizedName: "kyllingebrystfilet",
      unitPrice: 70,
      unitPriceUnit: "kg",
      observedAt: "2026-12-01T00:00:00.000Z",
      catalogId: "r1",
      offerId: "c",
    },
  ];

  it("returns null when history is too thin", () => {
    const judgement = judgeOfferAgainstHistory(
      {
        storeId: "netto",
        normalizedName: "kyllingebrystfilet",
        unitPrice: 60,
        unitPriceUnit: "kg",
        catalogId: "now",
        offerId: "now",
        observedAt: "2026-12-28T00:00:00.000Z",
      },
      observations.slice(0, 2),
    );
    assert.equal(judgement, null);
  });

  it("uses across-store history when one store is insufficient", () => {
    const judgement = judgeOfferAgainstHistory(
      {
        storeId: "netto",
        normalizedName: "kyllingebrystfilet",
        unitPrice: 60,
        unitPriceUnit: "kg",
        catalogId: "now",
        offerId: "now",
        observedAt: "2026-12-28T00:00:00.000Z",
      },
      observations,
    );
    assert.ok(judgement);
    assert.equal(judgement.scope, "all-stores");
    assert.equal(judgement.lowestUnitPrice, 70);
    assert.equal(judgement.typicalUnitPrice, 80);
    assert.equal(judgement.verdict, "godt tilbud");
    assert.match(formatLowestSeenHint(judgement) ?? "", /Laveste set: 70 kr\/kg/);
  });
});

describe("cron auth", () => {
  it("rejects missing or wrong bearer tokens", () => {
    const previous = process.env.CRON_SECRET;
    process.env.CRON_SECRET = "test-secret-value";
    try {
      assert.equal(
        isCronAuthorized(new Request("https://example.test", { headers: {} })),
        false,
      );
      assert.equal(
        isCronAuthorized(
          new Request("https://example.test", {
            headers: { authorization: "Bearer wrong" },
          }),
        ),
        false,
      );
      assert.equal(
        isCronAuthorized(
          new Request("https://example.test", {
            headers: { authorization: "Bearer test-secret-value" },
          }),
        ),
        true,
      );
    } finally {
      if (previous === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = previous;
    }
  });
});
