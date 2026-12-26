import {
  byMonth,
  compare,
  type WealthMonth,
  type WealthPoint,
} from "@/lib/wealth";

export interface YearReview {
  year: number;
  /** Set when tracking began during the year. */
  since: number | null;
  from: number;
  to: number;
  change: number;
  bestMonth: { start: number; change: number } | null;
  best: { name: string; delta: number; rate: number | null } | null;
  debtFrom: number;
  debtPaid: number;
  /** Months of the year with an update, and the longest row of them. */
  updated: number;
  streak: number;
}

/** In January people look back at the year that has just ended. */
export function reviewYear(now: number): number {
  const date = new Date(now);
  return date.getFullYear() - (date.getMonth() === 0 ? 1 : 0);
}

export function yearReview(
  history: WealthPoint[],
  live: WealthPoint,
  startDay: number,
  year: number,
): YearReview | null {
  const start = new Date(year, 0, 1).getTime();
  const end = new Date(year + 1, 0, 1).getTime();
  const until = history.filter((p) => p.time < end);
  const inYear = until.filter((p) => p.time >= start);
  const before = until.filter((p) => p.time < start).pop();
  const opening = before ?? inYear[0];
  const closing = live.time < end ? live : until[until.length - 1];
  if (!opening || !closing || opening === closing || inYear.length === 0) {
    return null;
  }

  const bestMonth = byMonth(history, live, startDay)
    .filter((m) => new Date(m.start).getFullYear() === year)
    .reduce<WealthMonth | null>(
      (top, m) => ((m.change ?? 0) > (top?.change ?? 0) ? m : top),
      null,
    );
  const best = compare(opening, closing)
    .filter(
      (c) => c.group === "investments" && c.kind === "changed" && c.delta > 0,
    )
    .sort((a, b) => b.delta - a.delta)[0];

  const months = new Set(inYear.map((p) => new Date(p.time).getMonth()));
  let streak = 0;
  for (let month = 0, row = 0; month < 12; month++) {
    row = months.has(month) ? row + 1 : 0;
    streak = Math.max(streak, row);
  }
  return {
    year,
    since: before ? null : opening.time,
    from: opening.totals.netWorth,
    to: closing.totals.netWorth,
    change: closing.totals.netWorth - opening.totals.netWorth,
    bestMonth: bestMonth
      ? { start: bestMonth.start, change: bestMonth.change ?? 0 }
      : null,
    best: best
      ? {
          name: best.name,
          delta: best.delta,
          rate: best.from > 0 ? (best.delta / best.from) * 100 : null,
        }
      : null,
    debtFrom: opening.totals.debt,
    debtPaid: opening.totals.debt - closing.totals.debt,
    updated: months.size,
    streak,
  };
}
