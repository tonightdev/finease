import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { TONES, type Tone } from "@/components/ui/Badge";
import { cn } from "@/lib/utils";

/** The answer of a widget in one line, before any details. */
export function Headline({
  icon: Icon,
  tone,
  title,
  children,
  value,
}: {
  icon: LucideIcon;
  tone: Tone;
  title: ReactNode;
  children?: ReactNode;
  value?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-xl",
          TONES[tone],
        )}
      >
        <Icon className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-lg leading-tight font-bold tracking-tight text-slate-900 sm:text-xl dark:text-white">
          {title}
        </p>
        {children && (
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            {children}
          </p>
        )}
      </div>
      {value && (
        <p className="shrink-0 text-xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
          {value}
        </p>
      )}
    </div>
  );
}
