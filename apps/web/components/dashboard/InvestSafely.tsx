"use client";

import Link from "next/link";
import { ShieldCheck, Sprout } from "lucide-react";
import type { SafeToInvest } from "@/lib/safeToInvest";
import { useMoney } from "@/lib/useMoney";
import { cn } from "@/lib/utils";
import { TONES } from "@/components/ui/Badge";
import { CountUp } from "@/components/ui/CountUp";
import { buttonLink, EmptyNote, Panel } from "@/components/wealth/Panel";

/** Cash that is not needed for anything soon, and how it is worked out. */
export function InvestSafely({ safe }: { safe: SafeToInvest | null }) {
  const money = useMoney();
  if (!safe) {
    return (
      <Panel title="Safe to invest">
        <EmptyNote
          action={
            <Link href="/strategies?view=edit" className={buttonLink}>
              Add needs
            </Link>
          }
        >
          Add your monthly needs to see what you can invest.
        </EmptyNote>
      </Panel>
    );
  }
  const ready = safe.free >= 1;
  const Icon = ready ? Sprout : ShieldCheck;
  const lines = [
    ["Your cash", safe.cash],
    ["6 months of needs", -safe.reserve],
    ["Minimum balances", -safe.minimums],
    ["Bills in 60 days", -safe.bills],
  ] as const;

  return (
    <Panel
      title="Safe to invest"
      info="Your cash and bank money, less 6 months of needs, minimum balances and what you have to pay in the next 60 days. A guide, not financial advice."
    >
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-xl",
            ready ? TONES.green : TONES.amber,
          )}
        >
          <Icon className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="text-2xl leading-tight font-bold tracking-tight whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
            {ready ? (
              <CountUp value={safe.free} format={money.fit} />
            ) : (
              "Not yet"
            )}
          </p>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            {ready
              ? "is free to invest"
              : `Build ${money.short(-safe.free)} more cash first`}
          </p>
        </div>
      </div>
      <dl className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-[13px] dark:border-white/5">
        {lines
          .filter(([, value]) => value !== 0)
          .map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
              <dd className="font-semibold whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
                {value < 0 ? `− ${money.fit(-value)}` : money.fit(value)}
              </dd>
            </div>
          ))}
      </dl>
    </Panel>
  );
}
