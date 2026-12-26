"use client";

import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { dayDate, loanYears } from "@/lib/loanPlan";
import type { LoanRow, LoanRun } from "@/lib/loanSchedule";
import { useMoney } from "@/lib/useMoney";
import { cn } from "@/lib/utils";

const NUMBER = "py-1.5 pl-1.5 text-right tabular-nums";

const shortDay = (day: string) =>
  dayDate(day).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/** Every EMI of a loan, year by year, as in the bank's repayment schedule. */
export function LoanScheduleTable({
  run,
  today,
}: {
  run: LoanRun;
  today: string;
}) {
  const money = useMoney();
  const years = loanYears(run.rows);
  // The year of the next EMI, so people land where they are now.
  const current =
    run.rows.find((row) => row.date > today)?.date.slice(0, 4) ??
    years.at(-1)?.year;
  const [open, setOpen] = useState<string | undefined>(current);

  if (years.length === 0) {
    return (
      <p className="py-4 text-center text-sm text-slate-600 dark:text-slate-300">
        This loan is paid off.
      </p>
    );
  }

  return (
    <>
      <ul className="space-y-1.5">
        {years.map(({ year, rows, principal, interest, left }) => {
          const isOpen = open === year;
          const past = rows.every((row) => row.date <= today);
          return (
            <li
              key={year}
              className="overflow-hidden rounded-xl bg-slate-50 dark:bg-white/5"
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? undefined : year)}
                className="flex min-h-11 w-full items-center gap-2.5 px-3 py-1.5 text-left"
              >
                <span className="flex w-13 shrink-0 items-center gap-1 text-sm font-bold text-slate-900 dark:text-white">
                  {year}
                  {past && (
                    <Check
                      aria-label="Paid"
                      className="size-3.5 text-emerald-600 dark:text-emerald-400"
                    />
                  )}
                </span>
                <span className="min-w-0 flex-1 text-xs text-slate-500 dark:text-slate-400">
                  <span className="block">Loan {money.short(principal)}</span>
                  <span className="block">
                    Interest {money.short(interest)}
                  </span>
                </span>
                <span className="text-right text-xs text-slate-500 dark:text-slate-400">
                  Left
                  <span className="block text-[13px] font-semibold tabular-nums text-slate-900 dark:text-white">
                    {money.short(left)}
                  </span>
                </span>
                <ChevronDown
                  aria-hidden
                  className={cn(
                    "size-4 shrink-0 text-slate-400 transition-transform",
                    isOpen && "rotate-180",
                  )}
                />
              </button>
              {isOpen && (
                <table className="mb-2 w-full px-3 text-[11px] text-slate-600 sm:text-xs dark:text-slate-300">
                  <thead className="text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="py-1 pl-3 text-left font-medium">Date</th>
                      <th className={cn(NUMBER, "font-medium")}>Loan</th>
                      <th className={cn(NUMBER, "font-medium")}>Interest</th>
                      <th className={cn(NUMBER, "pr-3 font-medium")}>Left</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, index) => (
                      <Row key={index} row={row} past={row.date <= today} />
                    ))}
                  </tbody>
                </table>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
        {run.stuck
          ? "The EMI does not cover the interest, so this loan never ends."
          : `In all ${money.short(run.repaid)} loan and ${money.short(run.interest)} interest, at today's rate.`}
      </p>
    </>
  );
}

function Row({ row, past }: { row: LoanRow; past: boolean }) {
  const money = useMoney();
  const tint = past
    ? "text-slate-900 dark:text-white"
    : "text-slate-600 dark:text-slate-300";
  if (row.kind === "rate" || row.kind === "emi") {
    return (
      <tr className="border-t border-slate-200/70 dark:border-white/5">
        <td className="py-1.5 pl-3 whitespace-nowrap">{shortDay(row.date)}</td>
        <td
          colSpan={3}
          className="py-1.5 pr-3 pl-1.5 text-right font-semibold text-amber-700 dark:text-amber-400"
        >
          {row.kind === "rate"
            ? `New rate ${row.rate}%`
            : `New EMI ${money.full(row.emi)}`}
        </td>
      </tr>
    );
  }
  return (
    <tr
      className={cn("border-t border-slate-200/70 dark:border-white/5", tint)}
    >
      <td className="py-1.5 pl-3 whitespace-nowrap">{shortDay(row.date)}</td>
      <td className={NUMBER}>{money.full(row.principal)}</td>
      <td className={NUMBER}>
        {row.kind === "payment" ? (
          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
            Part paid
          </span>
        ) : (
          money.full(row.interest)
        )}
      </td>
      <td className={cn(NUMBER, "pr-3 font-semibold")}>
        {money.full(row.left)}
      </td>
    </tr>
  );
}
