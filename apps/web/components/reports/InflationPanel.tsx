"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { OFFICIAL_INFLATION, realGrowth } from "@/lib/inflation";
import { yearAgo } from "@/lib/motivation";
import type { WealthPoint } from "@/lib/wealth";
import { formatDate } from "@/lib/utils";
import { useAuth } from "@/components/auth/AuthProvider";
import { NumberModal } from "@/components/ui/NumberModal";
import { Panel } from "@/components/wealth/Panel";

const signed = (value: number) =>
  Math.abs(value) < 0.05
    ? "0%"
    : `${value > 0 ? "+" : "−"}${Math.abs(value).toFixed(Math.abs(value) < 10 ? 1 : 0)}%`;

/** How much of the growth is left once prices have gone up. */
export function InflationPanel({
  history,
  live,
}: {
  history: WealthPoint[];
  live: WealthPoint;
}) {
  const { user, updateProfile } = useAuth();
  const [editing, setEditing] = useState(false);
  const own = user?.preferences?.inflation;
  const inflation = own ?? OFFICIAL_INFLATION.rate;
  const growth = realGrowth(yearAgo(history, live.time), live, inflation);
  if (!growth) return null;

  const largest = Math.max(
    Math.abs(growth.nominal),
    Math.abs(growth.real),
    0.1,
  );
  const rows = [
    {
      label: "Net worth",
      value: growth.nominal,
      color: "var(--chart-1)",
    },
    {
      label: "Real growth",
      value: growth.real,
      color: "var(--chart-3)",
    },
  ];
  return (
    <Panel
      title="After inflation"
      className="lg:col-span-2"
      info="How much more you can buy with your net worth than before. It includes the money you saved, not only returns. The rate is the official one for India until you set your own."
      action={
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="-my-2 -mr-2 inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-[13px] font-semibold whitespace-nowrap text-primary hover:bg-primary/5"
        >
          {inflation}% a year
          <Pencil aria-hidden className="size-3.5" />
          <span className="sr-only">, change the inflation</span>
        </button>
      }
    >
      <dl className="grid gap-3 lg:grid-cols-2 lg:gap-6">
        {rows.map((row) => (
          <div key={row.label}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <dt className="text-slate-600 dark:text-slate-300">
                {row.label}
              </dt>
              <dd className="font-bold tabular-nums text-slate-900 dark:text-white">
                {signed(row.value)}
              </dd>
            </div>
            <div
              aria-hidden
              className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--chart-grid)]"
            >
              <div
                className="fill-in h-full rounded-full"
                style={{
                  width: `${Math.max(1, (Math.abs(row.value) / largest) * 100)}%`,
                  backgroundColor:
                    row.value < 0 ? "var(--chart-down)" : row.color,
                }}
              />
            </div>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
        Since {formatDate(growth.since)} ·{" "}
        {own == null
          ? `Official rate, ${OFFICIAL_INFLATION.month}`
          : "Your rate"}
      </p>
      <NumberModal
        isOpen={editing}
        onClose={() => setEditing(false)}
        title="Inflation"
        label="Price rises a year (%)"
        hint={`Official rate for India in ${OFFICIAL_INFLATION.month}: ${OFFICIAL_INFLATION.rate}%`}
        value={inflation}
        max={50}
        onReset={
          own == null
            ? undefined
            : {
                label: "Use the official rate",
                run: () =>
                  updateProfile({
                    preferences: { ...user?.preferences, inflation: null },
                  }),
              }
        }
        onSave={(value) =>
          updateProfile({
            preferences: { ...user?.preferences, inflation: value },
          })
        }
      />
    </Panel>
  );
}
