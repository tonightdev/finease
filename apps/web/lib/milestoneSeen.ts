import { reachedStep } from "@/lib/motivation";

const key = (uid: string) => `finease_milestone_${uid}`;

/**
 * A milestone that is reached for the first time on this device, or null.
 * It is remembered at once, so each one is celebrated a single time, even when
 * the net worth drops below it and comes back.
 *
 * `before` is the net worth before a change. Without it, the first call only
 * remembers where someone stands: old milestones are not news.
 */
export function takeMilestone(
  uid: string | undefined,
  worth: number,
  before = worth,
): number | null {
  if (!uid) return null;
  const step = reachedStep(worth);
  try {
    const saved = localStorage.getItem(key(uid));
    const seen = saved === null ? reachedStep(before) : Number(saved) || 0;
    localStorage.setItem(key(uid), String(Math.max(step, seen)));
    return step > seen ? step : null;
  } catch {
    // Without storage it would be celebrated on every visit.
    return null;
  }
}
