import type { Account, WealthSnapshot } from "@repo/types";
import { loanPlan } from "@/lib/loanPlan";
import type { MonthlyPlan } from "@/lib/plan";
import { monthStart, timeOf, type WealthPoint } from "@/lib/wealth";

/** Small, honest figures that show progress. Nothing here is guessed. */

const MONTH = 30.44 * 24 * 60 * 60 * 1000;
const LAKH = 1_00_000;
const STEPS = [1, 5, 10, 25, 50, 100, 200, 500, 1000, 2500, 5000, 10000].map(
  (n) => n * LAKH,
);

/** The point about a year ago, or the first one when tracking is newer. */
export function yearAgo(
  history: WealthPoint[],
  now: number,
): WealthPoint | null {
  const from = now - 12 * MONTH;
  let found = history[0] ?? null;
  for (const point of history) if (point.time <= from) found = point;
  return found;
}

export interface Milestone {
  /** The next amount to reach; 0 while more is owed than owned. */
  next: number;
  /** The amount the current stretch started from. */
  from: number;
  /** From 0 to 100. */
  progress: number;
  toGo: number;
  /** How many steps have been reached already. */
  reached: number;
  /** At the pace of the last year; null when unknown or not growing. */
  months: number | null;
  /** Five amounts, smallest first: where it started or got to, then next. */
  trail: number[];
  /** Higher than every update before it. */
  best: boolean;
}

export function nextMilestone(
  live: WealthPoint,
  history: WealthPoint[],
): Milestone {
  const worth = live.totals.netWorth;
  const past = history.map((p) => p.totals.netWorth);
  let next: number;
  let from: number;
  if (worth < 0) {
    next = 0;
    from = Math.min(worth, ...past);
  } else {
    from = 0;
    next = STEPS[0] ?? LAKH;
    for (let i = 0; next <= worth; i++) {
      from = next;
      next = STEPS[i + 1] ?? next * 2;
    }
  }
  // The last one or two reached, the next one, and what comes after it.
  const passed = STEPS.filter((step) => step <= from).slice(-2);
  const trail = passed.includes(from) ? passed : [from];
  for (let step = next; trail.length < 5; ) {
    trail.push(step);
    const last = step;
    step = STEPS.find((s) => s > last) ?? last * 2;
  }
  const start = yearAgo(history, live.time);
  const months = start ? (live.time - start.time) / MONTH : 0;
  // Less than a month says too little about the pace.
  const pace =
    start && months >= 1 ? (worth - start.totals.netWorth) / months : 0;
  return {
    next,
    from,
    progress: ((worth - from) / (next - from)) * 100,
    toGo: next - worth,
    reached: STEPS.filter((step) => step <= worth).length,
    months: pace > 0 ? (next - worth) / pace : null,
    trail,
    best: past.length > 1 && worth > Math.max(...past),
  };
}

/** The highest step at or below an amount; 0 before the first one. */
export const reachedStep = (worth: number): number =>
  STEPS.filter((step) => step <= worth).pop() ?? 0;

export interface Streak {
  /** Months in a row with an update. This month only counts once it has one. */
  months: number;
  doneThisMonth: boolean;
  /** The last six months, oldest first. */
  recent: { start: number; done: boolean }[];
}

export function updateStreak(
  snapshots: WealthSnapshot[],
  now: number,
  startDay: number,
): Streak {
  const times = snapshots.map(timeOf);
  const month = (offset: number) => {
    const start = monthStart(now, startDay, -offset);
    const end = offset === 0 ? Infinity : monthStart(now, startDay, 1 - offset);
    return { start, done: times.some((t) => t >= start && t < end) };
  };
  const doneThisMonth = month(0).done;
  let months = 0;
  while (month(months + (doneThisMonth ? 0 : 1)).done) months++;
  return {
    months,
    doneThisMonth,
    recent: [5, 4, 3, 2, 1, 0].map(month),
  };
}

/** What the plan leaves for fun: wants and unplanned money, for one day. */
export function freePerDay(plan: MonthlyPlan | null): number | null {
  if (!plan || plan.income <= 0) return null;
  return Math.max(0, plan.wants + plan.left) / 30;
}

/** The part of the income that is saved or left over, in percent. */
export function keptShare(plan: MonthlyPlan | null): number | null {
  if (!plan || plan.income <= 0) return null;
  return ((plan.savings + plan.left) / plan.income) * 100;
}

export type LoanOutlook =
  | { state: "none" }
  | { state: "unknown" }
  | { state: "stuck" }
  | { state: "falling"; months: number }
  /** Every loan has a rate and an EMI, so the end is known. */
  | { state: "planned"; months: number };

/**
 * When the loans are gone if they keep falling as fast as in the last year.
 * A loan taken later than that has no earlier balance, so it does not count
 * for the speed, only for what is left. Credit cards are not loans here.
 */
export function loanOutlook(
  accounts: Account[],
  history: WealthPoint[],
  now: number,
): LoanOutlook {
  const loans = accounts.filter(
    (a) => a.type === "debt" && Math.abs(a.balance) >= 1,
  );
  if (loans.length === 0) return { state: "none" };
  const plans = loans.map((loan) => loanPlan(loan, now));
  if (plans.every((plan) => plan !== null)) {
    return {
      state: "planned",
      months: Math.max(...plans.map((plan) => plan.months)),
    };
  }
  const start = yearAgo(history, now);
  const months = start ? (now - start.time) / MONTH : 0;
  const before = new Map(start?.items.map((i) => [i.id, Math.abs(i.value)]));
  const known = loans.filter((loan) => before.has(loan.id));
  if (months < 1 || known.length === 0) return { state: "unknown" };
  const repaid = known.reduce(
    (sum, loan) => sum + (before.get(loan.id) ?? 0) - Math.abs(loan.balance),
    0,
  );
  if (repaid < 1) return { state: "stuck" };
  const left = loans.reduce((sum, loan) => sum + Math.abs(loan.balance), 0);
  return { state: "falling", months: left / (repaid / months) };
}

/** "5 months", "2.5 years". */
export function duration(months: number): string {
  const whole = Math.max(1, Math.ceil(months));
  if (whole < 24) return whole === 1 ? "1 month" : `${whole} months`;
  const years = months / 12;
  if (years > 50) return "50+ years";
  return `${years >= 10 ? Math.round(years) : years.toFixed(1).replace(".0", "")} years`;
}
