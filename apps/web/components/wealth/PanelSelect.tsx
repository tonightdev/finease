import { ChevronDown } from "lucide-react";

/** A small choice that fits beside the title of a widget. */
export function PanelSelect<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <span className="relative inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 text-xs font-semibold text-slate-700 focus-within:ring-2 focus-within:ring-primary/30 dark:bg-slate-800 dark:text-slate-200">
      <span aria-hidden className="whitespace-nowrap">
        {options.find((o) => o.value === value)?.label}
      </span>
      {/* Invisible on top: phones always show the text of a select larger. */}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => {
          const picked = options.find((o) => o.value === e.target.value);
          if (picked) onChange(picked.value);
        }}
        className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden
        className="size-3.5 shrink-0 text-slate-500 dark:text-slate-400"
      />
    </span>
  );
}
