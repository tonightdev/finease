/** Growth of savings above the price rise, in percent a year. */
export const REAL_GROWTH = 4;
/** What can be taken out of savings each year without using them up. */
const YEARLY_USE = 4;

export interface FirePlan {
  /** Savings that pay for the spending for good. */
  target: number;
  /** What the savings of today can pay every month. */
  pays: number;
  /** From 0 to 100. */
  share: number;
  /** 0 when reached; null when it is not in sight. */
  years: number | null;
}

/** How close someone is to living from savings, in the money of today. */
export function firePlan(
  saved: number,
  spending: number,
  monthly: number,
): FirePlan {
  const have = Math.max(0, saved);
  const add = Math.max(0, monthly);
  const target = (spending * 12 * 100) / YEARLY_USE;
  const step = (1 + REAL_GROWTH / 100) ** (1 / 12) - 1;
  const base = add / step;
  const months =
    have >= target
      ? 0
      : have + base <= 0
        ? Infinity
        : Math.log((target + base) / (have + base)) / Math.log(1 + step);
  return {
    target,
    pays: (have * YEARLY_USE) / 1200,
    share: target > 0 ? Math.min(100, (have / target) * 100) : 100,
    years: months > 60 * 12 ? null : months / 12,
  };
}
