"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useAuth } from "@/components/auth/AuthProvider";
import { cn } from "@/lib/utils";
import { HEADER_ICON } from "@/components/navigation/headerIcon";

interface ThemeToggleProps {
  className?: string;
}

export function ThemeToggle({ className = "" }: ThemeToggleProps = {}) {
  const { setTheme, resolvedTheme } = useTheme();
  const { user, updateProfile } = useAuth();

  const toggleTheme = () => {
    const newTheme = resolvedTheme === "dark" ? "light" : "dark";
    setTheme(newTheme);
    if (user) {
      updateProfile({
        preferences: {
          ...user.preferences,
          theme: newTheme,
        },
      }).catch(() => {});
    }
  };

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={cn(HEADER_ICON, className)}
      title="Light or dark mode"
      aria-label="Switch between light and dark mode"
    >
      <Sun className="size-[18px] dark:hidden" />
      <Moon className="hidden size-[18px] dark:block" />
    </button>
  );
}
