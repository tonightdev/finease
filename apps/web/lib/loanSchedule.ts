import type { LoanChange, LoanSchedule } from "@repo/types";

// =============================================================================
// Works out a loan the way lenders do:
// - interest is counted by the day on what is left, over 365 days, or 366 when
//   the EMI falls in a leap year, and rounded to the rupee
// - a new rate or a part payment counts from its own day
// - a part payment keeps the EMI, so the loan ends sooner
//
// The API and the web app each have this file. Change both together; a test in
// the API checks that they stay the same.
// =============================================================================

export interface LoanRow {
  date: string;
  /** An EMI, interest before the first full EMI, or one of the changes. */
  kind: "due" | "interest" | LoanChange["kind"];
  paid: number;
  principal: number;
  interest: number;
  /** What is still owed after this row. */
  left: number;
  rate: number;
  emi: number;
}

export interface LoanRun {
  rows: LoanRow[];
  left: number;
  repaid: number;
  interest: number;
  rate: number;
  emi: number;
  /** The last due date that was counted. */
  lastDue: string | null;
  /** The next due date; null when nothing is owed anymore. */
  nextDue: string | null;
  /** The EMI does not cover the interest, so the loan never ends. */
  stuck: boolean;
}

const DAY = 24 * 60 * 60 * 1000;
/** A hundred years of EMIs. */
const MOST_DUES = 1200;

const dayNumber = (date: string): number => Date.parse(date) / DAY;
const round2 = (value: number): number => Math.round(value * 100) / 100;

/** Due dates are the same day each month, or the last day of a shorter one. */
export function dueInMonth(date: string, day: number, months = 0): string {
  const [year = 0, month = 1] = date.split("-").map(Number);
  const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, last)))
    .toISOString()
    .slice(0, 10);
}

/** The first due date after a day. */
export function dueAfter(date: string, day: number): string {
  const thisMonth = dueInMonth(date, day);
  return thisMonth > date ? thisMonth : dueInMonth(date, day, 1);
}

/** The last due date up to and including a day. */
export function dueUpTo(date: string, day: number): string {
  const thisMonth = dueInMonth(date, day);
  return thisMonth <= date ? thisMonth : dueInMonth(date, day, -1);
}

function daysInYear(date: string): number {
  const year = Number(date.slice(0, 4));
  return new Date(Date.UTC(year, 2, 0)).getUTCDate() === 29 ? 366 : 365;
}

/**
 * Runs a loan up to and including a day, or until it is paid off. `extra` adds
 * changes that are only being tried out.
 */
export function runLoan(
  loan: LoanSchedule,
  until?: string,
  extra: LoanChange[] = [],
): LoanRun {
  const changes = [...loan.changes, ...extra].sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : 0,
  );
  const rows: LoanRow[] = [];
  let { left, repaid, interest, rate, emi } = loan;
  let change = 0;
  /** Interest since the last due date is known up to this day. */
  let countedTo = loan.from;
  let open = 0;
  let lastDue: string | null = null;
  let nextDue: string | null = null;
  /** Dues in a row that did not make the loan smaller. */
  let idle = 0;

  const add = (kind: LoanRow["kind"], date: string, off = 0, cost = 0) => {
    left = round2(left - off);
    repaid = round2(repaid + off);
    interest = round2(interest + cost);
    rows.push({
      date,
      kind,
      paid: round2(off + cost),
      principal: off,
      interest: cost,
      left,
      rate,
      emi,
    });
  };

  for (let due = 0; due < MOST_DUES; due++) {
    const date = dueInMonth(loan.first, loan.day, due);
    const count = (to: string) => {
      const days = dayNumber(to) - dayNumber(countedTo);
      const year = loan.daily
        ? daysInYear(date)
        : 12 *
          (dayNumber(date) -
            dayNumber(dueInMonth(loan.first, loan.day, due - 1)));
      if (days > 0) open += Math.round((left * rate * days) / 100 / year);
      countedTo = to;
    };

    for (; change < changes.length; change++) {
      const next = changes[change];
      if (!next || next.date >= date || (until && next.date > until)) break;
      if (next.kind === "emi") {
        emi = next.value;
        add("emi", next.date);
        continue;
      }
      count(next.date > countedTo ? next.date : countedTo);
      if (next.kind === "rate") {
        rate = next.value;
        add("rate", next.date);
      } else if (left > 0) {
        add("payment", next.date, Math.min(left, next.value));
      }
    }

    if (left <= 0 && open <= 0) break;
    nextDue = date;
    if (until && date > until) break;

    count(date);
    const full = date >= loan.fullFrom;
    // An EMI below the interest leaves the loan as it is.
    const off = full ? Math.min(left, Math.max(0, round2(emi - open))) : 0;
    add(
      full ? "due" : "interest",
      date,
      off,
      full ? Math.min(open, emi) : open,
    );
    open = 0;
    lastDue = date;
    nextDue = null;
    idle = full && off <= 0 && left > 0 ? idle + 1 : 0;
    if (!until && idle > 12 && change >= changes.length) break;
  }

  // Without an end day, whatever is still owed is never paid off.
  const stuck = left > 0 && (until ? idle > 0 : true);
  return {
    rows,
    left,
    repaid,
    interest,
    rate,
    emi,
    lastDue,
    nextDue,
    stuck,
  };
}
