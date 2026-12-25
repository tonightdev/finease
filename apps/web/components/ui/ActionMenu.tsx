"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { LucideIcon } from "lucide-react";
import { EllipsisVertical } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CardAction {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  danger?: boolean;
  busy?: boolean;
  /** Shown as an icon next to the menu instead of inside it. */
  quick?: boolean;
}

/** The "⋮" button of a list row. Rare actions live here to save space. */
export function ActionMenu({
  label,
  actions,
}: {
  label: string;
  actions: CardAction[];
}) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  // Drawn on top of the page, so a scrolling list cannot cut it off.
  useLayoutEffect(() => {
    if (!open || !button.current || !menu.current) return;
    const at = button.current.getBoundingClientRect();
    const height = menu.current.offsetHeight;
    // The bar at the bottom of phones covers the last part of the screen.
    const bar = window.innerWidth < 1024 ? 80 : 8;
    const below = at.bottom + 4 + height <= window.innerHeight - bar;
    // Set directly: a hidden menu could not take the focus below.
    menu.current.style.top = `${below ? at.bottom + 4 : Math.max(8, at.top - height - 4)}px`;
    menu.current.style.right = `${Math.max(8, document.documentElement.clientWidth - at.right)}px`;
    menu.current
      .querySelector<HTMLButtonElement>("button")
      ?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      const target = e.target as Node;
      if (menu.current?.contains(target) || button.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };
    const close = () => setOpen(false);
    // The end of an earlier scroll can still arrive; only close when it moved.
    const top = button.current?.getBoundingClientRect().top ?? 0;
    const scrolled = () => {
      const now = button.current?.getBoundingClientRect().top ?? 0;
      if (Math.abs(now - top) > 4) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("scroll", scrolled, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("scroll", scrolled, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" || e.key === "Tab") {
      e.preventDefault();
      setOpen(false);
      button.current?.focus();
      return;
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = [
      ...(menu.current?.querySelectorAll<HTMLButtonElement>("button") ?? []),
    ];
    const now = items.indexOf(document.activeElement as HTMLButtonElement);
    const step = e.key === "ArrowDown" ? 1 : -1;
    items[(now + step + items.length) % items.length]?.focus();
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen(!open)}
        className="flex h-9 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
      >
        <EllipsisVertical aria-hidden className="size-[18px]" />
      </button>
      {open &&
        createPortal(
          <div
            ref={menu}
            role="menu"
            aria-label={label}
            onKeyDown={onKeyDown}
            className="fixed z-[70] min-w-44 rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-white/10 dark:bg-slate-800"
          >
            {actions.map(
              ({ label: text, icon: Icon, onClick, danger, busy }) => (
                <button
                  key={text}
                  type="button"
                  role="menuitem"
                  disabled={busy}
                  onClick={() => {
                    setOpen(false);
                    button.current?.focus({ preventScroll: true });
                    onClick();
                  }}
                  className={cn(
                    "flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 text-left text-[13px] font-medium whitespace-nowrap transition-colors disabled:opacity-50",
                    danger
                      ? "text-rose-600 hover:bg-rose-500/10 focus-visible:bg-rose-500/10 dark:text-rose-400"
                      : "text-slate-700 hover:bg-slate-100 focus-visible:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10 dark:focus-visible:bg-white/10",
                  )}
                >
                  <Icon aria-hidden className="size-4 shrink-0" />
                  {text}
                </button>
              ),
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
