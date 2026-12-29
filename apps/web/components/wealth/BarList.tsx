"use client";

import { useMoney, percent } from "@/lib/useMoney";

/** Fixed order, checked for colour blindness. Added-up rows are grey. */
const COLORS = [1, 2, 3, 4, 5].map((n) => `var(--chart-${n})`);

export interface BarListItem {
  name: string;
  value: number;
}

/**
 * Shares of a total, largest first, one line each. The tint behind a row is
 * its share. Small ones are added up.
 */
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

  return (
    <ul className="flex flex-1 flex-col gap-1">
      {rows.map((row, i) => {
        const color = COLORS[i] ?? "var(--chart-text)";
        return (
          <li
            key={`${i}-${row.name}`}
            className="relative flex min-h-8 flex-1 items-center gap-2 overflow-hidden rounded-lg bg-slate-50 px-2.5 py-1 text-[13px] dark:bg-white/5"
          >
            <span
              aria-hidden
              className="absolute inset-y-0 left-0 opacity-20 dark:opacity-30"
              style={{
                backgroundColor: color,
                width: `${Math.max(1, (row.value / total) * 100)}%`,
              }}
            />
            <span
              aria-hidden
              className="relative size-2 shrink-0 rounded-full"
              style={{ backgroundColor: color }}
            />
            <span className="relative line-clamp-2 min-w-0 flex-1 leading-tight text-slate-700 dark:text-slate-200">
              {row.name}
            </span>
            <span className="relative shrink-0 font-bold tabular-nums text-slate-900 dark:text-white">
              {money.short(row.value)}
            </span>
            <span className="relative w-9 shrink-0 text-right text-xs font-medium tabular-nums text-slate-600 dark:text-slate-300">
              {percent(row.value, total)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
