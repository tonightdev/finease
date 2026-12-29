import {
  compare,
  type WealthGroup,
  type WealthPoint,
  type WealthTotals,
} from "@/lib/wealth";

/**
 * Growth that is believable.
 *
 * A flat entered at twice its old value, or an old account that is added later,
 * makes net worth jump although nobody got richer that day. Here the past is
 * raised (or lowered) by such jumps, so the growth from any point to today only
 * holds what was really saved, earned or repaid. Today's figures never change.
 */

/**
 * The most a property may rise a year, in percent. House prices in India rose
 * 3.6 to 5.5% a year in 2026 (RBI House Price Index).
 */
export const PROPERTY_RISE = 6;
/** Cars and machines lose value, but rarely faster than this. */
const PROPERTY_FALL = 20;

const YEAR = 365.25 * 24 * 60 * 60 * 1000;
/** Prices of metals do move this much, so they are taken as entered. */
const METAL = /\b(gold|silver|platinum|jewel\w*|sgb)\b/i;

const NOTHING = { cash: 0, investments: 0, property: 0, debt: 0 };
type Parts = Record<WealthGroup, number>;

/** The part of a property's change that a normal price move explains. */
function normalMove(from: number, delta: number, years: number): number {
  const most = from * ((1 + PROPERTY_RISE / 100) ** years - 1);
  const least = from * ((1 - PROPERTY_FALL / 100) ** years - 1);
  return Math.min(most, Math.max(least, delta));
}

/** A price move that took place over a time, not on the day it was entered. */
interface Spread {
  from: number;
  to: number;
  amount: number;
}

/** What each step from one point to the next should not count as growth. */
function skippedSteps(points: WealthPoint[]): {
  steps: Parts[];
  spreads: Spread[];
} {
  const spreads: Spread[] = [];
  // When each property last got a new value; its price could move since then.
  const valued = new Map<string, number>();
  const steps = points.slice(1).map((to, index) => {
    const from = points[index];
    const jumps: Parts = { ...NOTHING };
    if (!from) return jumps;
    for (const item of from.items) {
      if (!valued.has(item.id)) valued.set(item.id, from.time);
    }
    let rest = 0;
    for (const { id, name, group, kind, from: was, delta } of compare(
      from,
      to,
    )) {
      if (kind !== "changed") jumps[group] += delta;
      else if (group === "property" && !METAL.test(name)) {
        const since = valued.get(id) ?? from.time;
        const normal = normalMove(was, delta, (to.time - since) / YEAR);
        spreads.push({ from: since, to: to.time, amount: normal });
        jumps.property += delta - normal;
      } else rest += delta;
      valued.set(id, to.time);
    }
    // Money that moved from one place to another is not a jump: a flat bought
    // from savings, or a loan paid off, has its other half in the rest.
    const total = Object.values(jumps).reduce((sum, value) => sum + value, 0);
    const paid =
      total > 0
        ? Math.min(total, Math.max(0, -rest))
        : Math.max(total, Math.min(0, -rest));
    const share = Math.abs(total) < 1 ? 0 : 1 - paid / total;
    return {
      cash: jumps.cash * share,
      investments: jumps.investments * share,
      property: jumps.property * share,
      debt: jumps.debt * share,
    };
  });
  return { steps, spreads };
}

/**
 * The history with every jump taken as if it had always been there, and with
 * property prices moving a little each month instead of all at once.
 */
export function steadyHistory(
  history: WealthPoint[],
  live: WealthPoint,
): WealthPoint[] {
  const { steps, spreads } = skippedSteps([...history, live]);
  const later: Parts = { ...NOTHING };
  const result: WealthPoint[] = [];
  for (let i = history.length - 1; i >= 0; i--) {
    const point = history[i];
    const step = steps[i];
    if (!point || !step) continue;
    later.cash += step.cash;
    later.investments += step.investments;
    later.property += step.property;
    later.debt += step.debt;
    const { time, totals } = point;
    const prices = spreads
      .filter((s) => s.from < time && time < s.to)
      .reduce(
        (sum, s) => sum + (s.amount * (time - s.from)) / (s.to - s.from),
        0,
      );
    const property = later.property + prices;
    const own = later.cash + later.investments + property;
    const raised: WealthTotals = {
      cash: totals.cash + later.cash,
      investments: totals.investments + later.investments,
      property: totals.property + property,
      // Money owed is negative in a step and positive in the totals.
      debt: totals.debt - later.debt,
      assets: totals.assets + own,
      netWorth: totals.netWorth + own + later.debt,
    };
    result.unshift({ ...point, totals: raised });
  }
  return result;
}
