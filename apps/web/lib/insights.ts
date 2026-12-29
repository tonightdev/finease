import type { Account } from "@repo/types";
import { nextEmi } from "@/lib/loanPlan";
import { yearAgo } from "@/lib/motivation";
import {
  compare,
  investedIn,
  type WealthMonth,
  type WealthPoint,
} from "@/lib/wealth";

const MONTH = 30.44 * 24 * 60 * 60 * 1000;

/** Net worth gained a month over the last year; null within the first month. */
export function monthlyPace(
  live: WealthPoint,
  history: WealthPoint[],
): number | null {
  const start = yearAgo(history, live.time);
  const months = start ? (live.time - start.time) / MONTH : 0;
  return start && months >= 1
    ? (live.totals.netWorth - start.totals.netWorth) / months
    : null;
}

export interface Win {
  id: "worth" | "loans" | "returns" | "month";
  amount: number;
  /** The month it happened in, when it is about one month. */
  time?: number;
}

/** What went well in the last 12 months. Only real gains, never a loss. */
export function recentWins(
  accounts: Account[],
  live: WealthPoint,
  history: WealthPoint[],
  months: WealthMonth[],
): Win[] {
  const wins: Win[] = [];
  const start = yearAgo(history, live.time);
  if (start) {
    wins.push({
      id: "worth",
      amount: live.totals.netWorth - start.totals.netWorth,
    });
    wins.push({
      id: "loans",
      // A loan that is gone was either paid off or deleted, so it is left out.
      amount: compare(start, live)
        .filter((c) => c.group === "debt" && c.kind === "changed")
        .reduce((sum, c) => sum + Math.max(0, c.delta), 0),
    });
  }
  wins.push({
    id: "returns",
    amount: accounts
      .filter((a) => a.type === "investment")
      .reduce((sum, a) => sum + a.balance - investedIn(a), 0),
  });
  const best = months
    .slice(-12)
    .reduce<WealthMonth | null>(
      (top, m) => ((m.change ?? 0) > (top?.change ?? 0) ? m : top),
      null,
    );
  if (best) {
    wins.push({ id: "month", amount: best.change ?? 0, time: best.start });
  }
  return wins.filter((win) => win.amount >= 1);
}

export interface EmiLoad {
  emi: number;
  /** How the next EMIs are divided. */
  interest: number;
  principal: number;
  /** Percent of the income; null without an income in the plan. */
  share: number | null;
  /** Loans without a rate or an EMI, which are not counted. */
  unknown: number;
}

/** What the loans take from a month's income. */
export function emiLoad(
  accounts: Account[],
  income: number | null,
  now: number,
): EmiLoad | null {
  const loans = accounts.filter(
    (a) => a.type === "debt" && Math.abs(a.balance) >= 1,
  );
  if (loans.length === 0) return null;
  const load = { emi: 0, interest: 0, principal: 0, unknown: 0 };
  for (const loan of loans) {
    if (!loan.emi || loan.interestRate == null) {
      load.unknown += 1;
      continue;
    }
    const row = nextEmi(loan, now);
    const interest =
      row?.interest ?? (Math.abs(loan.balance) * loan.interestRate) / 1200;
    load.emi += loan.emi;
    load.interest += Math.min(interest, loan.emi);
    load.principal += Math.max(0, loan.emi - interest);
  }
  return {
    ...load,
    share: income && income > 0 ? (load.emi / income) * 100 : null,
  };
}

export interface Speed {
  months: number;
  average: number;
}

/** Average change a month over the last 3, 6 and 12 finished months. */
export function growthSpeed(months: WealthMonth[]): Speed[] {
  const changes = months
    .slice(0, -1)
    .flatMap((m) => (m.change === null ? [] : [m.change]));
  return [3, 6, 12]
    .filter((count) => changes.length >= count)
    .map((count) => ({
      months: count,
      average:
        changes.slice(-count).reduce((sum, change) => sum + change, 0) / count,
    }));
}

/** What money grows to when some is added every month. Rate in % a year. */
export function futureValue(
  start: number,
  monthly: number,
  rate: number,
  years: number,
): { total: number; added: number; growth: number } {
  const months = years * 12;
  const step = (1 + rate / 100) ** (1 / 12) - 1;
  const factor = (1 + step) ** months;
  const added = monthly * months;
  const total =
    start * factor + (step === 0 ? added : (monthly * (factor - 1)) / step);
  return { total, added, growth: total - start - added };
}

/** "custom" runs from one chosen month to another. */
export type Period = "latest" | "all" | "custom" | `${number}`;

/** Every calendar year since tracking began, newest first. */
export const yearsOf = (months: WealthMonth[]): number[] =>
  [...new Set(months.map((m) => new Date(m.start).getFullYear()))].reverse();

/** The months to show. `count` only shortens a year and the latest months. */
export function monthsIn(
  months: WealthMonth[],
  period: Period,
  count: number,
  from = -Infinity,
  to = Infinity,
): WealthMonth[] {
  // The very first month has nothing before it to compare with.
  const known = months.filter((m) => m.change !== null);
  if (period === "all") return known;
  if (period === "custom") {
    return known.filter((m) => m.start >= from && m.start <= to);
  }
  return known
    .filter(
      (m) =>
        period === "latest" ||
        new Date(m.start).getFullYear() === Number(period),
    )
    .slice(-count);
}
