"use client";

import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import type { WealthMonth, WealthPoint } from "@/lib/wealth";
import { CARD_STYLE } from "@/lib/cardColors";
import { useMoney } from "@/lib/useMoney";
import { formatDate } from "@/lib/utils";
import { CountUp } from "@/components/ui/CountUp";

interface NetWorthHeroProps {
  live: WealthPoint;
  history: WealthPoint[];
  months: WealthMonth[];
  onDetails: () => void;
  onPulse: () => void;
}

/** The one number that matters most, and the two it is made of. */
export function NetWorthHero({
  live,
  history,
  months,
  onDetails,
  onPulse,
}: NetWorthHeroProps) {
  const money = useMoney();
  const { netWorth, assets, debt } = live.totals;
  const last = history[history.length - 1];
  const change = Math.round(months[months.length - 1]?.change ?? 0);
  const Arrow = change < 0 ? ArrowDownRight : ArrowUpRight;

  return (
    <section
      style={CARD_STYLE}
      className="relative rounded-2xl px-3.5 py-2.5 text-white shadow-md sm:px-4"
    >
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onDetails}
          aria-label="Net worth details"
          className="min-w-0 text-left after:absolute after:inset-0 after:rounded-2xl after:content-['']"
        >
          <span className="flex items-center gap-0.5 text-xs whitespace-nowrap text-white/85">
            Net worth
            {last && (
              <span className="max-[359px]:hidden">
                {" "}
                · {formatDate(last.time)}
              </span>
            )}
            <ChevronRight aria-hidden className="size-3.5" />
          </span>
          <span className="block text-[22px] leading-tight font-bold tracking-tight whitespace-nowrap tabular-nums sm:text-2xl">
            <CountUp value={netWorth} format={money.full} />
          </span>
        </button>
        <button
          type="button"
          onClick={onPulse}
          aria-label="Update balances"
          className="relative z-10 inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 text-[13px] font-semibold whitespace-nowrap text-slate-900 transition-transform active:scale-95"
        >
          <Sparkles aria-hidden className="size-4" />
          Update
        </button>
      </div>
      <div className="mt-1 flex items-center justify-between gap-3 text-xs whitespace-nowrap text-white/85">
        <span>
          Own <b className="text-white">{money.short(assets)}</b> · Owe{" "}
          <b className="text-white">{money.short(debt)}</b>
        </span>
        <span className="inline-flex items-center gap-0.5">
          {change === 0 ? (
            "No change"
          ) : (
            <>
              <Arrow aria-hidden className="size-3.5" />
              <b className="text-white">{money.shortChange(change)}</b>
              <span className="ml-0.5 max-[359px]:hidden">this month</span>
            </>
          )}
        </span>
      </div>
    </section>
  );
}
