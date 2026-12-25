"use client";

import { useMoney, percent } from "@/lib/useMoney";

/** Fixed order, checked for colour blindness. Added-up rows are grey. */
const COLORS = [1, 2, 3, 4, 5].map((n) => `var(--chart-${n})`);

export interface BarListItem {
  name: string;
  value: number;
}

/** Shares of a total, largest first. Small ones are added up as "Other". */
export function BarList({
  items,
  max = 6,
}: {
  items: BarListItem[];
  max?: number;
}) {
  const money = useMoney();
  const sorted = items
    .filter((i) => i.value > 0)
    .sort((a, b) => b.value - a.value);
  const total = sorted.reduce((sum, i) => sum + i.value, 0);
  const rest = sorted.length > max ? sorted.slice(max - 1) : [];
  const rows =
    rest.length > 0
      ? [
          ...sorted.slice(0, max - 1),
          {
            name: `${rest.length} smaller ones`,
            value: rest.reduce((sum, i) => sum + i.value, 0),
          },
        ]
      : sorted;
  const largest = Math.max(...rows.map((r) => r.value), 1);

  return (
    <ul className="flex flex-1 flex-col justify-between gap-3">
      {rows.map((row, i) => {
        const color = COLORS[i] ?? "var(--chart-text)";
        return (
          <li key={row.name}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2 text-slate-700 dark:text-slate-200">
                <span
                  aria-hidden
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: color }}
                />
                <span className="truncate">{row.name}</span>
              </span>
              <span className="shrink-0 font-bold tabular-nums text-slate-900 dark:text-white">
                {money.fit(row.value)}
                <span className="ml-2 inline-block w-9 text-right text-xs font-medium text-slate-500 dark:text-slate-400">
                  {percent(row.value, total)}
                </span>
              </span>
            </div>
            <div className="mt-1.5 h-2">
              <div
                className="h-full rounded-r"
                style={{
                  backgroundColor: color,
                  width: `${Math.max(1, (row.value / largest) * 100)}%`,
                }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
