"use client";

import { useMoney } from "@/lib/useMoney";
import { formatDate } from "@/lib/utils";
import type { WealthGroup, WealthPoint } from "@/lib/wealth";
import { RANGES, type Range } from "@/lib/range";
import { Segmented } from "@/components/wealth/Segmented";
import { Change } from "@/components/wealth/Change";
import { EmptyNote, Panel } from "@/components/wealth/Panel";

const DRIVERS: { group: WealthGroup; label: string }[] = [
  { group: "cash", label: "Cash & bank" },
  { group: "investments", label: "Investments" },
  { group: "property", label: "Property" },
  { group: "debt", label: "Loans & cards" },
];

/** Which part of the wealth pushed net worth up or down since `start`. */
export function DriversPanel({
  start,
  live,
  range,
  onRange,
}: {
  start: WealthPoint;
  live: WealthPoint;
  range: Range;
  onRange: (range: Range) => void;
}) {
  const money = useMoney();
  const drivers = DRIVERS.map(({ group, label }) => {
    const raw = live.totals[group] - start.totals[group];
    // Owing less makes net worth grow.
    return { group, label, value: group === "debt" ? -raw : raw };
  });
  const largest = Math.max(...drivers.map((d) => Math.abs(d.value)), 1);
  const nothing = drivers.every((d) => Math.abs(d.value) < 1);

  return (
    <Panel
      title="What moved your wealth"
      info="Bars to the right made your net worth grow, bars to the left made it shrink. Paying off a loan counts as growth."
      subtitle={`Since ${formatDate(start.time)}`}
      wideAction={
        <Segmented
          label="Period"
          options={RANGES}
          value={range}
          onChange={onRange}
          className="flex w-full sm:w-auto"
        />
      }
    >
      {nothing ? (
        <EmptyNote>Nothing changed in this period.</EmptyNote>
      ) : (
        <ul className="flex flex-1 flex-col justify-between gap-4">
          {drivers.map((d) => {
            const value = Math.round(d.value);
            return (
              <li key={d.group}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate text-slate-700 dark:text-slate-200">
                    {d.group === "debt" && value !== 0
                      ? value > 0
                        ? "Loans paid off"
                        : "Loans grew"
                      : d.label}
                  </span>
                  <Change value={value} text={money.change(d.value)} />
                </div>
                {/* Left of the middle lowers net worth, right raises it. */}
                <div className="relative mt-1.5 h-2.5 rounded bg-slate-50 dark:bg-white/5">
                  <span className="absolute inset-y-[-2px] left-1/2 w-px bg-[var(--chart-text)]" />
                  <span
                    className={
                      value < 0
                        ? "absolute inset-y-0 right-1/2 rounded-l bg-[var(--chart-down)]"
                        : "absolute inset-y-0 left-1/2 rounded-r bg-[var(--chart-3)]"
                    }
                    style={{
                      width: `${(Math.abs(d.value) / largest) * 50}%`,
                    }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
