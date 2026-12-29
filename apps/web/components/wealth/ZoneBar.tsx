/**
 * Red, amber and green from left to right with a marker. Right is always
 * better, whatever is measured.
 */
export function ZoneBar({ place }: { place: number }) {
  return (
    <div aria-hidden className="relative py-1">
      <div className="flex h-1.5 gap-0.5">
        <span className="flex-1 rounded-l-full bg-rose-500/80" />
        <span className="flex-1 bg-amber-400" />
        <span className="flex-1 rounded-r-full bg-emerald-500" />
      </div>
      <span
        className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-slate-900 shadow ring-1 ring-slate-900/20 dark:border-slate-900 dark:bg-white dark:ring-white/40"
        style={{ left: `${3 + Math.max(0, Math.min(1, place)) * 94}%` }}
      />
    </div>
  );
}
