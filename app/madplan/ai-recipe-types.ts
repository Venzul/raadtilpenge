import type { RecipeTag } from "./types";

export type AiRecipeSuggestion = {
  title: string;
  summary: string;
  prepMinutes: number;
  tags: RecipeTag[];
  ingredients: string[];
  steps: string[];
};

export function stepsToNotes(steps: string[]): string {
  return steps
    .map((step, index) => `${index + 1}. ${step.replace(/^\d+[\).\s-]+/, "").trim()}`)
    .join("\n");
}

export function slugifyRecipeTitle(title: string): string {
  return (
    title
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9æøå]+/gi, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 36) || "ret"
  );
}

export function aiRecipeCatalogId(
  title: string,
  ingredients: string[],
): string {
  let hash = 2166136261;
  const seed = `${title}|${ingredients.join("|")}`;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const short = (hash >>> 0).toString(36).slice(0, 6);
  return `ai-${slugifyRecipeTitle(title)}-${short}`;
}