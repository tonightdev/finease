import { cn } from "@/lib/utils";

/** An amount that went up or down: the sign and the colour say the same thing. */
export function Change({
  value,
  text,
  zero = "No change",
  className,
}: {
  value: number;
  text: string;
  zero?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "font-bold whitespace-nowrap tabular-nums",
        value > 0
          ? "text-emerald-700 dark:text-emerald-400"
          : value < 0
            ? "text-rose-600 dark:text-rose-400"
            : "text-slate-500 dark:text-slate-400",
        className,
      )}
    >
      {value === 0 ? zero : text}
    </span>
  );
}
