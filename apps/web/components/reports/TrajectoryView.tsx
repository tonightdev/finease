"use client";

import { percent, useMoney } from "@/lib/useMoney";
import type { useWealth } from "@/lib/useWealth";
import { formatDate } from "@/lib/utils";
import { NetWorthChart } from "@/components/wealth/NetWorthChart";
import { AccountHistory } from "@/components/reports/AccountHistory";
import { Facts, type Fact } from "@/components/reports/Facts";
import { MonthlyChanges } from "@/components/reports/MonthlyChanges";
import { PulseHistory } from "@/components/reports/PulseHistory";

/** How net worth moved, then every update it is drawn from. */
export function TrajectoryView({
  wealth,
}: {
  wealth: ReturnType<typeof useWealth>;
}) {
  const { accounts, live, history, steady, months } = wealth;
  const money = useMoney();
  // Without the jumps of property prices and accounts added later.
  const first = steady[0];
  const facts: Fact[] = [];

  if (first) {
    const change = live.totals.netWorth - first.totals.netWorth;
    const days = (live.time - first.time) / (24 * 60 * 60 * 1000);
    facts.push({
      label: "Since you started",
      value: money.shortChange(change),
      note:
        first.totals.netWorth > 0
          ? `${percent(change, first.totals.netWorth)} since ${formatDate(first.time)}`
          : `Since ${formatDate(first.time)}`,
    });
    facts.push(
      days >= 45
        ? {
            label: "Average a month",
            value: money.shortChange(change / (days / 30.44)),
            note: "Over the whole time",
          }
        : {
            label: "Updates",
            value: String(history.length),
            note: "Monthly updates saved",
          },
    );
  }

  return (
    <div className="space-y-4">
      {facts.length > 0 && <Facts facts={facts} />}
      {history.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
          <NetWorthChart live={live} history={history} />
          <MonthlyChanges months={months} />
          <div className="lg:col-span-2">
            <AccountHistory accounts={accounts} history={history} live={live} />
          </div>
        </div>
      )}
      <PulseHistory wealth={wealth} />
    </div>
  );
}
