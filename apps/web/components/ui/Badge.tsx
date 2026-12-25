import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type Tone =
  | "blue"
  | "green"
  | "amber"
  | "orange"
  | "rose"
  | "violet"
  | "pink"
  | "slate";

/** A soft background with text dark enough to read on it. */
export const TONES: Record<Tone, string> = {
  blue: "bg-primary/10 text-primary dark:text-blue-400",
  green: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400",
  amber: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  orange: "bg-orange-500/12 text-orange-700 dark:text-orange-400",
  rose: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
  violet: "bg-violet-500/12 text-violet-700 dark:text-violet-400",
  pink: "bg-pink-500/12 text-pink-700 dark:text-pink-400",
  slate: "bg-slate-500/10 text-slate-600 dark:text-slate-300",
};

/** A short status. It never breaks onto a second line. */
export function Badge({
  tone = "slate",
  icon: Icon,
  className,
  children,
}: {
  tone?: Tone;
  icon?: LucideIcon;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex w-fit max-w-full shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] leading-4 font-semibold whitespace-nowrap",
        TONES[tone],
        className,
      )}
    >
      {Icon && <Icon aria-hidden className="size-3 shrink-0" />}
      <span className="truncate">{children}</span>
    </span>
  );
}
