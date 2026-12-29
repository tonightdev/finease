"use client";

import { useState } from "react";
import { CheckCircle2, TriangleAlert } from "lucide-react";
import { percent } from "@/lib/useMoney";
import type { WealthPoint } from "@/lib/wealth";
import { BarList, type BarListItem } from "@/components/wealth/BarList";
import { EmptyNote, Panel } from "@/components/wealth/Panel";
import { Segmented } from "@/components/wealth/Segmented";

const VIEWS = [
  { value: "mix", label: "Mix" },
  { value: "biggest", label: "Biggest" },
] as const;

/** Where the wealth is, and whether too much depends on one thing. */
export function OwnedPanel({
  live,
  mix,
}: {
  live: WealthPoint;
  /** Investments by category. */
  mix: BarListItem[];
}) {
  const [view, setView] = useState<(typeof VIEWS)[number]["value"]>("mix");
  const biggest = view === "biggest";
  const items = (
    biggest ? live.items.filter((i) => i.group !== "debt") : [...mix]
  )
    .filter((i) => i.value > 0)
    .sort((a, b) => b.value - a.value);
  const total = items.reduce((sum, i) => sum + i.value, 0);
  const top = items[0];
  const heavy = !!top && top.value / total > 0.5;
  const Icon = heavy ? TriangleAlert : CheckCircle2;

  return (
    <Panel
      title="What you own"
      info="Mix shows your investments by category. Biggest shows everything you own, largest first. When more than half is in one place, a fall there hurts all of it."
      action={
        <Segmented
          compact
          label="Show"
          options={VIEWS}
          value={view}
          onChange={setView}
        />
      }
    >
      {!top ? (
        <EmptyNote>
          {biggest
            ? "Add an account to see it."
            : "Add an investment to see the mix."}
        </EmptyNote>
      ) : (
        <>
          <p className="mb-2.5 flex items-start gap-1.5 text-[13px] text-slate-600 dark:text-slate-300">
            <Icon
              aria-hidden
              className={`mt-px size-4 shrink-0 ${heavy ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"}`}
            />
            <span>
              <b className="text-slate-900 dark:text-white">
                {heavy ? "A lot in one place" : "Well spread"}
              </b>
              , largest is {percent(top.value, total)}
            </span>
          </p>
          <BarList items={items} />
        </>
      )}
    </Panel>
  );
}
