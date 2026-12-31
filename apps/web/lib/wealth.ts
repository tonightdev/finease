import type {
  Account,
  AccountSnapshotItem,
  AccountType,
  BudgetStrategy,
  Transaction,
  WealthSnapshot,
} from "@repo/types";

/**
 * Every total, chart and comparison in the app comes from here.
 *
 * An account that is excluded from analytics is left out of the past as well as
 * the present. Saved pulses hold the balance of every account, so the history
 * is added up again from those balances instead of using the saved totals.
 * Switching the setting therefore moves the whole line, not just today.
 */

export type WealthGroup = "cash" | "investments" | "property" | "debt";

export interface WealthTotals extends Record<WealthGroup, number> {
  assets: number;
  netWorth: number;
}

export interface WealthItem {
  id: string;
  name: string;
  group: WealthGroup;
  /** What the account adds to net worth. Money owed is negative. */
  value: number;
}

export interface WealthPoint {
  /** The pulse this came from; null for today's live balances. */
  id: string | null;
  time: number;
  totals: WealthTotals;
  /** Empty for very old pulses that only stored totals. */
  items: WealthItem[];
}

export interface WealthChange {
  id: string;
  name: string;
  group: WealthGroup;
  from: number;
  to: number;
  delta: number;
  kind: "changed" | "added" | "removed";
}

export interface WealthMonth {
  start: number;
  /** Balance at the end of the month, or today for the current month. */
  totals: WealthTotals;
  /** Change during the month; null when there is nothing earlier to compare. */
  change: number | null;
}

export function groupOf(type: AccountType | string): WealthGroup {
  if (type === "bank" || type === "cash") return "cash";
  if (type === "investment") return "investments";
  if (type === "debt" || type === "card") return "debt";
  return "property";
}

function toItem(
  id: string,
  name: string,
  type: AccountType | string,
  balance: unknown,
): WealthItem {
  const group = groupOf(type);
  const amount = Number(balance) || 0;
  const value = group === "debt" ? -Math.abs(amount) : Math.max(0, amount);
  // "-0" would be printed with a minus sign.
  return { id, name, group, value: value || 0 };
}

function sum(items: WealthItem[]): WealthTotals {
  const totals: WealthTotals = {
    cash: 0,
    investments: 0,
    property: 0,
    debt: 0,
    assets: 0,
    netWorth: 0,
  };
  for (const { group, value } of items) {
    if (group === "debt") totals.debt += -value;
    else {
      totals[group] += value;
      totals.assets += value;
    }
    totals.netWorth += value;
  }
  return totals;
}

export const isCounted = (account: Account): boolean =>
  !account.isClosed && !account.excludeFromAnalytics;

/** Loans still being paid that the user keeps out of the totals. */
export const hasLeftOutLoans = (accounts: Account[]): boolean =>
  accounts.some(
    (a) =>
      a.type === "debt" &&
      !a.isClosed &&
      !!a.excludeFromAnalytics &&
      Math.abs(a.balance) >= 1,
  );

/** Today's figures, from the live balances. */
export function currentPoint(accounts: Account[], now: number): WealthPoint {
  const items = accounts
    .filter(isCounted)
    .map((a) => toItem(a.id, a.name, a.type, a.balance));
  return { id: null, time: now, totals: sum(items), items };
}

export const timeOf = (snapshot: WealthSnapshot): number =>
  new Date(snapshot.createdAt || snapshot.date).getTime() || 0;

/**
 * Past pulses, oldest first, counting only accounts that are not excluded.
 *
 * Very old pulses hold totals only, so an account cannot be taken out of them.
 * They are left out while any account is excluded; keeping them would bring
 * back the sudden step this is meant to prevent.
 */
export function buildHistory(
  snapshots: WealthSnapshot[],
  accounts: Account[],
): WealthPoint[] {
  const excluded = new Set(
    accounts.filter((a) => a.excludeFromAnalytics).map((a) => a.id),
  );
  // Today's names, so a renamed account keeps one name everywhere.
  const names = new Map(accounts.map((a) => [a.id, a.name]));

  return snapshots
    .filter((s) => excluded.size === 0 || !!s.accountSnapshots?.length)
    .map((snapshot): WealthPoint => {
      const saved: AccountSnapshotItem[] = snapshot.accountSnapshots ?? [];
      const point = { id: snapshot.id, time: timeOf(snapshot) };
      if (saved.length === 0) {
        const cash = Number(snapshot.liquidCapital) || 0;
        const investments = Number(snapshot.investedCapital) || 0;
        const assets = Number(snapshot.totalAssets) || 0;
        return {
          ...point,
          items: [],
          totals: {
            cash,
            investments,
            property: Math.max(0, assets - cash - investments),
            debt: Number(snapshot.totalLiabilities) || 0,
            assets,
            netWorth: Number(snapshot.netWorth) || 0,
          },
        };
      }
      const items = saved
        .filter((s) => !excluded.has(s.accountId))
        .map((s) =>
          toItem(
            s.accountId,
            names.get(s.accountId) ?? s.accountName,
            s.type,
            s.balance,
          ),
        );
      return { ...point, items, totals: sum(items) };
    })
    .sort((a, b) => a.time - b.time);
}

/** Which accounts made the difference between two points, largest first. */
export function compare(from: WealthPoint, to: WealthPoint): WealthChange[] {
  if (from.items.length === 0 || to.items.length === 0) return [];
  const before = new Map(from.items.map((i) => [i.id, i]));
  const after = new Map(to.items.map((i) => [i.id, i]));
  const changes: WealthChange[] = [];
  for (const id of new Set([...before.keys(), ...after.keys()])) {
    const a = before.get(id);
    const b = after.get(id);
    const item = b ?? a;
    if (!item) continue;
    const start = a?.value ?? 0;
    const end = b?.value ?? 0;
    const delta = end - start;
    if (Math.abs(delta) < 0.5) continue;
    changes.push({
      id,
      name: item.name,
      group: item.group,
      from: start,
      to: end,
      delta,
      kind: !a ? "added" : !b ? "removed" : "changed",
    });
  }
  return changes.sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta));
}

/** Start of the month `offset` months from now. Day 31 means the last day. */
export function monthStart(now: number, startDay: number, offset = 0): number {
  const today = new Date(now);
  const at = (month: number) => {
    const lastDay = new Date(today.getFullYear(), month + 1, 0).getDate();
    return new Date(today.getFullYear(), month, Math.min(startDay, lastDay));
  };
  const month = today.getMonth();
  const current = at(month).getTime() > now ? month - 1 : month;
  return at(current + offset).getTime();
}

function lastBefore(history: WealthPoint[], time: number): WealthPoint | null {
  for (let i = history.length - 1; i >= 0; i--) {
    const point = history[i];
    if (point && point.time < time) return point;
  }
  return null;
}

/**
 * One entry per month since tracking began. A month without a pulse keeps the
 * last known balances, so it shows no change rather than a made-up one.
 */
export function byMonth(
  history: WealthPoint[],
  live: WealthPoint,
  startDay: number,
): WealthMonth[] {
  const first = history[0];
  if (!first) return [];
  const starts: number[] = [];
  for (let offset = 0; offset > -600; offset--) {
    const start = monthStart(live.time, startDay, offset);
    starts.unshift(start);
    if (start <= first.time) break;
  }
  let previous: WealthTotals | null = null;
  return starts.map((start, index) => {
    const end = starts[index + 1];
    const closing =
      end === undefined ? live : (lastBefore(history, end) ?? first);
    // In the first month, compare with the first pulse itself.
    const base: WealthTotals | null =
      previous ?? (closing === first ? null : first.totals);
    const change = base ? closing.totals.netWorth - base.netWorth : null;
    previous = closing.totals;
    return { start, totals: closing.totals, change };
  });
}

/** The original loan, what is left, and what has been repaid of it. */
export function loanProgress(
  loan: Pick<Account, "balance" | "initialAmount" | "repaidCapital">,
): { total: number; left: number; repaid: number; share: number } {
  const left = Math.abs(loan.balance);
  const total = Math.max(
    left,
    loan.initialAmount || left + (loan.repaidCapital || 0),
  );
  const repaid = total - left;
  return { total, left, repaid, share: total > 0 ? (repaid / total) * 100 : 0 };
}

/** What was put into an investment, as far as it is known. */
export function investedIn(account: Account): number {
  if (account.investedAmount && account.investedAmount > 0) {
    return account.investedAmount;
  }
  if (account.initialAmount && account.initialAmount > 0) {
    return account.initialAmount;
  }
  return account.balance - (account.valuationAdjustment || 0);
}

export interface MonthlySpending {
  amount: number;
  source: "plan" | "logged";
}

const isCorrection = (tx: Transaction): boolean =>
  tx.category === "Valuation Adjustment" ||
  !!tx.metadata?.isSystemAdjustment ||
  !!tx.metadata?.isBalanceSync;

/**
 * Typical spending in a month: the plan in Strategies, otherwise the average of
 * expenses logged in the last 90 days. Null when neither exists, because a
 * guessed number would make every figure based on it wrong.
 */
export function monthlySpending(
  strategy: BudgetStrategy | null | undefined,
  transactions: Transaction[],
  accounts: Account[],
  now: number,
): MonthlySpending | null {
  const planned = (strategy?.entries ?? [])
    .filter((e) => e.type === "outflow" && e.parentType !== "savings")
    .reduce((total, e) => {
      const amount = parseFloat(e.amount) || 0;
      return total + ((e.isMonthly ?? true) ? amount : amount / 12);
    }, 0);
  if (planned > 0) return { amount: planned, source: "plan" };

  const excluded = new Set(
    accounts.filter((a) => a.excludeFromAnalytics).map((a) => a.id),
  );
  const day = 24 * 60 * 60 * 1000;
  const recent = transactions.filter((tx) => {
    const time = new Date(tx.date).getTime();
    return (
      tx.type === "expense" &&
      tx.status !== "pending_confirmation" &&
      !isCorrection(tx) &&
      !excluded.has(tx.accountId) &&
      time <= now &&
      time >= now - 90 * day
    );
  });
  if (recent.length === 0) return null;
  const oldest = Math.min(...recent.map((tx) => new Date(tx.date).getTime()));
  const months = Math.max(1, (now - oldest) / (30 * day));
  const total = recent.reduce((s, tx) => s + (Number(tx.amount) || 0), 0);
  return total > 0 ? { amount: total / months, source: "logged" } : null;
}
