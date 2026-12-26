import type { StoreId, StoreOption } from "./types";

export type StoreFlyer = {
  releaseLabel: string;
  flyerUrl: string;
};

export const STORES: StoreOption[] = [
  { id: "rema1000", label: "Rema 1000" },
  { id: "superbrugsen", label: "SuperBrugsen" },
  { id: "kvickly", label: "Kvickly" },
  { id: "netto", label: "Netto" },
  { id: "lidl", label: "Lidl" },
  { id: "nemlig", label: "Nemlig.com" },
  { id: "foetex", label: "Føtex" },
  { id: "bilka", label: "Bilka" },
  { id: "meny", label: "Meny" },
  { id: "365discount", label: "365discount" },
  { id: "spar", label: "Spar" },
  { id: "minkobmand", label: "Min Købmand" },
  { id: "lovbjerg", label: "Løvbjerg" },
  { id: "brugsen", label: "Brugsen" },
  { id: "abclavpris", label: "ABC Lavpris" },
];

export const STORE_FLYERS: Record<StoreId, StoreFlyer> = {
  rema1000: {
    releaseLabel: "Ny avis søndag",
    flyerUrl: "https://rema1000.dk/avis",
  },
  superbrugsen: {
    releaseLabel: "Ny avis fredag",
    flyerUrl: "https://superbrugsen.coop.dk/avis/",
  },
  kvickly: {
    releaseLabel: "Ny avis fredag",
    flyerUrl: "https://kvickly.coop.dk/avis/",
  },
  netto: {
    releaseLabel: "Ny avis lørdag",
    flyerUrl: "https://netto.dk/netto-avisen/",
  },
  lidl: {
    releaseLabel: "Ny avis søndag",
    flyerUrl: "https://www.lidl.dk/tilbudsavis",
  },
  nemlig: {
    releaseLabel: "Nye tilbud mandag",
    flyerUrl: "https://www.nemlig.com/tilbud",
  },
  foetex: {
    releaseLabel: "Ny avis fredag",
    flyerUrl: "https://www.foetex.dk/foetex-avis/",
  },
  bilka: {
    releaseLabel: "Ny avis fredag",
    flyerUrl: "https://www.bilka.dk/bilkaavisen/",
  },
  meny: {
    releaseLabel: "Ny avis fredag",
    flyerUrl: "https://meny.dk/ugensavis",
  },
  "365discount": {
    releaseLabel: "Ny avis fredag",
    flyerUrl: "https://365discount.coop.dk/365avis/",
  },
  spar: {
    releaseLabel: "Ny avis fredag",
    flyerUrl: "https://spar.dk/ugensavis",
  },
  minkobmand: {
    releaseLabel: "Ny avis fredag",
    flyerUrl: "https://www.minkobmand.dk/ugensavis",
  },
  lovbjerg: {
    releaseLabel: "Ny avis fredag",
    flyerUrl: "https://www.lovbjerg.dk/avis/denne-uges-avis",
  },
  brugsen: {
    releaseLabel: "Ny avis fredag",
    flyerUrl: "https://brugsen.coop.dk/avis/",
  },
  abclavpris: {
    releaseLabel: "Ny avis onsdag",
    flyerUrl: "https://www.abc-lavpris.dk/",
  },
};

export const DEFAULT_STORE_IDS: StoreId[] = [
  "rema1000",
  "superbrugsen",
  "kvickly",
  "netto",
  "lidl",
];

export const STORE_LABELS: Record<StoreId, string> = Object.fromEntries(
  STORES.map((store) => [store.id, store.label]),
) as Record<StoreId, string>;

const STORE_ALIASES: Record<string, StoreId[]> = {
  "rema 1000": ["rema1000"],
  rema: ["rema1000"],
  superbrugsen: ["superbrugsen"],
  kvickly: ["kvickly"],
  netto: ["netto"],
  lidl: ["lidl"],
  nemlig: ["nemlig"],
  "nemlig.com": ["nemlig"],
  føtex: ["foetex"],
  foetex: ["foetex"],
  bilka: ["bilka"],
  meny: ["meny"],
  "365discount": ["365discount"],
  spar: ["spar"],
  "min købmand": ["minkobmand"],
  løvbjerg: ["lovbjerg"],
  brugsen: ["brugsen"],
  "abc lavpris": ["abclavpris"],
};

export function storeIdsFromLabel(label: string): StoreId[] {
  const parts = label
    .split(/[/,&]| og /i)
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
  const ids = new Set<StoreId>();
  for (const part of parts) {
    for (const id of STORE_ALIASES[part] ?? []) ids.add(id);
  }
  return [...ids];
}

export function labelsForStores(ids: StoreId[]): string {
  return ids.map((id) => STORE_LABELS[id]).join(" / ");
}
