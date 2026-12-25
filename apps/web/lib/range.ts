import type { WealthPoint } from "@/lib/wealth";

export type Range = "6m" | "1y" | "all";

export const RANGES = [
  { value: "6m", label: "6 months" },
  { value: "1y", label: "1 year" },
  { value: "all", label: "All" },
] as const;

/** Pulses in the chosen period plus the one just before it, then today. */
export function pointsIn(
  range: Range,
  history: WealthPoint[],
  live: WealthPoint,
): WealthPoint[] {
  if (range === "all") return [...history, live];
  const start = new Date(live.time);
  start.setMonth(start.getMonth() - (range === "6m" ? 6 : 12));
  const first = history.findIndex((p) => p.time >= start.getTime());
  if (first === -1) return [...history.slice(-1), live];
  return [...history.slice(Math.max(0, first - 1)), live];
}
