"use client";

import Link from "next/link";
import { ArrowDownLeft, PiggyBank, TriangleAlert } from "lucide-react";
import type { MonthlyPlan } from "@/lib/plan";
import { PLAN_COLORS } from "@/lib/colors";
import { percent, useMoney } from "@/lib/useMoney";
import { cn } from "@/lib/utils";
import { CountUp } from "@/components/ui/CountUp";
import { TONES } from "@/components/ui/Badge";
import {
  buttonLink,
  EmptyNote,
  Panel,
  PanelLink,
} from "@/components/wealth/Panel";

/** Where a month's income goes, as planned in Strategies. */
export function MonthlyOverview({ plan }: { plan: MonthlyPlan | null }) {
  const money = useMoney();
  if (!plan) {
    return (
      <Panel title="Monthly overview">
        <EmptyNote
          action={
            <Link href="/strategies?view=edit" className={buttonLink}>
              Make a plan
            </Link>
          }
        >
          Add your income and spending to see where each month goes.
        </EmptyNote>
      </Panel>
    );
  }
  const short = plan.left < 0;
  const parts = [
    { label: "Needs", value: plan.needs, color: PLAN_COLORS.needs.color },
    { label: "Wants", value: plan.wants, color: PLAN_COLORS.wants.color },
    { label: "Savings", value: plan.savings, color: PLAN_COLORS.savings.color },
    {
      label: "Left over",
      value: Math.max(0, plan.left),
      color: PLAN_COLORS.left.color,
    },
  ];
  const whole = parts.reduce((sum, p) => sum + p.value, 0);
  const LeftIcon = short ? TriangleAlert : PiggyBank;

  return (
    <Panel
      title="Monthly overview"
      info="Your plan in Strategies for one month. Yearly entries count with a twelfth. Transfers between your own accounts are not counted."
      action={<PanelLink href="/strategies">Plan</PanelLink>}
    >
      <div className="grid grid-cols-2 gap-2.5">
        {[
          {
            label: "Money in",
            value: plan.income,
            icon: ArrowDownLeft,
            tone: TONES.blue,
          },
          {
            label: short ? "Short" : "Left over",
            value: Math.abs(plan.left),
            icon: LeftIcon,
            tone: short ? TONES.rose : TONES.green,
          },
        ].map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className={cn("min-w-0 rounded-xl p-3", tone)}>
            <p className="flex items-center gap-1.5 text-xs font-semibold">
              <Icon aria-hidden className="size-4 shrink-0" />
              {label}
            </p>
            <p className="mt-1 text-base font-bold tracking-tight whitespace-nowrap tabular-nums text-slate-900 sm:text-lg dark:text-white">
              <CountUp value={value} format={money.fit} />
            </p>
          </div>
        ))}
      </div>
      <div aria-hidden className="fill-in mt-4 flex h-3 gap-0.5">
        {parts
          .filter((p) => p.value > 0)
          .map((p) => (
            <span
              key={p.label}
              className="min-w-1 first:rounded-l-full last:rounded-r-full"
              style={{
                width: `${(p.value / whole) * 100}%`,
                backgroundColor: p.color,
              }}
            />
          ))}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-5 gap-y-2 text-xs">
        {parts.map((p) => (
          <div key={p.label} className="flex min-w-0 items-center gap-1.5">
            <span
              aria-hidden
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: p.color }}
            />
            <dt className="flex-1 truncate text-slate-500 dark:text-slate-400">
              {p.label}
            </dt>
            <dd className="font-semibold whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
              {/* The amount left over is already shown above. */}
              {p.label === "Left over"
                ? percent(p.value, plan.income)
                : money.short(p.value)}
            </dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}
