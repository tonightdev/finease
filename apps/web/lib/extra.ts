import type { Account } from "@repo/types";
import { loanPlan, loanSavings } from "@/lib/loanPlan";

export interface ExtraEffect {
  loan: Account;
  /** Interest that is no longer paid. */
  interest: number;
  months: number;
  /** EMIs left without and with the extra money. */
  before: number;
  after: number;
  end: string;
}

/** The loan on which paying more every month saves the most interest. */
export function bestExtra(
  accounts: Account[],
  monthly: number,
  now: number,
): ExtraEffect | null {
  let best: ExtraEffect | null = null;
  for (const loan of accounts) {
    if (loan.type !== "debt" || Math.abs(loan.balance) < 1) continue;
    const before = loanPlan(loan, now)?.months ?? 0;
    const after = loanPlan(loan, now, { monthly })?.months ?? 0;
    const saved = loanSavings(loan, now, { monthly });
    if (!saved || saved.interest < 1 || saved.months < 1) continue;
    if (saved.interest > (best?.interest ?? 0)) {
      best = { loan, ...saved, before, after };
    }
  }
  return best;
}
