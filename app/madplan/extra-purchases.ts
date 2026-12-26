import type { ExtraPurchase } from "./types";

export function newExtraPurchaseId(): string {
  return `extra-${Math.random().toString(36).slice(2, 10)}`;
}

export function clampExtraQuantity(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.max(1, Math.min(20, Math.round(value)));
}

export function asExtraPurchases(value: unknown): ExtraPurchase[] {
  if (!Array.isArray(value)) return [];
  const items: ExtraPurchase[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Partial<ExtraPurchase>;
    const name = typeof raw.name === "string" ? raw.name.trim() : "";
    if (!name) continue;
    const customPrice =
      typeof raw.customPrice === "number" && Number.isFinite(raw.customPrice)
        ? Math.max(1, Math.round(raw.customPrice))
        : null;
    items.push({
      id:
        typeof raw.id === "string" && raw.id.trim()
          ? raw.id
          : newExtraPurchaseId(),
      name,
      quantity: clampExtraQuantity(
        typeof raw.quantity === "number" ? raw.quantity : 1,
      ),
      customPrice,
    });
  }
  return items;
}
