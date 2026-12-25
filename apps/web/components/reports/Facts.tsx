import { cn } from "@/lib/utils";

export interface Fact {
  label: string;
  value: string;
  note: string;
}

/** Headline figures. The cards always fill the whole row. */
export function Facts({ facts }: { facts: Fact[] }) {
  return (
    <dl
      className={cn(
        "grid grid-cols-2 gap-2.5 sm:gap-4",
        facts.length === 3 && "lg:grid-cols-3",
        facts.length >= 4 && "lg:grid-cols-4",
      )}
    >
      {facts.map((f, i) => (
        <div
          key={f.label}
          className={cn(
            "flex min-w-0 flex-col rounded-2xl border border-slate-200/70 bg-white p-3.5 shadow-sm sm:p-4 dark:border-white/10 dark:bg-slate-900",
            facts.length % 2 === 1 &&
              i === facts.length - 1 &&
              "col-span-2 lg:col-span-1",
          )}
        >
          <dt className="text-[13px] text-slate-500 dark:text-slate-400">
            {f.label}
          </dt>
          <dd className="mt-1 text-lg font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
            {f.value}
          </dd>
          <dd className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">
            {f.note}
          </dd>
        </div>
      ))}
    </dl>
  );
}
