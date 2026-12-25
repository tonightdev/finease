import React from "react";
import { cn } from "@/lib/utils";

export interface SettingsFieldProps {
  label?: React.ReactNode;
  hint?: React.ReactNode;
  error?: string;
  children: React.ReactNode;
  className?: string;
}

export function SettingsField({
  label,
  hint,
  error,
  children,
  className,
}: SettingsFieldProps) {
  return (
    <div className={cn("space-y-1 sm:space-y-1.5", className)}>
      {label && (
        <div className="flex items-center justify-between px-0.5">
          <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
            {label}
          </label>
          {hint && (
            <span className="text-xs font-medium text-slate-400">{hint}</span>
          )}
        </div>
      )}
      {children}
      {error && (
        <p className="text-xs font-bold text-rose-500 px-0.5">{error}</p>
      )}
    </div>
  );
}
