import type { Account, LoanChange, LoanSchedule } from "@repo/types";
import {
  dueAfter,
  dueInMonth,
  dueUpTo,
  runLoan,
  type LoanRow,
  type LoanRun,
} from "@/lib/loanSchedule";

export interface Payoff {
  /** Payments until nothing is owed. */
  months: number;
  /** Interest still to pay in that time. */
  interest: number;
}

/** What someone may pay on top of the EMI. */
export interface Extra {
  monthly?: number;
  once?: { date: string; amount: number };
}

type Loan = Pick<Account, "balance" | "interestRate" | "emi" | "loan">;

/** A moment as YYYY-MM-DD, by the calendar of this device. */
export function isoDay(time: number): string {
  const date = new Date(time);
  const two = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** YYYY-MM-DD as a date that shows the same day in every time zone. */
export function dayDate(day: string): Date {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
}

/**
 * What is left of a loan when the same amount is paid every month. Null when
 * the payment does not even cover the interest, so the loan never ends.
 */
export function payoff(
  left: number,
  ratePerYear: number,
  payment: number,
): Payoff | null {
  if (left < 1) return { months: 0, interest: 0 };
  const rate = ratePerYear / 1200;
  if (payment <= 0 || payment <= left * rate) return null;
  let owed = left;
  let interest = 0;
  let months = 0;
  while (owed > 0.5) {
    // A payment just above the interest would run for hundreds of years.
    if (++months > 1200) return null;
    const cost = owed * rate;
    interest += cost;
    owed += cost - payment;
  }
  return { months, interest };
}

/** A loan with an EMI day, from its first day until it is paid off. */
export function fullRun(
  loan: LoanSchedule,
  now: number,
  extra: Extra = {},
): LoanRun {
  const today = isoDay(now);
  const tries: LoanChange[] = [];
  let plan = loan;
  if (extra.once) {
    tries.push({
      id: "once",
      kind: "payment",
      date: extra.once.date,
      value: extra.once.amount,
    });
  }
  if (extra.monthly) {
    const monthly = extra.monthly;
    tries.push({
      id: "monthly",
      kind: "emi",
      date: today,
      value: runLoan(loan, today).emi + monthly,
    });
    // An EMI that changes later gets the same amount on top.
    plan = {
      ...loan,
      changes: loan.changes.map((change) =>
        change.kind === "emi" && change.date > today
          ? { ...change, value: change.value + monthly }
          : change,
      ),
    };
  }
  return runLoan(plan, undefined, tries);
}

/** The payoff of a loan as it runs now; null without a rate and an EMI. */
export function loanPlan(
  loan: Loan,
  now: number,
  extra: Extra = {},
): Payoff | null {
  if (loan.loan) {
    const run = fullRun(loan.loan, now, extra);
    if (run.stuck) return null;
    const today = isoDay(now);
    const ahead = run.rows.filter((row) => row.date > today && row.paid > 0);
    return {
      months: ahead.filter((row) => row.kind !== "payment").length,
      interest: ahead.reduce((sum, row) => sum + row.interest, 0),
    };
  }
  if (loan.interestRate == null || !loan.emi) return null;
  const left = Math.abs(loan.balance) - (extra.once?.amount ?? 0);
  return payoff(left, loan.interestRate, loan.emi + (extra.monthly ?? 0));
}

/**
 * EMIs of the whole loan and how many are left. Without a start date the total
 * is an estimate from the original amount, the rate and the EMI of today.
 */
export function loanMonths(
  loan: Loan & Pick<Account, "initialAmount">,
  now: number,
): { total: number; left: number; exact: boolean } | null {
  const left = loanPlan(loan, now)?.months;
  if (left === undefined) return null;
  const original = Math.max(loan.initialAmount ?? 0, Math.abs(loan.balance));
  const total = loan.loan?.fromStart
    ? dueCount(fullRun(loan.loan, now))
    : (payoff(original, loan.interestRate ?? 0, loan.emi ?? 0)?.months ?? left);
  return {
    total: Math.max(total, left),
    left,
    exact: !!loan.loan?.fromStart,
  };
}

/** The next EMI that is not counted yet, and how it is divided. */
export function nextEmi(
  loan: Pick<Account, "loan">,
  now: number,
): LoanRow | null {
  if (!loan.loan) return null;
  const { nextDue } = runLoan(loan.loan, isoDay(now));
  if (!nextDue) return null;
  const { rows } = runLoan(loan.loan, nextDue);
  return (
    rows
      .filter(
        (row) =>
          row.date === nextDue &&
          (row.kind === "due" || row.kind === "interest"),
      )
      .at(-1) ?? null
  );
}

/** The month of the last EMI: "Mar 2034". */
export function loanFreeMonth(
  loan: Loan,
  months: number,
  now: number,
  extra: Extra = {},
): string {
  const last =
    loan.loan &&
    fullRun(loan.loan, now, extra)
      .rows.filter((row) => row.paid > 0)
      .at(-1)?.date;
  const date = new Date(now);
  // Without a day, the first EMI is taken to be a month from now.
  const end = last
    ? dayDate(last)
    : new Date(date.getFullYear(), date.getMonth() + months, 1);
  return end.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}

const dueCount = (run: LoanRun): number =>
  run.rows.filter((row) => row.kind === "due" || row.kind === "interest")
    .length;

export interface Savings {
  interest: number;
  /** EMIs that are no longer needed. */
  months: number;
  /** The month in which the loan is then paid off. */
  end: string;
}

/** What paying more changes; null when the loan never ends. */
export function loanSavings(
  loan: Loan,
  now: number,
  extra: Extra,
): Savings | null {
  const before = loanPlan(loan, now);
  const after = loanPlan(loan, now, extra);
  if (!before || !after) return null;
  const end = loanFreeMonth(loan, after.months, now, extra);
  if (!loan.loan) {
    return {
      interest: before.interest - after.interest,
      months: before.months - after.months,
      end,
    };
  }
  // From the first day on, as the payment may be in the past.
  const old = fullRun(loan.loan, now);
  const run = fullRun(loan.loan, now, extra);
  return {
    interest: old.interest - run.interest,
    months: dueCount(old) - dueCount(run),
    end,
  };
}

/** The EMIs that a saved part payment made unnecessary. */
export function monthsCutBy(loan: LoanSchedule, changeId: string): number {
  const without = {
    ...loan,
    changes: loan.changes.filter((change) => change.id !== changeId),
  };
  const [run, other] = [runLoan(loan), runLoan(without)];
  return run.stuck || other.stuck ? 0 : dueCount(other) - dueCount(run);
}

/** "57 months (4.8 years)": exact first, then easier to picture. */
export function monthsText(months: number): string {
  const count = `${months} ${months === 1 ? "month" : "months"}`;
  return months < 12
    ? count
    : `${count} (${(months / 12).toFixed(1).replace(".0", "")} ${months === 12 ? "year" : "years"})`;
}

/** The EMI day for a first EMI. A month end keeps the day that was saved. */
export function emiDayFor(firstEmi: string, saved?: number | null): number {
  return saved && dueInMonth(firstEmi, saved) === firstEmi
    ? saved
    : Number(firstEmi.slice(8));
}

export interface LoanDraft {
  total: number;
  repaid: number;
  interest: number;
  rate: number;
  emi: number;
  day: number;
  daily: boolean;
  start: string | null;
  firstEmi: string | null;
}

/** What the API will make of a loan form, to show it while typing. */
export function draftLoan(draft: LoanDraft, now: number): LoanSchedule {
  const { total, repaid, interest, start, firstEmi, ...terms } = draft;
  const today = isoDay(now);
  const first = dueAfter(start ?? today, terms.day);
  return {
    ...terms,
    from: start ?? dueUpTo(today, terms.day),
    left: start ? total : Math.max(0, total - repaid),
    repaid: start ? 0 : repaid,
    interest: start ? 0 : interest,
    first,
    fullFrom: (start && firstEmi) || first,
    fromStart: !!start,
    changes: [],
  };
}

export interface LoanYear {
  year: string;
  rows: LoanRow[];
  principal: number;
  interest: number;
  left: number;
}

/** The rows of a loan by calendar year. */
export function loanYears(rows: LoanRow[]): LoanYear[] {
  const years: LoanYear[] = [];
  for (const row of rows) {
    const year = row.date.slice(0, 4);
    let current = years.at(-1);
    if (current?.year !== year) {
      current = { year, rows: [], principal: 0, interest: 0, left: 0 };
      years.push(current);
    }
    current.rows.push(row);
    current.principal += row.principal;
    current.interest += row.interest;
    current.left = row.left;
  }
  return years;
}
