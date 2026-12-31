"use client";

import { useState } from "react";
import {
  Equal,
  Pencil,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { OFFICIAL_INFLATION, realGrowth } from "@/lib/inflation";
import { yearAgo } from "@/lib/motivation";
import type { WealthPoint } from "@/lib/wealth";
import { useAuth } from "@/components/auth/AuthProvider";
import { NumberModal } from "@/components/ui/NumberModal";
import { Headline } from "@/components/wealth/Headline";
import { EmptyNote, Panel } from "@/components/wealth/Panel";

const size = (value: number) =>
  `${Math.abs(value).toFixed(Math.abs(value) < 10 ? 1 : 0)}%`;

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
  const start = yearAgo(history, live.time);
  const growth = realGrowth(start, live, inflation);
  if (!growth) {
    return (
      <Panel title="Buying power">
        <EmptyNote>
          {start && start.totals.netWorth <= 0
            ? "You owed more than you owned back then, so there is nothing to compare."
            : "Shown after a month of updates."}
        </EmptyNote>
      </Panel>
    );
  }

  const beats = growth.real >= 0.05;
  const loses = growth.real <= -0.05;
  const month = new Date(growth.since).toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
  });
  const rows = [
    {
      label: "Same shopping now costs",
      icon: ShoppingCart,
      amount: 100 + growth.prices,
      change: growth.prices,
      color: "var(--chart-2)",
    },
    {
      label: "Your ₹100 is now",
      icon: Wallet,
      amount: 100 + growth.nominal,
      change: growth.nominal,
      color: loses ? "var(--chart-down)" : "var(--chart-3)",
    },
  ];
  const largest = Math.max(...rows.map((row) => row.amount), 100);
  return (
    <Panel
      title="Buying power"
      info="Prices go up every year, so the same money buys less. This compares how much prices rose with how much your net worth rose, including what you saved. Property counts with a normal price rise only. Tap the rate to set your own."
      action={
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="-my-2 -mr-2 inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-[13px] font-semibold whitespace-nowrap text-primary hover:bg-primary/5"
        >
          Prices +{inflation}%
          <Pencil aria-hidden className="size-3.5" />
          <span className="sr-only">, change the inflation</span>
        </button>
      }
    >
      <Headline
        icon={beats ? TrendingUp : loses ? TrendingDown : Equal}
        tone={beats ? "green" : loses ? "rose" : "amber"}
        title={
          beats
            ? `You can buy ${size(growth.real)} more`
            : loses
              ? `You can buy ${size(growth.real)} less`
              : "You can buy the same"
        }
      >
        {beats
          ? "Your wealth grew faster than prices"
          : loses
            ? "Prices grew faster than your wealth"
            : "Your wealth grew as fast as prices"}
      </Headline>
      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
        For every ₹100 you had in {month}
      </p>
      <ul className="mt-1.5 flex flex-1 flex-col justify-around gap-2">
        {rows.map(({ label, icon: Icon, amount, change, color }) => (
          <li key={label}>
            <div className="flex items-center gap-2 text-[13px]">
              <Icon
                aria-hidden
                className="size-4 shrink-0 text-slate-500 dark:text-slate-400"
              />
              <span className="min-w-0 flex-1 text-slate-600 dark:text-slate-300">
                {label}
              </span>
              <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                ₹{Math.round(amount)}
              </span>
            </div>
            <div
              aria-hidden
              className="fill-in mt-1 flex h-2 gap-0.5 rounded-full bg-[var(--chart-grid)]"
            >
              {/* Grey is what it was, the colour is what came on top. */}
              <span
                className="rounded-l-full bg-slate-400 dark:bg-slate-500"
                style={{
                  width: `${(Math.max(0, Math.min(100, amount)) / largest) * 100}%`,
                }}
              />
              {change > 0 && (
                <span
                  className="rounded-r-full"
                  style={{
                    width: `${(change / largest) * 100}%`,
                    backgroundColor: color,
                  }}
                />
              )}
            </div>
          </li>
        ))}
      </ul>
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
