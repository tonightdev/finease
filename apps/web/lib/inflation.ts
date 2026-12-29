import { type WealthPoint } from "@/lib/wealth";

/**
 * The latest official rate for India: consumer prices compared with a year
 * before (MoSPI, base 2024). A new figure comes out around the 12th of each
 * month; change both values here. Used until someone enters their own.
 */
export const OFFICIAL_INFLATION = { rate: 6.17, month: "Nov 2026" };

export interface RealGrowth {
  since: number;
  /** Both in percent, over the whole period. */
  nominal: number;
  real: number;
  /** How much prices went up in that time, in percent. */
  prices: number;
}

/** Growth from one point to another, and what is left of it after inflation. */
export function realGrowth(
  start: WealthPoint | null,
  live: WealthPoint,
  inflation: number,
): RealGrowth | null {
  if (!start || start.totals.netWorth <= 0) return null;
  const years = (live.time - start.time) / (365.25 * 24 * 60 * 60 * 1000);
  // Prices hardly move within a month.
  if (years < 1 / 13) return null;
  const prices = (1 + inflation / 100) ** years;
  const growth = live.totals.netWorth / start.totals.netWorth;
  return {
    since: start.time,
    nominal: (growth - 1) * 100,
    real: (growth / prices - 1) * 100,
    prices: (prices - 1) * 100,
  };
}
