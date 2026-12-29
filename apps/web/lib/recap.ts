import {
  monthStart,
  type WealthChange,
  type WealthPoint,
  compare,
} from "@/lib/wealth";

export interface Recap {
  /** First day of the month. */
  start: number;
  from: number;
  to: number;
  change: number;
  /** The investment that gained most, with its gain in percent. */
  best: { name: string; delta: number; rate: number | null } | null;
  /** How much less is owed; negative when it went up. */
  debtPaid: number;
  /** What was owed at the start of the month. */
  debtFrom: number;
  /** What moved the most. New accounts and property prices are not news. */
  biggest: WealthChange | null;
  /** How many updates were saved in this month. */
  updates: number;
}

/** One month in short; `offset` 0 is this month, -1 the one before. */
export function monthRecap(
  history: WealthPoint[],
  live: WealthPoint,
  startDay: number,
  offset = 0,
): Recap | null {
  const start = monthStart(live.time, startDay, offset);
  const end =
    offset === 0 ? Infinity : monthStart(live.time, startDay, offset + 1);
  const until = history.filter((p) => p.time < end);
  // The first month has nothing before it, so it starts with its first update.
  const opening = until.filter((p) => p.time < start).pop() ?? until[0];
  const closing = offset === 0 ? live : until[until.length - 1];
  if (!opening || !closing || opening === closing) return null;

  const changes = compare(opening, closing);
  const best = changes
    .filter(
      (c) => c.group === "investments" && c.kind === "changed" && c.delta > 0,
    )
    .sort((a, b) => b.delta - a.delta)[0];
  return {
    start,
    from: opening.totals.netWorth,
    to: closing.totals.netWorth,
    change: closing.totals.netWorth - opening.totals.netWorth,
    best: best
      ? {
          name: best.name,
          delta: best.delta,
          rate: best.from > 0 ? (best.delta / best.from) * 100 : null,
        }
      : null,
    debtPaid: opening.totals.debt - closing.totals.debt,
    debtFrom: opening.totals.debt,
    biggest:
      changes.find((c) => c.kind === "changed" && c.group !== "property") ??
      null,
    updates: until.filter((p) => p.time >= start).length,
  };
}

/** A change in percent, for pictures that must not show amounts. */
export function changeInPercent(from: number, change: number): string {
  if (Math.abs(change) < 1) return "No change";
  if (from <= 0) return change > 0 ? "Up" : "Down";
  const value = (change / from) * 100;
  const size = Math.abs(value);
  if (size < 0.05) return "No change";
  const text = size.toFixed(size >= 10 ? 0 : 1);
  return `${value > 0 ? "+" : "−"}${text}%`;
}
