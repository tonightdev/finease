import { useMemo, useState } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "@/store";
import { useAuth } from "@/components/auth/AuthProvider";
import { monthlyPlan } from "@/lib/plan";
import { steadyHistory } from "@/lib/steady";
import {
  buildHistory,
  byMonth,
  currentPoint,
  isCounted,
  monthlySpending,
} from "@/lib/wealth";

/** Today's figures and the full history, always with the same accounts. */
export function useWealth() {
  const { user } = useAuth();
  const allAccounts = useSelector((s: RootState) => s.accounts.items);
  const snapshots = useSelector((s: RootState) => s.accounts.snapshots);
  const lastFetched = useSelector((s: RootState) => s.accounts.lastFetched);
  const strategy = useSelector((s: RootState) => s.strategies.current);
  const transactions = useSelector((s: RootState) => s.transactions.items);
  const startDay = user?.monthStartDate || 1;

  // Moves on whenever fresh balances arrive, so an app left open stays right.
  const [openedAt] = useState(() => Date.now());
  const now = Math.max(openedAt, lastFetched ?? 0);

  const accounts = useMemo(() => allAccounts.filter(isCounted), [allAccounts]);
  const live = useMemo(
    () => currentPoint(allAccounts, now),
    [allAccounts, now],
  );
  const history = useMemo(
    () => buildHistory(snapshots ?? [], allAccounts),
    [snapshots, allAccounts],
  );
  const steady = useMemo(() => steadyHistory(history, live), [history, live]);
  const months = useMemo(
    () => byMonth(steady, live, startDay),
    [steady, live, startDay],
  );
  const spending = useMemo(
    () => monthlySpending(strategy, transactions, allAccounts, now),
    [strategy, transactions, allAccounts, now],
  );

  const plan = useMemo(() => monthlyPlan(strategy), [strategy]);

  return {
    now,
    /** Open accounts that count towards the totals. */
    accounts,
    allAccounts,
    snapshots,
    live,
    /** What was saved, exactly as it was. */
    history,
    /** The same without unreal jumps; every growth figure uses this. */
    steady,
    months,
    spending,
    plan,
    startDay,
  };
}
