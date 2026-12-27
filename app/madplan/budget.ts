export const DEFAULT_WEEKLY_BUDGET_DKK = 500;
export const MIN_WEEKLY_BUDGET_DKK = 200;
export const MAX_WEEKLY_BUDGET_DKK = 1200;

export function asWeeklyBudgetDkk(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return null;
  return Math.max(
    MIN_WEEKLY_BUDGET_DKK,
    Math.min(MAX_WEEKLY_BUDGET_DKK, Math.round(parsed)),
  );
}

export function budgetStatus(
  buyTotal: number,
  budget: number,
): {
  over: boolean;
  delta: number;
  label: string;
  ratio: number;
} {
  const delta = Math.round(budget - buyTotal);
  const over = buyTotal > budget;
  const label = over
    ? `${Math.abs(delta)} kr over budget (mål: ${budget} kr)`
    : `${Math.max(0, delta)} kr under budget (mål: ${budget} kr)`;
  const ratio = budget <= 0 ? 1 : Math.min(1.4, buyTotal / budget);
  return { over, delta, label, ratio };
}
