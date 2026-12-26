"use client";

import { useState } from "react";
import { useDispatch } from "react-redux";
import { ChevronRight, PartyPopper, X } from "lucide-react";
import type { AppDispatch } from "@/store";
import { openModal } from "@/store/slices/uiSlice";
import type { WealthPoint } from "@/lib/wealth";
import { reviewYear, yearReview } from "@/lib/yearReview";
import { useAuth } from "@/components/auth/AuthProvider";

function read(key: string): boolean {
  try {
    return localStorage.getItem(key) === "true";
  } catch {
    return false;
  }
}

/** Offers the year in review in December and January, until it is closed. */
export function YearBanner({
  live,
  history,
  startDay,
}: {
  live: WealthPoint;
  history: WealthPoint[];
  startDay: number;
}) {
  const dispatch = useDispatch<AppDispatch>();
  const { user } = useAuth();
  const [closed, setClosed] = useState(false);
  const month = new Date(live.time).getMonth();
  const year = reviewYear(live.time);
  const key = `finease_year_closed_${user?.uid}_${year}`;
  if (
    (month !== 11 && month !== 0) ||
    closed ||
    read(key) ||
    !yearReview(history, live, startDay, year)
  ) {
    return null;
  }

  return (
    <div className="flex items-center rounded-2xl border border-violet-500/25 bg-violet-500/10 text-violet-800 dark:text-violet-200">
      <button
        type="button"
        onClick={() => dispatch(openModal("isYearReviewOpen"))}
        className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 pl-4 text-left text-sm font-semibold"
      >
        <PartyPopper aria-hidden className="size-5 shrink-0" />
        <span className="min-w-0 flex-1">Your {year} is ready</span>
        <ChevronRight aria-hidden className="size-4 shrink-0" />
      </button>
      <button
        type="button"
        aria-label="Hide"
        onClick={() => {
          setClosed(true);
          try {
            localStorage.setItem(key, "true");
          } catch {
            // Without storage it is back on the next visit.
          }
        }}
        className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl hover:bg-violet-500/10"
      >
        <X aria-hidden className="size-4" />
      </button>
    </div>
  );
}
