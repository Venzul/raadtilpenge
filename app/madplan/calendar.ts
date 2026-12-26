import mealPlanJson from "@/data/uge53-madplan.json";
import type { BusyDayNote, WeekdayId } from "./types";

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
