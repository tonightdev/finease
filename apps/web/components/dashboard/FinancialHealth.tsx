"use client";

import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  CircleAlert,
  HelpCircle,
} from "lucide-react";
import type { HealthLevel, HealthResult } from "@/lib/health";
import { cn } from "@/lib/utils";
import { Badge, type Tone } from "@/components/ui/Badge";
import { Panel } from "@/components/wealth/Panel";

const LEVELS: Record<
  HealthLevel,
  { label: string; icon: typeof CheckCircle2; tone: Tone; bar: string }
> = {
  good: {
    label: "Good",
    icon: CheckCircle2,
    tone: "green",
    bar: "bg-emerald-500",
  },
  watch: {
    label: "Watch",
    icon: AlertTriangle,
    tone: "amber",
    bar: "bg-amber-500",
  },
  act: {
    label: "Act now",
    icon: CircleAlert,
    tone: "rose",
    bar: "bg-rose-500",
  },
  unknown: {
    label: "Not known",
    icon: HelpCircle,
    tone: "slate",
    bar: "bg-slate-300 dark:bg-slate-600",
  },
};

export function FinancialHealth({ results }: { results: HealthResult[] }) {
  const good = results.filter((r) => r.level === "good").length;
  return (
    <Panel
      title="Financial health"
      info="Good means: cash for 6 months of spending, debt below 40% of what you own, and card use below 30% of the limit."
      action={
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {good} of {results.length} good
        </span>
      }
    >
      <ul className="grid flex-1 grid-cols-2 gap-2.5 [&>li:last-child:nth-child(odd)]:col-span-2">
        {results.map((r) => {
          const { label, icon, tone, bar } = LEVELS[r.level];
          return (
            <li
              key={r.id}
              className="flex min-w-0 flex-col rounded-xl bg-slate-50 p-3 dark:bg-white/5"
            >
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {r.title}
              </p>
              <p className="mt-0.5 text-base font-bold tracking-tight whitespace-nowrap text-slate-900 dark:text-white">
                {r.figure}
              </p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--chart-grid)]">
                <div
                  className={cn("fill-in h-full rounded-full", bar)}
                  style={{ width: `${Math.max(3, r.meter * 100)}%` }}
                />
              </div>
              <p className="mt-2 mb-2 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                {r.level === "unknown" ? (
                  <Link
                    href="/strategies?view=edit"
                    className="font-semibold text-primary dark:text-blue-400"
                  >
                    {r.detail}
                  </Link>
                ) : (
                  r.detail
                )}
              </p>
              <Badge tone={tone} icon={icon} className="mt-auto">
                {label}
              </Badge>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
