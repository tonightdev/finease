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
  /** Where it stands from 0, bad, to 1, good. Each level is a third. */
  place: number;
}

/** Finds the place between four figures: worst, act | watch, watch | good, best. */
function placeOf(value: number, limits: [number, number, number, number]) {
  const up = limits[3] > limits[0];
  for (let i = 0; i < 3; i++) {
    const from = limits[i] ?? 0;
    const to = limits[i + 1] ?? 0;
    if (up ? value < to : value > to) {
      return Math.max(0, i + (value - from) / (to - from)) / 3;
    }
  }
  return 1;
}

const ORDER: HealthLevel[] = ["act", "watch", "unknown", "good"];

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
          ? "Safe, it covers 6 months or more"
          : `Save ${money(spending.amount * 6 - totals.cash)} more to reach 6 months`,
      place: placeOf(months, [0, 3, 6, 12]),
    });
  } else {
    results.push({
      id: "cash",
      title: "Emergency cash",
      level: "unknown",
      figure: "Not known",
      detail: "Add your monthly spending",
      place: 0,
    });
  }

  if (totals.debt > 0) {
    const share = totals.assets > 0 ? totals.debt / totals.assets : Infinity;
    results.push({
      id: "debt",
      title: "Loans",
      level: share < 0.4 ? "good" : share < 0.7 ? "watch" : "act",
      figure:
        share <= 1
          ? `${Math.round(share * 100)}% of what you own`
          : "More than you own",
      detail:
        share < 0.4
          ? "Safe, it is below 40%"
          : share <= 1
            ? "Repay until it is below 40%"
            : "Repay the costliest loan first",
      place: placeOf(share, [1, 0.7, 0.4, 0]),
    });
  } else if (totals.assets > 0) {
    results.push({
      id: "debt",
      title: "Loans",
      level: "good",
      figure: "None",
      detail: "You owe nothing",
      place: 1,
    });
  }

  const cards = accounts.filter((a) => a.type === "card" && !!a.maxLimit);
  const limit = cards.reduce((sum, a) => sum + (a.maxLimit ?? 0), 0);
  if (limit > 0) {
    const used = cards.reduce((sum, a) => sum + Math.abs(a.balance), 0) / limit;
    results.push({
      id: "cards",
      title: "Card use",
      level: used <= 0.3 ? "good" : used <= 0.6 ? "watch" : "act",
      figure: `${Math.round(used * 100)}% of limit`,
      detail:
        used <= 0.3
          ? "Good, it is below 30%"
          : `Pay back ${money(limit * (used - 0.3))} to get below 30%`,
      place: placeOf(used, [1, 0.6, 0.3, 0]),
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
      figure: `${low.length} ${low.length === 1 ? "account" : "accounts"} low`,
      detail:
        low.length === 1
          ? `Add ${money((first.minimumBalance ?? 0) - first.balance)} to ${first.name}`
          : low.map((a) => a.name).join(", "),
      place:
        low.reduce(
          (sum, a) => sum + Math.max(0, a.balance) / (a.minimumBalance ?? 1),
          0,
        ) /
        low.length /
        3,
    });
  }
  // What needs attention comes first.
  return results.sort(
    (a, b) => ORDER.indexOf(a.level) - ORDER.indexOf(b.level),
  );
}
