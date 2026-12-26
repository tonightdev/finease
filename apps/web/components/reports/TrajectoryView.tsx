"use client";

import { percent, useMoney } from "@/lib/useMoney";
import type { useWealth } from "@/lib/useWealth";
import { formatDate } from "@/lib/utils";
import { MonthBars } from "@/components/wealth/charts";
import { EmptyNote, Panel } from "@/components/wealth/Panel";
import { NetWorthChart } from "@/components/wealth/NetWorthChart";
import { AccountHistory } from "@/components/reports/AccountHistory";
import { Facts, type Fact } from "@/components/reports/Facts";
import { InflationPanel } from "@/components/reports/InflationPanel";
import { PulseHistory } from "@/components/reports/PulseHistory";

/** How net worth moved, then every update it is drawn from. */
export function TrajectoryView({
  wealth,
}: {
  wealth: ReturnType<typeof useWealth>;
}) {
  const { accounts, live, history, months } = wealth;
  const money = useMoney();
  const first = history[0];
  const changes = months.filter((m) => m.change !== null).slice(-12);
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
          <InflationPanel history={history} live={live} />
          <NetWorthChart live={live} history={history} />
          <Panel
            title="Month by month"
            info="How much your net worth went up or down in each of the last 12 months."
          >
            {changes.length > 0 ? (
              <MonthBars months={changes} />
            ) : (
              <EmptyNote>Shown after your second monthly update.</EmptyNote>
            )}
          </Panel>
          <div className="lg:col-span-2">
            <AccountHistory accounts={accounts} history={history} live={live} />
          </div>
        </div>
      )}
      <PulseHistory wealth={wealth} />
    </div>
  );
}
