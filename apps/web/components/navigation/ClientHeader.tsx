"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/components/navigation/ThemeToggle";
import { RefreshButton } from "@/components/navigation/RefreshButton";
import { UserMenu } from "@/components/auth/UserMenu";
import { TopNav } from "@/components/navigation/TopNav";
import { useAuth } from "@/components/auth/AuthProvider";
import { Wallet, Search, Zap } from "lucide-react";
import { useDispatch } from "react-redux";
import { AppDispatch } from "@/store";
import { setCommandPalette, openModal } from "@/store/slices/uiSlice";
import { GhostModeToggle } from "@/components/navigation/GhostModeToggle";
import { useLongPress } from "@/lib/useLongPress";
import { HEADER_ICON } from "@/components/navigation/headerIcon";

export function ClientHeader() {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const dispatch = useDispatch<AppDispatch>();

  const targetHomeUrl = user
    ? user.role === "admin"
      ? "/admin/dashboard"
      : "/dashboard"
    : "/";

  const logoLongPress = useLongPress(() => {
    if (user) {
      dispatch(openModal("isQuickShortcutsOpen"));
    }
  });

  // The widget is shown inside other apps, without our menus.
  if (pathname === "/widget") return null;

  return (
    <header className="sticky top-0 w-full z-50 border-b border-slate-200/70 dark:border-white/5 bg-white/85 dark:bg-[#020408]/85 backdrop-blur-xl pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link
            href={targetHomeUrl}
            {...logoLongPress}
            aria-label="FinEase home"
            className="flex items-center gap-2 group transition-all active:scale-95 cursor-pointer select-none"
          >
            <div className="flex size-8 items-center justify-center rounded-xl bg-primary text-white shadow-lg shadow-primary/20 group-hover:rotate-6 transition-transform">
              <Wallet className="w-5 h-5" />
            </div>
            <span className="text-xl font-extrabold tracking-tighter text-slate-900 max-[359px]:hidden dark:text-white">
              Fin<span className="text-primary">Ease</span>
            </span>
          </Link>
        </div>

        {user && <TopNav />}

        <div className="flex items-center gap-1 sm:gap-1.5">
          {user && (
            <>
              <button
                type="button"
                onClick={() => dispatch(setCommandPalette(true))}
                className={`${HEADER_ICON} sm:hidden lg:flex xl:hidden`}
                aria-label="Search"
              >
                <Search className="size-[18px]" />
              </button>
              <button
                type="button"
                onClick={() => dispatch(setCommandPalette(true))}
                className="group mr-1 hidden h-9 w-48 cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-100/80 px-3 text-[13px] text-slate-500 transition-colors hover:border-primary/40 sm:flex lg:hidden xl:flex dark:border-white/10 dark:bg-white/5 dark:text-slate-400"
                aria-label="Search"
              >
                <Search className="size-4 shrink-0 group-hover:text-primary" />
                <span className="flex-1 truncate text-left">Search</span>
                <kbd className="shrink-0 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[11px] font-medium dark:border-white/10 dark:bg-slate-800">
                  ⌘K
                </kbd>
              </button>
              {/* On phones it is in the account menu and behind a long press. */}
              <button
                type="button"
                onClick={() => dispatch(openModal("isQuickShortcutsOpen"))}
                className={`${HEADER_ICON} hidden sm:flex`}
                title="Quick actions"
                aria-label="Quick actions"
              >
                <Zap className="size-[18px]" />
              </button>
              <GhostModeToggle />
              <RefreshButton />
            </>
          )}
          <ThemeToggle />

          {!loading && !user && (
            <div className="flex items-center gap-4">
              <Link
                href="/login"
                className="text-xs font-semibold text-slate-500 hover:text-primary transition-colors"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="px-5 py-2.5 bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold rounded-xl hover:scale-105 transition-all active:scale-95 shadow-xl shadow-slate-200 dark:shadow-none"
              >
                Get Started
              </Link>
            </div>
          )}

          {user && <UserMenu />}
        </div>
      </div>
    </header>
  );
}
