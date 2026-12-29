"use client";

import { useMemo, useState } from "react";
import type { WealthPoint } from "@/lib/wealth";
import { pointsIn, RANGES, type Range } from "@/lib/range";
import { formatDate } from "@/lib/utils";
import { BalanceChart } from "@/components/wealth/charts";
import { EmptyNote, Panel } from "@/components/wealth/Panel";
import { Segmented } from "@/components/wealth/Segmented";

const SERIES = [{ key: "value", name: "Net worth", color: "var(--chart-1)" }];

/** Net worth from the first monthly update until today. */
export function NetWorthChart({
  live,
  history,
}: {
  live: WealthPoint;
  history: WealthPoint[];
}) {
  const [range, setRange] = useState<Range>("1y");
  const rows = useMemo(
    () =>
      pointsIn(range, history, live).map((p) => ({
        time: p.time,
        value: p.totals.netWorth,
      })),
    [range, history, live],
  );
  const start = rows[0];

  if (history.length === 0 || !start) {
    return (
      <Panel title="Net worth over time">
        <EmptyNote>Your chart starts with your first monthly update.</EmptyNote>
      </Panel>
    );
  }
  return (
    <Panel
      title="Net worth over time"
      info="Everything you own minus what you owe, at each update."
      wideAction={
        <Segmented
          label="Period"
          options={RANGES}
          value={range}
          onChange={setRange}
          className="flex w-full sm:w-auto"
        />
      }
    >
      <BalanceChart
        rows={rows}
        className="h-56 sm:h-64 lg:h-[21.5rem]"
        series={SERIES}
        label={`Net worth from ${formatDate(start.time)} to today`}
      />
    </Panel>
  );
}
