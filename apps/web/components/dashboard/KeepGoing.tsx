"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Coffee, Flame, Landmark, PiggyBank } from "lucide-react";
import { duration, type LoanOutlook, type Streak } from "@/lib/motivation";
import { useMoney } from "@/lib/useMoney";
import { cn } from "@/lib/utils";
import { TONES, type Tone } from "@/components/ui/Badge";
import { Panel, PanelButton } from "@/components/wealth/Panel";

interface KeepGoingProps {
  streak: Streak;
  perDay: number | null;
  kept: number | null;
  loans: LoanOutlook;
  loansLeftOut: boolean;
  onPulse: () => void;
  onRecap: () => void;
}

/** Four small figures that are nice to see move. */
export function KeepGoing({
  streak,
  perDay,
  kept,
  loans,
  loansLeftOut,
  onPulse,
  onRecap,
}: KeepGoingProps) {
  const money = useMoney();
  const plan = kept === null ? "/strategies?view=edit" : "/strategies";

  return (
    <Panel
      title="Keep going"
      info="Streak: months in a row with an update. Free a day: wants and left-over money in your plan, divided by 30. You keep: income saved or left over. Loan-free: at the speed your loans fell in the last 12 months, or by your EMIs when each loan has one."
      action={<PanelButton onClick={onRecap}>Recap</PanelButton>}
    >
      <div className="grid flex-1 grid-cols-2 gap-2">
        <Tile
          icon={Flame}
          tone="orange"
          label="Streak"
          value={streak.months === 1 ? "1 month" : `${streak.months} months`}
          onClick={onPulse}
        >
          {!streak.doneThisMonth && "Update now"}
        </Tile>
        <Tile
          icon={Coffee}
          tone="blue"
          label="Free a day"
          value={perDay === null ? "Not known" : money.fit(perDay)}
          href={plan}
        >
          {perDay === null ? "Add your income" : perDay <= 0 && "Over income"}
        </Tile>
        <Tile
          icon={PiggyBank}
          tone="green"
          label="You keep"
          value={kept === null ? "Not known" : `${Math.round(kept)}%`}
          href={plan}
        >
          {kept === null ? "Add your income" : kept < 20 && "Aim for 20%"}
        </Tile>
        <Tile
          icon={Landmark}
          tone="violet"
          label="Loan-free"
          value={
            loans.state === "none"
              ? loansLeftOut
                ? "Left out"
                : "Yes"
              : loans.state === "falling" || loans.state === "planned"
                ? duration(loans.months)
                : loans.state === "stuck"
                  ? "Not yet"
                  : "Not known"
          }
          href="/portfolio#loans"
        >
          {loans.state === "stuck"
            ? "Not falling"
            : loans.state === "unknown" && "Needs a month"}
        </Tile>
      </div>
    </Panel>
  );
}

function Tile({
  icon: Icon,
  tone,
  label,
  value,
  href,
  onClick,
  children,
}: {
  icon: LucideIcon;
  tone: Tone;
  label: string;
  value: string;
  href?: string;
  onClick?: () => void;
  children: ReactNode;
}) {
  const className =
    "flex min-w-0 cursor-pointer items-center gap-2.5 rounded-xl bg-slate-50 px-2.5 py-2 text-left transition-colors hover:bg-slate-100 dark:bg-white/5 dark:hover:bg-white/10";
  const content = (
    <>
      <span
        aria-hidden
        className={cn(
          "flex size-7 shrink-0 items-center justify-center rounded-lg",
          TONES[tone],
        )}
      >
        <Icon className="size-4" />
      </span>
      <span className="min-w-0">
        <span className="block text-base leading-tight font-bold tracking-tight whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
          {value}
        </span>
        <span className="block text-xs text-slate-500 dark:text-slate-400">
          {label}
        </span>
        {children && (
          <span className="block text-xs font-medium text-amber-700 dark:text-amber-400">
            {children}
          </span>
        )}
      </span>
    </>
  );
  return href ? (
    <Link href={href} className={className}>
      {content}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={className}>
      {content}
    </button>
  );
}
