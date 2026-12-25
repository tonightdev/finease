"use client";

import Link from "next/link";
import { Flame } from "lucide-react";
import type { MonthlyPlan } from "@/lib/plan";
import { percent, useMoney } from "@/lib/useMoney";
import type { MonthlySpending, WealthTotals } from "@/lib/wealth";
import { TONES } from "@/components/ui/Badge";
import { cn } from "@/lib/utils";
import { buttonLink, EmptyNote, Panel } from "@/components/wealth/Panel";

/** How much it takes to live from savings: 25 years of spending. */
export function FirePanel({
  totals,
  spending,
  plan,
}: {
  totals: WealthTotals;
  spending: MonthlySpending | null;
  plan: MonthlyPlan | null;
}) {
  const money = useMoney();
  if (!spending) {
    return (
      <Panel title="FIRE number">
        <EmptyNote
          action={
            <Link href="/strategies?view=edit" className={buttonLink}>
              Add spending
            </Link>
          }
        >
          Add your monthly spending to see it.
        </EmptyNote>
      </Panel>
    );
  }
  const saved = totals.cash + totals.investments;
  const target = spending.amount * 12 * 25;
  const share = Math.max(0, Math.min(100, (saved / target) * 100));
  const missing = Math.max(0, target - saved);
  const years =
    plan && plan.savings > 0 ? missing / (plan.savings * 12) : Infinity;

  return (
    <Panel
      title="FIRE number"
      info={`The savings you can live from without working: 25 times your yearly spending (${money.short(spending.amount)} a month ${spending.source === "plan" ? "in your plan" : "on average"}). It is a rule of thumb. Property and future growth are not counted.`}
    >
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-xl",
            TONES.orange,
          )}
        >
          <Flame className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-2xl leading-tight font-bold tracking-tight whitespace-nowrap text-slate-900 dark:text-white">
            {money.fit(target)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            to live without working
          </p>
        </div>
        <p className="shrink-0 text-xl font-bold text-slate-900 dark:text-white">
          {percent(saved, target)}
        </p>
      </div>
      <div className="mt-4 h-3 overflow-hidden rounded-full bg-[var(--chart-grid)]">
        <div
          className="h-full rounded-full bg-[var(--chart-2)]"
          style={{ width: `${Math.max(1, share)}%` }}
        />
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-3">
        {[
          ["Saved", money.short(saved)],
          ["To go", missing > 0 ? money.short(missing) : "Reached"],
          [
            "Time left",
            missing === 0
              ? "None"
              : years > 60
                ? plan && plan.savings > 0
                  ? "60+ years"
                  : "Not known"
                : years < 1
                  ? "Under a year"
                  : `${Math.ceil(years)} years`,
          ],
        ].map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-slate-500 dark:text-slate-400">
              {label}
            </dt>
            <dd className="mt-0.5 text-sm font-bold whitespace-nowrap text-slate-900 dark:text-white">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-auto pt-3 text-xs text-slate-500 dark:text-slate-400">
        {plan && plan.savings > 0
          ? `Saving ${money.short(plan.savings)} a month, without growth.`
          : "Plan some savings to see the time left."}
      </p>
    </Panel>
  );
}
