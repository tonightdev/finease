import type { Expiry, YearlyExpense } from "@repo/types";

export interface UpcomingItem {
  id: string;
  title: string;
  amount: number;
  when: string;
  /** Used for ordering and for the warning colour. Negative means past. */
  days: number;
  href: string;
}

const DAY = 24 * 60 * 60 * 1000;

function dayOf(time: number | string): number {
  const date = new Date(time);
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
}

export function inDays(days: number): string {
  if (days < 0) {
    return `${-days} ${days === -1 ? "day" : "days"} late`;
  }
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `In ${days} days`;
}

/** Whole days from today until a date, by the calendar. Negative means past. */
export function daysUntil(date: string, now: number): number {
  return Math.round((dayOf(date) - dayOf(now)) / DAY);
}

/** Renewals and yearly bills for the next `horizon` days, soonest first. */
export function upcomingItems(
  expiries: Expiry[],
  yearly: Pick<YearlyExpense, "id" | "title" | "yearlyAmount" | "month">[],
  now: number,
  horizon = 60,
): UpcomingItem[] {
  const today = dayOf(now);
  const items: UpcomingItem[] = [];

  for (const e of expiries) {
    const days = daysUntil(e.expiryDate, now);
    // Something that lapsed recently probably still needs renewing.
    if (Number.isNaN(days) || days > horizon || days < -30) continue;
    items.push({
      id: e.id,
      title: e.name,
      amount: Number(e.renewalAmount) || 0,
      when: inDays(days),
      days,
      href: "/plans?tab=Expiries",
    });
  }

  const current = new Date(now);
  for (const y of yearly) {
    if (!y.month || y.month < 1 || y.month > 12) continue;
    const month = y.month - 1;
    const isThisMonth = month === current.getMonth();
    const year = current.getFullYear() + (month < current.getMonth() ? 1 : 0);
    const start = new Date(year, month, 1);
    const days = isThisMonth ? 0 : Math.round((start.getTime() - today) / DAY);
    if (days > horizon) continue;
    items.push({
      id: y.id,
      title: y.title,
      amount: Number(y.yearlyAmount) || 0,
      when: isThisMonth
        ? "This month"
        : start.toLocaleDateString("en-IN", { month: "long" }),
      days,
      href: "/plans?tab=Yearly",
    });
  }
  return items.sort((a, b) => a.days - b.days);
}
