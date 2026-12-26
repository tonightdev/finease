import type { Expiry } from "@repo/types";
import { daysUntil } from "@/lib/upcoming";

export interface CoverCheck {
  kind: "life" | "health";
  have: number;
  /** Null when it is not known what to aim for. */
  want: number | null;
}

/** Years of income a life cover should replace. A common rule of thumb. */
export const LIFE_YEARS = 10;

/** Adds up the policies that are still valid. */
export function coverChecks(
  expiries: Expiry[],
  monthlyIncome: number | null,
  healthTarget: number | undefined,
  now: number,
): CoverCheck[] {
  const have = (...kinds: NonNullable<Expiry["cover"]>["kind"][]) =>
    expiries
      .filter(
        (e) =>
          e.cover &&
          kinds.includes(e.cover.kind) &&
          !(daysUntil(e.expiryDate, now) < 0),
      )
      .reduce((sum, e) => sum + (e.cover?.amount ?? 0), 0);
  return [
    {
      kind: "life",
      // A term plan pays out like any other life cover.
      have: have("term", "life"),
      want: monthlyIncome ? monthlyIncome * 12 * LIFE_YEARS : null,
    },
    { kind: "health", have: have("health"), want: healthTarget || null },
  ];
}
