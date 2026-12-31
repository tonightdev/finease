"use client";

import { useState } from "react";
import { CheckCircle2, CircleAlert, TriangleAlert } from "lucide-react";
import type { Account } from "@repo/types";
import { emiLoad } from "@/lib/insights";
import { loanMonths, loanPlan } from "@/lib/loanPlan";
import type { MonthlyPlan } from "@/lib/plan";
import { percent, useMoney } from "@/lib/useMoney";
import type { Tone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Headline } from "@/components/wealth/Headline";
import { EmptyNote, Panel, PanelLink } from "@/components/wealth/Panel";

const FIRST = 3;

/** What the loans take from a month, and how far each one is paid off. */
export function LoansPanel({
  accounts,
  leftOut,
  plan,
  now,
}: {
  accounts: Account[];
  /** There are loans, but the user keeps them out of the totals. */
  leftOut: boolean;
  plan: MonthlyPlan | null;
  now: number;
}) {
  const [showAll, setShowAll] = useState(false);
  const loans = accounts
    .filter((a) => a.type === "debt" && Math.abs(a.balance) >= 1)
    .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance));

  return (
    <Panel
      title="Loans"
      action={<PanelLink href="/portfolio#loans">Portfolio</PanelLink>}
      info="All your EMIs together against the income in your plan: below 40% is comfortable, above 50% is risky. Green repays the loan and orange is only interest, for the next EMI of each loan."
    >
      {loans.length === 0 ? (
        <EmptyNote>
          {leftOut
            ? "Your loans are left out of analytics."
            : "No loans, so all of your income is yours."}
        </EmptyNote>
      ) : (
        <>
          <Load accounts={loans} plan={plan} now={now} />
          <ul className="flex flex-1 flex-col justify-around gap-3">
            {(showAll ? loans : loans.slice(0, FIRST)).map((loan) => (
              <Loan key={loan.id} loan={loan} now={now} />
            ))}
          </ul>
          {loans.length > FIRST && (
            <Button
              variant="secondary"
              size="sm"
              className="mt-3 w-full sm:w-auto"
              onClick={() => setShowAll(!showAll)}
            >
              {showAll ? "Show fewer" : `Show all ${loans.length}`}
            </Button>
          )}
        </>
      )}
    </Panel>
  );
}

function Load({
  accounts,
  plan,
  now,
}: {
  accounts: Account[];
  plan: MonthlyPlan | null;
  now: number;
}) {
  const money = useMoney();
  const load = emiLoad(accounts, plan?.income ?? null, now);
  if (!load || load.emi <= 0) return null;
  const { share } = load;
  const [icon, tone, title]: [typeof CheckCircle2, Tone, string] =
    share === null
      ? [CheckCircle2, "blue", `${money.fit(load.emi)} a month`]
      : share <= 40
        ? [CheckCircle2, "green", "Comfortable"]
        : share <= 50
          ? [TriangleAlert, "amber", "Getting heavy"]
          : [CircleAlert, "rose", "Too heavy"];
  const parts = [
    { label: "Repays", amount: load.principal, color: "var(--chart-3)" },
    { label: "Interest", amount: load.interest, color: "var(--chart-4)" },
  ];

  return (
    <div className="mb-3 border-b border-slate-100 pb-3 dark:border-white/5">
      <Headline icon={icon} tone={tone} title={title}>
        {share === null
          ? "Add your income to compare"
          : `EMI ${money.short(load.emi)}, ${percent(load.emi, plan?.income ?? 0)} of income`}
      </Headline>
      <div aria-hidden className="mt-3 flex h-2 gap-0.5">
        {parts.map((part) => (
          <span
            key={part.label}
            className="min-w-1 first:rounded-l-full last:rounded-r-full"
            style={{
              width: `${(part.amount / load.emi) * 100}%`,
              backgroundColor: part.color,
            }}
          />
        ))}
      </div>
      <dl className="mt-1.5 flex justify-between gap-3 text-xs">
        {parts.map((part) => (
          <div key={part.label} className="flex items-center gap-1.5">
            <span
              aria-hidden
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: part.color }}
            />
            <dt className="text-slate-500 dark:text-slate-400">{part.label}</dt>
            <dd className="font-bold tabular-nums text-slate-900 dark:text-white">
              {money.short(part.amount)}
            </dd>
          </div>
        ))}
      </dl>
      {load.unknown > 0 && (
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          {load.unknown} {load.unknown === 1 ? "loan" : "loans"} without a rate
          or EMI not counted.
        </p>
      )}
    </div>
  );
}

function Loan({ loan, now }: { loan: Account; now: number }) {
  const money = useMoney();
  const left = Math.abs(loan.balance);
  const total = loan.initialAmount ?? 0;
  const share =
    total > 0 ? Math.min(100, Math.max(0, (1 - left / total) * 100)) : null;
  const plan = loanPlan(loan, now);
  const months = loanMonths(loan, now);
  const paid = loan.burnedInterest ?? 0;
  return (
    <li className="text-xs text-slate-500 dark:text-slate-400">
      <div className="flex items-baseline justify-between gap-3 text-[13px]">
        <span className="line-clamp-2 min-w-0 font-semibold text-slate-900 dark:text-white">
          {loan.name}
        </span>
        <span className="shrink-0 font-bold text-slate-900 dark:text-white">
          {share === null ? money.short(left) : `${Math.floor(share)}% repaid`}
        </span>
      </div>
      {share !== null && (
        <div
          aria-hidden
          className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--chart-grid)]"
        >
          <div
            className="h-full rounded-full bg-[var(--chart-6)]"
            style={{ width: `${share}%` }}
          />
        </div>
      )}
      <p className="mt-1 flex flex-wrap justify-between gap-x-3">
        <span>
          {share === null
            ? "Add the original amount"
            : `${money.short(left)} left of ${money.short(total)}`}
        </span>
        <span>
          {plan
            ? `${plan.months} of ${months?.exact ? "" : "about "}${months?.total ?? plan.months} months left`
            : loan.emi && loan.interestRate != null
              ? "The EMI is below the interest"
              : "Add rate and EMI"}
        </span>
      </p>
      {(paid > 0 || plan) && (
        <p className="flex flex-wrap justify-between gap-x-3">
          <span>{money.short(paid)} interest paid</span>
          {plan && <span>{money.short(plan.interest)} interest to go</span>}
        </p>
      )}
    </li>
  );
}
