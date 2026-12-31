"use client";

import { useMoney } from "@/lib/useMoney";
import type { WealthGroup, WealthPoint } from "@/lib/wealth";
import { RANGES, type Range } from "@/lib/range";
import { PanelSelect } from "@/components/wealth/PanelSelect";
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
  // A part you do not have, or keep out of analytics, needs no line.
  const drivers = DRIVERS.filter(
    ({ group }) => live.totals[group] !== 0 || start.totals[group] !== 0,
  ).map(({ group, label }) => {
    const raw = live.totals[group] - start.totals[group];
    // Owing less makes net worth grow.
    return { group, label, value: group === "debt" ? -raw : raw };
  });
  const largest = Math.max(...drivers.map((d) => Math.abs(d.value)), 1);
  const nothing = drivers.every((d) => Math.abs(d.value) < 1);

  return (
    <Panel
      title="What changed"
      info="Bars to the right made your net worth grow, bars to the left made it shrink. Paying off a loan counts as growth. Property counts with a normal price rise, and accounts you added later are not growth."
      action={
        <PanelSelect
          label="Period"
          options={RANGES}
          value={range}
          onChange={onRange}
        />
      }
    >
      {nothing ? (
        <EmptyNote>Nothing changed in this period.</EmptyNote>
      ) : (
        <ul className="flex flex-1 flex-col justify-around gap-2.5">
          {drivers.map((d) => {
            const value = Math.round(d.value);
            return (
              <li key={d.group} className="flex items-center gap-2 text-[13px]">
                <span className="w-24 shrink-0 text-slate-700 max-[359px]:w-20 dark:text-slate-200">
                  {d.group === "debt" && value !== 0
                    ? value > 0
                      ? "Loans paid"
                      : "New loans"
                    : d.label}
                </span>
                {/* Left of the middle lowers net worth, right raises it. */}
                <span
                  aria-hidden
                  className="relative h-2.5 min-w-0 flex-1 rounded bg-slate-50 dark:bg-white/5"
                >
                  <span className="absolute inset-y-[-3px] left-1/2 w-px bg-[var(--chart-text)]" />
                  <span
                    className={
                      value < 0
                        ? "absolute inset-y-0 right-1/2 rounded-l bg-[var(--chart-down)]"
                        : "absolute inset-y-0 left-1/2 rounded-r bg-[var(--chart-3)]"
                    }
                    style={{ width: `${(Math.abs(d.value) / largest) * 50}%` }}
                  />
                </span>
                <span className="w-[4.75rem] shrink-0 text-right">
                  <Change
                    value={value}
                    zero="Same"
                    text={money.shortChange(d.value)}
                  />
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
