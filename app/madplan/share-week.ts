import type { PlannedWeekInfo } from "./calendar";
import type { Dish, WeekdayId, WeekPlan } from "./types";

const WEEKDAY_SHORT: Record<WeekdayId, string> = {
  mandag: "Man",
  tirsdag: "Tir",
  onsdag: "Ons",
  torsdag: "Tor",
  fredag: "Fre",
  lordag: "Lør",
  sondag: "Søn",
};

export type ShareDay = {
  dayId: WeekdayId;
  label: string;
  dateLabel: string;
  isoDate: string;
  title: string;
  dish: Dish | null;
  leftover: boolean;
};

export function weekShareDays(
  week: WeekPlan,
  days: Array<{ id: WeekdayId; label: string }>,
  dishesById: Map<string, Dish>,
  weekInfo: PlannedWeekInfo,
  leftoverTitleByDay: Partial<Record<WeekdayId, string>> = {},
): ShareDay[] {
  return days.map((day) => {
    const leftoverTitle = leftoverTitleByDay[day.id];
    const dishId = week[day.id];
    const dish = dishId ? dishesById.get(dishId) ?? null : null;
    return {
      dayId: day.id,
      label: day.label,
      dateLabel: weekInfo.dateByDay[day.id],
      isoDate: weekInfo.isoDateByDay[day.id],
      title: leftoverTitle ?? dish?.title ?? "Ingen ret valgt",
      dish,
      leftover: Boolean(leftoverTitle),
    };
  });
}

export function weekShareText(
  weekNumber: number,
  days: ShareDay[],
): string {
  const lines = [`Madplan uge ${weekNumber}:`];
  for (const day of days) {
    lines.push(
      `${WEEKDAY_SHORT[day.dayId]} ${day.dateLabel}: ${day.title}`,
    );
  }
  return lines.join("\n");
}

function icsEscape(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function icsStamp(date = new Date()): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function foldIcsLine(line: string): string {
  if (line.length <= 74) return line;
  const parts = [line.slice(0, 74)];
  let rest = line.slice(74);
  while (rest.length > 0) {
    parts.push(` ${rest.slice(0, 73)}`);
    rest = rest.slice(73);
  }
  return parts.join("\r\n");
}

function eventDescription(day: ShareDay): string {
  const parts: string[] = [];
  if (day.leftover) parts.push("Rester fra dagen før.");
  if (typeof day.dish?.prepMinutes === "number") {
    parts.push(`Tilberedning: ca. ${day.dish.prepMinutes} min.`);
  }
  if (day.dish?.ingredients?.length) {
    parts.push(
      `Ingredienser: ${day.dish.ingredients
        .map((ingredient) =>
          ingredient.amount
            ? `${ingredient.name} (${ingredient.amount})`
            : ingredient.name,
        )
        .join(", ")}`,
    );
  }
  if (day.dish?.notes?.trim()) parts.push(day.dish.notes.trim());
  if (day.dish?.summary?.trim()) parts.push(day.dish.summary.trim());
  return parts.join("\n");
}

export function weekShareIcs(
  weekNumber: number,
  days: ShareDay[],
): string {
  const stamp = icsStamp();
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Raadtilpenge//Madplan//DA",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${icsEscape(`Madplan uge ${weekNumber}`)}`,
    "BEGIN:VTIMEZONE",
    "TZID:Europe/Copenhagen",
    "BEGIN:DAYLIGHT",
    "TZOFFSETFROM:+0100",
    "TZOFFSETTO:+0200",
    "TZNAME:CEST",
    "DTSTART:19700329T020000",
    "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
    "END:DAYLIGHT",
    "BEGIN:STANDARD",
    "TZOFFSETFROM:+0200",
    "TZOFFSETTO:+0100",
    "TZNAME:CET",
    "DTSTART:19701025T030000",
    "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];

  for (const day of days) {
    if (!day.dish && !day.leftover) continue;
    const date = day.isoDate.replace(/-/g, "");
    const uid = `madplan-${date}-${day.dayId}@raadtilpenge`;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;TZID=Europe/Copenhagen:${date}T173000`,
      `DTEND;TZID=Europe/Copenhagen:${date}T181500`,
      `SUMMARY:${icsEscape(`Aftensmad: ${day.title}`)}`,
      `DESCRIPTION:${icsEscape(eventDescription(day))}`,
      "END:VEVENT",
    );
  }

  lines.push("END:VCALENDAR");
  return `${lines.map(foldIcsLine).join("\r\n")}\r\n`;
}

export function downloadIcsFile(filename: string, contents: string) {
  const blob = new Blob([contents], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
