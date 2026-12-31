"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Pencil, Trash2 } from "lucide-react";
import { ActionMenu, type CardAction } from "@/components/ui/ActionMenu";
import { TONES, type Tone } from "@/components/ui/Badge";
import { Checkbox } from "@/components/ui/Checkbox";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";

/*
 * The one design for every list in the app: slim rows that are only as tall as
 * their text. A list of things is a `ListGrid` of `ListCard`s; lines inside a
 * panel or popup are `ListRow`s in a `RowList`.
 */

const GRIDS = {
  /** One row per line on phones, side by side on larger screens. */
  rows: "grid-cols-1 md:grid-cols-[repeat(auto-fit,minmax(300px,1fr))]",
  /** For short content: two in a line on phones. */
  pair: "grid-cols-2 max-[359px]:grid-cols-1 md:grid-cols-[repeat(auto-fill,minmax(220px,1fr))]",
  /** Cards of one size: one per line on phones, four on large screens. */
  cards: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
  /** For narrow columns: always one per line. */
  single: "grid-cols-1",
};

export type ListLayout = keyof typeof GRIDS;

export function ListGrid({
  layout = "rows",
  className,
  children,
}: {
  layout?: ListLayout;
  className?: string;
  children: ReactNode;
}) {
  return (
    <ul className={cn("grid gap-1.5 sm:gap-2", GRIDS[layout], className)}>
      {children}
    </ul>
  );
}

export function ListSkeleton({
  count = 4,
  layout,
}: {
  count?: number;
  layout?: ListLayout;
}) {
  return (
    <ListGrid layout={layout}>
      {Array.from({ length: count }, (_, i) => (
        <li key={i}>
          <Skeleton className="h-13 w-full rounded-xl" />
        </li>
      ))}
    </ListGrid>
  );
}

interface ListCardProps {
  icon?: LucideIcon;
  /** Shown in the coloured square when there is no icon, such as an initial. */
  letter?: string;
  tone?: Tone;
  /** A colour chosen by the user, used instead of `tone`. */
  color?: string;
  title: string;
  subtitle?: ReactNode;
  value?: ReactNode;
  note?: ReactNode;
  badge?: ReactNode;
  /** Filled part of the bar, from 0 to 100. */
  progress?: number;
  /** One small line below everything: left and right part. */
  footer?: [ReactNode, ReactNode?];
  /** A second such line. */
  details?: [ReactNode, ReactNode?];
  children?: ReactNode;
  /** A box to tick next to the menu. Without `onChange` it only shows. */
  check?: {
    label: string;
    checked: boolean;
    busy?: boolean;
    onChange?: () => void;
  };
  /** What can be done with it, besides editing and deleting. */
  actions?: CardAction[];
  highlight?: "blue" | "rose";
  href?: string;
  /** Called when the row itself is tapped. Editing when not given. */
  onOpen?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  deleteLabel?: string;
}

export function ListCard({
  icon: Icon,
  letter,
  tone = "blue",
  color: chosen,
  title,
  subtitle,
  value,
  note,
  badge,
  progress,
  footer,
  details,
  children,
  check,
  actions = [],
  highlight,
  href,
  onOpen,
  onEdit,
  onDelete,
  deleteLabel = "Delete",
}: ListCardProps) {
  const open = onOpen ?? onEdit;
  // Old entries can hold a style name instead of a colour.
  const color = chosen?.startsWith("#") ? chosen : undefined;
  // Covers the whole row, below the buttons.
  const cover =
    "block w-full text-left after:absolute after:inset-0 after:rounded-xl after:content-['']";
  const quick = actions.filter((a) => a.quick);
  const menu: CardAction[] = onEdit
    ? [{ label: "Edit", icon: Pencil, onClick: onEdit }]
    : [];
  menu.push(...actions.filter((a) => !a.quick));
  if (onDelete) {
    menu.push({
      label: deleteLabel,
      icon: Trash2,
      danger: true,
      onClick: onDelete,
    });
  }
  const hasButtons = !!check || quick.length > 0 || menu.length > 0;

  return (
    <li
      className={cn(
        "@container relative flex min-w-0 flex-col justify-center rounded-xl border bg-white py-1.5 pl-2.5 shadow-xs transition-colors dark:bg-slate-900",
        hasButtons ? "pr-1" : "pr-2.5",
        highlight === "rose"
          ? "border-rose-300 dark:border-rose-500/40"
          : highlight === "blue"
            ? "border-primary/50"
            : "border-slate-200/70 dark:border-white/10",
        (open || href) && "hover:border-primary/40",
      )}
    >
      <div className="flex min-h-9 items-center gap-2.5">
        <span
          aria-hidden
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-lg text-[13px] font-bold uppercase",
            !color && TONES[tone],
          )}
          style={color ? { backgroundColor: `${color}22`, color } : undefined}
        >
          {Icon ? <Icon className="size-4" /> : letter}
        </span>

        {/* The figure moves below the name when the row is narrow. */}
        <div className="flex min-w-0 flex-1 flex-col @[15rem]:flex-row @[15rem]:items-center @[15rem]:gap-2.5">
          <div className="min-w-0 flex-1">
            <h3 className="text-sm leading-snug font-semibold [overflow-wrap:anywhere] text-slate-900 dark:text-white">
              {href ? (
                <Link href={href} className={cover}>
                  <span className="line-clamp-2">{title}</span>
                </Link>
              ) : open ? (
                <button type="button" onClick={open} className={cover}>
                  <span className="line-clamp-2">{title}</span>
                </button>
              ) : (
                <span className="line-clamp-2">{title}</span>
              )}
            </h3>
            {(subtitle || badge) && (
              <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                {subtitle && (
                  <span className="max-w-full truncate max-[374px]:line-clamp-2 max-[374px]:whitespace-normal">
                    {subtitle}
                  </span>
                )}
                {badge}
              </div>
            )}
          </div>
          {(value !== undefined || note) && (
            <div className="shrink-0 @[15rem]:text-right">
              {value !== undefined && (
                <p className="text-sm font-bold whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
                  {value}
                </p>
              )}
              {note && (
                <p className="text-xs whitespace-nowrap text-slate-500 dark:text-slate-400">
                  {note}
                </p>
              )}
            </div>
          )}
        </div>

        {hasButtons && (
          <div className="relative z-10 -ml-1 flex shrink-0 items-center">
            {check && <CheckBox title={title} {...check} />}
            {quick.map((action) => (
              <QuickButton key={action.label} title={title} action={action} />
            ))}
            {menu.length > 0 && (
              <ActionMenu label={`Actions for ${title}`} actions={menu} />
            )}
          </div>
        )}
      </div>

      {progress !== undefined && (
        <div
          className={cn(
            "mt-1 h-1 overflow-hidden rounded-full bg-[var(--chart-grid)]",
            hasButtons && "mr-1.5",
          )}
        >
          <div
            className="h-full rounded-full bg-[var(--chart-1)]"
            style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
          />
        </div>
      )}
      {[footer, details].map(
        (line, index) =>
          line && (
            <div
              key={index}
              className={cn(
                "flex items-center justify-between gap-2 text-xs whitespace-nowrap text-slate-500 dark:text-slate-400",
                index === 0 ? "mt-1" : "mt-0.5",
                hasButtons && "mr-1.5",
              )}
            >
              <span className="min-w-0 truncate">{line[0]}</span>
              {line[1] && <span className="shrink-0">{line[1]}</span>}
            </div>
          ),
      )}
      {children && (
        <div className={cn("relative z-10 mt-1.5", hasButtons && "mr-1.5")}>
          {children}
        </div>
      )}
    </li>
  );
}

/** The box itself is small, so the space around it can be tapped too. */
function CheckBox({
  title,
  label,
  checked,
  busy,
  onChange,
}: { title: string } & NonNullable<ListCardProps["check"]>) {
  return (
    <span
      title={label}
      className="flex size-9 items-center justify-center [&>label]:after:absolute [&>label]:after:-inset-2"
    >
      <Checkbox
        checked={checked}
        disabled={busy || !onChange}
        onChange={onChange}
        aria-label={`${label}: ${title}`}
        className="border-slate-400 peer-checked:border-emerald-600 peer-checked:bg-emerald-600 dark:border-slate-500"
      />
    </span>
  );
}

/** The action used most, one tap away. */
function QuickButton({ title, action }: { title: string; action: CardAction }) {
  const { label, icon: Icon, danger, busy, onClick } = action;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-label={`${label}: ${title}`}
      title={label}
      className={cn(
        "flex size-9 cursor-pointer items-center justify-center rounded-lg transition-colors disabled:opacity-50",
        danger
          ? "text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
          : "text-primary hover:bg-primary/10 dark:text-blue-400",
      )}
    >
      <Icon
        aria-hidden
        className={cn("size-[18px]", busy && "animate-pulse")}
      />
    </button>
  );
}

export function RowList({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <ul
      className={cn(
        "flex flex-1 flex-col divide-y divide-slate-100 dark:divide-white/5",
        className,
      )}
    >
      {children}
    </ul>
  );
}

interface ListRowProps {
  icon?: LucideIcon;
  tone?: Tone;
  title: string;
  subtitle?: ReactNode;
  value?: ReactNode;
  note?: ReactNode;
  href?: string;
  onOpen?: () => void;
}

export function ListRow({
  icon: Icon,
  tone = "blue",
  title,
  subtitle,
  value,
  note,
  href,
  onOpen,
}: ListRowProps) {
  const body = (
    <>
      {Icon && (
        <span
          aria-hidden
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-lg",
            TONES[tone],
          )}
        >
          <Icon className="size-4" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-sm leading-snug font-semibold text-slate-900 dark:text-white">
          {title}
        </span>
        {subtitle && (
          <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
            {subtitle}
          </span>
        )}
      </span>
      {(value !== undefined || note) && (
        <span className="shrink-0 text-right">
          <span className="block text-sm font-bold whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
            {value}
          </span>
          {note && (
            <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
              {note}
            </span>
          )}
        </span>
      )}
    </>
  );
  const style = "flex min-h-11 w-full items-center gap-2.5 py-1.5 text-left";
  return (
    <li>
      {href ? (
        <Link href={href} className={style}>
          {body}
        </Link>
      ) : onOpen ? (
        <button type="button" onClick={onOpen} className={style}>
          {body}
        </button>
      ) : (
        <div className={style}>{body}</div>
      )}
    </li>
  );
}
