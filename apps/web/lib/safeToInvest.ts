import type { Account } from "@repo/types";
import type { UpcomingItem } from "@/lib/upcoming";

export interface SafeToInvest {
  cash: number;
  /** Six months of needs. */
  reserve: number;
  minimums: number;
  bills: number;
  /** What remains. Negative when the cash does not cover the rest. */
  free: number;
}

/** What has to be paid; money that comes in does not count against it. */
export const billTotal = (items: UpcomingItem[]): number =>
  items.reduce((sum, i) => sum + (i.incoming ? 0 : i.amount), 0);

export function safeToInvest(
  accounts: Account[],
  monthlyNeeds: number | null,
  items: UpcomingItem[],
): SafeToInvest | null {
  if (!monthlyNeeds || monthlyNeeds <= 0) return null;
  const money = accounts.filter((a) => a.type === "bank" || a.type === "cash");
  const cash = money.reduce((sum, a) => sum + Math.max(0, a.balance), 0);
  const minimums = money.reduce((sum, a) => sum + (a.minimumBalance || 0), 0);
  const reserve = monthlyNeeds * 6;
  const bills = billTotal(items);
  return {
    cash,
    reserve,
    minimums,
    bills,
    free: cash - reserve - minimums - bills,
  };
}
