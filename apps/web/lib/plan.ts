import type { BudgetStrategy } from "@repo/types";

export interface MonthlyPlan {
  income: number;
  needs: number;
  wants: number;
  savings: number;
  /** Income that is not planned for anything. Negative when overspending. */
  left: number;
}

/**
 * The plan in Strategies for one month. Yearly entries count with a twelfth.
 * Transfers only move money between own accounts, so they are left out.
 */
export function monthlyPlan(
  strategy: BudgetStrategy | null | undefined,
): MonthlyPlan | null {
  const plan = { income: 0, needs: 0, wants: 0, savings: 0 };
  for (const entry of strategy?.entries ?? []) {
    if (entry.type === "transfer") continue;
    const amount =
      (parseFloat(entry.amount) || 0) / ((entry.isMonthly ?? true) ? 1 : 12);
    if (entry.type === "income") plan.income += amount;
    else if (entry.parentType === "wants") plan.wants += amount;
    else if (entry.parentType === "savings") plan.savings += amount;
    else plan.needs += amount;
  }
  const out = plan.needs + plan.wants + plan.savings;
  if (plan.income + out <= 0) return null;
  return { ...plan, left: plan.income - out };
}
