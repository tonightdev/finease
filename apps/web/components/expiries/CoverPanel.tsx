"use client";

import { useState } from "react";
import type { Expiry } from "@repo/types";
import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Info,
  Pencil,
} from "lucide-react";
import { coverChecks, type CoverCheck } from "@/lib/insurance";
import type { MonthlyPlan } from "@/lib/plan";
import { cn } from "@/lib/utils";
import { useMoney } from "@/lib/useMoney";
import { useAuth } from "@/components/auth/AuthProvider";
import { NumberModal } from "@/components/ui/NumberModal";

/** Whether the insurance is enough: one slim strip above the policies. */
export function CoverPanel({
  expiries,
  plan,
}: {
  expiries: Expiry[];
  plan: MonthlyPlan | null;
}) {
  const { user, updateProfile } = useAuth();
  const [now] = useState(() => Date.now());
  const [editing, setEditing] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const target = user?.preferences?.healthCoverTarget;
  const [life, health] = coverChecks(
    expiries,
    plan?.income ?? null,
    target,
    now,
  );

  // Without a policy there is nothing to compare yet.
  if (!life || !health || !expiries.some((e) => e.type === "policy")) {
    return null;
  }

  return (
    <section
      aria-label="Insurance cover"
      className="mb-2 rounded-xl border border-slate-200/70 bg-white shadow-xs dark:border-white/10 dark:bg-slate-900"
    >
      <div className="grid grid-cols-2 divide-x divide-slate-100 dark:divide-white/5">
        <Cover
          check={life}
          label="Life cover"
          missing="Add income"
          icon={Info}
          action="How insurance cover works"
          expanded={showInfo}
          onClick={() => setShowInfo(!showInfo)}
        />
        <Cover
          check={health}
          label="Health cover"
          missing="Set target"
          icon={Pencil}
          action="Change the health cover target"
          onClick={() => setEditing(true)}
        />
      </div>
      {showInfo && (
        <p className="border-t border-slate-100 px-3 py-2 text-xs leading-relaxed text-slate-600 dark:border-white/5 dark:text-slate-300">
          Life cover adds up your term and life plans. The aim is 10 times the
          yearly income in Strategies. For health you set the aim yourself. Add
          the cover by editing a policy below; expired ones do not count. This
          is a guide, not advice.
        </p>
      )}
      <NumberModal
        isOpen={editing}
        onClose={() => setEditing(false)}
        title="Health cover target"
        label="Cover you want (₹)"
        hint="Think of what a long hospital stay costs in your city."
        value={target}
        max={1_000_000_000}
        onSave={(healthCoverTarget) =>
          updateProfile({
            preferences: { ...user?.preferences, healthCoverTarget },
          })
        }
      />
    </section>
  );
}

/** One kind of cover. The whole half can be tapped. */
function Cover({
  check: { have, want },
  label,
  missing,
  icon: Icon,
  action,
  expanded,
  onClick,
}: {
  check: CoverCheck;
  label: string;
  /** Shown while there is nothing to compare with. */
  missing: string;
  icon: typeof Info;
  action: string;
  expanded?: boolean;
  onClick: () => void;
}) {
  const money = useMoney();
  const enough = want !== null && have >= want;
  const share = want ? Math.min(100, (have / want) * 100) : 0;
  const [Status, status, color] =
    want === null
      ? [HelpCircle, "Not known", "text-slate-400"]
      : enough
        ? [CheckCircle2, "Enough", "text-emerald-600 dark:text-emerald-400"]
        : [AlertTriangle, "Too low", "text-amber-600 dark:text-amber-400"];

  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={expanded}
      title={action}
      className="min-w-0 cursor-pointer px-3 py-2 text-left"
    >
      <span className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
        <span className="whitespace-nowrap">{label}</span>
        <Icon aria-hidden className="size-3 shrink-0 text-slate-400" />
        <span
          className={cn(
            "ml-auto flex shrink-0 items-center gap-1 text-[11px] font-semibold",
            color,
          )}
        >
          <Status aria-hidden className="size-3.5" />
          <span className="max-sm:sr-only">{status}</span>
        </span>
      </span>
      <span className="block text-sm font-bold whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
        {money.short(have)}{" "}
        <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
          {want === null ? `· ${missing}` : `of ${money.short(want)}`}
        </span>
      </span>
      <span
        aria-hidden
        className="mt-1 block h-1 overflow-hidden rounded-full bg-[var(--chart-grid)]"
      >
        <span
          className={cn(
            "fill-in block h-full rounded-full",
            enough ? "bg-emerald-500" : "bg-amber-500",
          )}
          style={{ width: `${share}%` }}
        />
      </span>
    </button>
  );
}
