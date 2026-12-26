"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import { useAuth } from "@/components/auth/AuthProvider";
import { haptics } from "@/lib/haptics";
import { useDispatch } from "react-redux";
import { AppDispatch } from "@/store";
import { openModal } from "@/store/slices/uiSlice";
import { useLongPress } from "@/lib/useLongPress";
import {
  Home,
  CalendarClock,
  ChartColumn,
  ChartPie,
  FileText,
  Target,
  Trash2,
  Users,
  type LucideIcon,
} from "lucide-react";

interface NavLinkItem {
  href: string;
  label: string;
  Icon: LucideIcon;
}

function BottomNavItem({
  link,
  isActive,
  onOpenShortcuts,
}: {
  link: NavLinkItem;
  isActive: boolean;
  onOpenShortcuts: () => void;
}) {
  const gesture = useLongPress(() => {
    onOpenShortcuts();
  });

  return (
    <Link
      href={link.href}
      {...gesture}
      onClick={(e) => {
        gesture.onClick(e);
        if (!e.defaultPrevented) {
          haptics.tick();
        }
      }}
      title={link.label}
      aria-current={isActive ? "page" : undefined}
      className={clsx(
        "flex flex-1 flex-col items-center justify-center gap-0.5 min-w-0 min-h-[48px] rounded-xl transition-all active:scale-90 touch-manipulation select-none cursor-pointer",
        isActive
          ? "text-primary dark:text-blue-400"
          : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white",
      )}
    >
      <span className="relative flex h-7 w-13 items-center justify-center">
        <span
          aria-hidden
          className={clsx(
            "absolute inset-0 rounded-full bg-primary/12 transition-[opacity,transform] duration-200 dark:bg-primary/30",
            isActive ? "scale-x-100 opacity-100" : "scale-x-50 opacity-0",
          )}
        />
        <link.Icon
          aria-hidden
          strokeWidth={isActive ? 2.4 : 2}
          className="relative size-5"
        />
      </span>
      <span
        className={clsx(
          "text-xs tracking-tight transition-colors max-[359px]:text-[11px]",
          isActive ? "font-bold" : "font-semibold",
        )}
      >
        {link.label}
      </span>
    </Link>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  const dispatch = useDispatch<AppDispatch>();
  const { user } = useAuth();

  // The widget is shown inside other apps, without our menus.
  if (!user || pathname === "/widget") return null;

  const isAdmin = user.role === "admin";

  const userLinks: NavLinkItem[] = [
    { href: "/dashboard", label: "Home", Icon: Home },
    { href: "/portfolio", label: "Portfolio", Icon: ChartPie },
    { href: "/strategies", label: "Strategies", Icon: Target },
    { href: "/plans", label: "Plans", Icon: CalendarClock },
    { href: "/reports", label: "Reports", Icon: ChartColumn },
  ];

  const adminLinks: NavLinkItem[] = [
    { href: "/admin/dashboard", label: "Admin", Icon: ChartColumn },
    { href: "/admin/users", label: "Users", Icon: Users },
    { href: "/admin/purge", label: "Deleted", Icon: Trash2 },
    { href: "/admin/reports", label: "Usage", Icon: FileText },
  ];

  const links = isAdmin ? adminLinks : userLinks;

  return (
    <nav
      className="lg:hidden fixed bottom-0 left-0 right-0 bg-white/85 dark:bg-[#020408]/85 backdrop-blur-xl border-t border-slate-200/50 dark:border-white/5 px-2 sm:px-4 mb-0 flex justify-around items-center z-50 transition-all duration-300"
      style={{
        paddingBottom: "calc(env(safe-area-inset-bottom) + 0.4rem)",
        paddingTop: "0.45rem",
      }}
    >
      {links.map((link) => {
        const isActive =
          pathname?.startsWith(link.href) ||
          (link.href === "/dashboard" && pathname === "/");
        return (
          <BottomNavItem
            key={link.href}
            link={link}
            isActive={!!isActive}
            onOpenShortcuts={() => dispatch(openModal("isQuickShortcutsOpen"))}
          />
        );
      })}
    </nav>
  );
}
