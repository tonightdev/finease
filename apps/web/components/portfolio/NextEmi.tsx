"use client";

import { dayDate } from "@/lib/loanPlan";
import type { LoanRow } from "@/lib/loanSchedule";
import { useMoney } from "@/lib/useMoney";
import { cn, formatDate } from "@/lib/utils";

/** How the next EMI is divided between the loan itself and the interest. */
export function NextEmi({
  row,
  className,
}: {
  row: LoanRow;
  className?: string;
}) {
  const money = useMoney();
  const parts = [
    { label: "Principal", amount: row.principal, color: "bg-emerald-500" },
    { label: "Interest", amount: row.interest, color: "bg-amber-500" },
  ];
  const share = (amount: number) =>
    row.paid > 0 ? (amount / row.paid) * 100 : 0;
  return (
    <section className={cn("rounded-xl p-3 text-[13px]", className)}>
      <h4 className="flex justify-between gap-3 font-semibold text-slate-900 dark:text-white">
        Next EMI, {formatDate(dayDate(row.date))}
        <span className="tabular-nums">{money.fit(row.paid)}</span>
      </h4>
      <div
        aria-hidden
        className="mt-2 flex h-2 gap-0.5 overflow-hidden rounded-full"
      >
        {parts.map(
          ({ label, amount, color }) =>
            amount > 0 && (
              <span
                key={label}
                className={color}
                style={{ width: `${share(amount)}%` }}
              />
            ),
        )}
      </div>
      <dl className="mt-2 grid grid-cols-2 gap-3">
        {parts.map(({ label, amount, color }) => (
          <div key={label}>
            <dt className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <span
                aria-hidden
                className={cn("size-2 shrink-0 rounded-full", color)}
              />
              {label} {Math.round(share(amount))}%
            </dt>
            <dd className="mt-0.5 font-bold tabular-nums text-slate-900 dark:text-white">
              {money.fit(amount)}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
