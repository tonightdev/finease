"use client";

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
} from "lucide-react";
import { PLAN_COLORS } from "@/lib/colors";
import { percent, useMoney } from "@/lib/useMoney";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { ListRow, RowList } from "@/components/ui/ListCard";
import { Change } from "@/components/wealth/Change";
import { Panel } from "@/components/wealth/Panel";
import { Segmented } from "@/components/wealth/Segmented";

type Bucket = "needs" | "savings" | "wants";

interface PlanOverviewProps {
  yearly: boolean;
  income: number;
  spending: number;
  surplus: number;
  score: number;
  /** What each part of the plan takes, and the share of income it may take. */
  buckets: { key: Bucket; total: number; target: number; count: number }[];
  verdict: { label: string; style: string };
  savedInYear: number;
  dailySpending: number;
  biggest: { name: string; amount: number } | null;
  runwayMonths: number;
  reserves: number;
  suggestions: string[];
  accounts: {
    id: string;
    name: string;
    income: number;
    outflow: number;
    netFlow: number;
    projectedBalance: number;
  }[];
  months: number;
  onMonths: (months: number) => void;
  onLeftOver: () => void;
  onSaved: () => void;
  onRunway: () => void;
}

const LABELS: Record<Bucket, string> = {
  needs: "Needs",
  savings: "Savings",
  wants: "Wants",
};

const MONTHS = [
  { value: "1", label: "1m" },
  { value: "3", label: "3m" },
  { value: "6", label: "6m" },
  { value: "12", label: "1y" },
];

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
    "flex min-w-0 flex-col rounded-2xl border border-slate-200/70 bg-white p-3.5 text-left shadow-sm sm:p-4 dark:border-white/10 dark:bg-slate-900";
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
  spending,
  surplus,
  score,
  buckets,
  verdict,
  savedInYear,
  dailySpending,
  biggest,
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
  const period = yearly ? "year" : "month";
  const needs = buckets.find((b) => b.key === "needs")?.total ?? 0;
  const savings = buckets.find((b) => b.key === "savings")?.total ?? 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3">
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
          label="Saved in a year"
          value={money.short(savedInYear)}
          note="Savings and what is left"
          onClick={onSaved}
        />
        <Tile
          label="Months covered"
          value={needs > 0 ? `${runwayMonths.toFixed(1)} months` : "Not known"}
          note={
            needs > 0
              ? `${money.short(reserves)}, needs only`
              : "Add your needs first"
          }
          onClick={onRunway}
        />
        <Tile
          label="Spent a day"
          value={money.full(dailySpending)}
          note={`${money.short(income)} in, ${money.short(spending)} out`}
        />
        <Tile
          label="Biggest expense"
          value={biggest ? money.full(biggest.amount) : "None yet"}
          note={biggest?.name ?? "Add your spending"}
        />
        <Tile
          label="Plan score"
          value={`${score} / 100`}
          note="Match with your targets"
        />
      </div>

      <Panel
        title="Your budget"
        info="What you plan to spend on the left, and what your targets allow on the right. A full bar means the target is used up, or reached for savings."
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
        <ul className="space-y-4">
          {buckets.map((b) => {
            const saving = b.key === "savings";
            const should = Math.round(income * (b.target / 100));
            const diff = Math.round(b.total) - should;
            const good = saving ? diff >= 0 : diff <= 0;
            const Icon = good ? CheckCircle2 : AlertTriangle;
            const gap = money.short(Math.abs(diff));
            const status =
              diff === 0
                ? "On target"
                : saving
                  ? diff > 0
                    ? `${gap} extra`
                    : `${gap} short`
                  : diff > 0
                    ? `${gap} over`
                    : `${gap} left`;
            const filled = should > 0 ? (b.total / should) * 100 : 0;
            return (
              <li key={b.key}>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                    <span
                      aria-hidden
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: PLAN_COLORS[b.key].color }}
                    />
                    {LABELS[b.key]}
                    <span className="text-xs font-normal whitespace-nowrap text-slate-500 dark:text-slate-400">
                      {b.count} {b.count === 1 ? "entry" : "entries"}
                    </span>
                  </span>
                  {income > 0 && (
                    <Badge tone={good ? "green" : "amber"} icon={Icon}>
                      {status}
                    </Badge>
                  )}
                </div>
                <dl className="mt-1.5 flex justify-between gap-3">
                  <div>
                    <dt className="text-xs text-slate-500 dark:text-slate-400">
                      {saving ? "You save" : "You spend"}
                    </dt>
                    <dd className="text-base font-bold whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
                      {money.fit(b.total)}
                      {income > 0 && (
                        <span className="ml-1 text-xs font-normal text-slate-500 dark:text-slate-400">
                          {percent(b.total, income)}
                        </span>
                      )}
                    </dd>
                  </div>
                  <div className="text-right">
                    <dt className="text-xs text-slate-500 dark:text-slate-400">
                      {saving ? "Should save" : "Should spend up to"}
                    </dt>
                    <dd className="text-base font-bold whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
                      {income > 0 ? money.fit(should) : "Add income"}
                      <span className="ml-1 text-xs font-normal text-slate-500 dark:text-slate-400">
                        {b.target}%
                      </span>
                    </dd>
                  </div>
                </dl>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--chart-grid)]">
                  <div
                    className="h-full rounded-full transition-[width] duration-300"
                    style={{
                      width: `${Math.min(100, filled)}%`,
                      backgroundColor: PLAN_COLORS[b.key].color,
                    }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
        {income > 0 && (
          <dl className="mt-5 grid gap-3 border-t border-slate-100 pt-4 text-[13px] sm:grid-cols-2 dark:border-white/5">
            <div>
              <dt className="text-slate-500 dark:text-slate-400">
                If income drops by 20%
              </dt>
              <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                Needs would take {((needs / (income * 0.8)) * 100).toFixed(0)}%
                of it
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">
                Next ₹1 lakh saved
              </dt>
              <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                {savings > 0
                  ? `In ${(100000 / savings).toFixed(1)} ${period}s`
                  : "Add a savings entry to see"}
              </dd>
            </div>
          </dl>
        )}
      </Panel>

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
        <Panel
          title="Your accounts"
          subtitle="What the plan adds to each one"
          wideAction={
            <Segmented
              label="Months ahead"
              className="w-full sm:w-auto"
              options={MONTHS}
              value={String(months)}
              onChange={(m) => onMonths(Number(m))}
            />
          }
        >
          <RowList>
            {accounts.map((a) => (
              <ListRow
                key={a.id}
                title={a.name}
                subtitle={`${money.short(a.income)} in, ${money.short(a.outflow)} out a ${period}`}
                value={
                  <Change
                    value={Math.round(a.projectedBalance)}
                    text={money.change(a.projectedBalance)}
                  />
                }
                note={
                  months === 12
                    ? "in a year"
                    : months === 1
                      ? "in a month"
                      : `in ${months} months`
                }
              />
            ))}
          </RowList>
        </Panel>
      )}
    </div>
  );
}
