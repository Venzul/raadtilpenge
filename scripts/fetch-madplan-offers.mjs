const LAT = 57.105;
const LNG = 10.025;
const RADIUS = 25000;
const TJEK = "https://squid-api.tjek.com/v2";
const UA =
  "Mozilla/5.0 (compatible; raadtilpenge-madplan/1.0; +https://raadtilpenge.vercel.app)";

const STORES = [
  { name: "Rema 1000", dealerId: "11deC" },
  { name: "Netto", dealerId: "9ba51" },
  { name: "SuperBrugsen", dealerId: "0b1e8" },
  { name: "Kvickly", dealerId: "c1edq" },
  { name: "Lidl", dealerId: "71c90" },
];

const EXCLUDED = /legetøj|legetoj|opskrift|inspiration|madskole|mad ud af huset|julekatalog|nonfood|\bvin\b/i;
const SKIP_NEMLIG = new Set([
  "husholdning",
  "pleje",
  "baby, børn og legetøj",
  "dyremad og tilbehør",
  "blomster og planter",
  "kiosk",
  "vin og spiritus",
]);

async function getJson(url) {
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": UA },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response.json();
}

function locationQuery() {
  return `r_lat=${LAT}&r_lng=${LNG}&r_radius=${RADIUS}`;
}

function isCurrentCatalog(catalog, now) {
  if (!catalog?.id || (catalog.offer_count ?? 0) <= 0) return false;
  if (EXCLUDED.test(catalog.label ?? "")) return false;
  const till = catalog.run_till ? Date.parse(catalog.run_till) : NaN;
  if (Number.isFinite(till) && till < now.getTime()) return false;
  return true;
}

async function fetchCatalogOffers(catalogId) {
  const offers = [];
  let offset = 0;
  while (offset <= 1000) {
    const page = await getJson(
      `${TJEK}/offers?catalog_id=${encodeURIComponent(catalogId)}&limit=100&offset=${offset}&${locationQuery()}`,
    );
    if (!Array.isArray(page) || page.length === 0) break;
    offers.push(...page);
    if (page.length < 100) break;
    offset += 100;
  }
  return offers;
}

async function fetchNemlig() {
  const response = await fetch("https://www.nemlig.com/tilbud", {
    headers: { Accept: "text/html", "User-Agent": UA },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} for Nemlig tilbud`);
  const html = await response.text();
  const match = html.match(
    /<script id="ng-state" type="application\/json">([\s\S]*?)<\/script>/,
  );
  if (!match) throw new Error("Nemlig ng-state missing");
  const state = JSON.parse(match[1]);
  const blocks = state?.["cms-page-data:/tilbud"]?.pageContent ?? [];
  const seen = new Set();
  const offers = [];
  for (const block of blocks) {
    if (block?.contentType !== "ProductList") continue;
    const title = (block.header?.title ?? block.header ?? "").toString().trim();
    if (SKIP_NEMLIG.has(title.toLowerCase())) continue;
    for (const product of block.products ?? []) {
      if (!product?.id || seen.has(product.id) || !(product.price > 0)) continue;
      seen.add(product.id);
      offers.push(product);
    }
  }
  return offers;
}

const now = new Date();
console.log(`Fetching current offers at ${now.toISOString()}`);
let failed = false;

for (const store of STORES) {
  try {
    const catalogs = (
      await getJson(
        `${TJEK}/catalogs?dealer_id=${store.dealerId}&${locationQuery()}&limit=24`,
      )
    ).filter((catalog) => isCurrentCatalog(catalog, now));
    console.log(
      `${store.name}: ${catalogs.length} catalog(s) · ${catalogs
        .map((catalog) => `${catalog.id} (${catalog.label})`)
        .join(", ")}`,
    );
    for (const catalog of catalogs) {
      const offers = await fetchCatalogOffers(catalog.id);
      const withPre = offers.filter((offer) => offer?.pricing?.pre_price);
      const sample = offers[0];
      console.log(
        `  ${catalog.id}: ${offers.length} offers · ${withPre.length} with pre-price`,
      );
      if (sample) {
        console.log(
          `  sample: ${sample.heading} · ${sample.pricing?.price} kr` +
            (sample.pricing?.pre_price ? ` før ${sample.pricing.pre_price} kr` : ""),
        );
      }
    }
  } catch (error) {
    failed = true;
    console.error(`${store.name}: FAILED · ${error.message}`);
  }
}

try {
  const offers = await fetchNemlig();
  const withNormal = offers.filter(
    (product) => product.priceOriginal && product.priceOriginal > product.price,
  );
  const sample = offers[0];
  console.log(
    `Nemlig.com: ${offers.length} offers · ${withNormal.length} with normal price`,
  );
  if (sample) {
    console.log(
      `  sample: ${sample.title} · ${(sample.price / 100).toFixed(2)} kr` +
        (sample.priceOriginal
          ? ` før ${(sample.priceOriginal / 100).toFixed(2)} kr`
          : ""),
    );
  }
} catch (error) {
  failed = true;
  console.error(`Nemlig.com: FAILED · ${error.message}`);
}

if (failed) process.exitCode = 1;
