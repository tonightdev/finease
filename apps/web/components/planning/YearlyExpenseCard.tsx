"use client";

import { CalendarDays } from "lucide-react";
import type { YearlyExpense } from "@/store/slices/yearlySlice";
import { iconFor } from "@/lib/icons";
import { useMoney } from "@/lib/useMoney";
import { ListCard } from "@/components/ui/ListCard";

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
  const money = useMoney();
  const due =
    expense.month && expense.month >= 1 && expense.month <= 12
      ? new Date(2000, expense.month - 1, 1).toLocaleDateString("en-IN", {
          month: "long",
        })
      : null;

  return (
    <ListCard
      icon={iconFor(undefined, [expense.title], CalendarDays)}
      tone="amber"
      title={expense.title}
      subtitle={due ? `Due in ${due}` : "No month set"}
      value={money.fit(expense.yearlyAmount)}
      note={`${money.fit(expense.yearlyAmount / 12)} a month`}
      onEdit={() => onEdit(expense)}
      onDelete={() => onDelete(expense.id)}
    />
  );
}
