"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useDispatch, useStore } from "react-redux";
import type { AppDispatch, RootState } from "@/store";
import { useAuth } from "@/components/auth/AuthProvider";
import { refreshData } from "@/lib/refresh";

/** Quick app switches do not need a new load. */
const MIN_AGE_MS = 30_000;

/** Pages with forms that are filled from loaded data. */
const EDITING_ROUTES = ["/settings", "/admin"];

/**
 * An installed app stays open in the background for days. This loads new
 * figures when the person comes back to it or the connection returns.
 */
export function DataFreshness() {
  const { user } = useAuth();
  const dispatch = useDispatch<AppDispatch>();
  const store = useStore<RootState>();
  const pathname = usePathname();
  const uid = user?.uid;
  const isAdmin = user?.role === "admin";

  useEffect(() => {
    if (!uid || isAdmin) return undefined;

    const refreshIfOld = () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      if (EDITING_ROUTES.some((route) => pathname?.startsWith(route))) return;
      // Never change figures under an open form.
      if (document.querySelector('[role="dialog"]')) return;
      const { lastFetched } = store.getState().accounts;
      if (lastFetched && Date.now() - lastFetched < MIN_AGE_MS) return;
      void refreshData(dispatch, store.getState, {
        includeStrategy: !pathname?.startsWith("/strategies"),
      });
    };

    document.addEventListener("visibilitychange", refreshIfOld);
    window.addEventListener("focus", refreshIfOld);
    window.addEventListener("online", refreshIfOld);
    return () => {
      document.removeEventListener("visibilitychange", refreshIfOld);
      window.removeEventListener("focus", refreshIfOld);
      window.removeEventListener("online", refreshIfOld);
    };
  }, [uid, isAdmin, pathname, dispatch, store]);

  return null;
}
