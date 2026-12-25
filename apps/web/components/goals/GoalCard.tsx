"use client";

import React from "react";
import { FinancialGoal } from "@repo/types";
import { iconFor } from "@/lib/icons";
import { formatDate } from "@/lib/utils";
import { useMoney } from "@/lib/useMoney";
import { AlertTriangle, CheckCircle2, CirclePlus, Target } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { ListCard } from "@/components/ui/ListCard";

interface GoalCardProps {
  goal: FinancialGoal;
  onTopUp: (goal: FinancialGoal) => void;
  onEdit: (goal: FinancialGoal) => void;
  onDelete: (goal: FinancialGoal) => void;
}

export function GoalCard({ goal, onTopUp, onEdit, onDelete }: GoalCardProps) {
  const money = useMoney();
  const isCompleted = goal.currentAmount >= goal.targetAmount;
  const percentNum =
    goal.targetAmount > 0
      ? (goal.currentAmount / goal.targetAmount) * 100
      : 100;
  const percent = Math.max(0, Math.min(100, percentNum));

  const calculateGap = (g: FinancialGoal) => {
    const today = new Date();
    const targetDate = new Date(g.targetDate);
    const monthsRemaining =
      (targetDate.getFullYear() - today.getFullYear()) * 12 +
      (targetDate.getMonth() - today.getMonth());

    if (monthsRemaining <= 0) return 0;
    const shortfall = g.targetAmount - g.currentAmount;
    return shortfall / monthsRemaining;
  };

  const reqMonthly = calculateGap(goal);

  // Calculate pace
  const today = new Date();
  const targetDate = new Date(goal.targetDate);
  const createdDate = goal.startDate
    ? new Date(goal.startDate)
    : goal.createdAt
      ? new Date(goal.createdAt)
      : new Date(today.getTime() - 90 * 24 * 60 * 60 * 1000);
  const totalDays = Math.max(
    1,
    (targetDate.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24),
  );
  const elapsedDays = Math.max(
    0,
    (today.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24),
  );
  const expectedPace = Math.min(100, (elapsedDays / totalDays) * 100);
  const paceDiff = percentNum - expectedPace;
  const paceStatus =
    paceDiff >= 0 ? (paceDiff > 5 ? "ahead" : "ontrack") : "behind";

  const status = isCompleted
    ? { text: "Reached", good: true }
    : reqMonthly === 0
      ? { text: "Past its date", good: false }
      : paceStatus === "behind"
        ? { text: "Behind", good: false }
        : { text: paceStatus === "ahead" ? "Ahead" : "On track", good: true };
  const StatusIcon = status.good ? CheckCircle2 : AlertTriangle;

  return (
    <ListCard
      icon={iconFor(goal.icon, [goal.name], Target)}
      tone="green"
      title={goal.name}
      subtitle={`${Math.floor(percent)}% saved`}
      value={money.fit(goal.currentAmount)}
      note={`of ${money.fit(goal.targetAmount)}`}
      progress={percent}
      footer={[
        !isCompleted && reqMonthly > 0
          ? `${money.short(reqMonthly)} a month until ${formatDate(goal.targetDate)}`
          : `By ${formatDate(goal.targetDate)}`,
        <Badge
          key="status"
          tone={status.good ? "green" : "amber"}
          icon={StatusIcon}
        >
          {status.text}
        </Badge>,
      ]}
      actions={
        isCompleted
          ? []
          : [
              {
                label: "Add money",
                icon: CirclePlus,
                quick: true,
                onClick: () => onTopUp(goal),
              },
            ]
      }
      onEdit={() => onEdit(goal)}
      onDelete={() => onDelete(goal)}
    />
  );
}

export default GoalCard;
