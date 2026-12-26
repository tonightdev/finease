import { randomUUID } from 'crypto';
import { BadRequestException } from '@nestjs/common';
import type { Account, LoanChange, LoanSchedule, LoanTerms } from '@repo/types';
import { parseAmount } from '../common/validation';
import { round2 } from './ledger';
import { dueAfter, dueInMonth, dueUpTo, runLoan } from './loan-schedule';

// =============================================================================
// Turns what someone enters about a loan into a schedule, and a schedule into
// the amounts of the account. No database access, so every rule is unit tested.
// =============================================================================

const MAX_CHANGES = 200;
const same = (a: number, b: number): boolean => Math.abs(a - b) <= 0.01;

/** Today where the users are; the server can run in another time zone. */
export const todayInIndia = (now = new Date()): string =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);

function parseDay(value: unknown, field: string): string {
  const day = typeof value === 'string' ? value : '';
  const time = /^\d{4}-\d{2}-\d{2}$/.test(day) ? Date.parse(day) : NaN;
  // 31 February would quietly become a day in March.
  if (
    Number.isNaN(time) ||
    new Date(time).toISOString().slice(0, 10) !== day ||
    day < '1970-01-01' ||
    day > '2200-01-01'
  ) {
    throw new BadRequestException(`${field} must be a valid date`);
  }
  return day;
}

/** The amounts of the account that follow from its schedule. */
export function loanPatch(loan: LoanSchedule, today: string): Partial<Account> {
  const now = runLoan(loan, today);
  return {
    balance: -now.left || 0,
    initialAmount: round2(now.left + now.repaid),
    repaidCapital: now.repaid,
    burnedInterest: now.interest,
    interestRate: now.rate,
    emi: now.emi,
    emiDay: loan.day,
    // Worked out again from the new totals.
    repaidBase: null,
    interestBase: null,
    loan,
  };
}

/** Loans saved before the schedule existed kept the last counted day. */
function olderLoan(account: Account): LoanSchedule | null {
  const { emiPaidTo } = account as Account & { emiPaidTo?: string | null };
  const { interestRate, emi, emiDay } = account;
  if (account.loan !== undefined || !emiPaidTo) return null;
  if (interestRate == null || !emi || !emiDay) return null;
  const left = Math.abs(Number(account.balance) || 0);
  const first = dueAfter(emiPaidTo, emiDay);
  return {
    from: dueUpTo(emiPaidTo, emiDay),
    left,
    repaid: Math.max(0, round2((Number(account.initialAmount) || 0) - left)),
    interest: Number(account.burnedInterest) || 0,
    rate: interestRate,
    emi,
    day: emiDay,
    first,
    fullFrom: first,
    daily: true,
    fromStart: false,
    changes: [],
  };
}

/** What changed on a loan since it was saved; null when it is up to date. */
export function loanUpdate(
  account: Account,
  today: string,
): Partial<Account> | null {
  if (account.type !== 'debt' || account.isClosed) return null;
  const loan = account.loan ?? olderLoan(account);
  if (!loan) return null;
  const patch = loanPatch(loan, today);
  const upToDate =
    account.loan &&
    (
      [
        'balance',
        'initialAmount',
        'repaidCapital',
        'burnedInterest',
        'interestRate',
        'emi',
      ] as const
    ).every((key) => same(Number(account[key]) || 0, Number(patch[key]) || 0));
  return upToDate ? null : patch;
}

interface Amounts {
  left: number;
  repaid: number;
  interest: number;
}

/**
 * Goes on from amounts that someone entered today. They are taken to include
 * every EMI up to today, and a month that was counted never counts again.
 */
export function restartLoan(
  old: LoanSchedule | null,
  amounts: Amounts,
  terms: Pick<LoanSchedule, 'rate' | 'emi' | 'day' | 'daily'>,
  today: string,
): LoanSchedule {
  const counted = old
    ? (runLoan(old, today).lastDue ?? old.lastCounted ?? null)
    : null;
  let first = dueAfter(today, terms.day);
  if (counted && first.slice(0, 7) === counted.slice(0, 7)) {
    first = dueInMonth(first, terms.day, 1);
  }
  // Only a loan that began with interest alone can still be waiting for this.
  const full =
    old && old.fullFrom > old.first
      ? dueInMonth(old.fullFrom, terms.day)
      : first;
  return {
    ...amounts,
    ...terms,
    from: counted ?? dueUpTo(today, terms.day),
    first,
    fullFrom: full > first ? full : first,
    fromStart: false,
    lastCounted: counted,
    // The amounts already include everything up to today.
    changes: old?.changes.filter((change) => change.date > today) ?? [],
  };
}

/** A loan worked out from the day it was paid out. */
function loanFromStart(
  old: LoanSchedule | null,
  total: number,
  terms: Pick<LoanSchedule, 'rate' | 'emi' | 'day' | 'daily'>,
  start: string,
  firstEmi: string | null | undefined,
  today: string,
): LoanSchedule {
  if (start > today) {
    throw new BadRequestException('The start date cannot be in the future');
  }
  const first = dueAfter(start, terms.day);
  const kept =
    old?.fromStart && old.from === start && old.day === terms.day
      ? old.fullFrom
      : first;
  const fullFrom = firstEmi ? parseDay(firstEmi, 'First EMI date') : kept;
  if (
    fullFrom < first ||
    fullFrom > dueInMonth(first, terms.day, 120) ||
    dueInMonth(fullFrom, terms.day) !== fullFrom
  ) {
    throw new BadRequestException(
      'The first EMI must be after the start date, on the EMI day',
    );
  }
  const changes = old?.changes ?? [];
  if (changes.some((change) => change.date < start)) {
    throw new BadRequestException(
      'A saved change is from before this start date. Delete it first.',
    );
  }
  return {
    ...terms,
    rate: old?.rate ?? terms.rate,
    emi: old?.emi ?? terms.emi,
    from: start,
    left: total,
    repaid: 0,
    interest: 0,
    first,
    fullFrom,
    fromStart: true,
    lastCounted: null,
    changes,
  };
}

/** Lets a new rate or EMI count from a day. */
function applyValue(
  loan: LoanSchedule,
  kind: 'rate' | 'emi',
  value: number,
  from: string,
  today: string,
  force: boolean,
): LoanSchedule {
  const later = loan.changes.some(
    (change) =>
      change.kind === kind && change.date > from && change.date <= today,
  );
  if (later && !force) {
    throw new BadRequestException(
      `A later ${kind === 'rate' ? 'rate' : 'EMI'} change is saved. Edit it under Changes in the loan plan.`,
    );
  }
  // Up to the first day it corrects what was entered at the beginning.
  if (from <= loan.from) {
    return {
      ...loan,
      [kind]: value,
      changes: loan.changes.filter(
        (change) => change.kind !== kind || change.date > loan.from,
      ),
    };
  }
  return withChange(loan, { id: randomUUID(), date: from, kind, value });
}

function withChange(loan: LoanSchedule, change: LoanChange): LoanSchedule {
  // A second rate or EMI on the same day replaces the first one.
  const others = loan.changes.filter(
    (c) =>
      change.kind === 'payment' ||
      c.kind !== change.kind ||
      c.date !== change.date,
  );
  if (others.length >= MAX_CHANGES) {
    throw new BadRequestException('This loan has too many changes');
  }
  return { ...loan, changes: [...others, change] };
}

/**
 * The schedule after a loan was added or edited. Null while the rate, the EMI
 * or the EMI day is missing; the amounts are then simply kept as entered.
 */
export function editLoan(
  account: Account | null,
  edit: Partial<Account>,
  input: LoanTerms,
  today: string,
): LoanSchedule | null {
  const old = account?.loan ?? null;
  const rate =
    edit.interestRate === undefined ? account?.interestRate : edit.interestRate;
  const emi = edit.emi === undefined ? account?.emi : edit.emi;
  const day = edit.emiDay === undefined ? account?.emiDay : edit.emiDay;
  const start =
    input.start === undefined
      ? old?.fromStart
        ? old.from
        : null
      : input.start && parseDay(input.start, 'Start date');
  if (rate == null || !emi || !day) {
    if (start) {
      throw new BadRequestException('Add the interest rate, EMI and EMI day');
    }
    return null;
  }

  const total = edit.initialAmount ?? (Number(account?.initialAmount) || 0);
  const repaid = edit.repaidCapital ?? (Number(account?.repaidCapital) || 0);
  const interest =
    edit.burnedInterest ?? (Number(account?.burnedInterest) || 0);
  const daily = input.daily ?? old?.daily ?? true;
  const terms = { rate, emi, day, daily };
  const now = old && runLoan(old, today);

  let loan: LoanSchedule;
  if (start) {
    loan = loanFromStart(old, total, terms, start, input.firstEmi, today);
  } else {
    const keep =
      old &&
      now &&
      !old.fromStart &&
      old.day === day &&
      old.daily === daily &&
      same(total, now.left + now.repaid) &&
      same(repaid, now.repaid);
    loan = keep
      ? { ...old, interest: round2(old.interest + interest - now.interest) }
      : restartLoan(
          old,
          { left: round2(total - repaid), repaid, interest },
          { ...terms, rate: now?.rate ?? rate, emi: now?.emi ?? emi },
          today,
        );
  }
  if (!old) return loan;

  const after = runLoan(loan, today);
  // Nothing counted yet, so a new value corrects what was entered.
  const untouched = !after.lastDue && !loan.lastCounted;
  const switched = loan.fromStart && !old.fromStart;
  const from = input.applyFrom
    ? parseDay(input.applyFrom, 'Date')
    : untouched || switched
      ? loan.from
      : today;
  if (!same(rate, after.rate)) {
    loan = applyValue(loan, 'rate', rate, from, today, switched);
  }
  if (!same(emi, after.emi)) {
    loan = applyValue(loan, 'emi', emi, from, today, switched);
  }
  return loan;
}

/** Adds a part payment, a new rate or a new EMI. */
export function addLoanChange(
  loan: LoanSchedule,
  input: Partial<LoanChange> | undefined,
  today: string,
): LoanSchedule {
  const kind = input?.kind;
  if (kind !== 'payment' && kind !== 'rate' && kind !== 'emi') {
    throw new BadRequestException('Unknown kind of change');
  }
  const date = parseDay(input?.date, 'Date');
  if (date < loan.from) {
    const [year, month, day] = loan.from.split('-');
    throw new BadRequestException(
      `Choose ${day}/${month}/${year} or later. Everything before is in the loan amounts.`,
    );
  }
  if (kind === 'payment' && date > today) {
    throw new BadRequestException('A payment cannot be in the future');
  }
  const value = parseAmount(
    input?.value,
    kind === 'payment' ? 'Amount' : kind === 'rate' ? 'Interest rate' : 'EMI',
    { min: kind === 'rate' ? 0 : 1 },
  );
  if (kind === 'rate' && value > 100) {
    throw new BadRequestException('Interest rate cannot be above 100%');
  }
  if (kind === 'payment') {
    const { left } = runLoan(loan, date);
    if (value > left) {
      throw new BadRequestException(
        `Only ₹${left.toLocaleString('en-IN')} was left on that day`,
      );
    }
  }
  return withChange(loan, { id: randomUUID(), date, kind, value });
}
