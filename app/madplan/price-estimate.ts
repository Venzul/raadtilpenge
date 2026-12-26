import { normalizeFoodName } from "./pantry";

/** Typical cheapest Rema 1000 / Netto / Lidl pack price before the pessimistic markup. */
type PriceEntry = {
  aliases: string[];
  cheapestKr: number;
};

const PESSIMISTIC_FACTOR = 1.13;
const FALLBACK_CHEAPEST_KR = 20;

const PRICE_CATALOG: PriceEntry[] = [
  // Dairy
  { aliases: ["sødmælk", "letmælk", "minimælk", "skummetmælk", "mælk"], cheapestKr: 14 },
  { aliases: ["yoghurt", "ymer", "a38", "tykmælk"], cheapestKr: 19 },
  { aliases: ["skyr"], cheapestKr: 18 },
  { aliases: ["æg", "æggebakker"], cheapestKr: 18 },
  { aliases: ["smør", "kærgården", "bakkedal"], cheapestKr: 16 },
  { aliases: ["piskefløde", "madlavningsfløde", "fløde"], cheapestKr: 13 },
  { aliases: ["creme fraiche", "fraiche"], cheapestKr: 12 },
  { aliases: ["revet ost", "revet mozzarella"], cheapestKr: 20 },
  { aliases: ["parmesan"], cheapestKr: 22 },
  { aliases: ["mozzarella"], cheapestKr: 16 },
  { aliases: ["cheddar"], cheapestKr: 20 },
  { aliases: ["ost"], cheapestKr: 28 },
  { aliases: ["kærnemælk"], cheapestKr: 13 },
  { aliases: ["kokosmælk", "kokos mælk"], cheapestKr: 9 },

  // Meat, poultry, fish
  { aliases: ["hakket oksekød", "hakket okse"], cheapestKr: 35 },
  { aliases: ["hakket kylling"], cheapestKr: 28 },
  { aliases: ["hakket kalv/gris", "hakket kalv gris", "hakket gris", "hakket kød"], cheapestKr: 25 },
  { aliases: ["kyllingefilet", "kyllingebrystfilet", "kyllingebryst", "kylling"], cheapestKr: 32 },
  { aliases: ["koteletter", "kotelet"], cheapestKr: 32 },
  { aliases: ["mørbrad", "svinemørbrad"], cheapestKr: 48 },
  { aliases: ["oksesteg", "gammeldags oksesteg"], cheapestKr: 85 },
  { aliases: ["culotte", "okseculotte"], cheapestKr: 70 },
  { aliases: ["ribeye", "højreb", "højrebsfilet"], cheapestKr: 75 },
  { aliases: ["bacon", "bacontern"], cheapestKr: 18 },
  { aliases: ["pølser", "pølse"], cheapestKr: 18 },
  { aliases: ["leverpostej"], cheapestKr: 14 },
  { aliases: ["laksefilet", "laks"], cheapestKr: 65 },
  { aliases: ["torskefilet", "torsk"], cheapestKr: 72 },
  { aliases: ["rejer"], cheapestKr: 32 },
  { aliases: ["fiske nuggets", "fiskenuggets", "fiske-nuggets"], cheapestKr: 22 },
  { aliases: ["fish chips", "fish & chips"], cheapestKr: 28 },
  { aliases: ["fisk"], cheapestKr: 38 },
  { aliases: ["tun"], cheapestKr: 11 },

  // Vegetables and fruit
  { aliases: ["babykartofler", "babykartoffel"], cheapestKr: 13 },
  { aliases: ["kartofler", "kartoffel"], cheapestKr: 12 },
  { aliases: ["rødløg"], cheapestKr: 9 },
  { aliases: ["løg"], cheapestKr: 7 },
  { aliases: ["gulerødder", "gulerod"], cheapestKr: 9 },
  { aliases: ["cherry blommetomater", "cherrytomater", "blommetomater"], cheapestKr: 11 },
  { aliases: ["tomat", "tomater"], cheapestKr: 12 },
  { aliases: ["agurk"], cheapestKr: 9 },
  { aliases: ["salat", "hovedsalat"], cheapestKr: 11 },
  { aliases: ["broccoli"], cheapestKr: 13 },
  { aliases: ["squash"], cheapestKr: 11 },
  { aliases: ["peberfrugt"], cheapestKr: 11 },
  { aliases: ["champignon", "svampe"], cheapestKr: 13 },
  { aliases: ["asparges"], cheapestKr: 20 },
  { aliases: ["avocado"], cheapestKr: 12 },
  { aliases: ["citron"], cheapestKr: 5 },
  { aliases: ["hvidløg"], cheapestKr: 7 },
  { aliases: ["persille"], cheapestKr: 9 },
  { aliases: ["dild"], cheapestKr: 9 },
  { aliases: ["ærter"], cheapestKr: 11 },
  { aliases: ["majs", "majskerner"], cheapestKr: 8 },
  { aliases: ["rodfrugter"], cheapestKr: 15 },
  { aliases: ["råkost"], cheapestKr: 13 },
  { aliases: ["wokgrønt", "wok grønt"], cheapestKr: 18 },
  { aliases: ["æbler", "æble"], cheapestKr: 13 },
  { aliases: ["banan", "bananer"], cheapestKr: 12 },
  { aliases: ["bær"], cheapestKr: 20 },
  { aliases: ["spinat"], cheapestKr: 12 },
  { aliases: ["porre", "porrer"], cheapestKr: 10 },
  { aliases: ["selleri"], cheapestKr: 10 },
  { aliases: ["blomkål"], cheapestKr: 12 },
  { aliases: ["spidskål", "hvidkål", "rødkål"], cheapestKr: 10 },

  // Bread
  { aliases: ["rugbrød"], cheapestKr: 14 },
  { aliases: ["toast", "toastbrød"], cheapestKr: 12 },
  { aliases: ["burgerboller"], cheapestKr: 10 },
  { aliases: ["boller"], cheapestKr: 12 },
  { aliases: ["pita", "pitabrød"], cheapestKr: 12 },
  { aliases: ["tortillas", "tortilla"], cheapestKr: 12 },
  { aliases: ["flutes", "flute"], cheapestKr: 10 },

  // Pasta, rice, dry goods
  { aliases: ["spaghetti"], cheapestKr: 10 },
  { aliases: ["lasagneplader", "lasagne"], cheapestKr: 12 },
  { aliases: ["pasta"], cheapestKr: 10 },
  { aliases: ["ris"], cheapestKr: 12 },
  { aliases: ["nudler"], cheapestKr: 10 },
  { aliases: ["havregryn"], cheapestKr: 11 },
  { aliases: ["hvedemel", "mel"], cheapestKr: 8 },
  { aliases: ["sukker"], cheapestKr: 10 },

  // Canned goods
  { aliases: ["hakkede tomater", "flåede tomater", "dåsetomater"], cheapestKr: 7 },
  { aliases: ["tomatpuré", "tomatpure"], cheapestKr: 7 },
  { aliases: ["kidneybønner", "bønner"], cheapestKr: 7 },
  { aliases: ["kokos"], cheapestKr: 9 },

  // Sauces, spices, oils
  { aliases: ["ketchup"], cheapestKr: 12 },
  { aliases: ["remoulade"], cheapestKr: 12 },
  { aliases: ["soya", "sojasauce"], cheapestKr: 14 },
  { aliases: ["sovs"], cheapestKr: 11 },
  { aliases: ["bouillon", "oksebouillon", "hønsebouillon"], cheapestKr: 9 },
  { aliases: ["kulør"], cheapestKr: 10 },
  { aliases: ["karry"], cheapestKr: 12 },
  { aliases: ["bearnaise"], cheapestKr: 14 },
  { aliases: ["dressing"], cheapestKr: 12 },
  { aliases: ["olivenolie"], cheapestKr: 32 },
  { aliases: ["olie"], cheapestKr: 18 },
  { aliases: ["salt"], cheapestKr: 6 },
  {
    aliases: [
      "peber",
      "sort peber",
      "stødt peber",
      "kværnet peber",
      "peberkorn",
      "peber krydderi",
    ],
    cheapestKr: 10,
  },
  { aliases: ["paprika"], cheapestKr: 10 },
  { aliases: ["oregano"], cheapestKr: 10 },
  { aliases: ["basilikum"], cheapestKr: 10 },
  { aliases: ["timian"], cheapestKr: 10 },
  { aliases: ["spidskommen"], cheapestKr: 10 },
  { aliases: ["chili"], cheapestKr: 10 },
  { aliases: ["vand", "postevand", "hanevand", "kogevand"], cheapestKr: 0 },

  // Frozen, snacks, drinks
  { aliases: ["pommes frites", "pommes", "fritter"], cheapestKr: 12 },
  { aliases: ["is"], cheapestKr: 22 },
  { aliases: ["juice"], cheapestKr: 14 },
  { aliases: ["sodavand"], cheapestKr: 10 },
  { aliases: ["kaffe"], cheapestKr: 32 },
  { aliases: ["chips"], cheapestKr: 14 },
  { aliases: ["chokolade"], cheapestKr: 16 },

  // Household extras
  { aliases: ["toiletpapir", "wc-papir", "wc papir", "toiletpapir"], cheapestKr: 31 },
  { aliases: ["køkkenrulle", "køkkenruller", "køkken rulle"], cheapestKr: 22 },
  { aliases: ["opvasketabs", "opvasketabletter", "opvasketabs"], cheapestKr: 43 },
  { aliases: ["opvaskemiddel"], cheapestKr: 18 },
  { aliases: ["vaskemiddel", "vaskepulver"], cheapestKr: 40 },
  { aliases: ["skyllemiddel"], cheapestKr: 22 },
  { aliases: ["håndsæbe", "handsaebe", "hånd sæbe"], cheapestKr: 16 },
  { aliases: ["bleer", "ble"], cheapestKr: 79 },
  { aliases: ["tandpasta"], cheapestKr: 14 },
  { aliases: ["shampoo"], cheapestKr: 18 },
  { aliases: ["affaldsposer", "skraldeposer"], cheapestKr: 16 },
  { aliases: ["rengøring", "universalrengøring"], cheapestKr: 18 },
];

const ALIAS_INDEX = PRICE_CATALOG.flatMap((entry) =>
  entry.aliases.map((alias) => ({
    alias: normalizeFoodName(alias),
    canonical: entry.aliases[0],
    cheapestKr: entry.cheapestKr,
  })),
).sort((a, b) => b.alias.length - a.alias.length);

export function pessimisticKr(cheapestKr: number): number {
  if (cheapestKr <= 0) return 0;
  return Math.max(1, Math.ceil(cheapestKr * PESSIMISTIC_FACTOR));
}

function aliasMatches(haystack: string, alias: string): boolean {
  if (!alias) return false;
  if (haystack === alias) return true;
  return ` ${haystack} `.includes(` ${alias} `);
}

function catalogMatch(name: string) {
  const haystack = normalizeFoodName(name);
  if (!haystack) return null;
  for (const entry of ALIAS_INDEX) {
    if (aliasMatches(haystack, entry.alias)) return entry;
  }
  return null;
}

export function catalogCanonicalName(name: string): string | null {
  return catalogMatch(name)?.canonical ?? null;
}

export function estimateGroceryPrice(name: string): number {
  const haystack = normalizeFoodName(name);
  if (!haystack) return pessimisticKr(FALLBACK_CHEAPEST_KR);
  const match = catalogMatch(name);
  if (match) return pessimisticKr(match.cheapestKr);
  return pessimisticKr(FALLBACK_CHEAPEST_KR);
}

export function parsePackQuantity(amount: string): number {
  const match = amount
    .trim()
    .match(/^(\d+)\s*(pk|pakker?|stk|poser?|dåser?|glas|flasker?|bakker?)\b/i);
  if (!match) return 1;
  const quantity = Number(match[1]);
  if (!Number.isFinite(quantity) || quantity < 1) return 1;
  return Math.min(20, Math.round(quantity));
}

export function formatCaKr(value: number): string {
  return `ca. ${new Intl.NumberFormat("da-DK", {
    maximumFractionDigits: 0,
  }).format(value)} kr`;
}
