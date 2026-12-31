"use client";

import type { ReactNode } from "react";
import { Wallet } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { ListGrid } from "@/components/ui/ListCard";
import { cn } from "@/lib/utils";

/**
 * The bills one account pays: a bar with the account, and its bills below.
 * Used by the monthly and the yearly list, so both look the same. The bar is
 * always one line: on phones the amounts are shorter and long names are cut.
 */
export function BillList({
  name,
  count,
  badge,
  figure,
  shortFigure,
  note,
  aside,
  columns,
  children,
}: {
  name: string;
  count: number;
  /** A status that matters more than the figure, which phones then leave out. */
  badge?: ReactNode;
  /** The most important amount of the account. */
  figure?: string;
  /** The same for phones. */
  shortFigure?: ReactNode;
  /** More about the amount, where there is room for it. */
  note?: string;
  /** At the end of the line. */
  aside?: ReactNode;
  /** Phones show these small columns instead of the figure and the end. */
  columns?: { label: string; value: string; className?: string }[];
  children: ReactNode;
}) {
  return (
    <section className="space-y-2">
      <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200/70 bg-slate-50/80 pr-1.5 pl-2.5 whitespace-nowrap dark:border-white/5 dark:bg-slate-800/40">
        <span
          aria-hidden
          className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary max-[359px]:hidden"
        >
          <Wallet className="size-3.5" />
        </span>
        <h2
          title={name}
          className="min-w-0 truncate text-sm font-semibold text-slate-900 dark:text-white"
        >
          {name}
        </h2>
        <Badge className="hidden sm:inline-flex">{count}</Badge>
        {badge}
        {figure && (
          <span
            className={cn(
              "shrink-0 rounded-md bg-primary/10 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-primary dark:text-blue-400",
              (badge || columns) && "hidden sm:inline",
            )}
          >
            <span className="hidden sm:inline">{figure}</span>
            <span className="sm:hidden">{shortFigure ?? figure}</span>
          </span>
        )}
        {note && (
          <span className="hidden min-w-0 truncate text-xs text-slate-500 xl:inline dark:text-slate-400">
            {note}
          </span>
        )}
        {aside && (
          <div
            className={cn(
              "ml-auto flex shrink-0 items-center text-xs tabular-nums text-slate-500 dark:text-slate-400",
              columns && "hidden sm:flex",
            )}
          >
            {aside}
          </div>
        )}
        {columns && (
          <dl className="ml-auto flex shrink-0 gap-1.5 text-center tabular-nums sm:hidden">
            {columns.map(({ label, value, className }) => (
              <div key={label} className="min-w-11">
                <dt className="text-[11px] leading-3.5 text-slate-500 dark:text-slate-400">
                  {label}
                </dt>
                <dd
                  className={cn(
                    "text-xs leading-4 font-bold text-slate-900 dark:text-white",
                    className,
                  )}
                >
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      <ListGrid layout="cards">{children}</ListGrid>
    </section>
  );
}
