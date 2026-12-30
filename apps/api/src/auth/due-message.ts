import type {
  Account,
  Expiry,
  Lending,
  StrategyEntry,
  YearlyExpense,
} from '@repo/types';

export interface DueSources {
  expiries: Expiry[];
  lendings: Lending[];
  entries: StrategyEntry[];
  yearly: YearlyExpense[];
  /** Used for bills that are the EMI of a loan. */
  loans: Account[];
}

export interface Message {
  title: string;
  body: string;
  url: string;
}

const DAY = 24 * 60 * 60 * 1000;
const NEAR = 3 * DAY;

/** Monthly bills are announced two days ahead and on the day itself. */
export function billsToAnnounce(
  entries: StrategyEntry[],
  today: string,
): { entry: StrategyEntry; days: number }[] {
  const now = new Date(`${today}T00:00:00Z`);
  const due: { entry: StrategyEntry; days: number }[] = [];
  for (const days of [0, 2]) {
    const date = new Date(now.getTime() + days * DAY);
    const month = date.toISOString().slice(0, 7);
    const next = new Date(date.getTime() + DAY);
    const lastOfMonth = next.getUTCMonth() !== date.getUTCMonth();
    for (const entry of entries) {
      if (!entry?.dueDay || entry.type !== 'outflow') continue;
      if (entry.isMonthly === false) continue;
      const day = date.getUTCDate();
      // The 31st is the last day of shorter months.
      if (entry.dueDay !== day && !(lastOfMonth && entry.dueDay > day)) {
        continue;
      }
      if ((entry.paidFor ?? '') >= month) continue;
      due.push({ entry, days });
    }
  }
  return due;
}

/**
 * Everything that is due soon in one message, or null. `today` is the date in
 * India as YYYY-MM-DD. Amounts are left out: others can see a locked phone.
 */
export function dueMessage(
  { expiries, lendings, entries, yearly, loans }: DueSources,
  now: Date,
  today: string,
): Message | null {
  const isNear = (date: string | null | undefined) => {
    const left = date ? new Date(date).getTime() - now.getTime() : NaN;
    return left > 0 && left <= NEAR;
  };
  const found: { kind: string; tab: string; text: string }[] = [];

  for (const { entry, days } of billsToAnnounce(entries, today)) {
    if (entry.loanId) {
      const loan = loans.find((l) => l.id === entry.loanId);
      if (!loan || loan.deletedAt || loan.isClosed || !loan.balance) continue;
    }
    const when = days === 0 ? 'today' : `in ${days} days`;
    found.push({
      kind: 'Bill due soon',
      tab: 'Monthly',
      text: `${entry.description || 'A bill'} is due ${when}`,
    });
  }
  for (const item of expiries) {
    if (item.deletedAt || !isNear(item.expiryDate)) continue;
    found.push({
      kind: 'Renewal due soon',
      tab: 'Expiries',
      text: `${item.name || 'Something'} runs out in the next 3 days`,
    });
  }
  for (const l of lendings) {
    if (l.deletedAt || l.returned >= l.amount || !isNear(l.dueDate)) continue;
    found.push({
      kind: 'Money due soon',
      tab: 'Lent',
      text:
        l.direction === 'lent'
          ? `${l.person} should pay you back within 3 days`
          : `Pay back ${l.person} within 3 days`,
    });
  }
  // Only the month of a yearly bill is known, so it is announced on the 1st.
  if (today.endsWith('-01')) {
    for (const bill of yearly) {
      if (bill.deletedAt || bill.month !== Number(today.slice(5, 7))) continue;
      found.push({
        kind: 'Yearly bill this month',
        tab: 'Yearly',
        text: `${bill.title} is due this month`,
      });
    }
  }

  const [first, second] = found;
  if (!first) return null;
  const same = found.every((f) => f.kind === first.kind);
  const more = found.length - 2;
  return {
    title: same ? first.kind : `${found.length} things are due soon`,
    body:
      [first.text, second?.text, more > 0 && `And ${more} more`]
        .filter(Boolean)
        .join('. ') + '.',
    url: same ? `/plans?tab=${first.tab}` : '/dashboard',
  };
}
