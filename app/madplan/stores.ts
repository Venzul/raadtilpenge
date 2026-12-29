import type { StoreId, StoreOption } from "./types";

export type StoreFlyer = {
  /** Weekday the current flyer starts: 0 = Sunday … 6 = Saturday. */
  releaseWeekday: number;
  flyerUrl: string;
};

const SHORT_WEEKDAYS = ["søn", "man", "tir", "ons", "tor", "fre", "lør"] as const;

type CalendarDay = {
  year: number;
  month: number;
  day: number;
};

function copenhagenDay(now = new Date()): CalendarDay {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Copenhagen",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  return {
    year: value("year"),
    month: value("month"),
    day: value("day"),
  };
}

function weekdayOf(day: CalendarDay): number {
  return new Date(Date.UTC(day.year, day.month - 1, day.day)).getUTCDay();
}

function addCalendarDays(day: CalendarDay, days: number): CalendarDay {
  const next = new Date(Date.UTC(day.year, day.month - 1, day.day + days));
  return {
    year: next.getUTCFullYear(),
    month: next.getUTCMonth() + 1,
    day: next.getUTCDate(),
  };
}

function formatDayMonth(day: CalendarDay): string {
  return `${day.day}/${day.month}`;
}

function formatIsoDayMonth(iso: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Copenhagen",
    day: "numeric",
    month: "numeric",
  }).formatToParts(date);
  const day = parts.find((part) => part.type === "day")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  if (!day || !month) return null;
  return `${day}/${month}`;
}

export function flyerValidityLabel(
  releaseWeekday: number,
  now = new Date(),
  liveValidTo?: string | null,
): string {
  const liveThrough = liveValidTo ? formatIsoDayMonth(liveValidTo) : null;
  const today = copenhagenDay(now);
  const daysSinceStart = (weekdayOf(today) - releaseWeekday + 7) % 7;
  const currentStart = addCalendarDays(today, -daysSinceStart);
  const validThrough = addCalendarDays(currentStart, 6);
  const nextStart = addCalendarDays(currentStart, 7);
  const weekday = SHORT_WEEKDAYS[releaseWeekday] ?? "";
  const through = liveThrough ?? formatDayMonth(validThrough);
  return `Gælder t.o.m. ${through} · Ny avis ${weekday} ${formatDayMonth(nextStart)}`;
}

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
    releaseWeekday: 0,
    flyerUrl: "https://rema1000.dk/avis",
  },
  superbrugsen: {
    releaseWeekday: 5,
    flyerUrl: "https://superbrugsen.coop.dk/avis/",
  },
  kvickly: {
    releaseWeekday: 5,
    flyerUrl: "https://kvickly.coop.dk/avis/",
  },
  netto: {
    releaseWeekday: 6,
    flyerUrl: "https://netto.dk/netto-avisen/",
  },
  lidl: {
    releaseWeekday: 0,
    flyerUrl: "https://www.lidl.dk/tilbudsavis",
  },
  nemlig: {
    releaseWeekday: 1,
    flyerUrl: "https://www.nemlig.com/tilbud",
  },
  foetex: {
    releaseWeekday: 5,
    flyerUrl: "https://www.foetex.dk/foetex-avis/",
  },
  bilka: {
    releaseWeekday: 5,
    flyerUrl: "https://www.bilka.dk/bilkaavisen/",
  },
  meny: {
    releaseWeekday: 5,
    flyerUrl: "https://meny.dk/ugensavis",
  },
  "365discount": {
    releaseWeekday: 5,
    flyerUrl: "https://365discount.coop.dk/365avis/",
  },
  spar: {
    releaseWeekday: 5,
    flyerUrl: "https://spar.dk/ugensavis",
  },
  minkobmand: {
    releaseWeekday: 5,
    flyerUrl: "https://www.minkobmand.dk/ugensavis",
  },
  lovbjerg: {
    releaseWeekday: 5,
    flyerUrl: "https://www.lovbjerg.dk/avis/denne-uges-avis",
  },
  brugsen: {
    releaseWeekday: 5,
    flyerUrl: "https://brugsen.coop.dk/avis/",
  },
  abclavpris: {
    releaseWeekday: 3,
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
