import type { StrategyEntry } from "@repo/types";

interface Bill {
  accountId: string;
  yearlyAmount: number;
}

/**
 * The plan with monthly transfers that match the yearly bills of these
 * accounts. The API does the same when a bill is saved. Returns the list it
 * was given when nothing changes.
 */
export function linkedTransfers(
  entries: StrategyEntry[],
  bills: Bill[],
  accountIds: string[],
): StrategyEntry[] {
  let result = entries;
  for (const accountId of new Set(accountIds.filter(Boolean))) {
    const transfer = entries.find(
      (e) =>
        e.type === "transfer" &&
        (e.id === `yearly-transfer-${accountId}` ||
          (e.toAccountId === accountId &&
            e.id?.startsWith("yearly-transfer-"))),
    );
    if (!transfer) continue;
    const monthly = Math.round(
      bills
        .filter((bill) => bill.accountId === accountId)
        .reduce((sum, b) => sum + (Number(b.yearlyAmount) || 0) / 12, 0),
    );
    if (monthly <= 0) {
      result = result.filter((e) => e.id !== transfer.id);
    } else if (String(monthly) !== transfer.amount) {
      const amount = String(monthly);
      result = result.map((e) => (e.id === transfer.id ? { ...e, amount } : e));
    }
  }
  return result;
}
