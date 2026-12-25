"use client";

import { useState } from "react";
import type { Account } from "@repo/types";
import { percent, useMoney } from "@/lib/useMoney";
import { investedIn } from "@/lib/wealth";
import { Button } from "@/components/ui/Button";
import { Change } from "@/components/wealth/Change";
import { EmptyNote, Panel, PanelLink } from "@/components/wealth/Panel";

const FIRST = 6;

/** What was put in against what it is worth now, for every investment. */
export function InvestmentsPanel({ accounts }: { accounts: Account[] }) {
  const money = useMoney();
  const [showAll, setShowAll] = useState(false);
  const rows = accounts
    .filter((a) => a.type === "investment")
    .map((a) => ({
      id: a.id,
      name: a.name,
      invested: Math.max(0, investedIn(a)),
      value: Math.max(0, a.balance),
    }))
    .filter((r) => r.value > 0 || r.invested > 0)
    .sort((a, b) => b.value - a.value);

  const invested = rows.reduce((sum, r) => sum + r.invested, 0);
  const value = rows.reduce((sum, r) => sum + r.value, 0);
  const largest = Math.max(...rows.flatMap((r) => [r.value, r.invested]), 1);
  const shown = showAll ? rows : rows.slice(0, FIRST);

  return (
    <Panel
      title="Investment returns"
      info="Compares what each investment is worth now with what you put in. Largest first."
      action={<PanelLink href="/portfolio">Portfolio</PanelLink>}
    >
      {rows.length === 0 ? (
        <EmptyNote>Add an investment to see its return.</EmptyNote>
      ) : (
        <>
          <div className="mb-4 flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-3 whitespace-nowrap">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-[var(--chart-1)]" />
                Now
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-slate-400 dark:bg-slate-500" />
                Put in
              </span>
            </span>
            <Change
              zero="No gain yet"
              value={Math.round(value - invested)}
              text={`${money.shortChange(value - invested)} (${percent(value - invested, invested)})`}
              className="text-sm"
            />
          </div>
          <ul className="grid grid-cols-1 gap-x-8 gap-y-5 lg:grid-cols-2">
            {shown.map((r) => {
              const gain = Math.round(r.value - r.invested);
              return (
                <li key={r.id} className="min-w-0">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate font-semibold text-slate-900 dark:text-white">
                      {r.name}
                    </span>
                    <Change
                      zero="No gain yet"
                      value={gain}
                      text={`${money.shortChange(gain)} (${percent(gain, r.invested)})`}
                      className="shrink-0"
                    />
                  </div>
                  <div className="mt-1.5 space-y-0.5">
                    <Bar
                      share={r.value / largest}
                      className="bg-[var(--chart-1)]"
                    />
                    <Bar
                      share={r.invested / largest}
                      className="bg-slate-400 dark:bg-slate-500"
                    />
                  </div>
                  <p className="mt-1.5 text-[13px] text-slate-500 dark:text-slate-400">
                    {money.short(r.value)} now, {money.short(r.invested)} put in
                  </p>
                </li>
              );
            })}
          </ul>
          {rows.length > FIRST && (
            <Button
              variant="secondary"
              size="sm"
              className="mt-4 w-full sm:w-auto"
              onClick={() => setShowAll(!showAll)}
            >
              {showAll ? "Show fewer" : `Show all ${rows.length}`}
            </Button>
          )}
        </>
      )}
    </Panel>
  );
}

function Bar({ share, className }: { share: number; className: string }) {
  return (
    <div
      className={`h-2 rounded-r ${className}`}
      style={{ width: `${Math.max(0.5, share * 100)}%` }}
    />
  );
}
