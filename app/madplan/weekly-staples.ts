import type { WeeklyStaple } from "./types";

export const DEFAULT_WEEKLY_STAPLES: WeeklyStaple[] = [
  {
    id: "staple-maelk",
    name: "Mælk",
    quantity: 2,
    enabled: true,
    customPrice: null,
  },
  {
    id: "staple-yoghurt",
    name: "Yoghurt",
    quantity: 3,
    enabled: true,
    customPrice: null,
  },
];

export function newWeeklyStapleId(): string {
  return `staple-${Math.random().toString(36).slice(2, 10)}`;
}

export function clampStapleQuantity(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.max(1, Math.min(20, Math.round(value)));
}

export function asWeeklyStaples(value: unknown): WeeklyStaple[] {
  if (!Array.isArray(value)) {
    return DEFAULT_WEEKLY_STAPLES.map((item) => ({ ...item }));
  }
  const staples: WeeklyStaple[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Partial<WeeklyStaple>;
    const name = typeof raw.name === "string" ? raw.name.trim() : "";
    if (!name) continue;
    const customPrice =
      typeof raw.customPrice === "number" && Number.isFinite(raw.customPrice)
        ? Math.max(1, Math.round(raw.customPrice))
        : null;
    staples.push({
      id:
        typeof raw.id === "string" && raw.id.trim()
          ? raw.id
          : newWeeklyStapleId(),
      name,
      quantity: clampStapleQuantity(
        typeof raw.quantity === "number" ? raw.quantity : 1,
      ),
      enabled: raw.enabled !== false,
      customPrice,
    });
  }
  return staples;
}
