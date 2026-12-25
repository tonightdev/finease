"use client";

import * as React from "react";
import { RotateCw } from "lucide-react";
import { useDispatch, useStore } from "react-redux";
import toast from "react-hot-toast";
import { useAuth } from "@/components/auth/AuthProvider";
import type { AppDispatch, RootState } from "@/store";
import { refreshData } from "@/lib/refresh";
import { cn } from "@/lib/utils";
import { HEADER_ICON } from "@/components/navigation/headerIcon";

export function RefreshButton({ className = "" }: { className?: string }) {
  const dispatch = useDispatch<AppDispatch>();
  const store = useStore<RootState>();
  const { user } = useAuth();
  const [isRefreshing, setIsRefreshing] = React.useState(false);

  const handleRefresh = async () => {
    if (isRefreshing) return;
    // Admin pages load their own data, so they need a full reload.
    if (user?.role === "admin") {
      window.location.reload();
      return;
    }
    setIsRefreshing(true);
    try {
      const complete = await refreshData(dispatch, store.getState);
      if (complete) toast.success("Up to date", { id: "refresh" });
      else {
        toast.error("Could not refresh everything. Try again.", {
          id: "refresh",
        });
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleRefresh}
      disabled={isRefreshing}
      className={cn(HEADER_ICON, className)}
      aria-label="Refresh data"
      title="Refresh data"
    >
      <RotateCw className={cn("size-[18px]", isRefreshing && "animate-spin")} />
    </button>
  );
}
