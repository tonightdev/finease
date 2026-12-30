"use client";

import { ArrowRight, ChevronRight } from "lucide-react";
import type { Category } from "@repo/types";
import type { BudgetCategory } from "@/lib/budget";
import { percent, useMoney } from "@/lib/useMoney";
import { cn } from "@/lib/utils";
import {
  BudgetPanel,
  type BucketTotal,
} from "@/components/strategies/BudgetPanel";
import {
  PlanAccounts,
  type PlanAccount,
} from "@/components/strategies/PlanAccounts";
import { Panel } from "@/components/wealth/Panel";

interface PlanOverviewProps {
  yearly: boolean;
  income: number;
  surplus: number;
  buckets: BucketTotal[];
  categories: BudgetCategory[];
  savedCategories: Category[];
  verdict: { label: string; style: string };
  savedInYear: number;
  runwayMonths: number;
  reserves: number;
  suggestions: string[];
  accounts: PlanAccount[];
  months: number;
  onMonths: (months: number) => void;
  onLeftOver: () => void;
  onSaved: () => void;
  onRunway: () => void;
}

function Tile({
  label,
  value,
  note,
  onClick,
}: {
  label: string;
  value: string;
  note: string;
  onClick?: () => void;
}) {
  const body = (
    <>
      <span className="flex items-center justify-between gap-1 text-[13px] text-slate-500 dark:text-slate-400">
        <span className="truncate">{label}</span>
        {onClick && <ChevronRight aria-hidden className="size-4 shrink-0" />}
      </span>
      <span className="mt-1 block truncate text-lg font-bold tracking-tight text-slate-900 sm:text-xl dark:text-white">
        {value}
      </span>
      <span className="mt-0.5 block text-[13px] text-slate-500 dark:text-slate-400">
        {note}
      </span>
    </>
  );
  const style =
    "flex min-w-0 flex-col rounded-2xl border border-slate-200/70 bg-white px-3.5 py-2.5 text-left shadow-sm sm:px-4 sm:py-3 dark:border-white/10 dark:bg-slate-900";
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        style,
        "transition-[border-color,transform] hover:border-primary/40 active:scale-[0.98]",
      )}
    >
      {body}
    </button>
  ) : (
    <div className={style}>{body}</div>
  );
}

/** What the plan leads to: figures first, then targets, tips and accounts. */
export function PlanOverview({
  yearly,
  income,
  surplus,
  buckets,
  categories,
  savedCategories,
  verdict,
  savedInYear,
  runwayMonths,
  reserves,
  suggestions,
  accounts,
  months,
  onMonths,
  onLeftOver,
  onSaved,
  onRunway,
}: PlanOverviewProps) {
  const money = useMoney();
  const needs = buckets.find((b) => b.key === "needs")?.total ?? 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3 max-lg:[&>:first-child]:col-span-2">
        <Tile
          label={surplus < 0 ? "Short" : "Left over"}
          value={money.full(Math.abs(surplus))}
          note={
            income > 0
              ? `${percent(Math.abs(surplus), income)} of income`
              : "No income yet"
          }
          onClick={onLeftOver}
        />
        <Tile
          label="Saved a year"
          value={money.short(savedInYear)}
          note="With what is left"
          onClick={onSaved}
        />
        <Tile
          label="Cash lasts"
          value={needs > 0 ? `${runwayMonths.toFixed(1)} months` : "Not known"}
          note={
            needs > 0 ? `From ${money.short(reserves)}` : "Add your needs first"
          }
          onClick={onRunway}
        />
      </div>

      <BudgetPanel
        yearly={yearly}
        income={income}
        surplus={surplus}
        buckets={buckets}
        categories={categories}
        saved={savedCategories}
        verdict={verdict}
      />

      {suggestions.length > 0 && (
        <Panel title="What to do next">
          <ul className="space-y-2.5">
            {suggestions.map((s) => (
              <li
                key={s}
                className="flex gap-2.5 text-sm text-slate-700 dark:text-slate-300"
              >
                <ArrowRight
                  aria-hidden
                  className="mt-0.5 size-4 shrink-0 text-primary dark:text-blue-400"
                />
                {s}
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {accounts.length > 0 && (
        <PlanAccounts
          accounts={accounts}
          period={yearly ? "year" : "month"}
          months={months}
          onMonths={onMonths}
        />
      )}
    </div>
  );
}
