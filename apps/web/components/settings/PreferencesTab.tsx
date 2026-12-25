import React from "react";
import { Settings as SettingsIcon, Sun, Moon } from "lucide-react";
import { useTheme } from "next-themes";
import { useAuth } from "@/components/auth/AuthProvider";
import { SettingsCard } from "./SettingsCard";
import { SettingsOptionCard } from "./SettingsOptionCard";

export function PreferencesTab() {
  const { resolvedTheme, setTheme } = useTheme();
  const { user, updateProfile } = useAuth();

  const handleSelectTheme = (mode: "light" | "dark") => {
    setTheme(mode);
    if (user) {
      // The theme already changed here; saving it for other devices can fail.
      updateProfile({
        preferences: {
          ...user.preferences,
          theme: mode,
        },
      }).catch(() => {});
    }
  };

  return (
    <SettingsCard
      icon={SettingsIcon}
      title="Preferences"
      subtitle="How the app looks"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
          <SettingsOptionCard
            icon={Sun}
            title="Light mode"
            subtitle="Bright background"
            selected={resolvedTheme === "light"}
            onClick={() => handleSelectTheme("light")}
          />
          <SettingsOptionCard
            icon={Moon}
            title="Dark mode"
            subtitle="Easier at night"
            selected={resolvedTheme === "dark"}
            onClick={() => handleSelectTheme("dark")}
          />
        </div>
        <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3.5 dark:bg-white/5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-base font-bold text-primary dark:text-blue-400">
            ₹
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Indian Rupee
            </p>
            <p className="text-[13px] text-slate-500 dark:text-slate-400">
              All amounts are in INR
            </p>
          </div>
        </div>
      </div>
    </SettingsCard>
  );
}
