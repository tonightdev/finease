"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import { useAuth } from "@/components/auth/AuthProvider";

export function TopNav() {
  const pathname = usePathname();
  const { user } = useAuth();

  const isAdmin = user?.role === "admin";

  const userLinks = [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/portfolio", label: "Portfolio" },
    { href: "/strategies", label: "Strategies" },
    { href: "/plans", label: "Plans" },
    { href: "/reports", label: "Reports" },
  ];

  const adminLinks = [
    { href: "/admin/dashboard", label: "Admin" },
    { href: "/admin/users", label: "Users" },
    { href: "/admin/purge", label: "Deleted" },
    { href: "/admin/reports", label: "Usage" },
  ];

  const navLinks = isAdmin ? adminLinks : userLinks;

  return (
    <nav className="hidden lg:flex items-center gap-1">
      {navLinks.map((link) => {
        const isActive = pathname?.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={clsx(
              "rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
              isActive
                ? "bg-primary/10 text-primary dark:text-blue-400"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white",
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
