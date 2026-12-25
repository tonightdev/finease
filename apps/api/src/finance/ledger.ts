import type { Account, Transaction } from '@repo/types';

// =============================================================================
// Pure balance maths. No database access, so every rule here is unit tested.
//
// Sign convention: money owned is positive, money owed (debt, card) is negative.
//
// Running totals (investedAmount, repaidCapital, burnedInterest) are always
//   opening base + effect of the transactions
// The base is stored on the account, so replaying the same history any number of
// times gives the same answer.
// =============================================================================

export interface LedgerBase {
  investedBase: number;
  repaidBase: number;
  interestBase: number;
}

export interface LedgerResult {
  balance: number;
  invested: number;
  repaid: number;
  interest: number;
  /** Loan total used for the replay (debt only). */
  totalLoan: number;
  /** Balance recorded against each transaction, keyed by transaction id. */
  stamps: {
    id: string;
    field: 'balanceAfter' | 'toBalanceAfter';
    value: number;
  }[];
}

export const round2 = (num: number): number =>
  Math.round((num + Number.EPSILON) * 100) / 100;

const num = (value: unknown): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const has = (value: unknown): boolean => value !== undefined && value !== null;

export const isLiability = (type: string): boolean =>
  type === 'debt' || type === 'card';

/** Applies the sign convention: amounts owed are stored as negative numbers. */
export const signedBalance = (type: string, value: number): number =>
  isLiability(type) ? -Math.abs(value) || 0 : value;

export const sortByDate = (txs: Transaction[]): Transaction[] =>
  [...txs].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
  );

/** How much the given transactions add to each running total. */
function effects(acc: Account, txs: Transaction[]) {
  let invested = 0;
  let repaid = 0;
  let interest = 0;
  for (const tx of txs) {
    const amount = num(tx.amount);
    if (tx.accountId === acc.id) {
      if (acc.type === 'investment' && tx.type !== 'income') invested -= amount;
    } else if (tx.toAccountId === acc.id) {
      if (acc.type === 'investment' && tx.type === 'transfer') {
        invested += amount;
      }
      if (acc.type === 'debt') {
        const interestPart = num(tx.interestAmount);
        repaid += amount - interestPart;
        interest += interestPart;
      }
    }
  }
  return { invested, repaid, interest };
}

/**
 * Returns the stored base, or works it out for accounts saved before the base
 * existed. `txs` must be the history already reflected in the stored totals.
 */
export function resolveBase(acc: Account, txs: Transaction[]): LedgerBase {
  const effect = effects(acc, txs);
  const openingInvested = has(acc.initialAmount)
    ? num(acc.initialAmount)
    : num(acc.balance);

  return {
    investedBase: has(acc.investedBase)
      ? num(acc.investedBase)
      : has(acc.investedAmount)
        ? round2(num(acc.investedAmount) - effect.invested)
        : openingInvested,
    repaidBase: has(acc.repaidBase)
      ? num(acc.repaidBase)
      : round2(num(acc.repaidCapital) - effect.repaid),
    interestBase: has(acc.interestBase)
      ? num(acc.interestBase)
      : round2(num(acc.burnedInterest) - effect.interest),
  };
}

/** Balance before the first transaction. */
export function openingBalance(
  acc: Account,
  base: LedgerBase,
  hasTransactions: boolean,
): number {
  if (acc.type === 'debt') {
    return -Math.max(0, loanTotal(acc) - base.repaidBase) || 0;
  }
  const opening = has(acc.initialAmount)
    ? num(acc.initialAmount)
    : hasTransactions
      ? 0
      : num(acc.balance) - num(acc.valuationAdjustment);
  return signedBalance(acc.type, opening);
}

export function loanTotal(acc: Account): number {
  return has(acc.initialAmount)
    ? num(acc.initialAmount)
    : Math.abs(num(acc.balance)) + num(acc.repaidCapital);
}

/** Replays an account's completed transactions from its opening position. */
export function replayLedger(
  acc: Account,
  base: LedgerBase,
  transactions: Transaction[],
): LedgerResult {
  const txs = sortByDate(transactions);
  const stamps: LedgerResult['stamps'] = [];
  let balance = openingBalance(acc, base, txs.length > 0);

  for (const tx of txs) {
    const amount = num(tx.amount);

    if (tx.accountId === acc.id) {
      if (tx.type === 'income') {
        // A balance sync on an investment states its market value outright.
        const isSync =
          acc.type === 'investment' && Boolean(tx.metadata?.isBalanceSync);
        balance = isSync ? amount : balance + amount;
      } else {
        balance -= amount;
      }
      stamps.push({ id: tx.id, field: 'balanceAfter', value: round2(balance) });
    } else if (tx.toAccountId === acc.id) {
      // Only the principal part of a repayment reduces what is owed.
      balance += isLiability(acc.type)
        ? amount - num(tx.interestAmount)
        : amount;
      stamps.push({
        id: tx.id,
        field: 'toBalanceAfter',
        value: round2(balance),
      });
    }
  }

  balance += num(acc.valuationAdjustment);
  if (acc.type === 'debt') balance = Math.min(0, balance);

  const effect = effects(acc, txs);
  return {
    balance: round2(balance),
    invested: round2(base.investedBase + effect.invested),
    repaid: round2(base.repaidBase + effect.repaid),
    interest: round2(base.interestBase + effect.interest),
    totalLoan: loanTotal(acc),
    stamps,
  };
}

/** Next occurrence of a recurring date. Month ends stay inside the month. */
export function nextOccurrence(currentDate: string, frequency: string): string {
  const date = new Date(currentDate);
  const addMonths = (months: number) => {
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + months);
    const lastDay = new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
    ).getUTCDate();
    date.setUTCDate(Math.min(day, lastDay));
  };

  switch (frequency) {
    case 'daily':
      date.setUTCDate(date.getUTCDate() + 1);
      break;
    case 'weekly':
      date.setUTCDate(date.getUTCDate() + 7);
      break;
    case 'yearly':
      addMonths(12);
      break;
    case 'monthly':
    default:
      addMonths(1);
      break;
  }
  return date.toISOString();
}
