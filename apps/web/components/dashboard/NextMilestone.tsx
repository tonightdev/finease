"use client";

import { Check, Flag, Lock, TrendingUp, Trophy } from "lucide-react";
import { duration, type Milestone } from "@/lib/motivation";
import { useMoney } from "@/lib/useMoney";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { CountUp } from "@/components/ui/CountUp";
import { Panel } from "@/components/wealth/Panel";

/** The next round amount, and how close it is. */
export function NextMilestone({ milestone }: { milestone: Milestone }) {
  const money = useMoney();
  const { next, progress, toGo, months, reached, best, trail } = milestone;
  const round = money.round;
  const done = Math.max(0, Math.min(99, Math.floor(progress)));
  const goal = next === 0 ? "Above zero" : round(next);

  return (
    <Panel
      title="Next milestone"
      info="The next round amount for your net worth. The time left uses your average growth over the last 12 months."
      action={
        best ? (
          <Badge tone="green" icon={TrendingUp}>
            Highest ever
          </Badge>
        ) : reached > 0 ? (
          <Badge tone="green" icon={Check}>
            {reached} reached
          </Badge>
        ) : undefined
      }
    >
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
        >
          <Trophy className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-lg leading-tight font-bold tracking-tight text-slate-900 sm:text-xl dark:text-white">
            {goal}
          </p>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            {money.short(toGo)} to go
          </p>
        </div>
        <p className="text-2xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
          <CountUp value={done} format={(n) => `${Math.round(n)}%`} />
        </p>
      </div>
      <ol className="my-auto flex pt-4 pb-1">
        {trail.map((step, index) => {
          const passed = index < trail.indexOf(next);
          const current = step === next;
          return (
            <li
              key={step}
              aria-current={current ? "step" : undefined}
              className="relative flex min-w-0 flex-1 flex-col items-center gap-1"
            >
              {index > 0 && (
                <span
                  aria-hidden
                  className="absolute top-3 right-[calc(50%+0.875rem)] left-[calc(-50%+0.875rem)] h-1 overflow-hidden rounded-full bg-[var(--chart-grid)]"
                >
                  <span
                    className={cn(
                      "fill-in block h-full rounded-full",
                      passed ? "bg-emerald-600" : "bg-[var(--chart-1)]",
                    )}
                    style={{
                      width: passed
                        ? "100%"
                        : current
                          ? `${Math.max(6, done)}%`
                          : 0,
                    }}
                  />
                </span>
              )}
              <span
                aria-hidden
                className={cn(
                  "flex size-7 items-center justify-center rounded-full",
                  passed
                    ? "bg-emerald-600 text-white"
                    : current
                      ? "bg-primary text-white ring-4 ring-primary/15"
                      : "bg-slate-100 text-slate-400 dark:bg-white/10",
                )}
              >
                {passed ? (
                  <Check className="size-4" strokeWidth={3} />
                ) : current ? (
                  <Flag className="size-3.5" />
                ) : (
                  <Lock className="size-3" />
                )}
              </span>
              <span
                className={cn(
                  "text-xs whitespace-nowrap",
                  current
                    ? "font-bold text-slate-900 dark:text-white"
                    : "text-slate-500 dark:text-slate-400",
                )}
              >
                {round(step)}
                {passed && <span className="sr-only"> reached</span>}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-2 text-center text-[13px] font-medium text-slate-700 dark:text-slate-200">
        {months === null
          ? "Update monthly to see your pace"
          : `About ${duration(months)} at your pace`}
      </p>
    </Panel>
  );
}
