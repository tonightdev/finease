"use client";

import Link from "next/link";
import { Flame } from "lucide-react";
import { firePlan, REAL_GROWTH } from "@/lib/fire";
import type { MonthlyPlan } from "@/lib/plan";
import { useMoney } from "@/lib/useMoney";
import type { MonthlySpending, WealthTotals } from "@/lib/wealth";
import { Headline } from "@/components/wealth/Headline";
import { buttonLink, EmptyNote, Panel } from "@/components/wealth/Panel";

/** How much of the monthly spending the savings could already pay. */
export function FirePanel({
  totals,
  spending,
  plan,
  now,
}: {
  totals: WealthTotals;
  spending: MonthlySpending | null;
  plan: MonthlyPlan | null;
  now: number;
}) {
  const money = useMoney();
  if (!spending) {
    return (
      <Panel title="Freedom from work (FIRE)">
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
  const saving = Math.max(0, plan?.savings ?? 0);
  const { target, pays, share, years } = firePlan(
    saved,
    spending.amount,
    saving,
  );
  const reached = years === 0;
  const wait = years === null ? 0 : Math.ceil(years);

  return (
    <Panel
      title="Freedom from work (FIRE)"
      info={`FIRE means having enough savings to live without a salary. You can use about 4% of your savings each year without running out, so you need 25 times your yearly spending. The time left counts ${money.short(saving)} saved a month from your plan and ${REAL_GROWTH}% growth a year above prices. Property is not counted, as you cannot spend it.`}
    >
      <Headline
        icon={Flame}
        tone="orange"
        title={
          reached ? "You could stop working" : `${money.short(pays)} a month`
        }
        value={`${share < 10 ? share.toFixed(1).replace(".0", "") : Math.floor(share)}%`}
      >
        {reached
          ? "Your savings can pay all you spend"
          : "your savings can pay"}
      </Headline>
      <div
        aria-hidden
        className="mt-3 h-2.5 overflow-hidden rounded-full bg-[var(--chart-grid)]"
      >
        <div
          className="fill-in h-full rounded-full bg-[var(--chart-2)]"
          style={{ width: `${Math.max(1, share)}%` }}
        />
      </div>
      <p className="mt-1.5 text-right text-xs text-slate-500 dark:text-slate-400">
        You spend {money.short(spending.amount)} a month
      </p>
      <dl className="mt-auto grid grid-cols-3 gap-2 pt-3">
        {[
          ["You need", money.short(target)],
          ["You have", money.short(saved)],
          reached
            ? ["Free", "Now"]
            : [
                years === null
                  ? "Free in"
                  : `Free in ${new Date(now).getFullYear() + wait}`,
                years === null
                  ? "60+ years"
                  : `${wait} ${wait === 1 ? "year" : "years"}`,
              ],
        ].map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs whitespace-nowrap text-slate-500 dark:text-slate-400">
              {label}
            </dt>
            <dd className="mt-0.5 text-sm font-bold whitespace-nowrap text-slate-900 dark:text-white">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}
