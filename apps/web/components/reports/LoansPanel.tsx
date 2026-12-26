"use client";

import { useState } from "react";
import type { Account } from "@repo/types";
import { loanPlan } from "@/lib/loanPlan";
import { duration } from "@/lib/motivation";
import { useMoney } from "@/lib/useMoney";
import { EmptyNote, Panel, PanelLink } from "@/components/wealth/Panel";

/** How far each loan is paid off, and what the interest has cost so far. */
export function LoansPanel({ accounts }: { accounts: Account[] }) {
  const money = useMoney();
  const [now] = useState(() => Date.now());
  const loans = accounts
    .filter((a) => a.type === "debt")
    .map((a) => ({ ...a, left: Math.abs(a.balance) }))
    .sort((a, b) => b.left - a.left);

  return (
    <Panel
      title="Loan payoff"
      action={<PanelLink href="/portfolio#loans">Portfolio</PanelLink>}
      info="How much of each loan is paid back, and what the interest has cost so far."
    >
      {loans.length === 0 ? (
        <EmptyNote>You have no loans.</EmptyNote>
      ) : (
        <ul className="space-y-4">
          {loans.map((loan) => {
            const total = loan.initialAmount ?? 0;
            const share =
              total > 0
                ? Math.min(100, Math.max(0, (1 - loan.left / total) * 100))
                : null;
            const interest = loan.burnedInterest ?? 0;
            const plan = loanPlan(loan, now);
            return (
              <li key={loan.id}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate font-semibold text-slate-900 dark:text-white">
                    {loan.name}
                  </span>
                  <span className="shrink-0 font-bold text-slate-900 dark:text-white">
                    {share === null
                      ? money.full(loan.left)
                      : `${Math.floor(share)}% repaid`}
                  </span>
                </div>
                {share !== null && (
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--chart-grid)]">
                    <div
                      className="h-full rounded-full bg-[var(--chart-6)]"
                      style={{ width: `${share}%` }}
                    />
                  </div>
                )}
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  {share === null
                    ? "Add the original amount in Portfolio"
                    : `${money.short(loan.left)} left of ${money.short(total)}`}
                  {interest > 0 && ` · ${money.short(interest)} interest`}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {plan
                    ? `Loan-free in ${duration(plan.months)} · ${money.short(plan.interest)} interest to go`
                    : loan.emi && loan.interestRate != null
                      ? "The EMI does not cover the interest"
                      : "Add rate and EMI to see when it ends"}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
