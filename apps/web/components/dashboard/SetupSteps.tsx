"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { Check, ChevronRight } from "lucide-react";
import type { AppDispatch } from "@/store";
import { openModal } from "@/store/slices/uiSlice";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/auth/AuthProvider";
import { Panel } from "@/components/wealth/Panel";

const key = (uid: string) => `finease_setup_hidden_${uid}`;

function wasHidden(uid: string | undefined): boolean {
  try {
    return !!uid && localStorage.getItem(key(uid)) === "true";
  } catch {
    return false;
  }
}

/** The three things a new user needs, until all are done. */
export function SetupSteps({
  hasAccount,
  hasPlan,
  hasUpdate,
}: {
  hasAccount: boolean;
  hasPlan: boolean;
  hasUpdate: boolean;
}) {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const { user } = useAuth();
  const [hidden, setHidden] = useState(() => wasHidden(user?.uid));

  const steps = [
    {
      label: "Add an account",
      hint: "Your bank, cash or card",
      done: hasAccount,
      run: () => dispatch(openModal("isAccountModalOpen")),
    },
    {
      label: "Make a plan",
      hint: "Your income and spending",
      done: hasPlan,
      run: () => router.push("/strategies?view=edit"),
    },
    {
      label: "Do your first update",
      hint: "Check balances monthly",
      done: hasUpdate,
      run: () => dispatch(openModal("isWealthPulseOpen")),
    },
  ];
  const done = steps.filter((s) => s.done).length;
  const next = steps.findIndex((s) => !s.done);
  // Without an account Home has nothing else to show.
  if (done === steps.length || (hidden && hasAccount)) return null;

  return (
    <Panel
      title="Get started"
      action={
        <span className="flex items-center gap-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
          {done} of {steps.length} done
          {hasAccount && (
            <button
              type="button"
              onClick={() => {
                setHidden(true);
                try {
                  if (user) localStorage.setItem(key(user.uid), "true");
                } catch {
                  // Without storage it is back on the next visit.
                }
              }}
              className="-my-2 -mr-2 min-h-10 cursor-pointer rounded-lg px-2 text-primary hover:bg-primary/5"
            >
              Hide
            </button>
          )}
        </span>
      }
    >
      <div
        aria-hidden
        className="h-1.5 overflow-hidden rounded-full bg-[var(--chart-grid)]"
      >
        <div
          className="h-full rounded-full bg-emerald-600 transition-[width] duration-500"
          style={{ width: `${(done / steps.length) * 100}%` }}
        />
      </div>
      <ol className="mt-2 grid gap-1 lg:grid-cols-3 lg:gap-3">
        {steps.map((step, index) => (
          <li key={step.label}>
            <button
              type="button"
              // An update needs an account with a balance.
              disabled={step.done || (index === 2 && !hasAccount)}
              onClick={step.run}
              className={cn(
                "flex min-h-13 w-full cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5 text-left transition-colors disabled:cursor-default",
                index === next
                  ? "bg-primary/8 dark:bg-primary/20"
                  : "enabled:hover:bg-slate-50 dark:enabled:hover:bg-white/5",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-full text-[13px] font-bold",
                  step.done
                    ? "bg-emerald-600 text-white"
                    : index === next
                      ? "bg-primary text-white"
                      : "bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-400",
                )}
              >
                {step.done ? (
                  <Check className="size-4" strokeWidth={3} />
                ) : (
                  index + 1
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                  {step.label}
                </span>
                <span className="block text-xs text-slate-500 dark:text-slate-400">
                  {step.done ? "Done" : step.hint}
                </span>
              </span>
              {!step.done && (
                <ChevronRight
                  aria-hidden
                  className="size-4 shrink-0 text-slate-400"
                />
              )}
            </button>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
