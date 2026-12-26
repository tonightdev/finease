import type { Account } from "@repo/types";
import type { CoverCheck } from "@/lib/insurance";
import type { MonthlyPlan } from "@/lib/plan";
import type { SafeToInvest } from "@/lib/safeToInvest";

export interface Move {
  id: string;
  level: "urgent" | "better" | "grow";
  title: string;
  reason: string;
  button: string;
  /** Null opens the monthly update. */
  href: string | null;
}

/** A loan at this rate or more costs more than most investments earn. */
const COSTLY_RATE = 9;
/** Smaller amounts are not worth a tip. */
const WORTHWHILE = 1000;

/**
 * Things that help right now, most pressing first. Each one follows from a
 * figure in the app, and the reason says which.
 */
export function bestMoves({
  accounts,
  plan,
  safe,
  cash,
  bills,
  updated,
  covers,
  money,
}: {
  accounts: Account[];
  plan: MonthlyPlan | null;
  safe: SafeToInvest | null;
  cash: number;
  bills: number;
  /** Whether this month already has an update. */
  updated: boolean;
  covers: CoverCheck[];
  money: (amount: number) => string;
}): Move[] {
  const moves: Move[] = [];
  const pots = accounts.filter((a) => a.type === "bank" || a.type === "cash");
  const spare = (a: Account) => a.balance - (a.minimumBalance || 0);

  for (const low of pots.filter((a) => a.minimumBalance && spare(a) < 0)) {
    const missing = -spare(low);
    const giver = pots
      .filter((a) => a.id !== low.id && spare(a) >= missing)
      .sort((a, b) => spare(b) - spare(a))[0];
    moves.push({
      id: `minimum-${low.id}`,
      level: "urgent",
      title: `Move ${money(missing)} to ${low.name}`,
      reason: giver
        ? `It is below its minimum balance. ${giver.name} has enough.`
        : "It is below its minimum balance.",
      button: "Update balances",
      href: null,
    });
  }

  if (bills > cash) {
    moves.push({
      id: "bills",
      level: "urgent",
      title: `Set aside ${money(bills - cash)}`,
      reason: "Bills of the next 60 days are more than your cash.",
      button: "See bills",
      href: "/plans?tab=Yearly",
    });
  }

  const card = accounts
    .filter((a) => a.type === "card" && !!a.maxLimit)
    .map((a) => ({ ...a, used: Math.abs(a.balance) / (a.maxLimit ?? 1) }))
    .sort((a, b) => b.used - a.used)[0];
  if (card && card.used > 0.3) {
    const pay = Math.abs(card.balance) - (card.maxLimit ?? 0) * 0.3;
    const afterBills = pots.reduce((sum, a) => sum + spare(a), 0) - bills;
    if (afterBills >= pay) {
      moves.push({
        id: "card",
        level: "better",
        title: `Pay ${money(pay)} to ${card.name}`,
        reason: `It uses ${Math.round(card.used * 100)}% of its limit. Below 30% is healthy.`,
        button: "Open accounts",
        href: "/settings?tab=accounts",
      });
    }
  }

  if (!plan) {
    moves.push({
      id: "plan",
      level: "better",
      title: "Make a monthly plan",
      reason: "Add your income and spending to see what is left.",
      button: "Make a plan",
      href: "/strategies?view=edit",
    });
  } else if (plan.left < -1) {
    moves.push({
      id: "over",
      level: "urgent",
      title: `Cut ${money(-plan.left)} a month`,
      reason: "Your plan spends more than you earn.",
      button: "Open plan",
      href: "/strategies?view=edit",
    });
  }

  if (!updated) {
    moves.push({
      id: "update",
      level: "better",
      title: "Update your balances",
      reason: "This month has no update yet.",
      button: "Update now",
      href: null,
    });
  }

  if (safe && safe.free < -WORTHWHILE) {
    const months = plan && plan.left > 0 ? -safe.free / plan.left : null;
    moves.push({
      id: "reserve",
      level: "better",
      title: `Keep ${money(-safe.free)} more in cash`,
      reason:
        months !== null && months <= 60
          ? `For 6 months of needs and bills. Your left-over money gets there in ${Math.ceil(months)} ${months <= 1 ? "month" : "months"}.`
          : "For 6 months of needs and the coming bills.",
      button: "See plan",
      href: "/strategies",
    });
  }

  const life = covers.find((c) => c.kind === "life");
  if (life?.want && life.have > 0 && life.have < life.want) {
    moves.push({
      id: "life",
      level: "better",
      title: `Raise life cover by ${money(life.want - life.have)}`,
      reason: "A common guide is 10 times your yearly income.",
      button: "See cover",
      href: "/plans?tab=Expiries",
    });
  }

  const loans = accounts.filter(
    (a) => a.type === "debt" && Math.abs(a.balance) >= 1,
  );
  const costly = loans
    .filter((a) => (a.interestRate ?? 0) >= COSTLY_RATE)
    .sort((a, b) => (b.interestRate ?? 0) - (a.interestRate ?? 0))[0];
  if (safe && safe.free >= WORTHWHILE) {
    moves.push(
      costly
        ? {
            id: "repay",
            level: "grow",
            title: `Pay ${money(Math.min(safe.free, Math.abs(costly.balance)))} off ${costly.name}`,
            reason: `You do not need this cash now, and the loan costs ${costly.interestRate}% a year.`,
            button: "See loans",
            href: "/portfolio#loans",
          }
        : {
            id: "invest",
            level: "grow",
            title: `Invest ${money(safe.free)}`,
            reason: "You do not need it for 6 months of needs or coming bills.",
            button: "Open portfolio",
            href: "/portfolio",
          },
    );
  }

  if (loans.some((a) => a.interestRate == null || !a.emi || !a.emiDay)) {
    moves.push({
      id: "rates",
      level: "grow",
      title: "Add rate, EMI and EMI day to your loans",
      reason:
        "Then each EMI is counted on its day, and you see when the loan ends.",
      button: "See loans",
      href: "/portfolio#loans",
    });
  }
  return moves;
}
