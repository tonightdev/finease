import type { Account, StrategyEntry } from "@repo/types";
import { daysUntil, inDays, type UpcomingItem } from "@/lib/upcoming";

/** A monthly outflow of the plan that has a due day. */
export interface MonthlyBill {
  entry: StrategyEntry;
  amount: number;
  day: number;
  /** Paid for this calendar month. */
  paid: boolean;
  /** Days until it is due next. Negative when it is late. */
  days: number;
  /** The loan it is the EMI of. */
  loan?: Account;
  /** The linked loan is repaid or deleted, so nothing is due any more. */
  finished: boolean;
}

/** This month as "2026-12". */
export function monthKey(now: number): string {
  const date = new Date(now);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

/** 1st, 2nd, 3rd, 11th */
export function ordinal(day: number): string {
  const teen = day % 100 > 10 && day % 100 < 14;
  const ending = teen ? "th" : (["th", "st", "nd", "rd"][day % 10] ?? "th");
  return `${day}${ending}`;
}

/** Only money that goes out every month can have a due day. */
export const canBeBill = (entry: StrategyEntry): boolean =>
  entry.type === "outflow" && (entry.isMonthly ?? true);

/** The due date in a month; the 31st is the last day of shorter months. */
function dueDate(now: number, offset: number, day: number): Date {
  const date = new Date(now);
  const month = date.getMonth() + offset;
  const last = new Date(date.getFullYear(), month + 1, 0).getDate();
  return new Date(date.getFullYear(), month, Math.min(day, last));
}

const daysTo = (date: Date, now: number) => daysUntil(date.toISOString(), now);

const isRunning = (loan: Account | undefined) =>
  !!loan && !loan.isClosed && Math.abs(loan.balance) >= 1;

/** Unpaid bills first, each group by date. `accounts` is null until loaded. */
export function monthlyBills(
  entries: StrategyEntry[],
  accounts: Account[] | null,
  now: number,
): MonthlyBill[] {
  const month = monthKey(now);
  return entries
    .filter((entry) => canBeBill(entry) && !!entry.dueDay)
    .map((entry) => {
      const linked = !!entry.loanId;
      const loan = linked
        ? accounts?.find((a) => a.id === entry.loanId)
        : undefined;
      const finished = linked && !!accounts && !isRunning(loan);
      const day = (!finished && loan?.emiDay) || Number(entry.dueDay);
      const thisMonth = daysTo(dueDate(now, 0, day), now);
      // EMIs leave the account on their own, and the loan counts them too.
      const paid = linked ? thisMonth < 0 : (entry.paidFor ?? "") >= month;
      return {
        entry,
        amount:
          (!finished && loan?.emi) ||
          Math.max(0, parseFloat(entry.amount) || 0),
        day,
        paid,
        days: paid ? daysTo(dueDate(now, 1, day), now) : thisMonth,
        loan,
        finished,
      };
    })
    .sort(
      (a, b) =>
        Number(a.finished) - Number(b.finished) ||
        Number(a.paid) - Number(b.paid) ||
        a.days - b.days ||
        (a.entry.description || "").localeCompare(b.entry.description || ""),
    );
}

/** What this month costs and how much of it is paid. */
export function monthProgress(bills: MonthlyBill[]) {
  const due = bills.filter((b) => !b.finished);
  const sum = (list: MonthlyBill[]) => list.reduce((s, b) => s + b.amount, 0);
  const total = sum(due);
  const paid = sum(due.filter((b) => b.paid));
  return { total, paid, left: total - paid, count: due.length };
}

export interface AccountNeed {
  id: string;
  name: string;
  toPay: number;
  /** The balance without the minimum that has to stay. */
  available: number;
  /** What is missing. Zero when there is enough. */
  short: number;
  /** The day of the month on which the money runs out. */
  day: number | null;
}

/**
 * Whether each account can pay its bills: those still open this month and
 * those of the next 7 days.
 */
export function accountNeeds(
  bills: MonthlyBill[],
  accounts: Account[],
): AccountNeed[] {
  const needs = new Map<string, AccountNeed>();
  const open = bills
    .filter((b) => !b.finished && (!b.paid || b.days <= 7))
    .sort((a, b) => a.days - b.days);
  for (const bill of open) {
    const account = accounts.find((a) => a.id === bill.entry.accountId);
    if (!account) continue;
    const need = needs.get(account.id) ?? {
      id: account.id,
      name: account.name,
      toPay: 0,
      available: account.balance - (account.minimumBalance || 0),
      short: 0,
      day: null,
    };
    need.toPay += bill.amount;
    need.short = Math.max(0, need.toPay - need.available);
    if (need.short > 0) need.day ??= bill.day;
    needs.set(account.id, need);
  }
  return [...needs.values()].sort(
    (a, b) => b.short - a.short || a.name.localeCompare(b.name),
  );
}

/** Loans with an EMI that no entry of the plan stands for yet. */
export function unlinkedLoans(
  entries: StrategyEntry[],
  accounts: Account[],
): Account[] {
  const linked = new Set(entries.map((e) => e.loanId).filter(Boolean));
  return accounts.filter(
    (a) =>
      a.type === "debt" &&
      isRunning(a) &&
      !!a.emi &&
      !!a.emiDay &&
      !linked.has(a.id),
  );
}

/** The entry that is probably this EMI already: nearly the same amount. */
export function likelyEntry(
  entries: StrategyEntry[],
  emi: number,
): StrategyEntry | undefined {
  const gap = (e: StrategyEntry) =>
    Math.abs((parseFloat(e.amount) || 0) - emi) / emi;
  return entries
    .filter((e) => canBeBill(e) && !e.loanId && gap(e) <= 0.1)
    .sort((a, b) => gap(a) - gap(b))[0];
}

/** The next time each bill is due, for the list of what is coming up. */
export const billsAhead = (bills: MonthlyBill[]): UpcomingItem[] =>
  bills
    .filter((b) => !b.finished)
    .map((b) => ({
      id: `bill-${b.entry.id}`,
      title: b.entry.description,
      amount: b.amount,
      when: inDays(b.days),
      days: b.days,
      href: "/plans?tab=Monthly",
    }));

export interface BankBills {
  id: string;
  name: string;
  total: number;
  /** Not paid yet. */
  left: number;
  /** By day of the month, so nothing moves when a bill is paid. */
  bills: MonthlyBill[];
}

/** The bills under the account that pays them, by name. */
export function byBank(bills: MonthlyBill[]): BankBills[] {
  const banks = new Map<string, BankBills>();
  for (const bill of [...bills].sort((a, b) => a.day - b.day)) {
    const { accountId: id, accountName } = bill.entry;
    const bank = banks.get(id) ?? {
      id,
      name: accountName || "No account",
      total: 0,
      left: 0,
      bills: [],
    };
    bank.bills.push(bill);
    if (!bill.finished) {
      bank.total += bill.amount;
      if (!bill.paid) bank.left += bill.amount;
    }
    banks.set(id, bank);
  }
  return [...banks.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** The first moment of the next calendar month. */
export function nextMonth(now: number): number {
  const date = new Date(now);
  return new Date(date.getFullYear(), date.getMonth() + 1, 1).getTime();
}
