"use client";

import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  AlertTriangle,
  CheckCircle2,
  Heart,
  PiggyBank,
  ShoppingBasket,
} from "lucide-react";
import type { Category } from "@repo/types";
import type { Bucket, BudgetCategory } from "@/lib/budget";
import { PLAN_COLORS } from "@/lib/colors";
import { iconFor } from "@/lib/icons";
import { percent, useMoney } from "@/lib/useMoney";
import { cn } from "@/lib/utils";
import { Badge, TONES } from "@/components/ui/Badge";
import { EmptyNote, Panel } from "@/components/wealth/Panel";
import { Segmented } from "@/components/wealth/Segmented";

export interface BucketTotal {
  key: Bucket;
  /** What this part of the plan takes. */
  total: number;
  /** The share of income it may take, in percent. */
  target: number;
}

interface BudgetPanelProps {
  yearly: boolean;
  income: number;
  surplus: number;
  buckets: BucketTotal[];
  categories: BudgetCategory[];
  /** The saved categories, for their icons. */
  saved: Category[];
  verdict: { label: string; style: string };
}

const LOOKS: Record<Bucket, { label: string; icon: LucideIcon }> = {
  needs: { label: "Needs", icon: ShoppingBasket },
  savings: { label: "Savings", icon: PiggyBank },
  wants: { label: "Wants", icon: Heart },
};

const VIEWS = [
  { value: "targets", label: "Targets" },
  { value: "categories", label: "Categories" },
] as const;

const SHORT_LIST = 8;

/** Where the income goes, against the targets or by category. */
export function BudgetPanel(props: BudgetPanelProps) {
  const { yearly, income, surplus, buckets, verdict } = props;
  const money = useMoney();
  const [view, setView] = useState<(typeof VIEWS)[number]["value"]>("targets");
  const planned = buckets.reduce((sum, b) => sum + b.total, 0);
  const whole = Math.max(income, planned, 1);
  const parts = [
    ...buckets.map((b) => ({
      label: LOOKS[b.key].label,
      amount: b.total,
      color: PLAN_COLORS[b.key].color,
    })),
    {
      label: "Left over",
      amount: Math.max(0, surplus),
      color: PLAN_COLORS.left.color,
    },
  ].filter((part) => part.amount > 0);
  const needs = buckets.find((b) => b.key === "needs")?.total ?? 0;
  const savings = buckets.find((b) => b.key === "savings")?.total ?? 0;

  return (
    <Panel
      title="Your budget"
      info="Targets compares what you plan with what your targets allow. Categories shows where the money goes, largest first. Change the targets under Edit plan."
      action={
        <span
          className={cn(
            "inline-block rounded-lg border px-2 py-1 text-xs font-semibold",
            verdict.style,
          )}
        >
          {verdict.label}
        </span>
      }
    >
      <p className="text-[13px] text-slate-500 dark:text-slate-400">
        <b className="mr-1 text-lg tracking-tight tabular-nums text-slate-900 sm:text-xl dark:text-white">
          {money.fit(planned)}
        </b>
        {income > 0
          ? `planned of ${money.fit(income)}`
          : `planned a ${yearly ? "year" : "month"}`}
      </p>
      <div aria-hidden className="fill-in mt-2.5 flex h-3.5 gap-0.5">
        {parts.map((part) => (
          <span
            key={part.label}
            className="min-w-1 first:rounded-l-full last:rounded-r-full"
            style={{
              width: `${(part.amount / whole) * 100}%`,
              backgroundColor: part.color,
            }}
          />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
        {parts.map((part) => (
          <li key={part.label} className="flex items-center gap-1.5">
            <span
              aria-hidden
              className="size-2 rounded-full"
              style={{ backgroundColor: part.color }}
            />
            {part.label} {percent(part.amount, whole)}
          </li>
        ))}
      </ul>

      <Segmented
        label="Show the budget by"
        className="mt-4 flex w-full sm:w-64"
        options={VIEWS}
        value={view}
        onChange={setView}
      />
      {view === "targets" ? (
        <Targets buckets={buckets} income={income} />
      ) : (
        <Categories {...props} />
      )}

      {income > 0 && view === "targets" && (
        <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-xs dark:border-white/5">
          <div>
            <dt className="text-slate-500 dark:text-slate-400">
              If income drops 20%
            </dt>
            <dd className="mt-0.5 text-[13px] font-semibold text-slate-900 dark:text-white">
              Needs take {((needs / (income * 0.8)) * 100).toFixed(0)}%
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">
              Next ₹1 lakh saved
            </dt>
            <dd className="mt-0.5 text-[13px] font-semibold text-slate-900 dark:text-white">
              {savings > 0
                ? `In ${(100000 / savings).toFixed(1)} ${yearly ? "years" : "months"}`
                : "Add savings first"}
            </dd>
          </div>
        </dl>
      )}
    </Panel>
  );
}

function Targets({
  buckets,
  income,
}: {
  buckets: BucketTotal[];
  income: number;
}) {
  const money = useMoney();
  return (
    <ul className="mt-3 grid gap-2.5 md:grid-cols-3">
      {buckets.map(({ key, total, target }) => {
        const { label, icon: Icon } = LOOKS[key];
        const saving = key === "savings";
        const should = Math.round(income * (target / 100));
        const diff = Math.round(total) - should;
        const good = saving ? diff >= 0 : diff <= 0;
        const gap = money.short(Math.abs(diff));
        const status =
          diff === 0
            ? "On target"
            : `${gap} ${saving ? (diff > 0 ? "extra" : "short") : diff > 0 ? "over" : "left"}`;
        const filled = should > 0 ? (total / should) * 100 : 0;
        return (
          <li
            key={key}
            className="min-w-0 rounded-xl bg-slate-50 p-3 dark:bg-white/5"
          >
            <div className="flex items-center gap-2">
              <span
                aria-hidden
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-lg",
                  TONES[PLAN_COLORS[key].tone],
                )}
              >
                <Icon className="size-4" />
              </span>
              <span className="flex-1 text-sm font-semibold text-slate-900 dark:text-white">
                {label}
              </span>
              {income > 0 && (
                <Badge
                  tone={good ? "green" : "amber"}
                  icon={good ? CheckCircle2 : AlertTriangle}
                >
                  {status}
                </Badge>
              )}
            </div>
            <div
              aria-hidden
              className="mt-2.5 h-2 overflow-hidden rounded-full bg-[var(--chart-grid)]"
            >
              <div
                className="h-full rounded-full transition-[width] duration-300"
                style={{
                  width: `${Math.min(100, filled)}%`,
                  backgroundColor: PLAN_COLORS[key].color,
                }}
              />
            </div>
            <dl className="mt-2 flex justify-between gap-3">
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">
                  {saving ? "You save" : "You spend"}
                </dt>
                <dd className="text-[15px] font-bold whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
                  {money.fit(total)}
                </dd>
              </div>
              <div className="text-right">
                <dt className="text-xs whitespace-nowrap text-slate-500 dark:text-slate-400">
                  {saving ? "Aim for" : "Limit"} {target}%
                </dt>
                <dd className="text-[15px] font-bold whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
                  {income > 0 ? money.fit(should) : "Add income"}
                </dd>
              </div>
            </dl>
          </li>
        );
      })}
    </ul>
  );
}

function Categories({ categories, saved, buckets }: BudgetPanelProps) {
  const money = useMoney();
  const [all, setAll] = useState(false);
  const planned = buckets.reduce((sum, b) => sum + b.total, 0);
  const largest = categories[0]?.amount ?? 1;
  if (categories.length === 0) {
    return (
      <div className="mt-3">
        <EmptyNote>Add spending to see it by category.</EmptyNote>
      </div>
    );
  }
  return (
    <>
      <ul className="mt-3 grid gap-x-6 gap-y-3 md:grid-cols-2">
        {categories.slice(0, all ? undefined : SHORT_LIST).map((c) => {
          const { tone, color } = PLAN_COLORS[c.bucket];
          const category = saved.find((s) => s.id === c.categoryId);
          const Icon = iconFor(category?.icon, [c.name], LOOKS[c.bucket].icon);
          return (
            <li key={c.key} className="flex items-center gap-2.5">
              <span
                aria-hidden
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-lg",
                  TONES[tone],
                )}
              >
                <Icon className="size-4.5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="line-clamp-2 min-w-0 text-[13px] font-semibold text-slate-900 dark:text-white">
                    {category?.name ?? c.name}
                  </span>
                  <span className="text-[13px] font-bold whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
                    {money.fit(c.amount)}
                  </span>
                </div>
                <div
                  aria-hidden
                  className="mt-1 h-1.5 rounded-full bg-[var(--chart-grid)]"
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(2, (c.amount / largest) * 100)}%`,
                      backgroundColor: color,
                    }}
                  />
                </div>
                <p className="mt-0.5 flex justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    {LOOKS[c.bucket].label}
                    {c.count > 1 && ` · ${c.count} entries`}
                  </span>
                  <span>{percent(c.amount, planned)}</span>
                </p>
              </div>
            </li>
          );
        })}
      </ul>
      {categories.length > SHORT_LIST && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="mt-3 h-10 w-full cursor-pointer rounded-xl bg-slate-100 text-[13px] font-semibold text-slate-700 dark:bg-white/5 dark:text-slate-200"
        >
          {all ? "Show fewer" : `Show all ${categories.length}`}
        </button>
      )}
    </>
  );
}
