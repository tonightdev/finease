"use client";

import { Fragment, type ReactNode, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { AlertTriangle, ChevronRight, SlidersHorizontal } from "lucide-react";
import type { AppDispatch, RootState } from "@/store";
import { openModal } from "@/store/slices/uiSlice";
import { appBadge } from "@/lib/badge";
import { healthChecks } from "@/lib/health";
import { homeLayout, type HomeWidget } from "@/lib/homeWidgets";
import {
  freePerDay,
  keptShare,
  loanOutlook,
  updateStreak,
} from "@/lib/motivation";
import { bestMoves } from "@/lib/bestMove";
import { monthlyPace, recentWins } from "@/lib/insights";
import { coverChecks } from "@/lib/insurance";
import { billTotal, safeToInvest } from "@/lib/safeToInvest";
import { upcomingItems } from "@/lib/upcoming";
import { billsAhead, monthlyBills } from "@/lib/monthlyBills";
import { useMoney } from "@/lib/useMoney";
import { useWealth } from "@/lib/useWealth";
import { useWealthData } from "@/lib/useWealthData";
import { hasLeftOutLoans, type WealthGroup } from "@/lib/wealth";
import { useAuth } from "@/components/auth/AuthProvider";
import { FeatureTour } from "@/components/ui/FeatureTour";
import { PageContainer } from "@/components/ui/PageContainer";
import { PageHeader } from "@/components/ui/PageHeader";
import { PullToRefresh } from "@/components/ui/PullToRefresh";
import { Skeleton } from "@/components/ui/Skeleton";
import { BestMove } from "@/components/dashboard/BestMove";
import { FuturePace } from "@/components/dashboard/FuturePace";
import { InvestSafely } from "@/components/dashboard/InvestSafely";
import { RecentWins } from "@/components/dashboard/RecentWins";
import { YearBanner } from "@/components/dashboard/YearBanner";
import { BreakdownModal } from "@/components/dashboard/BreakdownModal";
import { ChooseWidgets } from "@/components/dashboard/ChooseWidgets";
import { ComingUp } from "@/components/dashboard/ComingUp";
import { FinancialHealth } from "@/components/dashboard/FinancialHealth";
import { KeepGoing } from "@/components/dashboard/KeepGoing";
import { MilestoneParty } from "@/components/dashboard/MilestoneParty";
import { MonthlyOverview } from "@/components/dashboard/MonthlyOverview";
import { NetWorthHero } from "@/components/dashboard/NetWorthHero";
import { PayMore } from "@/components/dashboard/PayMore";
import { SetupSteps } from "@/components/dashboard/SetupSteps";
import { WealthSplit } from "@/components/dashboard/WealthSplit";

export default function Home() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useDispatch<AppDispatch>();
  const money = useMoney();
  const {
    now,
    accounts,
    allAccounts,
    snapshots,
    live,
    history,
    steady,
    months,
    spending,
    plan,
    startDay,
  } = useWealth();
  useWealthData();

  // Shortcuts on the phone's home screen open ?action=wealth-pulse or
  // ?tab=expiries.
  useEffect(() => {
    if (searchParams?.get("action") === "wealth-pulse") {
      dispatch(openModal("isWealthPulseOpen"));
      const url = new URL(window.location.href);
      url.searchParams.delete("action");
      window.history.replaceState({}, "", url.pathname + url.search);
    }
    if (searchParams?.get("tab")?.toLowerCase() === "expiries") {
      router.replace("/plans?tab=Expiries");
    }
  }, [searchParams, dispatch, router]);

  const [breakdown, setBreakdown] = useState<WealthGroup | "all" | null>(null);
  const loading = useSelector((state: RootState) => state.accounts.loading);
  const snapshotsLoaded = useSelector(
    (state: RootState) => !!state.accounts.snapshotsLastFetched,
  );
  const planLoaded = useSelector(
    (state: RootState) => !!state.strategies.lastFetched,
  );
  const { user } = useAuth();
  const [choosing, setChoosing] = useState(false);
  const expiries = useSelector((state: RootState) => state.expiries.items);
  const lendings = useSelector((state: RootState) => state.lendings.items);
  const yearly = useSelector((state: RootState) => state.yearlyExpenses.items);

  const upcoming = useMemo(
    () => upcomingItems(expiries, yearly, now, 60, lendings),
    [expiries, yearly, now, lendings],
  );
  const entries = useSelector(
    (state: RootState) => state.strategies.current?.entries,
  );
  // Only for the list: monthly bills are already part of the monthly needs
  // that "Safe to invest" and the tips keep aside.
  const ahead = useMemo(
    () =>
      [
        ...upcoming,
        ...billsAhead(monthlyBills(entries ?? [], allAccounts, now)),
      ].sort((a, b) => a.days - b.days),
    [upcoming, entries, allAccounts, now],
  );
  const urgent = useMemo(
    () => upcomingItems(expiries, [], now, 3).filter((i) => i.days >= 0),
    [expiries, now],
  );
  useEffect(() => {
    appBadge.set(urgent.length);
  }, [urgent.length]);

  const health = useMemo(
    () => healthChecks(accounts, live.totals, spending, money.short),
    [accounts, live, spending, money],
  );

  const streak = useMemo(
    () => updateStreak(snapshots ?? [], now, startDay),
    [snapshots, now, startDay],
  );
  const loans = useMemo(
    () => loanOutlook(accounts, history, now),
    [accounts, history, now],
  );

  const pace = useMemo(() => monthlyPace(live, steady), [live, steady]);
  const wins = useMemo(
    () => recentWins(accounts, live, steady, months),
    [accounts, live, steady, months],
  );

  const safe = useMemo(
    () => safeToInvest(accounts, plan?.needs ?? null, upcoming),
    [accounts, plan, upcoming],
  );
  const healthTarget = user?.preferences?.healthCoverTarget;
  const moves = useMemo(
    () =>
      bestMoves({
        accounts,
        plan,
        safe,
        cash: live.totals.cash,
        bills: billTotal(upcoming),
        updated: streak.doneThisMonth,
        covers: coverChecks(expiries, plan?.income ?? null, healthTarget, now),
        money: money.short,
      }),
    [
      accounts,
      plan,
      safe,
      live,
      upcoming,
      streak,
      expiries,
      healthTarget,
      now,
      money,
    ],
  );

  const layout = homeLayout(user?.preferences?.homeWidgets);
  const openPulse = () => dispatch(openModal("isWealthPulseOpen"));
  const widgets: Record<HomeWidget, () => ReactNode> = {
    // Tips need the plan and the updates, so none is shown before those load.
    move: () =>
      snapshotsLoaded && planLoaded ? (
        <BestMove moves={moves} onUpdate={openPulse} />
      ) : (
        <Skeleton className="h-44 rounded-2xl" />
      ),
    invest: () => <InvestSafely safe={safe} />,
    extra: () => <PayMore accounts={accounts} now={now} />,
    future: () => (
      <FuturePace worth={live.totals.netWorth} pace={pace} now={now} />
    ),
    wins: () => <RecentWins wins={wins} />,
    progress: () => (
      <KeepGoing
        streak={streak}
        perDay={freePerDay(plan)}
        kept={keptShare(plan)}
        loans={loans}
        loansLeftOut={hasLeftOutLoans(allAccounts)}
        onPulse={openPulse}
        onRecap={() => dispatch(openModal("isRecapOpen"))}
      />
    ),
    split: () => <WealthSplit live={live} onOpen={setBreakdown} />,
    month: () => <MonthlyOverview plan={plan} />,
    health: () => <FinancialHealth results={health} />,
    upcoming: () => <ComingUp items={ahead} cash={live.totals.cash} />,
  };

  if (loading && allAccounts.length === 0) {
    return (
      <PageContainer>
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-[84px] w-full rounded-2xl" />
        <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-52 rounded-2xl" />
          ))}
        </div>
      </PageContainer>
    );
  }

  return (
    <PullToRefresh>
      <PageContainer>
        <FeatureTour />
        <PageHeader
          title="Dashboard"
          subtitle="Where your money stands today"
        />

        {urgent.length > 0 && (
          <Link
            href="/plans?tab=Expiries"
            className="flex min-h-12 items-center gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-700 max-[359px]:text-[13px] dark:text-rose-300"
          >
            <AlertTriangle aria-hidden className="size-5 shrink-0" />
            <span className="min-w-0 flex-1">
              {urgent.length === 1
                ? `${urgent[0]?.title} expires ${urgent[0]?.when.toLowerCase()}`
                : `${urgent.length} renewals are due within 3 days`}
            </span>
            <ChevronRight aria-hidden className="size-4 shrink-0" />
          </Link>
        )}

        {allAccounts.length === 0 ? (
          <SetupSteps hasAccount={false} hasPlan={!!plan} hasUpdate={false} />
        ) : (
          <>
            <NetWorthHero
              live={live}
              history={history}
              months={months}
              onDetails={() => setBreakdown("all")}
              onPulse={openPulse}
            />
            <YearBanner live={live} history={steady} startDay={startDay} />
            {/* Once everything is loaded, so it never flashes by. */}
            {snapshotsLoaded && planLoaded && (
              <SetupSteps
                hasAccount
                hasPlan={!!plan}
                hasUpdate={(snapshots ?? []).length > 0}
              />
            )}
            <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2 lg:[&>:last-child:nth-child(odd)]:col-span-2">
              {layout.order
                .filter((id) => !layout.hidden.includes(id))
                .map((id) => (
                  <Fragment key={id}>{widgets[id]()}</Fragment>
                ))}
            </div>
            <button
              type="button"
              onClick={() => setChoosing(true)}
              className="mx-auto flex h-10 cursor-pointer items-center gap-1.5 rounded-xl px-4 text-[13px] font-semibold text-slate-500 hover:bg-slate-500/10 dark:text-slate-400"
            >
              <SlidersHorizontal aria-hidden className="size-4" />
              Choose widgets
            </button>
            <MilestoneParty worth={live.totals.netWorth} />
          </>
        )}

        <ChooseWidgets isOpen={choosing} onClose={() => setChoosing(false)} />
        <BreakdownModal
          open={breakdown}
          live={live}
          change={months[months.length - 1]?.change ?? 0}
          excludedCount={
            allAccounts.filter((a) => a.excludeFromAnalytics && !a.isClosed)
              .length
          }
          onClose={() => setBreakdown(null)}
        />
      </PageContainer>
    </PullToRefresh>
  );
}
