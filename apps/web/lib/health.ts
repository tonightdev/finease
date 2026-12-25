import type { Account } from "@repo/types";
import type { MonthlySpending, WealthTotals } from "@/lib/wealth";

export type HealthLevel = "good" | "watch" | "act" | "unknown";

export interface HealthResult {
  id: string;
  title: string;
  level: HealthLevel;
  /** The measured figure, such as "4.2 months". */
  figure: string;
  /** One short line: the goal, or what it takes to reach it. */
  detail: string;
  /** How full the bar is, from 0 to 1. */
  meter: number;
}

/**
 * A few plain checks, each with its own rule. There is no combined score: one
 * number would hide which of them needs attention.
 */
export function healthChecks(
  accounts: Account[],
  totals: WealthTotals,
  spending: MonthlySpending | null,
  money: (amount: number) => string,
): HealthResult[] {
  const results: HealthResult[] = [];

  if (spending) {
    const months = totals.cash / spending.amount;
    results.push({
      id: "cash",
      title: "Emergency cash",
      level: months >= 6 ? "good" : months >= 3 ? "watch" : "act",
      figure: months >= 60 ? "5+ years" : `${months.toFixed(1)} months`,
      detail:
        months >= 6
          ? "6 months or more is safe"
          : `${money(spending.amount * 6 - totals.cash)} more needed`,
      meter: Math.max(0, Math.min(1, months / 6)),
    });
  } else {
    results.push({
      id: "cash",
      title: "Emergency cash",
      level: "unknown",
      figure: "Not known",
      detail: "Add monthly spending",
      meter: 0,
    });
  }

  if (totals.debt > 0) {
    const share = totals.assets > 0 ? totals.debt / totals.assets : Infinity;
    results.push({
      id: "debt",
      title: "Debt",
      level: share < 0.4 ? "good" : share < 0.7 ? "watch" : "act",
      figure:
        share <= 1 ? `${Math.round(share * 100)}% of assets` : "Above assets",
      detail:
        share < 0.4
          ? "Below 40% is safe"
          : share <= 1
            ? "Bring it below 40%"
            : "You owe more than you own",
      meter: Math.min(1, share),
    });
  } else if (totals.assets > 0) {
    results.push({
      id: "debt",
      title: "Debt",
      level: "good",
      figure: "None",
      detail: "Nothing owed",
      meter: 0,
    });
  }

  const cards = accounts.filter((a) => a.type === "card" && !!a.maxLimit);
  const limit = cards.reduce((sum, a) => sum + (a.maxLimit ?? 0), 0);
  if (limit > 0) {
    const used = cards.reduce((sum, a) => sum + Math.abs(a.balance), 0) / limit;
    results.push({
      id: "cards",
      title: "Card usage",
      level: used <= 0.3 ? "good" : used <= 0.6 ? "watch" : "act",
      figure: `${Math.round(used * 100)}% of limit`,
      detail:
        used <= 0.3
          ? "Below 30% is healthy"
          : `Pay back ${money(limit * (used - 0.3))}`,
      meter: Math.min(1, used),
    });
  }

  const low = accounts.filter(
    (a) =>
      a.type === "bank" && !!a.minimumBalance && a.balance < a.minimumBalance,
  );
  const first = low[0];
  if (first) {
    results.push({
      id: "minimum",
      title: "Minimum balance",
      level: "act",
      figure: `${low.length} below`,
      detail:
        low.length === 1
          ? `Add ${money((first.minimumBalance ?? 0) - first.balance)} to ${first.name}`
          : low.map((a) => a.name).join(", "),
      meter:
        low.reduce(
          (sum, a) => sum + Math.max(0, a.balance) / (a.minimumBalance ?? 1),
          0,
        ) / low.length,
    });
  }
  return results;
}
