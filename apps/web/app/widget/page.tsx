"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  Wallet,
  Sparkles,
  ShieldAlert,
  Plus,
  RefreshCw,
  ExternalLink,
} from "lucide-react";
import Link from "next/link";

interface WidgetData {
  netWorthFormatted: string;
  liquidReservesFormatted: string;
  upcomingExpiries: Array<{
    name: string;
    type: string;
    daysLeft: number;
    renewalAmount: number;
  }>;
  updatedAt: string;
}

function WidgetContent() {
  const searchParams = useSearchParams();
  const size = searchParams.get("size") || "medium"; // 'small' | 'medium' | 'large'
  const [data, setData] = useState<WidgetData | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());

  const fetchData = async () => {
    try {
      const token =
        typeof window !== "undefined"
          ? localStorage.getItem("finease_token")
          : null;
      // Sent as a header: addresses end up in logs and browser history.
      const res = await fetch("/api/shortcuts", {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      setFailed(!res.ok);
      if (res.ok) {
        const json = await res.json();
        setData(json);
        setLastRefreshed(new Date());
      }
    } catch (e) {
      console.warn("Failed to fetch widget stats:", e);
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // Auto-refresh every 60 seconds
    const interval = setInterval(fetchData, 60000);
    return () => clearInterval(interval);
  }, []);

  const nextExpiry = data?.upcomingExpiries?.[0];

  return (
    <div className="min-h-screen bg-slate-950 text-white p-3 sm:p-4 flex items-center justify-center font-sans select-none antialiased">
      <div
        className={`w-full max-w-sm rounded-3xl bg-slate-900/90 border border-white/10 p-4 sm:p-5 shadow-2xl backdrop-blur-xl relative overflow-hidden flex flex-col justify-between ${
          size === "small" ? "aspect-square" : "min-h-[220px]"
        }`}
      >
        {/* Ambient background glow */}
        <div className="absolute -top-10 -right-10 size-32 bg-primary/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-10 -left-10 size-32 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />

        {/* Top Header */}
        <div className="flex items-center justify-between relative z-10">
          <div className="flex items-center gap-2">
            <div className="size-6 rounded-lg bg-primary text-white flex items-center justify-center shadow-xs">
              <Sparkles className="size-3.5" />
            </div>
            <span className="text-xs font-bold text-slate-200">FinEase</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchData}
              className="flex size-9 items-center justify-center text-slate-400 hover:text-white"
              title="Refresh"
              aria-label="Refresh"
            >
              <RefreshCw
                className={`size-4 ${loading ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </div>

        {/* Body Content */}
        <div className="my-3 space-y-3 relative z-10">
          {/* Net worth Pillar */}
          <div>
            <span className="text-xs font-semibold text-slate-400 block leading-none mb-1">
              Net worth
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight tabular-nums leading-none">
              {data?.netWorthFormatted ?? (loading ? "₹..." : "—")}
            </h2>
          </div>

          {/* Secondary Stats Row */}
          {size !== "small" && (
            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-white/5">
              <div className="bg-white/5 rounded-xl p-2.5 border border-white/5">
                <div className="flex items-center gap-1 text-slate-400 mb-0.5">
                  <Wallet className="size-3 text-emerald-400" />
                  <span className="text-xs font-bold">Cash & bank</span>
                </div>
                <p className="text-xs font-bold text-emerald-400 tabular-nums">
                  {data?.liquidReservesFormatted ?? (loading ? "₹..." : "—")}
                </p>
              </div>

              <div className="bg-white/5 rounded-xl p-2.5 border border-white/5">
                <div className="flex items-center gap-1 text-slate-400 mb-0.5">
                  <ShieldAlert
                    className={`size-3 ${
                      nextExpiry && nextExpiry.daysLeft < 7
                        ? "text-rose-400"
                        : "text-amber-400"
                    }`}
                  />
                  <span className="text-xs font-bold truncate">
                    Next renewal
                  </span>
                </div>
                <p className="text-xs font-bold text-white truncate">
                  {nextExpiry
                    ? `${nextExpiry.name}, ${nextExpiry.daysLeft} days`
                    : data
                      ? "Nothing soon"
                      : "—"}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="pt-2 border-t border-white/5 flex items-center justify-between text-slate-400 relative z-10 text-xs font-bold">
          <span className="text-slate-500">
            {failed
              ? "Not updated"
              : lastRefreshed.toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
          </span>

          <div className="flex items-center gap-2">
            <Link
              href="/dashboard?action=wealth-pulse"
              className="flex items-center gap-1 px-2.5 py-2 rounded-lg bg-primary/20 text-primary-light hover:bg-primary/30 transition-colors text-xs font-bold"
            >
              <Plus className="size-3" />
              Update
            </Link>
            <Link
              href="/dashboard"
              className="flex items-center gap-1 px-2 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 transition-colors text-xs"
            >
              <ExternalLink className="size-3" />
              Open
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function StandaloneWidgetPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
          <div className="w-full max-w-sm h-48 rounded-3xl bg-slate-900 border border-white/10 animate-pulse" />
        </div>
      }
    >
      <WidgetContent />
    </Suspense>
  );
}
