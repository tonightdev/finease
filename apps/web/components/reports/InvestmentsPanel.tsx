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
  const shown = showAll ? rows : rows.slice(0, FIRST);

  return (
    <Panel
      title="Investment returns"
      className="lg:col-span-2"
      info="Compares what each investment is worth now with what you put in. Largest first."
      action={<PanelLink href="/portfolio">Portfolio</PanelLink>}
    >
      {rows.length === 0 ? (
        <EmptyNote>Add an investment to see its return.</EmptyNote>
      ) : (
        <>
          <dl className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-baseline gap-1.5">
              <dt>Put in {money.short(invested)}, now</dt>
              <dd className="text-base font-bold tabular-nums text-slate-900 dark:text-white">
                {money.short(value)}
              </dd>
            </div>
            <div>
              <dt className="sr-only">Gain</dt>
              <dd>
                <Change
                  zero="No gain yet"
                  value={Math.round(value - invested)}
                  text={`${money.shortChange(value - invested)} (${percent(value - invested, invested)})`}
                  className="text-sm"
                />
              </dd>
            </div>
          </dl>
          <ul className="grid grid-cols-1 gap-x-8 lg:grid-cols-2">
            {shown.map((r) => {
              const gain = Math.round(r.value - r.invested);
              return (
                <li
                  key={r.id}
                  className="flex min-w-0 items-center justify-between gap-3 border-t border-slate-100 py-1.5 dark:border-white/5"
                >
                  <span className="min-w-0">
                    <span className="line-clamp-2 text-[13px] leading-tight font-semibold text-slate-900 dark:text-white">
                      {r.name}
                    </span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      Put in {money.short(r.invested)}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-[13px] leading-tight">
                    <b className="block whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
                      {money.short(r.value)}
                    </b>
                    <Change
                      zero="No gain yet"
                      value={gain}
                      text={`${money.shortChange(gain)} (${percent(gain, r.invested)})`}
                      className="text-xs"
                    />
                  </span>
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
