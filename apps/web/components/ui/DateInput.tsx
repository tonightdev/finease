"use client";

import * as React from "react";
import { Calendar } from "lucide-react";
import { cn } from "@/lib/utils";

interface DateInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const DateInput = React.forwardRef<HTMLInputElement, DateInputProps>(
  ({ className, label, error, ...props }, ref) => {
    return (
      <div className="space-y-1 w-full">
        {label && (
          <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
            {label}
          </label>
        )}
        <div className="relative group">
          <input
            ref={ref}
            type="date"
            className={cn(
              "h-11 w-full appearance-none rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-900 transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-slate-950 dark:text-white pl-10",
              error && "border-rose-500 focus:ring-rose-500",
              className,
            )}
            {...props}
          />
          <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-primary transition-colors pointer-events-none" />
        </div>
        {error && (
          <p className="text-xs font-bold text-rose-500 ml-1">{error}</p>
        )}
      </div>
    );
  },
);

DateInput.displayName = "DateInput";
