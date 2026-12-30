"use client";

import { useVisibleArea } from "@/lib/useVisibleArea";
import * as React from "react";
import { useRouter } from "next/navigation";
import { useSelector, useDispatch, useStore } from "react-redux";
import { AnimatePresence, motion } from "framer-motion";
import { useTheme } from "next-themes";
import {
  BarChart3,
  Bell,
  CalendarDays,
  Repeat,
  ChartPie,
  Download,
  Eye,
  Flag,
  FlaskConical,
  Home,
  Landmark,
  Moon,
  CalendarHeart,
  HandCoins,
  PartyPopper,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Smartphone,
  Sparkles,
  Sun,
  Tags,
  Target,
  TrendingUp,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { RootState, AppDispatch } from "@/store";
import {
  openModal,
  setCommandPalette,
  toggleGhostMode,
} from "@/store/slices/uiSlice";
import { refreshData } from "@/lib/refresh";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/auth/AuthProvider";

interface Command {
  name: string;
  hint: string;
  group: "Do" | "Go to" | "App";
  icon: LucideIcon;
  run: () => void;
}

export function CommandPalette() {
  const dispatch = useDispatch<AppDispatch>();
  const store = useStore<RootState>();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const user = useSelector((state: RootState) => state.user.profile);
  const ghostMode = useSelector((state: RootState) => state.ui.ghostMode);
  const isOpen = useSelector(
    (state: RootState) => state.ui.commandPalette.isOpen,
  );
  const { user: auth } = useAuth();
  const [query, setQuery] = React.useState("");
  const [selected, setSelected] = React.useState(0);
  const isAdmin = auth?.role === "admin";

  const close = React.useCallback(() => {
    dispatch(setCommandPalette(false));
    setQuery("");
  }, [dispatch]);

  const commands = React.useMemo((): Command[] => {
    const go = (
      name: string,
      hint: string,
      icon: LucideIcon,
      href: string,
    ): Command => ({
      name,
      hint,
      group: "Go to",
      icon,
      run: () => router.push(href),
    });
    const dark = resolvedTheme === "dark";
    const app: Command[] = [
      {
        name: dark ? "Light mode" : "Dark mode",
        hint: "Change how the app looks",
        group: "App",
        icon: dark ? Sun : Moon,
        run: () => setTheme(dark ? "light" : "dark"),
      },
      {
        name: ghostMode ? "Show amounts" : "Hide amounts",
        hint: "For when someone is looking",
        group: "App",
        icon: Eye,
        run: () => dispatch(toggleGhostMode()),
      },
      {
        name: "Refresh",
        hint: "Load the latest figures",
        group: "App",
        icon: RefreshCw,
        run: () => void refreshData(dispatch, store.getState),
      },
    ];
    if (isAdmin) {
      return [
        go("Admin dashboard", "Overview of the app", Home, "/admin/dashboard"),
        go("Users", "Everyone with an account", Users, "/admin/users"),
        go("Reports", "Sent by users", BarChart3, "/admin/reports"),
        go("Settings", "Your profile and security", Settings, "/settings"),
        ...app,
      ];
    }
    const open = (
      name: string,
      hint: string,
      icon: LucideIcon,
      modal: Parameters<typeof openModal>[0],
    ): Command => ({
      name,
      hint,
      group: "Do",
      icon,
      run: () => dispatch(openModal(modal)),
    });
    const setting = (tab: string) => `/settings?tab=${tab}`;
    return [
      open(
        "Monthly update",
        "Update your bank and cash balances",
        Sparkles,
        "isWealthPulseOpen",
      ),
      open(
        "Monthly recap",
        "Your month on one card",
        PartyPopper,
        "isRecapOpen",
      ),
      open(
        "Year in review",
        "Your year in a few cards",
        CalendarHeart,
        "isYearReviewOpen",
      ),
      open("Add account", "Bank, cash or card", Plus, "isAccountModalOpen"),
      open("Add goal", "Something to save for", Flag, "isGoalModalOpen"),
      open(
        "Add expiry",
        "A policy or document to renew",
        Bell,
        "isExpiryModalOpen",
      ),
      go("Dashboard", "Your net worth today", Home, "/dashboard"),
      go(
        "Portfolio",
        "Investments, property and loans",
        ChartPie,
        "/portfolio",
      ),
      go("Strategies", "Your monthly money plan", Target, "/strategies"),
      go("Expiries", "What needs renewing", Bell, "/plans?tab=Expiries"),
      go(
        "Monthly bills",
        "What is due this month",
        Repeat,
        "/plans?tab=Monthly",
      ),
      go(
        "Yearly bills",
        "What to set aside each month",
        CalendarDays,
        "/plans?tab=Yearly",
      ),
      go(
        "Lent and borrowed",
        "Money between you and others",
        HandCoins,
        "/plans?tab=Lent",
      ),
      go("Goals", "What you are saving for", Flag, "/plans?tab=Goals"),
      go(
        "Simulations",
        "Try out a big expense",
        FlaskConical,
        "/plans?tab=Simulations",
      ),
      go(
        "Wealth analytics",
        "What you own and owe",
        BarChart3,
        "/reports?tab=analytics",
      ),
      go(
        "History",
        "How your net worth is moving",
        TrendingUp,
        "/reports?tab=trajectory",
      ),
      go("Accounts", "Bank, cash and cards", Landmark, setting("accounts")),
      go(
        "Categories",
        "Income and spending groups",
        Tags,
        setting("categories"),
      ),
      go("Passwords", "Your saved logins", Shield, setting("vault")),
      go("Profile", "Your name and email", User, setting("profile")),
      go(
        "Preferences",
        "Theme and notifications",
        Settings,
        setting("preferences"),
      ),
      go("Security", "App lock and devices", Shield, setting("security")),
      go(
        "Switch account",
        "Other logins on this device",
        Users,
        setting("identities"),
      ),
      go("Export data", "Download your records", Download, setting("data")),
      go("Widgets", "For your home screen", Smartphone, setting("mobile")),
      ...app,
    ];
  }, [dispatch, router, resolvedTheme, setTheme, store, ghostMode, isAdmin]);

  const results = React.useMemo(() => {
    const wanted = query.trim().toLowerCase();
    if (!wanted) return commands;
    const inName = commands.filter((c) =>
      c.name.toLowerCase().includes(wanted),
    );
    const inHint = commands.filter(
      (c) => !inName.includes(c) && c.hint.toLowerCase().includes(wanted),
    );
    return [...inName, ...inHint];
  }, [commands, query]);

  const run = React.useCallback(
    (command: Command) => {
      close();
      // Let the search box close first, so a form can take the focus.
      setTimeout(command.run, 50);
    },
    [close],
  );

  React.useEffect(() => {
    setSelected(0);
  }, [query, isOpen]);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        dispatch(setCommandPalette(true));
        return;
      }
      if (!isOpen) return;
      if (e.key === "Escape") close();
      if (results.length === 0) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const step = e.key === "ArrowDown" ? 1 : -1;
        setSelected((now) => (now + step + results.length) % results.length);
      }
      const chosen = results[selected];
      if (e.key === "Enter" && chosen) {
        e.preventDefault();
        run(chosen);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [dispatch, isOpen, results, selected, run, close]);

  const layerRef = React.useRef<HTMLDivElement>(null);
  useVisibleArea(layerRef, isOpen);

  const listRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    listRef.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  React.useEffect(() => {
    if (!isOpen) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, [isOpen]);

  if (!user) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={close}
          ref={layerRef}
          className="popup-layer z-[100] bg-slate-950/60"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Search"
            initial={{ scale: 0.96 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0.96 }}
            transition={{ duration: 0.15 }}
            onClick={(e) => e.stopPropagation()}
            className="popup h-[560px] max-w-xl"
          >
            <div className="flex shrink-0 items-center gap-3 border-b border-slate-100 pr-2 pl-4 dark:border-white/10">
              <Search className="size-5 shrink-0 text-slate-400" />
              <input
                autoFocus
                type="text"
                aria-label="Search pages and actions"
                placeholder="Search pages and actions"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="h-14 min-w-0 flex-1 bg-transparent text-base text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
              />
              <button
                type="button"
                onClick={close}
                className="h-9 shrink-0 cursor-pointer rounded-lg px-2.5 text-[13px] font-semibold text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/5"
              >
                Close
              </button>
            </div>

            <div
              ref={listRef}
              role="listbox"
              aria-label="Results"
              className="popup-body p-2"
            >
              {results.length === 0 && (
                <p className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  Nothing found for “{query.trim()}”
                </p>
              )}
              {results.map((command, index) => {
                const Icon = command.icon;
                return (
                  <React.Fragment key={command.name}>
                    {!query.trim() &&
                      command.group !== results[index - 1]?.group && (
                        <p className="px-3 pt-3 pb-1 text-xs font-semibold text-slate-500 first:pt-1 dark:text-slate-400">
                          {command.group === "Do"
                            ? "Quick actions"
                            : command.group}
                        </p>
                      )}
                    <button
                      type="button"
                      role="option"
                      aria-selected={index === selected}
                      onClick={() => run(command)}
                      onMouseMove={() => setSelected(index)}
                      className={cn(
                        "flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-left",
                        index === selected && "bg-slate-100 dark:bg-white/10",
                      )}
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary dark:text-blue-400">
                        <Icon className="size-[18px]" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {command.name}
                        </span>
                        <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                          {command.hint}
                        </span>
                      </span>
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
