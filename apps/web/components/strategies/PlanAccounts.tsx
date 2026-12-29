"use client";

import type { LucideIcon } from "lucide-react";
import { CreditCard, Landmark, Wallet } from "lucide-react";
import { useMoney } from "@/lib/useMoney";
import { cn } from "@/lib/utils";
import { TONES, type Tone } from "@/components/ui/Badge";
import { Change } from "@/components/wealth/Change";
import { Panel } from "@/components/wealth/Panel";
import { PanelSelect } from "@/components/wealth/PanelSelect";

export interface PlanAccount {
  id: string;
  name: string;
  /** Missing when the account was deleted after it was planned with. */
  type?: string;
  balance?: number;
  income: number;
  outflow: number;
  /** What the plan adds until then. */
  projectedBalance: number;
}

const MONTHS = [
  { value: "1", label: "1 month" },
  { value: "3", label: "3 months" },
  { value: "6", label: "6 months" },
  { value: "12", label: "1 year" },
];

const LOOKS: Record<string, [LucideIcon, Tone]> = {
  cash: [Wallet, "green"],
  card: [CreditCard, "violet"],
};

/** What comes in and goes out of each account, and where that leads. */
export function PlanAccounts({
  accounts,
  period,
  months,
  onMonths,
}: {
  accounts: PlanAccount[];
  period: "month" | "year";
  months: number;
  onMonths: (months: number) => void;
}) {
  return (
    <Panel
      title="Your accounts"
      info={`In and out are for one ${period} of your plan. On the right is the balance of today, what it becomes by then, and the difference.`}
      action={
        <PanelSelect
          label="Months ahead"
          options={MONTHS}
          value={String(months)}
          onChange={(m) => onMonths(Number(m))}
        />
      }
    >
      <ul className="-my-1 grid gap-x-8 md:grid-cols-2">
        {accounts.map((account) => (
          <AccountRow key={account.id} account={account} />
        ))}
      </ul>
    </Panel>
  );
}

function AccountRow({ account }: { account: PlanAccount }) {
  const money = useMoney();
  const { type, balance, income, outflow, projectedBalance } = account;
  const [Icon, tone] = LOOKS[type ?? ""] ?? [Landmark, "blue"];
  const later = (balance ?? 0) + projectedBalance;
  // A card holds what is owed, so its balance cannot be carried on like this.
  const known = balance !== undefined && (type === "bank" || type === "cash");

  return (
    <li className="flex min-w-0 items-center gap-2.5 border-b border-slate-100 py-2 last:border-b-0 md:[&:nth-last-child(2):nth-child(odd)]:border-b-0 dark:border-white/5">
      <span
        aria-hidden
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-lg max-[359px]:hidden",
          TONES[tone],
        )}
      >
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-[13px] leading-tight font-semibold text-slate-900 dark:text-white">
          {account.name}
        </span>
        <span className="block text-xs text-slate-500 dark:text-slate-400">
          <span className="whitespace-nowrap">In {money.short(income)}</span>
          {" · "}
          <span className="whitespace-nowrap">Out {money.short(outflow)}</span>
        </span>
      </span>
      <span className="shrink-0 text-right text-[13px] leading-tight whitespace-nowrap tabular-nums">
        {known && (
          <span className="block text-slate-500 dark:text-slate-400">
            {money.short(balance)}
            <span aria-hidden> → </span>
            <span className="sr-only"> becomes </span>
            <b
              className={
                later < 0
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-slate-900 dark:text-white"
              }
            >
              {money.short(later)}
            </b>
          </span>
        )}
        <Change
          className="text-xs"
          value={Math.round(projectedBalance)}
          text={money.shortChange(projectedBalance)}
        />
      </span>
    </li>
  );
}
