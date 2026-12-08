"use client";

import { motion } from "framer-motion";
import { TrendingUp, Trash2, Pencil, Banknote, Calendar } from "lucide-react";
import { YearlyExpense } from "@/store/slices/yearlySlice";

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

interface YearlyExpenseCardProps {
  expense: YearlyExpense;
  onEdit: (expense: YearlyExpense) => void;
  onDelete: (id: string) => void;
}

export function YearlyExpenseCard({
  expense,
  onEdit,
  onDelete,
}: YearlyExpenseCardProps) {
  const monthlyAllocation = expense.yearlyAmount / 12;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      whileHover={{ y: -2 }}
      exit={{ opacity: 0, scale: 0.98 }}
      onClick={() => onEdit(expense)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onEdit(expense);
        }
      }}
      className="group relative p-2.5 sm:p-3 bg-white dark:bg-slate-900 border border-slate-100 dark:border-white/5 rounded-xl sm:rounded-2xl shadow-xs hover:shadow-md hover:border-primary/30 transition-all duration-200 flex flex-col justify-between overflow-hidden h-full cursor-pointer select-none"
    >
      {/* Top Section: Title & Actions */}
      <div className="space-y-1 relative z-10">
        <div className="flex items-start justify-between gap-1.5">
          <div className="flex items-start gap-1.5 min-w-0 flex-1">
            <div className="size-6 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
              <TrendingUp className="size-3" />
            </div>
            <div className="min-w-0 flex-1">
              <h4
                className="text-[11px] sm:text-xs font-black text-slate-900 dark:text-white uppercase tracking-tight leading-snug break-words group-hover:text-primary transition-colors"
                title={expense.title}
              >
                {expense.title}
              </h4>
              <p className="text-[7px] sm:text-[8px] font-bold text-slate-400 uppercase tracking-widest break-words mt-0.5 flex items-center flex-wrap gap-1">
                <span className="flex items-center gap-1">
                  <Banknote className="size-2.5 shrink-0 text-slate-400" />
                  <span>{expense.accountName || "Unlinked"}</span>
                </span>
                {expense.month && expense.month >= 1 && expense.month <= 12 && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-primary/10 text-primary font-black">
                    <Calendar className="size-2 shrink-0" />
                    {SHORT_MONTHS[expense.month - 1]}
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onEdit(expense);
              }}
              type="button"
              className="size-6 flex items-center justify-center bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-md border border-slate-100 dark:border-white/5 transition-all active:scale-90 cursor-pointer"
              title="Edit Commitment"
            >
              <Pencil className="size-2.5" />
            </button>
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onDelete(expense.id);
              }}
              type="button"
              className="size-6 flex items-center justify-center bg-rose-50/60 dark:bg-rose-500/10 text-rose-500/80 hover:bg-rose-500 hover:text-white border border-rose-100/60 dark:border-rose-500/20 rounded-md transition-all active:scale-90 cursor-pointer"
              title="Delete Commitment"
            >
              <Trash2 className="size-2.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Section: Monthly & Yearly amounts */}
      <div className="mt-2 pt-1.5 border-t border-slate-100 dark:border-white/5 flex items-end justify-between gap-1 relative z-10">
        <div className="min-w-0">
          <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block leading-none mb-0.5">
            Month
          </span>
          <p className="text-xs sm:text-sm font-mono font-black text-slate-900 dark:text-white tracking-tight leading-none tabular-nums">
            ₹
            {monthlyAllocation.toLocaleString("en-IN", {
              maximumFractionDigits: 0,
            })}
          </p>
        </div>

        <div className="text-right shrink-0">
          <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block leading-none mb-0.5">
            Year
          </span>
          <p className="text-[10px] sm:text-xs font-mono font-bold text-slate-500 dark:text-slate-400 tabular-nums leading-none">
            ₹{expense.yearlyAmount.toLocaleString("en-IN")}
          </p>
        </div>
      </div>
    </motion.div>
  );
}
