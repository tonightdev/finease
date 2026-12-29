"use client";

import { useState } from "react";
import { sliderStyle } from "@/lib/colors";
import { OFFICIAL_INFLATION } from "@/lib/inflation";
import { futureValue } from "@/lib/insights";
import type { MonthlyPlan } from "@/lib/plan";
import { percent, useMoney } from "@/lib/useMoney";
import type { WealthPoint } from "@/lib/wealth";
import { useAuth } from "@/components/auth/AuthProvider";
import { Panel } from "@/components/wealth/Panel";

/** Lets someone try what investing every month could become. */
export function GrowthPanel({
  live,
  plan,
}: {
  live: WealthPoint;
  plan: MonthlyPlan | null;
}) {
  const money = useMoney();
  const { user } = useAuth();
  const planned = Math.round((plan?.savings ?? 0) / 500) * 500;
  const [own, setOwn] = useState<number | null>(null);
  const [rate, setRate] = useState(10);
  const [years, setYears] = useState(10);

  // Follows the plan until the slider is moved.
  const monthly = own ?? (planned || 10_000);
  const most = Math.max(100_000, Math.ceil((planned * 2) / 10_000) * 10_000);
  const start = live.totals.investments;
  const { total, added, growth } = futureValue(start, monthly, rate, years);
  const inflation = user?.preferences?.inflation ?? OFFICIAL_INFLATION.rate;
  const today = total / (1 + inflation / 100) ** years;
  const parts = [
    { label: "Today", amount: start, color: "var(--chart-1)" },
    { label: "You add", amount: added, color: "var(--chart-6)" },
    { label: "Growth", amount: growth, color: "var(--chart-3)" },
  ];
  const sliders = [
    {
      label: "Invest every month",
      text: money.fit(monthly),
      value: monthly,
      min: 0,
      max: most,
      step: 500,
      onChange: setOwn,
    },
    {
      label: "Growth a year",
      text: `${rate}%`,
      value: rate,
      min: 0,
      max: 15,
      step: 0.5,
      onChange: setRate,
    },
    {
      label: "For",
      text: `${years} ${years === 1 ? "year" : "years"}`,
      value: years,
      min: 1,
      max: 30,
      step: 1,
      onChange: setYears,
    },
  ];

  return (
    <Panel
      title="Grow your money"
      className="lg:col-span-2"
      info="Move the sliders to try different plans. It starts from your investments today. Real growth goes up and down, so this is an example, not a promise."
    >
      <div className="grid gap-5 lg:grid-cols-2 lg:gap-8">
        <div className="space-y-3">
          {sliders.map((s) => (
            <label key={s.label} className="block">
              <span className="flex items-baseline justify-between gap-3 text-[13px] text-slate-600 dark:text-slate-300">
                {s.label}
                <b className="text-sm tabular-nums text-slate-900 dark:text-white">
                  {s.text}
                </b>
              </span>
              <input
                type="range"
                data-no-swipe
                min={s.min}
                max={s.max}
                step={s.step}
                value={s.value}
                onChange={(e) => s.onChange(Number(e.target.value))}
                style={sliderStyle(((s.value - s.min) / (s.max - s.min)) * 100)}
                className="slider mt-1"
              />
            </label>
          ))}
        </div>
        <div aria-live="polite" className="flex flex-col justify-center">
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            Could become
          </p>
          <p className="text-3xl leading-tight font-bold tracking-tight whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
            {money.short(total)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Buys what {money.short(today)} buys today
          </p>
          <div aria-hidden className="mt-3 flex h-3.5 gap-0.5">
            {parts
              .filter((part) => part.amount > 0)
              .map((part) => (
                <span
                  key={part.label}
                  className="min-w-1 transition-[width] first:rounded-l-full last:rounded-r-full"
                  style={{
                    width: `${(part.amount / total) * 100}%`,
                    backgroundColor: part.color,
                  }}
                />
              ))}
          </div>
          <dl className="mt-2.5 grid grid-cols-3 gap-2">
            {parts.map((part) => (
              <div key={part.label} className="min-w-0">
                <dt className="flex items-center gap-1 text-xs whitespace-nowrap text-slate-500 max-[359px]:text-[11px] dark:text-slate-400">
                  <span
                    aria-hidden
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: part.color }}
                  />
                  {part.label}
                </dt>
                <dd className="mt-0.5 text-sm font-bold whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
                  {money.short(part.amount)}
                  <span className="ml-1 text-xs font-medium text-slate-500 max-[359px]:hidden dark:text-slate-400">
                    {percent(part.amount, total)}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </Panel>
  );
}
