import mealPlanJson from "@/data/uge53-madplan.json";
import type { MealPlan, ShoppingListItem } from "./types";

export const mealPlan = mealPlanJson as MealPlan;

export const VALID_DISH_IDS = new Set(mealPlan.dishes.map((dish) => dish.id));

export function sortIds(ids: number[]): number[] {
  return [...new Set(ids)].sort((a, b) => a - b);
}

export function parseRetterParam(value: string | null): number[] {
  if (value === null) {
    return sortIds(mealPlan.defaultSelectedIds);
  }

  if (value.trim() === "") {
    return [];
  }

  const parsed = value
    .split(",")
    .map((part) => Number(part.trim()))
    .filter((id) => Number.isInteger(id) && VALID_DISH_IDS.has(id));

  return sortIds(parsed);
}

export function retterQuery(ids: number[]): string {
  return sortIds(ids).join(",");
}

export function formatDishRefs(ids: number[]): string {
  return sortIds(ids)
    .map((id) => `#${id}`)
    .join(", ");
}

export function formatKr(value: number): string {
  return `${new Intl.NumberFormat("da-DK", {
    maximumFractionDigits: 2,
  }).format(value)} kr`;
}

function uniquePreserve(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    if (!seen.has(value)) {
      seen.add(value);
      result.push(value);
    }
  }
  return result;
}

function splitStores(store: string): string[] {
  return store
    .split("/")
    .map((part) => part.trim())
    .filter(Boolean);
}

export function buildShoppingList(selectedIds: number[]): ShoppingListItem[] {
  const selected = new Set(selectedIds);
  const items = new Map<string, ShoppingListItem>();

  for (const dish of mealPlan.dishes) {
    if (!selected.has(dish.id)) continue;

    for (const ingredient of dish.ingredients) {
      const existing = items.get(ingredient.name);
      const isOffer = Boolean(ingredient.offerPrice);
      const numericOffer =
        typeof ingredient.numericOffer === "number"
          ? ingredient.numericOffer
          : null;

      if (!existing) {
        items.set(ingredient.name, {
          name: ingredient.name,
          amounts: [ingredient.amount],
          dishIds: [dish.id],
          stores: ingredient.store ? uniquePreserve(splitStores(ingredient.store)) : [],
          offerPrices: ingredient.offerPrice ? [ingredient.offerPrice] : [],
          numericOffer,
          isOffer,
        });
        continue;
      }

      existing.amounts = uniquePreserve([...existing.amounts, ingredient.amount]);
      existing.dishIds = sortIds([...existing.dishIds, dish.id]);
      if (ingredient.store) {
        existing.stores = uniquePreserve([
          ...existing.stores,
          ...splitStores(ingredient.store),
        ]);
      }
      if (ingredient.offerPrice) {
        existing.offerPrices = uniquePreserve([
          ...existing.offerPrices,
          ingredient.offerPrice,
        ]);
        existing.isOffer = true;
      }
      if (numericOffer !== null) {
        existing.numericOffer =
          existing.numericOffer === null
            ? numericOffer
            : Math.max(existing.numericOffer, numericOffer);
      }
    }
  }

  return [...items.values()].sort((a, b) => {
    if (a.isOffer !== b.isOffer) return a.isOffer ? -1 : 1;
    return a.name.localeCompare(b.name, "da");
  });
}

export function offerTotal(items: ShoppingListItem[]): number {
  return items.reduce((sum, item) => sum + (item.numericOffer ?? 0), 0);
}

export function shoppingListPlainText(selectedIds: number[]): string {
  const selectedDishes = mealPlan.dishes.filter((dish) =>
    selectedIds.includes(dish.id),
  );
  const items = buildShoppingList(selectedIds);
  const total = offerTotal(items);

  const lines = [
    mealPlan.title,
    `${mealPlan.period} · ${mealPlan.servings}`,
    `Tilbud gælder ${mealPlan.offersValid}`,
    "",
    "Valgte retter:",
  ];

  if (selectedDishes.length === 0) {
    lines.push("Ingen retter valgt.");
  } else {
    for (const dish of selectedDishes) {
      lines.push(`${dish.id}. ${dish.title}`);
    }
  }

  lines.push("", "Indkøbsliste:");

  if (items.length === 0) {
    lines.push("Ingen varer.");
  } else {
    for (const item of items) {
      const amount = item.amounts.join(" + ");
      const dishes = formatDishRefs(item.dishIds);
      const price = item.isOffer
        ? `${item.stores.join(" / ")} · ${item.offerPrices.join(" / ")}`
        : "Basisvare";
      lines.push(`- ${item.name} — ${amount} (${dishes}) — ${price}`);
    }
  }

  lines.push("", `Ca. tilbudspris: ${formatKr(total)}`);
  return lines.join("\n");
}
