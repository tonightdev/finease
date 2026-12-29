"use client";

import { useMemo, useState } from "react";
import { PiggyBank, Scissors } from "lucide-react";
import type { Account } from "@repo/types";
import { bestExtra } from "@/lib/extra";
import { futureValue } from "@/lib/insights";
import { useMoney } from "@/lib/useMoney";
import { Headline } from "@/components/wealth/Headline";
import { Panel, PanelLink } from "@/components/wealth/Panel";
import { Segmented } from "@/components/wealth/Segmented";

const AMOUNTS = ["2000", "5000", "10000"] as const;
const YEARS = 10;
const RATE = 8;

/** What a little more each month does: a loan ends sooner, or savings grow. */
export function PayMore({
  accounts,
  now,
}: {
  accounts: Account[];
  now: number;
}) {
  const money = useMoney();
  const [amount, setAmount] = useState<(typeof AMOUNTS)[number]>("5000");
  const monthly = Number(amount);
  const effect = useMemo(
    () => bestExtra(accounts, monthly, now),
    [accounts, monthly, now],
  );
  const saved = futureValue(0, monthly, RATE, YEARS);
  const bars = effect
    ? [
        { label: "Now", value: effect.before, color: "var(--chart-text)" },
        { label: "With it", value: effect.after, color: "var(--chart-3)" },
      ].map((bar) => ({ ...bar, text: `${bar.value} months` }))
    : [
        { label: "You add", value: saved.added, color: "var(--chart-6)" },
        { label: "Becomes", value: saved.total, color: "var(--chart-3)" },
      ].map((bar) => ({ ...bar, text: money.short(bar.value) }));
  const largest = Math.max(...bars.map((bar) => bar.value), 1);

  return (
    <Panel
      title={effect ? "Pay a little more" : "Save a little more"}
      info={
        effect
          ? "What happens when you pay this much on top of the EMI every month. It picks the loan where that saves the most interest."
          : `What saving this much every month becomes in ${YEARS} years with ${RATE}% growth a year. Real growth goes up and down.`
      }
      action={
        effect ? (
          <PanelLink href="/portfolio#loans">Loans</PanelLink>
        ) : undefined
      }
    >
      <Segmented
        label="Extra every month"
        className="mb-3 flex w-full"
        options={AMOUNTS.map((value) => ({
          value,
          label: `+₹${Number(value) / 1000}K`,
        }))}
        value={amount}
        onChange={setAmount}
      />
      <Headline
        icon={effect ? Scissors : PiggyBank}
        tone="green"
        title={
          effect
            ? `Save ${money.short(effect.interest)} interest`
            : `${money.short(saved.total)} in ${YEARS} years`
        }
      >
        {effect
          ? `${effect.loan.name} ends ${effect.end}`
          : `${money.short(saved.growth)} of it is growth`}
      </Headline>
      <ul className="mt-3 flex flex-1 flex-col justify-around gap-2">
        {bars.map((bar) => (
          <li key={bar.label} className="flex items-center gap-2 text-[13px]">
            <span className="w-14 shrink-0 text-slate-600 dark:text-slate-300">
              {bar.label}
            </span>
            <span
              aria-hidden
              className="h-2.5 min-w-0 flex-1 rounded-full bg-[var(--chart-grid)]"
            >
              <span
                className="block h-full rounded-full transition-[width]"
                style={{
                  width: `${Math.max(2, (bar.value / largest) * 100)}%`,
                  backgroundColor: bar.color,
                }}
              />
            </span>
            <span className="min-w-20 shrink-0 text-right font-bold whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
              {bar.text}
            </span>
          </li>
        ))}
      </ul>
      {effect && (
        <p className="mt-2 text-center text-[13px] font-semibold text-emerald-700 dark:text-emerald-400">
          {effect.months} {effect.months === 1 ? "month" : "months"} sooner
        </p>
      )}
    </Panel>
  );
}
