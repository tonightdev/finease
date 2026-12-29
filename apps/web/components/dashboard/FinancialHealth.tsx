"use client";

import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  CircleAlert,
  HelpCircle,
} from "lucide-react";
import type { HealthLevel, HealthResult } from "@/lib/health";
import { Badge, type Tone } from "@/components/ui/Badge";
import { Headline } from "@/components/wealth/Headline";
import { Panel } from "@/components/wealth/Panel";
import { ZoneBar } from "@/components/wealth/ZoneBar";

const LEVELS: Record<
  HealthLevel,
  { label: string; icon: typeof CheckCircle2; tone: Tone }
> = {
  good: { label: "Good", icon: CheckCircle2, tone: "green" },
  watch: { label: "Improve", icon: AlertTriangle, tone: "amber" },
  act: { label: "Fix now", icon: CircleAlert, tone: "rose" },
  unknown: { label: "Not known", icon: HelpCircle, tone: "slate" },
};

/** The answer first, then each check on the same red-to-green scale. */
export function FinancialHealth({ results }: { results: HealthResult[] }) {
  const count = (level: HealthLevel) =>
    results.filter((r) => r.level === level).length;
  const worst = LEVELS[results[0]?.level ?? "unknown"];
  const [act, watch, good] = [count("act"), count("watch"), count("good")];
  const title =
    act > 0
      ? `${act} ${act === 1 ? "thing" : "things"} to fix now`
      : watch > 0
        ? `${watch} ${watch === 1 ? "thing" : "things"} to improve`
        : good === results.length
          ? "You are in good shape"
          : "Almost complete";

  return (
    <Panel
      title="Financial health"
      info="The dot shows where you stand: red needs action, amber can be better, green is safe. Green means cash for 6 months of spending, loans below 40% of what you own, and card use below 30% of the limit."
    >
      <Headline icon={worst.icon} tone={worst.tone} title={title}>
        {good} of {results.length} checks are good
      </Headline>
      <ul className="mt-3 flex flex-1 flex-col justify-between gap-3 border-t border-slate-100 pt-3 dark:border-white/5">
        {results.map((r) => {
          const { label, icon, tone } = LEVELS[r.level];
          return (
            <li key={r.id}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-semibold text-slate-900 dark:text-white">
                  {r.title}
                </span>
                <span className="font-bold whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
                  {r.figure}
                </span>
              </div>
              {r.level !== "unknown" && <ZoneBar place={r.place} />}
              <div className="mt-0.5 flex items-start justify-between gap-3">
                <p className="min-w-0 text-xs text-slate-500 dark:text-slate-400">
                  {r.level === "unknown" ? (
                    <Link
                      href="/strategies?view=edit"
                      className="font-semibold text-primary dark:text-blue-400"
                    >
                      {r.detail}
                    </Link>
                  ) : (
                    r.detail
                  )}
                </p>
                <Badge tone={tone} icon={icon}>
                  {label}
                </Badge>
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
