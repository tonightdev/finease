"use client";

import { type ReactNode, useEffect } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Flag,
  Flame,
  Trophy,
} from "lucide-react";
import { celebrate } from "@/lib/motion";
import { nextMilestone, updateStreak } from "@/lib/motivation";
import { monthRecap } from "@/lib/recap";
import { CARD_STYLE } from "@/lib/cardColors";
import { useMoney } from "@/lib/useMoney";
import { useWealth } from "@/lib/useWealth";
import { cn } from "@/lib/utils";
import { TONES, type Tone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { CountUp } from "@/components/ui/CountUp";
import { Modal } from "@/components/ui/Modal";

/** What a monthly update did, shown right after saving it. */
export function UpdateResult({
  milestone: reached,
  onClose,
  onRecap,
}: {
  /** The milestone this update reached, if any. */
  milestone: number | null;
  onClose: () => void;
  onRecap: () => void;
}) {
  const money = useMoney();
  const { live, history, steady, snapshots, now, startDay } = useWealth();
  const recap = monthRecap(steady, live, startDay);
  const streak = updateStreak(snapshots ?? [], now, startDay);
  const next = nextMilestone(live, history);
  const change = Math.round(recap?.change ?? 0);
  const biggest = recap?.biggest;
  const done = Math.max(0, Math.min(99, Math.floor(next.progress)));

  useEffect(() => {
    if (reached !== null) celebrate();
  }, [reached]);

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Update saved"
      maxWidth="max-w-sm"
      footer={
        <div className="flex gap-3">
          <Button variant="secondary" onClick={onRecap} className="flex-1">
            See recap
          </Button>
          <Button onClick={onClose} className="flex-1">
            Done
          </Button>
        </div>
      }
    >
      <div
        style={CARD_STYLE}
        className="rounded-2xl px-4 py-5 text-center text-white"
      >
        <p className="text-[13px] text-white/85">
          {change === 0
            ? "Your net worth"
            : change > 0
              ? "You grew this month"
              : "Down this month"}
        </p>
        <p className="mt-1 text-3xl font-bold tracking-tight whitespace-nowrap tabular-nums">
          {change === 0 ? (
            <CountUp value={live.totals.netWorth} format={money.fit} />
          ) : (
            <CountUp value={change} format={money.shortChange} />
          )}
        </p>
        {change !== 0 && (
          <p className="mt-1 text-[13px] text-white/85">
            Net worth {money.fit(live.totals.netWorth)}
          </p>
        )}
      </div>
      <ul className="mt-2 divide-y divide-slate-100 dark:divide-white/5">
        {reached !== null && (
          <Line icon={Trophy} tone="green" label="New milestone!">
            {money.hidden ? "Reached" : `${money.round(reached)} reached`}
          </Line>
        )}
        {biggest && (
          <Line
            icon={biggest.delta < 0 ? ArrowDownRight : ArrowUpRight}
            tone={biggest.delta < 0 ? "rose" : "blue"}
            label="Biggest change"
            detail={biggest.name}
          >
            {money.shortChange(biggest.delta)}
          </Line>
        )}
        <Line icon={Flame} tone="orange" label="Streak">
          {streak.months === 1 ? "1 month" : `${streak.months} months`}
        </Line>
        <Line
          icon={Flag}
          tone="violet"
          label="Next milestone"
          detail={next.next === 0 ? "Above zero" : money.round(next.next)}
        >
          {done}%
        </Line>
      </ul>
      <div
        aria-hidden
        className="h-1.5 overflow-hidden rounded-full bg-[var(--chart-grid)]"
      >
        <div
          className="fill-in h-full rounded-full bg-[var(--chart-6)]"
          style={{ width: `${Math.max(3, done)}%` }}
        />
      </div>
    </Modal>
  );
}

function Line({
  icon: Icon,
  tone,
  label,
  detail,
  children,
}: {
  icon: LucideIcon;
  tone: Tone;
  label: string;
  detail?: string;
  children: ReactNode;
}) {
  return (
    <li className="flex min-h-12 items-center gap-3 py-1.5">
      <span
        aria-hidden
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-lg",
          TONES[tone],
        )}
      >
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] text-slate-600 dark:text-slate-300">
          {label}
        </span>
        {detail && (
          <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
            {detail}
          </span>
        )}
      </span>
      <span className="shrink-0 text-sm font-bold whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
        {children}
      </span>
    </li>
  );
}
