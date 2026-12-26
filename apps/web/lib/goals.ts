import type { FinancialGoal } from "@repo/types";

/** What a goal needs each month to be reached on its date. */
export function goalMonthly(goal: FinancialGoal, now = Date.now()): number {
  const today = new Date(now);
  const target = new Date(goal.targetDate);
  const months =
    (target.getFullYear() - today.getFullYear()) * 12 +
    (target.getMonth() - today.getMonth());
  const missing = goal.targetAmount - goal.currentAmount;
  return months > 0 && missing > 0 ? missing / months : 0;
}
