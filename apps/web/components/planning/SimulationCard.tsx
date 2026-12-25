"use client";

import { CheckCircle2, FlaskConical, RefreshCw } from "lucide-react";
import type { Simulation } from "@repo/types";
import { useMoney } from "@/lib/useMoney";
import { formatDate } from "@/lib/utils";
import { ListCard } from "@/components/ui/ListCard";

interface SimulationCardProps {
  plan: Simulation;
  onToggle: () => void;
  onDelete: () => void;
}

export function SimulationCard({
  plan,
  onToggle,
  onDelete,
}: SimulationCardProps) {
  const money = useMoney();
  const completed = plan.status === "completed";
  const total = (plan.accounts || []).reduce((sum, a) => sum + a.balance, 0);
  const spent = (plan.expenses || []).reduce((sum, e) => sum + e.amount, 0);
  const left = total - spent;

  return (
    <ListCard
      icon={FlaskConical}
      tone="blue"
      title={plan.name}
      subtitle={formatDate(plan.createdAt)}
      value={
        <span className={left < 0 ? "text-rose-600 dark:text-rose-400" : ""}>
          {money.fit(Math.abs(left))}
        </span>
      }
      note={left < 0 ? "Short" : "Left over"}
      progress={total > 0 ? (spent / total) * 100 : 0}
      footer={[`${money.short(spent)} planned of ${money.short(total)}`]}
      href={`/plans/${plan.id}`}
      actions={[
        {
          label: completed ? "Reopen" : "Mark as completed",
          icon: completed ? RefreshCw : CheckCircle2,
          onClick: onToggle,
        },
      ]}
      onDelete={onDelete}
    />
  );
}
