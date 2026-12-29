"use client";

import Link from "next/link";
import { ShieldCheck, Sprout } from "lucide-react";
import type { SafeToInvest } from "@/lib/safeToInvest";
import { useMoney } from "@/lib/useMoney";
import { CountUp } from "@/components/ui/CountUp";
import { Headline } from "@/components/wealth/Headline";
import { buttonLink, EmptyNote, Panel } from "@/components/wealth/Panel";

/** Compares the cash there is with the cash that is needed soon. */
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
  const keep = safe.reserve + safe.bills + safe.minimums;
  const scale = Math.max(safe.cash, keep, 1);
  const width = (amount: number) => `${(amount / scale) * 100}%`;
  const parts = [
    {
      label: "Emergency money",
      note: "6 months of needs",
      amount: safe.reserve,
      color: "var(--chart-4)",
    },
    {
      label: "Bills coming up",
      note: "Next 60 days",
      amount: safe.bills,
      color: "var(--chart-6)",
    },
    {
      label: "Bank minimum",
      note: "To avoid charges",
      amount: safe.minimums,
      color: "var(--chart-text)",
    },
  ].filter((part) => part.amount > 0);

  return (
    <Panel
      title="Safe to invest"
      info="If you have more cash than you should keep aside, the rest is safe to invest. If you have less, fill the gap first. A guide, not financial advice."
    >
      <Headline
        icon={ready ? Sprout : ShieldCheck}
        tone={ready ? "green" : "amber"}
        title={
          ready ? (
            <>
              Yes, up to <CountUp value={safe.free} format={money.fit} />
            </>
          ) : (
            "Not yet"
          )
        }
      >
        {ready
          ? "Your safety money is complete"
          : `Save ${money.short(-safe.free)} more first`}
      </Headline>

      <dl className="mt-4 space-y-3 text-[13px]">
        <div>
          <div className="flex justify-between gap-3">
            <dt className="text-slate-600 dark:text-slate-300">
              Cash you have
            </dt>
            <dd className="font-bold tabular-nums text-slate-900 dark:text-white">
              {money.fit(safe.cash)}
            </dd>
          </div>
          <div
            aria-hidden
            className="mt-1.5 h-3 rounded-full bg-[var(--chart-grid)]"
          >
            <div
              className="fill-in h-full rounded-full bg-[var(--chart-3)]"
              style={{ width: width(safe.cash) }}
            />
          </div>
        </div>
        <div>
          <div className="flex justify-between gap-3">
            <dt className="text-slate-600 dark:text-slate-300">
              Cash to keep aside
            </dt>
            <dd className="font-bold tabular-nums text-slate-900 dark:text-white">
              {money.fit(keep)}
            </dd>
          </div>
          <div
            aria-hidden
            className="mt-1.5 h-3 overflow-hidden rounded-full bg-[var(--chart-grid)]"
          >
            <div className="fill-in flex h-full gap-0.5">
              {parts.map((part) => (
                <span
                  key={part.label}
                  className="min-w-1"
                  style={{
                    width: width(part.amount),
                    backgroundColor: part.color,
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </dl>

      <ul className="mt-auto divide-y divide-slate-100 pt-2 text-[13px] dark:divide-white/5">
        {parts.map((part) => (
          <li key={part.label} className="flex items-center gap-2 py-1.5">
            <span
              aria-hidden
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: part.color }}
            />
            <span className="min-w-0 flex-1 text-slate-700 dark:text-slate-200">
              {part.label}
              <span className="ml-1.5 text-xs text-slate-500 max-[359px]:hidden dark:text-slate-400">
                {part.note}
              </span>
            </span>
            <span className="font-semibold whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
              {money.fit(part.amount)}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
