import mealPlanJson from "@/data/uge53-madplan.json";
import type { BusyDayNote, WeekdayId } from "./types";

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

function utcDate(day: CalendarDay): Date {
  return new Date(Date.UTC(day.year, day.month - 1, day.day));
}

function addCalendarDays(day: CalendarDay, days: number): CalendarDay {
  const next = new Date(Date.UTC(day.year, day.month - 1, day.day + days));
  return {
    year: next.getUTCFullYear(),
    month: next.getUTCMonth() + 1,
    day: next.getUTCDate(),
  };
}

function mondayIndex(day: CalendarDay): number {
  return (utcDate(day).getUTCDay() + 6) % 7;
}

function formatDayMonth(day: CalendarDay): string {
  return `${day.day}/${day.month}`;
}

function isoWeekNumber(day: CalendarDay): number {
  const date = utcDate(day);
  const weekday = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - weekday);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export function plannedWeekMonday(now = new Date()): CalendarDay {
  const today = copenhagenDay(now);
  const index = mondayIndex(today);
  const offset = index >= 5 ? 7 - index : -index;
  return addCalendarDays(today, offset);
}

const PLANNED_WEEKDAY_IDS: WeekdayId[] = [
  "mandag",
  "tirsdag",
  "onsdag",
  "torsdag",
  "fredag",
  "lordag",
  "sondag",
];

export type PlannedWeekInfo = {
  weekNumber: number;
  rangeLabel: string;
  headerLabel: string;
  dateByDay: Record<WeekdayId, string>;
  isoDateByDay: Record<WeekdayId, string>;
};

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function isoDate(day: CalendarDay): string {
  return `${day.year}-${pad2(day.month)}-${pad2(day.day)}`;
}

export function plannedWeekInfo(now = new Date()): PlannedWeekInfo {
  const monday = plannedWeekMonday(now);
  const sunday = addCalendarDays(monday, 6);
  const weekNumber = isoWeekNumber(monday);
  const rangeLabel = `${formatDayMonth(monday)} – ${formatDayMonth(sunday)}`;
  const dateByDay = {} as Record<WeekdayId, string>;
  const isoDateByDay = {} as Record<WeekdayId, string>;
  PLANNED_WEEKDAY_IDS.forEach((id, index) => {
    const day = addCalendarDays(monday, index);
    dateByDay[id] = formatDayMonth(day);
    isoDateByDay[id] = isoDate(day);
  });
  return {
    weekNumber,
    rangeLabel,
    headerLabel: `Uge ${weekNumber} · ${rangeLabel}`,
    dateByDay,
    isoDateByDay,
  };
}

const WEEKDAY_IDS: WeekdayId[] = [
  "mandag",
  "tirsdag",
  "onsdag",
  "torsdag",
  "fredag",
  "lordag",
  "sondag",
];

function isWeekdayId(value: string): value is WeekdayId {
  return (WEEKDAY_IDS as string[]).includes(value);
}

const rawBusyDays = Array.isArray(
  (mealPlanJson as { busyDays?: unknown }).busyDays,
)
  ? ((mealPlanJson as { busyDays: Array<{ day?: string; note?: string }> })
      .busyDays ?? [])
  : [];

export const WEEK_BUSY_NOTES: BusyDayNote[] = rawBusyDays
  .filter((entry) => entry.day && isWeekdayId(entry.day))
  .map((entry) => ({
    day: entry.day as WeekdayId,
    note: String(entry.note ?? "").trim(),
  }));

export const DEFAULT_BUSY_DAYS: WeekdayId[] = WEEK_BUSY_NOTES.map(
  (entry) => entry.day,
);

export function busyNoteForDay(day: WeekdayId): string | null {
  return WEEK_BUSY_NOTES.find((entry) => entry.day === day)?.note || null;
}
