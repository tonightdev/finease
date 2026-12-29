"use client";

import { type ReactNode, useId, useState } from "react";
import Link from "next/link";
import { ChevronRight, Info } from "lucide-react";
import { cn } from "@/lib/utils";

interface PanelProps {
  title: string;
  subtitle?: ReactNode;
  /** How the widget works, shown when the small "i" is tapped. */
  info?: string;
  /** A small control right after the title. */
  beside?: ReactNode;
  action?: ReactNode;
  /** Controls that get their own line on phones. */
  wideAction?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function Panel({
  title,
  subtitle,
  info,
  beside,
  action,
  wideAction,
  children,
  className,
}: PanelProps) {
  const [showInfo, setShowInfo] = useState(false);
  const infoId = useId();
  return (
    <section
      className={cn(
        "flex min-w-0 flex-col rounded-2xl border border-slate-200/70 bg-white p-4 shadow-sm sm:p-5 dark:border-white/10 dark:bg-slate-900",
        className,
      )}
    >
      <div
        className={cn(
          "mb-3 flex items-start justify-between gap-1",
          wideAction && "flex-col gap-3 sm:flex-row",
        )}
      >
        <div className="min-w-0">
          <div className="flex items-center">
            <h2 className="text-base font-bold tracking-tight text-slate-900 max-[359px]:text-[15px] dark:text-white">
              {title}
            </h2>
            {info && (
              <button
                type="button"
                onClick={() => setShowInfo(!showInfo)}
                aria-expanded={showInfo}
                aria-controls={infoId}
                aria-label={`How "${title}" works`}
                className="-my-2 flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:text-primary"
              >
                <Info aria-hidden className="size-4" />
              </button>
            )}
            {beside}
          </div>
          {subtitle && (
            <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">
              {subtitle}
            </p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
        {wideAction && (
          <div className="w-full shrink-0 sm:w-auto">{wideAction}</div>
        )}
      </div>
      {info && showInfo && (
        <p
          id={infoId}
          className="mb-3 rounded-xl bg-primary/5 px-3 py-2 text-xs leading-relaxed text-slate-600 dark:bg-primary/15 dark:text-slate-300"
        >
          {info}
        </p>
      )}
      {children}
    </section>
  );
}

/** A link that looks like a small button, for empty widgets. */
export const buttonLink =
  "inline-flex h-9 items-center rounded-xl bg-primary px-4 text-[13px] font-semibold whitespace-nowrap text-white";

const panelAction =
  "-my-2 -mr-2 inline-flex min-h-10 cursor-pointer items-center gap-0.5 rounded-lg px-2 text-[13px] font-semibold whitespace-nowrap text-primary hover:bg-primary/5 dark:text-blue-400";

export function PanelButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" onClick={onClick} className={panelAction}>
      {children}
      <ChevronRight className="size-3.5" />
    </button>
  );
}

export function PanelLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={panelAction}>
      {children}
      <ChevronRight className="size-3.5" />
    </Link>
  );
}

/** Says what is missing and what to do about it. */
export function EmptyNote({
  children,
  action,
}: {
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl bg-slate-50 px-4 py-6 text-center dark:bg-white/5">
      <p className="max-w-sm text-sm text-slate-500 dark:text-slate-400">
        {children}
      </p>
      {action}
    </div>
  );
}
