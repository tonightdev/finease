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
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());

  const fetchData = async () => {
    try {
      const token =
        typeof window !== "undefined"
          ? localStorage.getItem("finease_token")
          : null;
      const url = token
        ? `/api/shortcuts?token=${encodeURIComponent(token)}`
        : `/api/shortcuts`;
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        setData(json);
        setLastRefreshed(new Date());
      }
    } catch (e) {
      console.warn("Failed to fetch widget stats:", e);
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
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-200">
              FinEase
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 text-[8px] font-black text-emerald-400 uppercase tracking-widest bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
              <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
              LIVE
            </span>
            <button
              onClick={fetchData}
              className="text-slate-400 hover:text-white transition-colors"
              title="Refresh"
            >
              <RefreshCw
                className={`size-3 ${loading ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </div>

        {/* Body Content */}
        <div className="my-3 space-y-3 relative z-10">
          {/* Net Worth Pillar */}
          <div>
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block leading-none mb-1">
              Net Worth
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight tabular-nums leading-none">
              {loading && !data ? "₹..." : data?.netWorthFormatted || "₹0"}
            </h2>
          </div>

          {/* Secondary Stats Row */}
          {size !== "small" && (
            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-white/5">
              <div className="bg-white/5 rounded-xl p-2.5 border border-white/5">
                <div className="flex items-center gap-1 text-slate-400 mb-0.5">
                  <Wallet className="size-3 text-emerald-400" />
                  <span className="text-[8px] font-black uppercase tracking-wider">
                    Liquid
                  </span>
                </div>
                <p className="text-xs font-black text-emerald-400 tabular-nums">
                  {loading && !data
                    ? "₹..."
                    : data?.liquidReservesFormatted || "₹0"}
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
                  <span className="text-[8px] font-black uppercase tracking-wider truncate">
                    Next Expiry
                  </span>
                </div>
                <p className="text-xs font-black text-white truncate">
                  {nextExpiry
                    ? `${nextExpiry.name} (${nextExpiry.daysLeft}d)`
                    : "All Clear"}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="pt-2 border-t border-white/5 flex items-center justify-between text-slate-400 relative z-10 text-[9px] font-bold">
          <span className="text-slate-500 uppercase tracking-wider">
            {lastRefreshed.toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>

          <div className="flex items-center gap-2">
            <Link
              href="/dashboard?action=wealth-pulse"
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/20 text-primary-light hover:bg-primary/30 transition-colors uppercase tracking-wider text-[8px] font-black"
            >
              <Plus className="size-3" />
              Pulse
            </Link>
            <Link
              href="/dashboard"
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 transition-colors uppercase tracking-wider text-[8px]"
            >
              <ExternalLink className="size-3" />
              App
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
