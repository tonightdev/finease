import type { StrategyEntry } from "@repo/types";

export type Bucket = "needs" | "savings" | "wants";

export interface BudgetCategory {
  key: string;
  categoryId?: string;
  name: string;
  bucket: Bucket;
  amount: number;
  count: number;
}

/** An entry for the period shown: yearly ones count with a twelfth a month. */
export function amountFor(entry: StrategyEntry, yearly: boolean): number {
  const amount = parseFloat(entry.amount) || 0;
  const monthly = entry.isMonthly ?? true;
  if (yearly === !monthly) return amount;
  return yearly ? amount * 12 : amount / 12;
}

/** What the plan spends and saves in each category, largest first. */
export function budgetCategories(
  entries: StrategyEntry[],
  yearly: boolean,
): BudgetCategory[] {
  const found = new Map<string, BudgetCategory>();
  for (const entry of entries) {
    if (entry.type !== "outflow") continue;
    const bucket: Bucket =
      entry.parentType === "wants" || entry.parentType === "savings"
        ? entry.parentType
        : "needs";
    // Without a category, the entry stands for itself.
    const name =
      entry.categoryName?.trim() || entry.description?.trim() || "Other";
    const key = `${bucket}:${entry.categoryId || name.toLowerCase()}`;
    const category = found.get(key) ?? {
      key,
      categoryId: entry.categoryId,
      name,
      bucket,
      amount: 0,
      count: 0,
    };
    category.amount += amountFor(entry, yearly);
    category.count += 1;
    found.set(key, category);
  }
  return [...found.values()]
    .filter((c) => c.amount > 0)
    .sort((a, b) => b.amount - a.amount);
}
