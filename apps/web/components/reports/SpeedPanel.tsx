"use client";

import { Equal, TrendingDown, TrendingUp } from "lucide-react";
import { growthSpeed } from "@/lib/insights";
import { useMoney } from "@/lib/useMoney";
import type { WealthMonth } from "@/lib/wealth";
import { Change } from "@/components/wealth/Change";
import { Headline } from "@/components/wealth/Headline";
import { EmptyNote, Panel } from "@/components/wealth/Panel";

/** Whether wealth grows faster or slower than it did before. */
export function SpeedPanel({ months }: { months: WealthMonth[] }) {
  const money = useMoney();
  const speeds = growthSpeed(months);
  const recent = speeds[0];
  const before = speeds[speeds.length - 1];
  if (!recent || !before || recent === before) {
    return (
      <Panel title="Growth speed">
        <EmptyNote>Shown after 6 full months of updates.</EmptyNote>
      </Panel>
    );
  }
  const difference = recent.average - before.average;
  // A tenth more or less is normal from month to month.
  const steady = Math.abs(difference) < Math.abs(before.average) * 0.1;
  const faster = difference > 0;

  return (
    <Panel
      title="Growth speed"
      info="How much your net worth changed in an average month. It compares your last 3 full months with a longer time, so you see if you are getting faster. Property counts with a normal price rise only."
    >
      <Headline
        icon={steady ? Equal : faster ? TrendingUp : TrendingDown}
        tone={steady ? "blue" : faster ? "green" : "amber"}
        title={
          steady ? "Steady" : faster ? "You are speeding up" : "Slower lately"
        }
      >
        {steady
          ? `About the same as your ${before.months}-month average`
          : `${money.short(Math.abs(difference))} a month ${faster ? "more" : "less"} than before`}
      </Headline>
      <ul className="mt-3 grid flex-1 grid-cols-3 gap-2">
        {speeds.map((speed) => {
          const value = Math.round(speed.average);
          return (
            <li
              key={speed.months}
              className="flex min-w-0 flex-col justify-center rounded-xl bg-slate-50 px-2.5 py-2 dark:bg-white/5"
            >
              <span className="text-xs whitespace-nowrap text-slate-500 dark:text-slate-400">
                {speed.months} months
              </span>
              <Change
                className="text-sm max-[359px]:text-[13px] sm:text-base"
                value={value}
                text={money.shortChange(value)}
              />
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
