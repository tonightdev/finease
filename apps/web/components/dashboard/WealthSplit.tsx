"use client";

import { ChevronRight } from "lucide-react";
import { percent, useMoney } from "@/lib/useMoney";
import type { WealthGroup, WealthPoint } from "@/lib/wealth";
import { GROUPS } from "@/components/dashboard/groups";
import { Donut } from "@/components/wealth/Donut";
import { EmptyNote, Panel } from "@/components/wealth/Panel";

const OWNED = (["cash", "investments", "property"] as const).map((group) => ({
  group,
  color: GROUPS[group].color,
}));

/** What the owned part of the wealth consists of. */
export function WealthSplit({
  live,
  onOpen,
}: {
  live: WealthPoint;
  onOpen: (group: WealthGroup) => void;
}) {
  const money = useMoney();
  const { totals } = live;
  // A part you do not have, or keep out of analytics, needs no line.
  const owned = OWNED.filter(({ group }) => totals[group] !== 0);
  const slices = owned.map(({ group, color }) => ({
    key: group,
    label: GROUPS[group].label,
    value: totals[group],
    color,
  }));
  const largest = [...slices].sort((a, b) => b.value - a.value)[0];

  return (
    <Panel
      title="Wealth split"
      info="Everything you own, by type. Loans and card dues are not taken off here. Tap a line to see its accounts."
    >
      {totals.assets <= 0 || !largest ? (
        <EmptyNote>No account with a balance yet.</EmptyNote>
      ) : (
        <div className="flex flex-1 items-center gap-4 max-[359px]:gap-3 sm:gap-6">
          <Donut slices={slices} label="Wealth split by type">
            <span className="text-lg leading-tight font-bold max-[359px]:text-sm text-slate-900 dark:text-white">
              {percent(largest.value, totals.assets)}
            </span>
            <span className="max-w-16 text-[11px] leading-tight max-[359px]:hidden text-slate-500 dark:text-slate-400">
              {largest.label}
            </span>
          </Donut>
          <ul className="min-w-0 flex-1">
            {owned.map(({ group, color }) => (
              <li key={group}>
                <button
                  type="button"
                  onClick={() => onOpen(group)}
                  className="flex min-h-11 w-full items-center gap-2 rounded-lg py-1 text-left"
                >
                  <span
                    aria-hidden
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: color }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                      {GROUPS[group].label}
                    </span>
                    <span className="block text-sm font-bold whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
                      {money.fit(totals[group])}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                    {percent(totals[group], totals.assets)}
                  </span>
                  <ChevronRight
                    aria-hidden
                    className="size-4 shrink-0 text-slate-400 max-[359px]:hidden"
                  />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}
