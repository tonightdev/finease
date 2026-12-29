"use client";

import { useState } from "react";
import { monthsIn, type Period, yearsOf } from "@/lib/insights";
import { useMoney } from "@/lib/useMoney";
import type { WealthMonth } from "@/lib/wealth";
import { MonthBars } from "@/components/wealth/charts";
import { Change } from "@/components/wealth/Change";
import { EmptyNote, Panel } from "@/components/wealth/Panel";
import { PanelSelect } from "@/components/wealth/PanelSelect";
import { Segmented } from "@/components/wealth/Segmented";

const COUNTS = [
  { value: "3", label: "3m" },
  { value: "6", label: "6m" },
  { value: "12", label: "1y" },
] as const;

const monthName = (month: WealthMonth) =>
  new Date(month.start).toLocaleDateString("en-IN", {
    month: "short",
    year: "2-digit",
  });

/** Ups and downs of each month, for a year, all years or any range of months. */
export function MonthlyChanges({ months }: { months: WealthMonth[] }) {
  const money = useMoney();
  const [period, setPeriod] = useState<Period>("latest");
  const [count, setCount] = useState<(typeof COUNTS)[number]["value"]>("12");
  const [range, setRange] = useState({ from: 0, to: 0 });
  const known = monthsIn(months, "all", 0);
  const shown = monthsIn(months, period, Number(count), range.from, range.to);
  const total = shown.reduce((sum, m) => sum + (m.change ?? 0), 0);
  const ups = shown.filter((m) => (m.change ?? 0) > 0).length;
  const first = shown[0];
  const last = shown[shown.length - 1];

  if (known.length === 0) {
    return (
      <Panel title="Month by month">
        <EmptyNote>Shown after your second monthly update.</EmptyNote>
      </Panel>
    );
  }

  const choosePeriod = (next: Period) => {
    // Starts with the months on screen, to make longer or shorter from there.
    if (next === "custom") {
      setRange({
        from: (first ?? known[0])?.start ?? 0,
        to: (last ?? known[known.length - 1])?.start ?? 0,
      });
    }
    setPeriod(next);
  };
  const options = known
    .map((m) => ({ value: String(m.start), label: monthName(m) }))
    .reverse();
  const choice =
    period === "custom" ? (
      <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
        <PanelSelect
          label="From month"
          options={options}
          value={String(range.from)}
          onChange={(value) => {
            const from = Number(value);
            setRange({ from, to: Math.max(from, range.to) });
          }}
        />
        to
        <PanelSelect
          label="To month"
          options={options}
          value={String(range.to)}
          onChange={(value) => {
            const to = Number(value);
            setRange({ from: Math.min(range.from, to), to });
          }}
        />
      </div>
    ) : period === "all" ? null : (
      <Segmented
        compact
        label="Months"
        options={COUNTS}
        value={count}
        onChange={setCount}
      />
    );
  const periods: { value: Period; label: string }[] = [
    { value: "latest", label: "Latest" },
    ...yearsOf(months).map((y) => ({
      value: `${y}` as const,
      label: String(y),
    })),
    { value: "all", label: "All years" },
    { value: "custom", label: "Custom" },
  ];

  return (
    <Panel
      title="Month by month"
      info="How much your net worth went up or down in each month. Choose a year, all years, or Custom to go from any month to any other, also across years. 3m and 6m are the last months of the year you chose. Property counts with a normal price rise only."
      beside={
        <PanelSelect
          label="Year"
          options={periods}
          value={period}
          onChange={choosePeriod}
        />
      }
      action={
        choice && (
          <div className="hidden sm:block lg:max-xl:hidden">{choice}</div>
        )
      }
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p className="min-w-0 text-xs text-slate-500 dark:text-slate-400">
          <Change
            className="block text-base leading-tight"
            value={Math.round(total)}
            text={money.shortChange(total)}
          />
          {first && last && (
            <span className={period === "all" ? undefined : "max-sm:hidden"}>
              {first === last
                ? monthName(first)
                : `${monthName(first)} to ${monthName(last)}`}
              {" · "}
            </span>
          )}
          {ups} of {shown.length} months up
        </p>
        {/* Where the title line is short it shares this one instead. */}
        {choice && (
          <div className="shrink-0 sm:hidden lg:max-xl:block">{choice}</div>
        )}
      </div>
      {shown.length > 0 ? (
        <MonthBars months={shown} />
      ) : (
        <EmptyNote>Your first update. Changes start a month later.</EmptyNote>
      )}
    </Panel>
  );
}
