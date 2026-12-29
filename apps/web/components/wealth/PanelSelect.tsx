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
    <span className="relative inline-flex shrink-0">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => {
          const picked = options.find((o) => o.value === e.target.value);
          if (picked) onChange(picked.value);
        }}
        className="h-8 cursor-pointer appearance-none rounded-lg bg-slate-100 pr-7 pl-2.5 text-[13px] font-semibold text-slate-700 focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none dark:bg-slate-800 dark:text-slate-200"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-2 size-3.5 -translate-y-1/2 text-slate-500 dark:text-slate-400"
      />
    </span>
  );
}
