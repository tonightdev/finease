"use client";

import { useSelector, useDispatch } from "react-redux";
import { useRouter } from "next/navigation";
import { Bell, ChevronRight, Shield, Sparkles, TrendingUp } from "lucide-react";
import type { RootState, AppDispatch } from "@/store";
import { closeModal, openModal } from "@/store/slices/uiSlice";
import { Modal } from "@/components/ui/Modal";
import { haptics } from "@/lib/haptics";

const SHORTCUTS = [
  {
    name: "Monthly update",
    hint: "Update your bank and cash balances",
    keys: "⌥W",
    icon: Sparkles,
    href: null,
  },
  {
    name: "Portfolio",
    hint: "Investments, property and loans",
    keys: "⌥P",
    icon: TrendingUp,
    href: "/portfolio",
  },
  {
    name: "Expiries",
    hint: "What needs renewing",
    keys: "⌥E",
    icon: Bell,
    href: "/plans?tab=Expiries",
  },
  {
    name: "Passwords",
    hint: "Your saved logins",
    keys: "⌥V",
    icon: Shield,
    href: "/settings?tab=vault",
  },
];

export function QuickShortcutsModal() {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const isOpen = useSelector(
    (state: RootState) => state.ui.modals.isQuickShortcutsOpen,
  );
  const close = () => dispatch(closeModal("isQuickShortcutsOpen"));

  return (
    <Modal isOpen={isOpen} onClose={close} title="Quick actions">
      <div className="-m-2">
        {SHORTCUTS.map(({ name, hint, keys, icon: Icon, href }) => (
          <button
            key={name}
            type="button"
            onClick={() => {
              haptics.tap();
              close();
              if (href) router.push(href);
              else dispatch(openModal("isWealthPulseOpen"));
            }}
            className="flex w-full cursor-pointer items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-white/5 dark:active:bg-white/10"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary dark:text-blue-400">
              <Icon className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                {name}
              </span>
              <span className="block text-[13px] text-slate-500 dark:text-slate-400">
                {hint}
              </span>
            </span>
            <kbd className="hidden rounded border border-slate-200 px-1.5 py-0.5 text-[11px] text-slate-500 lg:block dark:border-white/10 dark:text-slate-400">
              {keys}
            </kbd>
            <ChevronRight className="size-4 shrink-0 text-slate-400" />
          </button>
        ))}
      </div>
      <p className="mt-4 text-xs text-slate-500 lg:hidden dark:text-slate-400">
        Tip: hold any bottom icon to open this.
      </p>
    </Modal>
  );
}
