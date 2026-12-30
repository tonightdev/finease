"use client";

import type { LucideIcon } from "lucide-react";
import { CalendarHeart, Landmark, Sprout, TrendingUp } from "lucide-react";
import type { Win } from "@/lib/insights";
import { useMoney } from "@/lib/useMoney";
import { cn } from "@/lib/utils";
import { TONES, type Tone } from "@/components/ui/Badge";
import { CountUp } from "@/components/ui/CountUp";
import { EmptyNote, Panel } from "@/components/wealth/Panel";

const LOOKS: Record<Win["id"], { icon: LucideIcon; tone: Tone; text: string }> =
  {
    worth: { icon: TrendingUp, tone: "blue", text: "Net worth up" },
    loans: { icon: Landmark, tone: "violet", text: "Loans paid off" },
    returns: { icon: Sprout, tone: "green", text: "From investing" },
    month: { icon: CalendarHeart, tone: "pink", text: "Best month" },
  };

/** Good results only; a loss is shown in Reports, not here. */
export function RecentWins({ wins }: { wins: Win[] }) {
  const money = useMoney();
  return (
    <Panel
      title="Your wins"
      info="What went well in the last 12 months. From investing is the gain on what you hold now, since you bought it. Property counts with a normal price rise only."
    >
      {wins.length === 0 ? (
        <EmptyNote>Your first win shows here after a few updates.</EmptyNote>
      ) : (
        <ul className="grid flex-1 grid-cols-2 gap-2 [&>li:last-child:nth-child(odd)]:col-span-2">
          {wins.map(({ id, amount, time }) => {
            const { icon: Icon, tone, text } = LOOKS[id];
            return (
              <li
                key={id}
                className={cn(
                  "flex min-w-0 items-center gap-2.5 rounded-xl px-3 py-2",
                  TONES[tone],
                )}
              >
                <Icon aria-hidden className="size-4.5 shrink-0" />
                <span className="min-w-0">
                  <span className="block text-base leading-tight font-bold tracking-tight whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
                    <CountUp value={amount} format={money.shortChange} />
                  </span>
                  <span className="block text-xs text-slate-600 dark:text-slate-300">
                    {time
                      ? `Best month, ${new Date(time).toLocaleDateString("en-IN", { month: "short" })}`
                      : text}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
