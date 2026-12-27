"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { useDispatch, useSelector, useStore } from "react-redux";
import type { AppDispatch, RootState } from "@/store";
import { refreshData } from "@/lib/refresh";

/**
 * Says so when figures could not be loaded. Without it a page would show zeros
 * as if the person had nothing saved.
 */
export function LoadNotice() {
  const dispatch = useDispatch<AppDispatch>();
  const store = useStore<RootState>();
  const pathname = usePathname();
  const [isRetrying, setIsRetrying] = useState(false);
  const failed = useSelector((state: RootState) =>
    [
      state.accounts,
      state.transactions,
      state.goals,
      state.categories,
      state.assetClasses,
      state.expiries,
      state.strategies,
      state.yearlyExpenses,
    ].some((part) => part.error && !part.loading),
  );

  // Each list in Plans has its own message.
  if (pathname?.startsWith("/plans") || (!failed && !isRetrying)) return null;

  const retry = async () => {
    setIsRetrying(true);
    try {
      await refreshData(dispatch, store.getState);
    } finally {
      setIsRetrying(false);
    }
  };

  return (
    <div
      role="status"
      className="mt-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 py-1 pl-3 pr-1 text-[13px] font-medium text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
    >
      <TriangleAlert className="size-4 shrink-0" />
      <span className="min-w-0 flex-1">Some figures did not load</span>
      <button
        type="button"
        onClick={retry}
        disabled={isRetrying}
        className="min-h-9 shrink-0 rounded-lg px-3 font-semibold hover:bg-amber-100 disabled:opacity-60 dark:hover:bg-amber-500/20"
      >
        {isRetrying ? "Loading…" : "Try again"}
      </button>
    </div>
  );
}
