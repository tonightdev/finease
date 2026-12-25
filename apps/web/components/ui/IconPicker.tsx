"use client";

import { guessIcon, ITEM_ICONS } from "@/lib/icons";
import { cn } from "@/lib/utils";

/** Pick an icon. Until then the one that fits the name is used. */
export function IconPicker({
  value,
  name,
  onChange,
  disabled,
}: {
  value: string | undefined;
  name: string;
  onChange: (id: string) => void;
  disabled?: boolean;
}) {
  const selected = value ?? guessIcon(name)?.id;
  return (
    <div className="space-y-1.5">
      <p className="text-[13px] font-medium text-slate-600 dark:text-slate-300">
        Icon
      </p>
      <div
        role="group"
        aria-label="Icon"
        className="grid max-h-[158px] grid-cols-[repeat(auto-fill,minmax(40px,1fr))] gap-1 overflow-y-auto rounded-xl border border-slate-200 p-1.5 dark:border-white/10"
      >
        {ITEM_ICONS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={selected === id}
            disabled={disabled}
            onClick={() => onChange(id)}
            className={cn(
              "flex h-10 cursor-pointer items-center justify-center rounded-lg transition-colors disabled:opacity-50",
              selected === id
                ? "bg-primary text-white"
                : "text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10",
            )}
          >
            <Icon aria-hidden className="size-5" />
          </button>
        ))}
      </div>
    </div>
  );
}
