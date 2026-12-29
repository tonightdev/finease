"use client";

import Link from "next/link";
import { Rocket } from "lucide-react";
import { useMoney } from "@/lib/useMoney";
import { Headline } from "@/components/wealth/Headline";
import { buttonLink, EmptyNote, Panel } from "@/components/wealth/Panel";

const YEARS = [0, 1, 5, 10];

/** Where net worth gets to when it keeps growing as it did last year. */
export function FuturePace({
  worth,
  pace,
  now,
}: {
  worth: number;
  /** Growth a month; null when it is not known yet. */
  pace: number | null;
  now: number;
}) {
  const money = useMoney();
  if (pace === null || pace < 1) {
    return (
      <Panel title="At this pace">
        <EmptyNote
          action={
            pace === null ? undefined : (
              <Link href="/strategies" className={buttonLink}>
                Open your plan
              </Link>
            )
          }
        >
          {pace === null
            ? "Update for a month to see where you are heading."
            : "Your net worth did not grow last year. Save a little each month to turn it around."}
        </EmptyNote>
      </Panel>
    );
  }
  const year = new Date(now).getFullYear();
  const steps = YEARS.map((years) => ({
    label: years === 0 ? "Now" : String(year + years),
    amount: worth + pace * 12 * years,
  }));
  const top = Math.max(...steps.map((s) => s.amount), 1);

  return (
    <Panel
      title="At this pace"
      info="Your average growth over the last 12 months, carried on in a straight line. Growth on top of growth is not added, so it is a careful guess, not a promise. Property counts with a normal price rise only."
    >
      <Headline
        icon={Rocket}
        tone="violet"
        title={`${money.short(pace / 30.44)} richer a day`}
      >
        That is {money.short(pace)} every month
      </Headline>
      <ol className="mt-4 flex flex-1 items-end gap-2 sm:gap-4">
        {steps.map((step, index) => (
          <li
            key={step.label}
            className="flex min-w-0 flex-1 flex-col items-center"
          >
            <span className="text-[13px] font-bold whitespace-nowrap tabular-nums text-slate-900 max-[359px]:text-xs dark:text-white">
              {money.short(step.amount)}
            </span>
            <span
              aria-hidden
              className={`mt-1 w-full max-w-20 rounded-t-lg ${index === 0 ? "bg-slate-300 dark:bg-slate-600" : "bg-linear-to-t from-primary to-violet-500"}`}
              style={{
                height: `${12 + Math.max(0, step.amount / top) * 76}px`,
              }}
            />
            <span className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              {step.label}
            </span>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
