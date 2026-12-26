import { cachedDishTags } from "./recipes";
import type { Dish, NutritionEstimate } from "./types";

const BUILTIN_NUTRITION: Record<string, Omit<NutritionEstimate, "estimated" | "sourceNote">> = {
  "boef-bloede-loeg": { kcal: 640, protein: 36, carbs: 42, fat: 34, fiber: 6 },
  bolognese: { kcal: 610, protein: 32, carbs: 72, fat: 18, fiber: 6 },
  burgere: { kcal: 820, protein: 36, carbs: 68, fat: 42, fiber: 5 },
  "kylling-karry": { kcal: 590, protein: 38, carbs: 58, fat: 20, fiber: 4 },
  "kylling-ovn": { kcal: 520, protein: 42, carbs: 40, fat: 16, fiber: 7 },
  "kyllingefars-pasta": { kcal: 560, protein: 36, carbs: 62, fat: 16, fiber: 6 },
  frikadeller: { kcal: 680, protein: 32, carbs: 48, fat: 36, fiber: 5 },
  millionboef: { kcal: 650, protein: 30, carbs: 55, fat: 32, fiber: 5 },
  koteletter: { kcal: 620, protein: 38, carbs: 45, fat: 28, fiber: 6 },
  fiskenuggets: { kcal: 580, protein: 28, carbs: 55, fat: 24, fiber: 6 },
  "fish-chips": { kcal: 640, protein: 30, carbs: 58, fat: 30, fiber: 6 },
  "rejer-pasta": { kcal: 540, protein: 32, carbs: 68, fat: 14, fiber: 4 },
  laks: { kcal: 610, protein: 38, carbs: 42, fat: 30, fiber: 6 },
  torsk: { kcal: 480, protein: 36, carbs: 40, fat: 16, fiber: 6 },
  kyllingewok: { kcal: 530, protein: 38, carbs: 55, fat: 14, fiber: 7 },
  "pita-kylling": { kcal: 560, protein: 36, carbs: 52, fat: 18, fiber: 5 },
  lasagne: { kcal: 680, protein: 34, carbs: 58, fat: 32, fiber: 5 },
  chili: { kcal: 590, protein: 34, carbs: 62, fat: 18, fiber: 10 },
  tortilla: { kcal: 610, protein: 36, carbs: 58, fat: 22, fiber: 7 },
  "groent-farsbroed": { kcal: 540, protein: 32, carbs: 38, fat: 26, fiber: 7 },
  "rejer-karry": { kcal: 520, protein: 30, carbs: 58, fat: 16, fiber: 5 },
  fiskefrikadeller: { kcal: 510, protein: 32, carbs: 42, fat: 20, fiber: 7 },
  "kylling-pita-ovn": { kcal: 550, protein: 40, carbs: 38, fat: 22, fiber: 7 },
  "tomatsuppe-toast": { kcal: 420, protein: 16, carbs: 48, fat: 16, fiber: 6 },
};

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function estimateFromDishType(dish: Dish): NutritionEstimate {
  const tags = cachedDishTags(dish);
  const haystack = `${dish.title} ${dish.summary} ${dish.ingredients
    .map((ingredient) => ingredient.name)
    .join(" ")}`.toLowerCase();

  let kcal = 540;
  let protein = 28;
  let carbs = 52;
  let fat = 22;
  let fiber = 5;

  if (tags.includes("Fisk") || /fisk|laks|torsk|reje/.test(haystack)) {
    protein += 6;
    fat += 2;
    kcal += 20;
  }
  if (tags.includes("Kylling") || /kylling/.test(haystack)) {
    protein += 8;
    fat -= 2;
  }
  if (tags.includes("Oksekød") || /okse|hakket|frikadelle|bøf/.test(haystack)) {
    protein += 6;
    fat += 8;
    kcal += 60;
  }
  if (tags.includes("Pasta") || /pasta|spaghetti|lasagne|ris/.test(haystack)) {
    carbs += 14;
    kcal += 50;
  }
  if (tags.includes("Vegetar") || /grønt|broccoli|salat|tomat/.test(haystack)) {
    fiber += 2;
    protein -= 4;
  }
  if (/fløde|ost|bearnaise|creme/.test(haystack)) {
    fat += 8;
    kcal += 70;
  }
  if (/pommes|fritter|burger/.test(haystack)) {
    fat += 8;
    carbs += 8;
    kcal += 90;
  }
  if (/rugbrød|fuldkorn/.test(haystack)) {
    fiber += 3;
  }

  return {
    kcal: Math.max(320, Math.round(kcal)),
    protein: Math.max(10, Math.round(protein)),
    carbs: Math.max(15, Math.round(carbs)),
    fat: Math.max(6, Math.round(fat)),
    fiber: Math.max(2, Math.round(fiber)),
    estimated: true,
    sourceNote: "Estimeret ud fra rettens type og ingredienser.",
  };
}

const nutritionCache = new WeakMap<Dish, NutritionEstimate>();

export function nutritionForDish(dish: Dish): NutritionEstimate {
  const cached = nutritionCache.get(dish);
  if (cached) return cached;
  const nutrition = dish.nutrition
    ? dish.nutrition
    : BUILTIN_NUTRITION[dish.id]
      ? {
          ...BUILTIN_NUTRITION[dish.id],
          estimated: true,
          sourceNote:
            "Ca. næringsindhold pr. portion ud fra rettens typiske familiemængder.",
        }
      : estimateFromDishType(dish);
  nutritionCache.set(dish, nutrition);
  return nutrition;
}

export function averageNutrition(dishes: Dish[]): NutritionEstimate | null {
  if (dishes.length === 0) return null;
  const items = dishes.map(nutritionForDish);
  const count = items.length;
  return {
    kcal: Math.round(items.reduce((sum, item) => sum + item.kcal, 0) / count),
    protein: round1(items.reduce((sum, item) => sum + item.protein, 0) / count),
    carbs: round1(items.reduce((sum, item) => sum + item.carbs, 0) / count),
    fat: round1(items.reduce((sum, item) => sum + item.fat, 0) / count),
    fiber: round1(items.reduce((sum, item) => sum + item.fiber, 0) / count),
    estimated: true,
    sourceNote: "Gennemsnit af de valgte retters estimerede portioner.",
  };
}
