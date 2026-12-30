"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useSelector, useDispatch } from "react-redux";
import { RootState, AppDispatch } from "@/store";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import toast from "react-hot-toast";

import { PageContainer } from "@/components/ui/PageContainer";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyNote } from "@/components/wealth/Panel";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { Modal } from "@/components/ui/Modal";
import { NativeSelect } from "@/components/ui/NativeSelect";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { ListGrid, ListSkeleton } from "@/components/ui/ListCard";
import { linkedTransfers } from "@/lib/linkedTransfers";
import { useMoney } from "@/lib/useMoney";

// Icons
import {
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  Loader2,
  X,
  Plus,
  Target,
  Bell,
  Wallet,
  Layers,
  ArrowRightLeft,
} from "lucide-react";

import { PlanningStatusFilter } from "@/components/planning/PlanningStatusFilter";
import { useSwipe } from "@/lib/useSwipe";

// Redux Actions
import {
  createSimulationAction,
  deleteSimulationAction,
  fetchSimulations,
  updateSimulationAction,
} from "@/store/slices/simulationsSlice";
import {
  fetchGoals,
  addGoalAction,
  updateGoalAction,
  deleteGoalAction,
} from "@/store/slices/goalsSlice";
import {
  fetchExpiries,
  createExpiryAction,
  updateExpiryAction,
} from "@/store/slices/expiriesSlice";
import { fetchAccounts } from "@/store/slices/accountsSlice";
import { fetchTransactions } from "@/store/slices/transactionsSlice";
import {
  fetchYearlyExpenses,
  createYearlyExpense,
  updateYearlyExpense,
  deleteYearlyExpense,
  YearlyExpense,
} from "@/store/slices/yearlySlice";
import {
  fetchStrategy,
  addStrategyEntry,
  setStrategyEntries,
  removeStrategyEntry,
} from "@/store/slices/strategiesSlice";

// Shared Logic/Types
import { FinancialGoal, Simulation, Expiry, StrategyEntry } from "@repo/types";

// Modal Components
import { GoalCard } from "@/components/goals/GoalCard";
import { EditGoalModal } from "@/components/goals/EditGoalModal";
import { iconFor } from "@/lib/icons";
import { PartyModal } from "@/components/ui/PartyModal";
import { TopUpModal } from "@/components/goals/TopUpModal";
import { AddExpiryModal } from "@/components/expiries/AddExpiryModal";
import { fetchLendings } from "@/store/slices/lendingsSlice";
import { monthlyPlan } from "@/lib/plan";
import { goalMonthly } from "@/lib/goals";
import { CoverPanel } from "@/components/expiries/CoverPanel";
import { LendingTab } from "@/components/lendings/LendingTab";
import { MonthlyTab } from "@/components/planning/MonthlyTab";
import { fetchCategories } from "@/store/slices/categoriesSlice";
import { ExpiryCountdown } from "@/components/expiries/ExpiryCountdown";

type TabType =
  | "Expiries"
  | "Monthly"
  | "Yearly"
  | "Goals"
  | "Lent"
  | "Simulations";

const PLAN_TABS: TabType[] = [
  "Expiries",
  "Monthly",
  "Yearly",
  "Goals",
  "Lent",
  "Simulations",
];

const YEARLY_MONTHS = [
  { value: 1, short: "Jan", label: "January" },
  { value: 2, short: "Feb", label: "February" },
  { value: 3, short: "Mar", label: "March" },
  { value: 4, short: "Apr", label: "April" },
  { value: 5, short: "May", label: "May" },
  { value: 6, short: "Jun", label: "June" },
  { value: 7, short: "Jul", label: "July" },
  { value: 8, short: "Aug", label: "August" },
  { value: 9, short: "Sep", label: "September" },
  { value: 10, short: "Oct", label: "October" },
  { value: 11, short: "Nov", label: "November" },
  { value: 12, short: "Dec", label: "December" },
];

// Sub-components
import { SimulationCard } from "@/components/planning/SimulationCard";
import { YearlyExpenseCard } from "@/components/planning/YearlyExpenseCard";
import { AddYearlyExpenseModal } from "@/components/planning/AddYearlyExpenseModal";

function PlansDirectoryPageContent() {
  const dispatch = useDispatch<AppDispatch>();
  const money = useMoney();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();

  // The address says which tab is open, so links and "back" always agree.
  const wanted = searchParams.get("tab")?.toLowerCase();
  const activeTab =
    (wanted && PLAN_TABS.find((tab) => tab.toLowerCase().startsWith(wanted))) ||
    "Expiries";

  const {
    items: plans,
    loading: plansLoading,
    lastFetched: plansFetched,
    error: plansError,
  } = useSelector((state: RootState) => state.simulations);
  const {
    items: goals,
    loading: goalsLoading,
    lastFetched: goalsFetched,
    error: goalsError,
  } = useSelector((state: RootState) => state.goals);
  const {
    items: expiries,
    loading: expiriesLoading,
    lastFetched: expiriesFetched,
    error: expiriesError,
  } = useSelector((state: RootState) => state.expiries);
  const {
    items: yearlyExpenses,
    loading: yearlyLoading,
    lastFetched: yearlyFetched,
    error: yearlyError,
  } = useSelector((state: RootState) => state.yearlyExpenses);
  const { items: accounts } = useSelector((state: RootState) => state.accounts);
  const strategyCurrent = useSelector(
    (state: RootState) => state.strategies.current,
  );

  const [planToDelete, setPlanToDelete] = useState<string | null>(null);
  const [simFilter, setSimFilter] = useState<"ongoing" | "completed">(
    "ongoing",
  );
  const [goalFilter, setGoalFilter] = useState<"ongoing" | "completed">(
    "ongoing",
  );
  const [isProcessing, setIsProcessing] = useState(false);

  // Modals Local State
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [isTopUpModalOpen, setIsTopUpModalOpen] = useState(false);
  const [isAddingLending, setIsAddingLending] = useState(false);
  const [isAddingMonthly, setIsAddingMonthly] = useState(false);
  const [isExpiryModalOpen, setIsExpiryModalOpen] = useState(false);
  const [isYearlyModalOpen, setIsYearlyModalOpen] = useState(false);

  const [selectedExpiry, setSelectedExpiry] = useState<Expiry | null>(null);
  const [editingGoal, setEditingGoal] = useState<FinancialGoal | null>(null);
  const [topUpGoal, setTopUpGoal] = useState<FinancialGoal | null>(null);
  const [reachedGoal, setReachedGoal] = useState<FinancialGoal | null>(null);
  const [goalToDelete, setGoalToDelete] = useState<FinancialGoal | null>(null);
  const [isGoalDeleteModalOpen, setIsGoalDeleteModalOpen] = useState(false);

  const [editingYearly, setEditingYearly] = useState<YearlyExpense | null>(
    null,
  );
  const [yearlyToDelete, setYearlyToDelete] = useState<string | null>(null);
  const [yearlyAccountFilter, setYearlyAccountFilter] = useState<string>("all");
  const [selectedYearlyMonths, setSelectedYearlyMonths] = useState<number[]>(
    [],
  );
  const [transferModalAccount, setTransferModalAccount] = useState<{
    accountId: string;
    name: string;
    monthlyPlan: number;
  } | null>(null);
  const [selectedFromAccountId, setSelectedFromAccountId] =
    useState<string>("");
  const [transferDescription, setTransferDescription] = useState<string>("");
  const [isSyncingTransfer, setIsSyncingTransfer] = useState(false);

  useEffect(() => {
    const account = searchParams.get("account");
    if (account) setYearlyAccountFilter(account);
  }, [searchParams]);

  const handleTabChange = useCallback((tab: TabType) => {
    window.history.replaceState(null, "", `/plans?tab=${tab}`);
    window.scrollTo({ top: 0 });
  }, []);

  const swipeHandlers = useSwipe({
    onSwipeLeft: () => {
      const currentIndex = PLAN_TABS.indexOf(activeTab);
      if (currentIndex < PLAN_TABS.length - 1 && PLAN_TABS[currentIndex + 1]) {
        handleTabChange(PLAN_TABS[currentIndex + 1]!);
      }
    },
    onSwipeRight: () => {
      const currentIndex = PLAN_TABS.indexOf(activeTab);
      if (currentIndex > 0 && PLAN_TABS[currentIndex - 1]) {
        handleTabChange(PLAN_TABS[currentIndex - 1]!);
      }
    },
  });

  const loadPlans = useCallback(() => {
    void dispatch(fetchSimulations());
    void dispatch(fetchGoals());
    void dispatch(fetchExpiries());
    void dispatch(fetchYearlyExpenses());
    void dispatch(fetchAccounts());
    void dispatch(fetchTransactions());
    void dispatch(fetchStrategy());
    void dispatch(fetchLendings());
    void dispatch(fetchCategories());
  }, [dispatch]);

  useEffect(() => {
    if (user) loadPlans();
  }, [user, loadPlans]);

  const loadFailed = (
    <EmptyNote
      action={
        <Button size="sm" onClick={loadPlans}>
          Try again
        </Button>
      }
    >
      This could not be loaded. Check your connection and try again.
    </EmptyNote>
  );

  // Calculations
  const totalRequiredMonthly = useMemo(
    () => goals.reduce((sum, goal) => sum + goalMonthly(goal), 0),
    [goals],
  );

  const totalYearlyBurden = useMemo(() => {
    return (yearlyExpenses || []).reduce((acc: number, exp: YearlyExpense) => {
      const amount = Number(exp.yearlyAmount) || 0;
      return acc + amount / 12;
    }, 0);
  }, [yearlyExpenses]);

  const yearlyBurdenByAccount = useMemo(() => {
    const groups: Record<
      string,
      {
        accountId: string;
        name: string;
        amount: number;
        balance: number;
        expenses: YearlyExpense[];
      }
    > = {};
    (yearlyExpenses || []).forEach((exp: YearlyExpense) => {
      const accountId = exp.accountId || "unlinked";
      const account = (accounts || []).find((a) => a.id === accountId);
      const accountName = account?.name || exp.accountName || "Unlinked";
      const balance = account?.balance || 0;

      const monthlyAmount = (Number(exp.yearlyAmount) || 0) / 12;
      if (!groups[accountId]) {
        groups[accountId] = {
          accountId,
          name: accountName,
          amount: 0,
          balance,
          expenses: [],
        };
      }
      groups[accountId].amount += monthlyAmount;
      groups[accountId].expenses.push(exp);
    });

    Object.values(groups).forEach((g) => {
      g.expenses.sort((a, b) =>
        (a.title || "").localeCompare(b.title || "", undefined, {
          sensitivity: "base",
        }),
      );
    });

    return Object.values(groups).sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
    );
  }, [yearlyExpenses, accounts]);

  const effectiveAccountFilter = useMemo(() => {
    if (
      yearlyAccountFilter !== "all" &&
      !yearlyBurdenByAccount.some((g) => g.accountId === yearlyAccountFilter)
    ) {
      return "all";
    }
    return yearlyAccountFilter;
  }, [yearlyAccountFilter, yearlyBurdenByAccount]);

  const getMonthRange = useCallback((start: number, end: number): number[] => {
    const months: number[] = [];
    let m = start;
    while (true) {
      months.push(m);
      if (m === end || months.length >= 12) break;
      m = (m % 12) + 1;
    }
    return months;
  }, []);

  const handleYearlyMonthClick = useCallback(
    (monthValue: number) => {
      setSelectedYearlyMonths((prev) => {
        if (prev.length === 0) {
          return [monthValue];
        }
        if (prev.length === 1) {
          if (prev[0] === monthValue) {
            return [];
          }
          return getMonthRange(prev[0]!, monthValue);
        }
        return prev.includes(monthValue)
          ? prev.filter((m) => m !== monthValue)
          : [...prev, monthValue];
      });
    },
    [getMonthRange],
  );

  const yearlyRangeInfo = useMemo(() => {
    if (selectedYearlyMonths.length === 0) {
      return {
        months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
        monthCount: 12,
        rangeLabel: "Full Year",
      };
    }

    if (selectedYearlyMonths.length === 1) {
      const m = selectedYearlyMonths[0]!;
      return {
        months: selectedYearlyMonths,
        monthCount: 1,
        rangeLabel: `${YEARLY_MONTHS[m - 1]?.short || ""} (1m)`,
      };
    }

    return {
      months: selectedYearlyMonths,
      monthCount: selectedYearlyMonths.length,
      rangeLabel: `${selectedYearlyMonths.length} months`,
    };
  }, [selectedYearlyMonths]);

  const displayedAccountGroups = useMemo(() => {
    const baseGroups =
      effectiveAccountFilter === "all"
        ? yearlyBurdenByAccount
        : yearlyBurdenByAccount.filter(
            (g) => g.accountId === effectiveAccountFilter,
          );

    const isMonthFiltered = selectedYearlyMonths.length > 0;
    const monthSet = new Set(selectedYearlyMonths);
    const monthOrder = new Map<number, number>();
    selectedYearlyMonths.forEach((m, idx) => monthOrder.set(m, idx));

    return baseGroups
      .map((group) => {
        const filteredExpenses = isMonthFiltered
          ? group.expenses.filter((exp) =>
              exp.month ? monthSet.has(exp.month) : false,
            )
          : group.expenses;

        const sortedExpenses = [...filteredExpenses].sort((a, b) => {
          const orderA = a.month
            ? isMonthFiltered
              ? (monthOrder.get(a.month) ?? 99)
              : a.month
            : 99;
          const orderB = b.month
            ? isMonthFiltered
              ? (monthOrder.get(b.month) ?? 99)
              : b.month
            : 99;
          if (orderA !== orderB) return orderA - orderB;
          return (a.title || "").localeCompare(b.title || "", undefined, {
            sensitivity: "base",
          });
        });

        const neededTotal = sortedExpenses.reduce(
          (sum, exp) => sum + (Number(exp.yearlyAmount) || 0),
          0,
        );
        const currentBalance = group.balance || 0;
        const monthlyPlan = group.amount || 0;
        const projectedBalance =
          currentBalance + monthlyPlan * yearlyRangeInfo.monthCount;
        const gap = Math.max(0, neededTotal - projectedBalance);

        return {
          ...group,
          expenses: sortedExpenses,
          neededTotal,
          currentBalance,
          monthlyPlan,
          gap,
          projectedBalance,
        };
      })
      .filter((group) => group.expenses.length > 0);
  }, [
    yearlyBurdenByAccount,
    effectiveAccountFilter,
    selectedYearlyMonths,
    yearlyRangeInfo.monthCount,
  ]);

  const yearlyMonthCounts = useMemo(() => {
    const counts: Record<number, number> = {};
    (yearlyExpenses || []).forEach((exp: YearlyExpense) => {
      if (
        effectiveAccountFilter !== "all" &&
        (exp.accountId || "unlinked") !== effectiveAccountFilter
      ) {
        return;
      }
      if (exp.month && exp.month >= 1 && exp.month <= 12) {
        counts[exp.month] = (counts[exp.month] || 0) + 1;
      }
    });
    return counts;
  }, [yearlyExpenses, effectiveAccountFilter]);

  const yearlySummaryMetrics = useMemo(() => {
    const neededTotal = displayedAccountGroups.reduce(
      (sum, g) => sum + g.neededTotal,
      0,
    );
    const currentBalance = displayedAccountGroups.reduce(
      (sum, g) => sum + g.currentBalance,
      0,
    );
    const monthlyPlan = displayedAccountGroups.reduce(
      (sum, g) => sum + g.monthlyPlan,
      0,
    );
    const projectedBalance =
      currentBalance + monthlyPlan * yearlyRangeInfo.monthCount;
    const gap = Math.max(0, neededTotal - projectedBalance);
    const itemCount = displayedAccountGroups.reduce(
      (sum, g) => sum + g.expenses.length,
      0,
    );

    return {
      neededTotal,
      currentBalance,
      monthlyPlan,
      gap,
      projectedBalance,
      itemCount,
    };
  }, [displayedAccountGroups, yearlyRangeInfo.monthCount]);

  const liquidSourceAccounts = useMemo(() => {
    return (accounts || [])
      .filter(
        (acc) =>
          ["bank", "cash"].includes(acc.type) &&
          !acc.isClosed &&
          acc.id !== transferModalAccount?.accountId,
      )
      .sort((a, b) =>
        (a.name || "").localeCompare(b.name || "", undefined, {
          sensitivity: "base",
        }),
      );
  }, [accounts, transferModalAccount?.accountId]);

  const handleToggleAccountStrategyTransfer = useCallback(
    async (
      group: { accountId: string; name: string; monthlyPlan: number },
      existingEntry?: StrategyEntry,
    ) => {
      if (existingEntry) {
        setIsSyncingTransfer(true);
        try {
          await dispatch(removeStrategyEntry(existingEntry.id)).unwrap();
          toast.success(`Monthly transfer to ${group.name} removed`);
        } catch {
          toast.error("Could not remove the transfer");
        } finally {
          setIsSyncingTransfer(false);
        }
        return;
      }

      const availableSources = (accounts || [])
        .filter(
          (acc) =>
            ["bank", "cash"].includes(acc.type) &&
            !acc.isClosed &&
            acc.id !== group.accountId,
        )
        .sort((a, b) =>
          (a.name || "").localeCompare(b.name || "", undefined, {
            sensitivity: "base",
          }),
        );

      setSelectedFromAccountId(availableSources[0]?.id || "");
      setTransferDescription("");
      setTransferModalAccount({
        accountId: group.accountId,
        name: group.name,
        monthlyPlan: group.monthlyPlan,
      });
    },
    [accounts, dispatch],
  );

  const handleConfirmStrategyTransfer = async () => {
    if (!transferModalAccount || !selectedFromAccountId) {
      toast.error("Please choose the account to transfer from");
      return;
    }
    const fromAcc = accounts.find((a) => a.id === selectedFromAccountId);
    if (!fromAcc) {
      toast.error("Please choose the account to transfer from");
      return;
    }

    const monthlyAmt = Math.round(transferModalAccount.monthlyPlan);
    if (monthlyAmt <= 0) {
      toast.error("There is nothing to transfer yet");
      return;
    }

    setIsSyncingTransfer(true);
    try {
      const entryData: StrategyEntry = {
        id: `yearly-transfer-${transferModalAccount.accountId}`,
        amount: String(monthlyAmt),
        isMonthly: true,
        description: transferDescription.trim(),
        categoryId: "transfer",
        categoryName: "Internal Transfer",
        accountId: fromAcc.id,
        accountName: fromAcc.name,
        toAccountId: transferModalAccount.accountId,
        toAccountName: transferModalAccount.name,
        type: "transfer",
      };
      await dispatch(addStrategyEntry(entryData)).unwrap();
      toast.success(
        `Monthly transfer added: ${fromAcc.name} → ${transferModalAccount.name}`,
      );
      setTransferModalAccount(null);
      setSelectedFromAccountId("");
      setTransferDescription("");
    } catch {
      toast.error("Could not add the transfer");
    } finally {
      setIsSyncingTransfer(false);
    }
  };

  /**
   * The server saves the plan transfers that follow the bills together with the
   * bill. This only shows the same amounts here, without asking again.
   */
  const showLinkedTransfers = (
    accountIds: string[],
    bills: YearlyExpense[],
  ) => {
    const entries = strategyCurrent?.entries ?? [];
    const next = linkedTransfers(entries, bills, accountIds);
    if (next !== entries) dispatch(setStrategyEntries(next));
  };

  // Handlers
  const handleCreatePlan = async () => {
    setIsProcessing(true);
    try {
      // The next free number, also after one was deleted.
      const names = new Set(plans.map((p) => p.name));
      let number = plans.length + 1;
      while (names.has(`Simulation ${number}`)) number++;
      const newPlan = {
        name: `Simulation ${number}`,
        createdAt: new Date().toISOString(),
        accounts: [],
        expenses: [],
        status: "ongoing" as const,
      };
      const created = await dispatch(createSimulationAction(newPlan)).unwrap();
      toast.success("Simulation created");
      router.push(`/plans/${created.id}`);
    } catch {
      toast.error("Could not create the simulation");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleTogglePlanStatus = async (plan: Simulation) => {
    setIsProcessing(true);
    try {
      const newStatus: "ongoing" | "completed" =
        plan.status === "completed" ? "ongoing" : "completed";
      await dispatch(
        updateSimulationAction({ id: plan.id, data: { status: newStatus } }),
      ).unwrap();
      toast.success(
        newStatus === "completed"
          ? "Simulation completed"
          : "Simulation reopened",
      );
    } catch {
      toast.error("Could not update the simulation");
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePurgeSimulation = async (id: string) => {
    setIsProcessing(true);
    try {
      await dispatch(deleteSimulationAction({ id, purge: true })).unwrap();
      toast.success("Simulation deleted");
      setPlanToDelete(null);
    } catch {
      toast.error("Could not delete the simulation");
    } finally {
      setIsProcessing(false);
    }
  };

  const filteredPlans = useMemo(() => {
    return plans
      .filter((p: Simulation) => (p.status || "ongoing") === simFilter)
      .sort((a, b) =>
        (a.name || "").localeCompare(b.name || "", undefined, {
          sensitivity: "base",
        }),
      );
  }, [plans, simFilter]);

  const filteredGoals = useMemo(() => {
    return goals
      .filter((g: FinancialGoal) => {
        const isCompleted = g.currentAmount >= g.targetAmount;
        return goalFilter === "completed" ? isCompleted : !isCompleted;
      })
      .sort((a, b) =>
        (a.name || "").localeCompare(b.name || "", undefined, {
          sensitivity: "base",
        }),
      );
  }, [goals, goalFilter]);

  return (
    <div {...swipeHandlers} className="flex-1 flex flex-col min-h-0">
      <PageContainer>
        <PageHeader
          title="Plans"
          subtitle={
            activeTab === "Goals"
              ? totalRequiredMonthly > 0
                ? `Save ${formatCurrency(Math.round(totalRequiredMonthly))} a month to reach your goals`
                : "What you are saving for"
              : activeTab === "Monthly"
                ? "Bills you pay every month"
                : activeTab === "Yearly"
                  ? `Set aside ${formatCurrency(Math.round(totalYearlyBurden))} a month for your yearly bills`
                  : activeTab === "Expiries"
                    ? "Policies and documents to renew"
                    : activeTab === "Lent"
                      ? "Money between you and others"
                      : "Try out a big expense before you spend"
          }
          className="space-y-2"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-3">
            <div
              data-no-swipe
              data-tab-scroll
              className="flex items-center gap-1 bg-slate-100 dark:bg-white/5 p-1 rounded-xl h-11 w-full sm:w-auto overflow-x-auto no-scrollbar"
            >
              {PLAN_TABS.map((tab) => (
                <Button
                  key={tab}
                  type="button"
                  variant="ghost"
                  onClick={() => handleTabChange(tab)}
                  className={`flex-1 sm:flex-none shrink-0 px-2 sm:px-4 h-full rounded-lg text-sm font-semibold tracking-normal transition-all ${
                    activeTab === tab
                      ? "bg-white dark:bg-slate-800 text-primary shadow-sm"
                      : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {tab}
                </Button>
              ))}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              {activeTab === "Simulations" && (
                <Button
                  onClick={handleCreatePlan}
                  disabled={isProcessing}
                  size="sm"
                  className="w-full sm:w-auto"
                  leftIcon={
                    isProcessing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Plus className="w-3.5 h-3.5" />
                    )
                  }
                >
                  {isProcessing ? "Adding..." : "Add simulation"}
                </Button>
              )}
              {activeTab === "Goals" && (
                <Button
                  onClick={() => {
                    setEditingGoal(null);
                    setIsGoalModalOpen(true);
                  }}
                  disabled={isProcessing}
                  size="sm"
                  className="w-full sm:w-auto"
                  leftIcon={<Target className="w-3.5 h-3.5" />}
                >
                  Add goal
                </Button>
              )}
              {activeTab === "Expiries" && (
                <Button
                  onClick={() => {
                    setSelectedExpiry(null);
                    setIsExpiryModalOpen(true);
                  }}
                  disabled={isProcessing}
                  size="sm"
                  className="w-full sm:w-auto"
                  leftIcon={<Bell className="w-3.5 h-3.5" />}
                >
                  Add expiry
                </Button>
              )}
              {activeTab === "Lent" && (
                <Button
                  onClick={() => setIsAddingLending(true)}
                  size="sm"
                  className="w-full sm:w-auto"
                  leftIcon={<Plus className="w-3.5 h-3.5" />}
                >
                  Add entry
                </Button>
              )}
              {activeTab === "Monthly" && (
                <Button
                  onClick={() => setIsAddingMonthly(true)}
                  size="sm"
                  className="w-full sm:w-auto"
                  leftIcon={<Plus className="w-3.5 h-3.5" />}
                >
                  Add monthly bill
                </Button>
              )}
              {activeTab === "Yearly" && (
                <Button
                  onClick={() => {
                    setEditingYearly(null);
                    setIsYearlyModalOpen(true);
                  }}
                  disabled={isProcessing}
                  size="sm"
                  className="w-full sm:w-auto"
                  leftIcon={<Plus className="w-3.5 h-3.5" />}
                >
                  Add yearly bill
                </Button>
              )}
            </div>
          </div>
        </PageHeader>

        <div className="relative">
          {activeTab === "Simulations" && (
            <div key="simulations" className="animate-in fade-in duration-150">
              <div data-no-swipe className="space-y-3">
                <div className="space-y-4">
                  <PlanningStatusFilter
                    activeStatus={simFilter}
                    onChange={setSimFilter}
                    options={[
                      { value: "ongoing", label: "Active" },
                      { value: "completed", label: "Completed" },
                    ]}
                  />

                  {!plansFetched && !plansLoading && plansError ? (
                    loadFailed
                  ) : plansLoading || !plansFetched ? (
                    <ListSkeleton />
                  ) : filteredPlans.length === 0 ? (
                    <div className="py-10 text-center border border-dashed border-slate-200 dark:border-white/10 rounded-xl bg-white/50 dark:bg-slate-900/50">
                      <p className="text-xs font-bold text-slate-400">
                        {simFilter === "completed"
                          ? "No completed simulations yet"
                          : "Try a trip or a car here first."}
                      </p>
                      {simFilter === "ongoing" && (
                        <Button
                          onClick={handleCreatePlan}
                          variant="outline"
                          size="sm"
                          leftIcon={<Plus className="w-3.5 h-3.5" />}
                          className="w-auto mt-4"
                        >
                          Add simulation
                        </Button>
                      )}
                    </div>
                  ) : (
                    <ListGrid>
                      {filteredPlans.map((plan: Simulation) => (
                        <SimulationCard
                          key={plan.id}
                          plan={plan}
                          onToggle={() => handleTogglePlanStatus(plan)}
                          onDelete={() => setPlanToDelete(plan.id)}
                        />
                      ))}
                    </ListGrid>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === "Goals" && (
            <div key="goals" className="animate-in fade-in duration-150">
              <div data-no-swipe className="space-y-3">
                <div className="space-y-4">
                  <PlanningStatusFilter
                    activeStatus={goalFilter}
                    onChange={setGoalFilter}
                    options={[
                      { value: "ongoing", label: "Active" },
                      { value: "completed", label: "Completed" },
                    ]}
                  />

                  {!goalsFetched && !goalsLoading && goalsError ? (
                    loadFailed
                  ) : goalsLoading || !goalsFetched ? (
                    <ListSkeleton />
                  ) : filteredGoals.length === 0 ? (
                    <EmptyState
                      icon={<Target className="size-8" />}
                      title={
                        goalFilter === "completed"
                          ? "No completed goals"
                          : "No goals yet"
                      }
                      subtitle={
                        goalFilter === "completed"
                          ? "Goals you reach are listed here."
                          : "See how much to save each month."
                      }
                      actionText={
                        goalFilter === "ongoing" ? "Add goal" : undefined
                      }
                      onAction={
                        goalFilter === "ongoing"
                          ? () => {
                              setEditingGoal(null);
                              setIsGoalModalOpen(true);
                            }
                          : undefined
                      }
                      actionIcon={<Plus className="w-3.5 h-3.5" />}
                    />
                  ) : (
                    <ListGrid>
                      {filteredGoals.map((goal: FinancialGoal) => (
                        <GoalCard
                          key={goal.id}
                          goal={goal}
                          onTopUp={(g) => {
                            setTopUpGoal(g);
                            setIsTopUpModalOpen(true);
                          }}
                          onEdit={(g) => {
                            setEditingGoal(g);
                            setIsGoalModalOpen(true);
                          }}
                          onDelete={(g) => {
                            setGoalToDelete(g);
                            setIsGoalDeleteModalOpen(true);
                          }}
                        />
                      ))}
                    </ListGrid>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === "Expiries" && (
            <div key="expiries" className="animate-in fade-in duration-150">
              <div data-no-swipe className="space-y-3">
                {!expiriesFetched && !expiriesLoading && expiriesError ? (
                  loadFailed
                ) : expiriesLoading || !expiriesFetched ? (
                  <ListSkeleton />
                ) : (
                  <div className="bg-transparent">
                    <CoverPanel
                      expiries={expiries}
                      plan={monthlyPlan(strategyCurrent)}
                    />
                    <ExpiryCountdown
                      expiries={expiries}
                      onEdit={(expiry) => {
                        setSelectedExpiry(expiry);
                        setIsExpiryModalOpen(true);
                      }}
                    />
                  </div>
                )}
              </div>
            </div>
          )}
          {activeTab === "Lent" && (
            <div key="lent" className="animate-in fade-in duration-150">
              <LendingTab
                adding={isAddingLending}
                onAdd={() => setIsAddingLending(true)}
                onAdded={() => setIsAddingLending(false)}
              />
            </div>
          )}
          {activeTab === "Monthly" && (
            <div key="monthly" className="animate-in fade-in duration-150">
              <MonthlyTab
                adding={isAddingMonthly}
                onAdded={() => setIsAddingMonthly(false)}
              />
            </div>
          )}
          {activeTab === "Yearly" && (
            <div key="yearly" className="animate-in fade-in duration-150">
              <div className="space-y-3">
                {yearlyBurdenByAccount.length > 0 && (
                  <div
                    data-no-swipe
                    className="p-1 sm:p-1.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-white/5 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar"
                  >
                    <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 overflow-x-auto no-scrollbar py-0.5">
                      {yearlyBurdenByAccount.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setYearlyAccountFilter("all")}
                          className={`flex items-center gap-1.5 px-2.5 sm:px-3 min-h-8 whitespace-nowrap rounded-xl text-xs font-semibold transition-all shrink-0 cursor-pointer select-none active:scale-95 ${
                            effectiveAccountFilter === "all"
                              ? "bg-primary text-white shadow-xs shadow-primary/20"
                              : "bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                          }`}
                        >
                          <Layers className="size-3 shrink-0" />
                          <span>All</span>
                          <span
                            className={`text-xs px-1.5 py-0.2 rounded-full font-bold ${
                              effectiveAccountFilter === "all"
                                ? "bg-white/20 text-white"
                                : "bg-slate-100 dark:bg-white/10 text-slate-500"
                            }`}
                          >
                            {yearlyExpenses.length}
                          </span>
                        </button>
                      )}

                      {yearlyBurdenByAccount.map((group, idx) => {
                        const isSelected =
                          effectiveAccountFilter === group.accountId;
                        return (
                          <button
                            key={
                              group.accountId
                                ? `filter-${group.accountId}`
                                : `filter-${idx}`
                            }
                            type="button"
                            onClick={() => {
                              setYearlyAccountFilter((prev) =>
                                prev === group.accountId
                                  ? "all"
                                  : group.accountId,
                              );
                            }}
                            className={`flex items-center gap-1.5 px-2.5 sm:px-3 min-h-8 whitespace-nowrap rounded-xl text-xs font-semibold transition-all shrink-0 cursor-pointer select-none active:scale-95 ${
                              isSelected
                                ? "bg-primary text-white shadow-xs shadow-primary/20"
                                : "bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                            }`}
                          >
                            <Wallet className="size-3 shrink-0" />
                            <span>{group.name}</span>
                            <span
                              className={`text-xs px-1.5 py-0.2 rounded-full font-bold ${
                                isSelected
                                  ? "bg-white/20 text-white"
                                  : "bg-slate-100 dark:bg-white/10 text-slate-500"
                              }`}
                            >
                              {group.expenses.length}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Total Monthly Allocation Pill */}
                    <div className="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-xl bg-primary/10 text-primary border border-primary/15 shrink-0 text-right">
                      <span className="text-badge text-slate-400">
                        Set aside:
                      </span>
                      <span className="text-kpi-sm text-primary">
                        {formatCurrency(Math.round(totalYearlyBurden))}/mo
                      </span>
                    </div>
                  </div>
                )}

                {/* Month Filter, Current-Month Toggle & Clean 2-Card Summary */}
                {yearlyExpenses.length > 0 && (
                  <div className="space-y-2.5">
                    <div
                      data-no-swipe
                      className="p-1 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-white/5 flex items-center gap-1 overflow-x-auto no-scrollbar"
                    >
                      {YEARLY_MONTHS.map((m) => {
                        const count = yearlyMonthCounts[m.value] || 0;
                        const isSelected = selectedYearlyMonths.includes(
                          m.value,
                        );
                        return (
                          <button
                            key={m.value}
                            type="button"
                            onClick={() => handleYearlyMonthClick(m.value)}
                            className={`flex items-center gap-1 px-2.5 min-h-8 rounded-xl text-xs font-semibold transition-all shrink-0 cursor-pointer select-none active:scale-95 ${
                              isSelected
                                ? "bg-primary text-white shadow-xs shadow-primary/20"
                                : "bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                            }`}
                          >
                            <span>{m.short}</span>
                            {count > 0 && (
                              <span
                                className={`text-xs px-1.5 py-0.2 rounded-full font-bold ${
                                  isSelected
                                    ? "bg-white/20 text-white"
                                    : "bg-primary/10 text-primary"
                                }`}
                              >
                                {count}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {selectedYearlyMonths.length === 0 && (
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
                        Tap one month, or two for a range.
                      </p>
                    )}

                    {/* What the chosen months cost and whether the money is there. */}
                    {selectedYearlyMonths.length > 0 && (
                      <section className="rounded-2xl border border-slate-200/70 bg-white p-3.5 shadow-sm sm:p-4 dark:border-white/10 dark:bg-slate-900">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedYearlyMonths([])}
                            aria-label={`Clear ${yearlyRangeInfo.rangeLabel}`}
                            className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-primary/10 px-2.5 text-xs font-semibold whitespace-nowrap text-primary"
                          >
                            {yearlyRangeInfo.rangeLabel}
                            <X aria-hidden className="size-3.5" />
                          </button>
                          <CoverBadge gap={yearlySummaryMetrics.gap} />
                        </div>
                        <CoverFigures
                          className="mt-3"
                          needed={yearlySummaryMetrics.neededTotal}
                          balance={yearlySummaryMetrics.currentBalance}
                          expected={yearlySummaryMetrics.projectedBalance}
                        />
                        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--chart-grid)]">
                          <div
                            className="h-full rounded-full bg-[var(--chart-3)]"
                            style={{
                              width: `${yearlySummaryMetrics.neededTotal > 0 ? Math.max(0, Math.min(100, (yearlySummaryMetrics.currentBalance / yearlySummaryMetrics.neededTotal) * 100)) : 100}%`,
                            }}
                          />
                        </div>
                        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                          {yearlySummaryMetrics.itemCount}{" "}
                          {yearlySummaryMetrics.itemCount === 1
                            ? "bill"
                            : "bills"}
                          , saving{" "}
                          {money.short(yearlySummaryMetrics.monthlyPlan)} a
                          month
                        </p>
                      </section>
                    )}
                  </div>
                )}

                {!yearlyFetched && !yearlyLoading && yearlyError ? (
                  loadFailed
                ) : yearlyLoading || !yearlyFetched ? (
                  <ListSkeleton />
                ) : yearlyExpenses.length === 0 ? (
                  <EmptyState
                    icon={<TrendingUp className="size-8" />}
                    title="No yearly bills yet"
                    subtitle="See how much to set aside each month."
                    actionText="Add yearly bill"
                    onAction={() => {
                      setEditingYearly(null);
                      setIsYearlyModalOpen(true);
                    }}
                    actionIcon={<Plus className="w-3.5 h-3.5" />}
                  />
                ) : displayedAccountGroups.length === 0 ? (
                  <div className="py-10 text-center border border-dashed border-slate-200 dark:border-white/10 rounded-xl bg-white/50 dark:bg-slate-900/50">
                    <p className="text-xs font-bold text-slate-400">
                      No yearly bills match this filter
                    </p>
                    <Button
                      onClick={() => {
                        setYearlyAccountFilter("all");
                        setSelectedYearlyMonths([]);
                      }}
                      variant="outline"
                      size="sm"
                      className="w-auto mt-4"
                    >
                      Clear filters
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {displayedAccountGroups.map((group, groupIdx) => {
                      const existingTransferEntry = (
                        strategyCurrent?.entries || []
                      ).find(
                        (e) =>
                          e.type === "transfer" &&
                          (e.id === `yearly-transfer-${group.accountId}` ||
                            (e.toAccountId === group.accountId &&
                              e.id?.startsWith("yearly-transfer-"))),
                      );

                      return (
                        <div
                          key={
                            group.accountId
                              ? `account-group-${group.accountId}`
                              : `account-group-${groupIdx}`
                          }
                          className="space-y-3"
                        >
                          {/* Account Dividing Header */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5 bg-slate-50/80 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-white/5">
                            <div className="flex items-center justify-between sm:justify-start gap-2 min-w-0 flex-wrap">
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="size-7 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 border border-primary/10">
                                  <Wallet className="size-3.5" />
                                </div>
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                  {group.name}
                                </h3>
                                {selectedYearlyMonths.length > 0 &&
                                displayedAccountGroups.length > 1 ? (
                                  <CoverBadge gap={group.gap} />
                                ) : (
                                  <Badge>{group.expenses.length}</Badge>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-xs tabular-nums font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-lg">
                                  {formatCurrency(
                                    Math.round(group.monthlyPlan),
                                  )}
                                  /mo
                                </span>
                                {group.accountId !== "unlinked" && (
                                  <button
                                    type="button"
                                    disabled={isSyncingTransfer}
                                    onClick={() =>
                                      handleToggleAccountStrategyTransfer(
                                        group,
                                        existingTransferEntry,
                                      )
                                    }
                                    title={
                                      existingTransferEntry
                                        ? `Active in Strategies (${existingTransferEntry.accountName} → ${group.name}). Tap to remove.`
                                        : `Create monthly transfer to ${group.name} in Strategies`
                                    }
                                    className={`inline-flex items-center gap-1.5 px-2 min-h-8 whitespace-nowrap rounded-lg text-xs font-semibold border transition-all cursor-pointer select-none active:scale-95 disabled:opacity-50 ${
                                      existingTransferEntry
                                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                                        : "bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200/70 dark:border-white/10 hover:border-primary/40 hover:text-primary"
                                    }`}
                                  >
                                    <ArrowRightLeft className="size-2.5 shrink-0" />
                                    <span className="truncate max-w-[120px]">
                                      {existingTransferEntry
                                        ? `From ${existingTransferEntry.accountName}`
                                        : "Monthly transfer"}
                                    </span>
                                    <span
                                      className={`w-5 h-3 rounded-full relative transition-colors shrink-0 ${
                                        existingTransferEntry
                                          ? "bg-emerald-500"
                                          : "bg-slate-300 dark:bg-slate-700"
                                      }`}
                                    >
                                      <span
                                        className={`absolute top-0.5 size-2 rounded-full bg-white transition-transform ${
                                          existingTransferEntry
                                            ? "left-2.5"
                                            : "left-0.5"
                                        }`}
                                      />
                                    </span>
                                  </button>
                                )}
                              </div>
                            </div>

                            {selectedYearlyMonths.length > 0 &&
                              displayedAccountGroups.length > 1 && (
                                <div className="flex items-center gap-3 border-t border-slate-200/60 pt-2.5 sm:border-t-0 sm:pt-0 dark:border-white/5">
                                  <CoverFigures
                                    className="flex-1"
                                    needed={group.neededTotal}
                                    balance={group.currentBalance}
                                    expected={group.projectedBalance}
                                  />
                                </div>
                              )}
                          </div>

                          <ListGrid>
                            {group.expenses.map(
                              (exp: YearlyExpense, expIdx) => (
                                <YearlyExpenseCard
                                  key={
                                    exp.id ||
                                    `yearly-exp-${group.accountId}-${expIdx}`
                                  }
                                  expense={exp}
                                  onEdit={(data) => {
                                    setEditingYearly(data);
                                    setIsYearlyModalOpen(true);
                                  }}
                                  onDelete={(id) => setYearlyToDelete(id)}
                                />
                              ),
                            )}
                          </ListGrid>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Modals - Plans */}
        <ConfirmModal
          isOpen={!!planToDelete}
          onCancel={() => setPlanToDelete(null)}
          onConfirm={() => {
            if (planToDelete) {
              handlePurgeSimulation(planToDelete);
            }
          }}
          title="Delete simulation?"
          message="Your real accounts do not change."
          confirmText="Delete"
          isDestructive={true}
        />

        {/* Modals - Goals */}
        <EditGoalModal
          isOpen={isGoalModalOpen}
          onClose={() => setIsGoalModalOpen(false)}
          editingGoal={editingGoal}
          onSave={async (id, data) => {
            setIsProcessing(true);
            try {
              if (id && editingGoal) {
                await dispatch(
                  updateGoalAction({
                    id,
                    data,
                  }),
                ).unwrap();
                toast.success("Goal updated");
              } else if (user) {
                await dispatch(
                  addGoalAction({
                    userId: user.uid,
                    name: data.name,
                    targetAmount: data.targetAmount,
                    currentAmount: 0,
                    targetDate: data.targetDate,
                    icon: data.icon,
                    startDate: new Date().toISOString(),
                    category: "General",
                  }),
                ).unwrap();
                toast.success("Goal added");
              }
              setIsGoalModalOpen(false);
            } finally {
              setIsProcessing(false);
            }
          }}
        />

        <PartyModal
          isOpen={!!reachedGoal}
          onClose={() => setReachedGoal(null)}
          icon={iconFor(reachedGoal?.icon, [reachedGoal?.name], Target)}
          title="Goal reached!"
        >
          You saved everything for {reachedGoal?.name}.
        </PartyModal>
        <TopUpModal
          isOpen={isTopUpModalOpen}
          onClose={() => setIsTopUpModalOpen(false)}
          goal={topUpGoal}
          onSave={async (amount) => {
            if (topUpGoal) {
              setIsProcessing(true);
              try {
                await dispatch(
                  updateGoalAction({
                    id: topUpGoal.id,
                    data: { currentAmount: topUpGoal.currentAmount + amount },
                  }),
                ).unwrap();
                setIsTopUpModalOpen(false);
                const { currentAmount, targetAmount } = topUpGoal;
                if (
                  currentAmount < targetAmount &&
                  currentAmount + amount >= targetAmount
                ) {
                  setReachedGoal(topUpGoal);
                } else {
                  toast.success(
                    `₹${amount.toLocaleString("en-IN")} added to ${topUpGoal.name}`,
                  );
                }
              } finally {
                setIsProcessing(false);
              }
            }
          }}
        />

        <ConfirmModal
          isOpen={isGoalDeleteModalOpen}
          onCancel={() => setIsGoalDeleteModalOpen(false)}
          onConfirm={async () => {
            if (goalToDelete) {
              setIsProcessing(true);
              try {
                await dispatch(
                  deleteGoalAction({
                    id: goalToDelete.id,
                    purge:
                      goalToDelete.currentAmount >= goalToDelete.targetAmount,
                  }),
                ).unwrap();
                toast.success("Goal deleted");
                setIsGoalDeleteModalOpen(false);
              } catch {
                toast.error("Could not delete the goal");
              } finally {
                setIsProcessing(false);
              }
            }
          }}
          title="Delete goal?"
          message={`"${goalToDelete?.name ?? ""}" is deleted. The money in your accounts does not change.`}
          confirmText="Delete"
          isDestructive={true}
        />

        <AddExpiryModal
          isOpen={isExpiryModalOpen}
          onClose={() => {
            setIsExpiryModalOpen(false);
            setSelectedExpiry(null);
          }}
          onSave={async (data) => {
            setIsProcessing(true);
            try {
              if (selectedExpiry) {
                await dispatch(
                  updateExpiryAction({ id: selectedExpiry.id, data }),
                ).unwrap();
                toast.success("Expiry saved");
              } else {
                await dispatch(createExpiryAction(data)).unwrap();
                toast.success("Expiry added");
              }
              setIsExpiryModalOpen(false);
            } finally {
              setIsProcessing(false);
            }
          }}
          expiry={selectedExpiry}
        />

        {/* Modals - Yearly Expenses */}
        <AddYearlyExpenseModal
          isOpen={isYearlyModalOpen}
          onClose={() => {
            setIsYearlyModalOpen(false);
            setEditingYearly(null);
          }}
          editingExpense={editingYearly}
          onSave={async (data) => {
            setIsProcessing(true);
            try {
              if (editingYearly) {
                const updated = await dispatch(
                  updateYearlyExpense({ id: editingYearly.id, data }),
                ).unwrap();
                const nextExpenses = yearlyExpenses.map((exp) =>
                  exp.id === editingYearly.id ? updated : exp,
                );
                showLinkedTransfers(
                  [editingYearly.accountId, data.accountId],
                  nextExpenses,
                );
                toast.success("Yearly bill saved");
              } else {
                const created = await dispatch(
                  createYearlyExpense(data),
                ).unwrap();
                const nextExpenses = [...yearlyExpenses, created];
                showLinkedTransfers(
                  [created.accountId || data.accountId],
                  nextExpenses,
                );
                toast.success("Yearly bill added");
              }
              setIsYearlyModalOpen(false);
              setEditingYearly(null);
            } finally {
              setIsProcessing(false);
            }
          }}
        />

        <ConfirmModal
          isOpen={!!yearlyToDelete}
          onCancel={() => setYearlyToDelete(null)}
          onConfirm={async () => {
            if (yearlyToDelete) {
              setIsProcessing(true);
              try {
                const deletedItem = yearlyExpenses.find(
                  (exp) => exp.id === yearlyToDelete,
                );
                await dispatch(deleteYearlyExpense(yearlyToDelete)).unwrap();
                if (deletedItem?.accountId) {
                  const nextExpenses = yearlyExpenses.filter(
                    (exp) => exp.id !== yearlyToDelete,
                  );
                  showLinkedTransfers([deletedItem.accountId], nextExpenses);
                }
                toast.success("Yearly bill deleted");
                setYearlyToDelete(null);
              } catch {
                toast.error("Could not delete the yearly bill");
              } finally {
                setIsProcessing(false);
              }
            }
          }}
          isDestructive={true}
          title="Delete yearly bill?"
          message="It no longer counts towards your monthly amount."
          confirmText="Delete"
        />

        {/* Strategy Transfer Source Account Modal */}
        <Modal
          isOpen={!!transferModalAccount}
          onClose={() => {
            if (!isSyncingTransfer) {
              setTransferModalAccount(null);
              setSelectedFromAccountId("");
            }
          }}
          title="Add a monthly transfer"
          maxWidth="max-w-sm"
          footer={
            <div className="flex gap-2.5 w-full">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setTransferModalAccount(null);
                  setSelectedFromAccountId("");
                }}
                className="flex-1"
                disabled={isSyncingTransfer}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleConfirmStrategyTransfer}
                isLoading={isSyncingTransfer}
                disabled={
                  !selectedFromAccountId || liquidSourceAccounts.length === 0
                }
                className="flex-[2]"
                leftIcon={<ArrowRightLeft className="w-4 h-4" />}
              >
                Add transfer
              </Button>
            </div>
          }
        >
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-xs font-semibold text-slate-400 block">
                  To account
                </span>
                <span className="text-xs font-bold text-slate-900 dark:text-white truncate block">
                  {transferModalAccount?.name}
                </span>
              </div>
              <div className="text-right shrink-0">
                <span className="text-xs font-semibold text-slate-400 block">
                  Monthly
                </span>
                <span className="text-kpi-sm text-primary">
                  {formatCurrency(
                    Math.round(transferModalAccount?.monthlyPlan || 0),
                  )}
                  /mo
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
                From account
              </label>
              {liquidSourceAccounts.length === 0 ? (
                <p className="text-xs font-bold text-rose-500 p-2 rounded-xl bg-rose-500/10 border border-rose-500/20">
                  Add another bank or cash account first.
                </p>
              ) : (
                <NativeSelect
                  value={selectedFromAccountId}
                  onChange={(e) => setSelectedFromAccountId(e.target.value)}
                >
                  {liquidSourceAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} (₹{acc.balance.toLocaleString("en-IN")})
                    </option>
                  ))}
                </NativeSelect>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
                Note (optional)
              </label>
              <Input
                type="text"
                value={transferDescription}
                onChange={(e) => setTransferDescription(e.target.value)}
                placeholder="e.g. For yearly bills"
                maxLength={100}
              />
            </div>
          </div>
        </Modal>
      </PageContainer>
    </div>
  );
}

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  actionText?: string;
  onAction?: () => void;
  actionIcon?: React.ReactNode;
}

function EmptyState({
  icon,
  title,
  subtitle,
  actionText,
  onAction,
  actionIcon,
}: EmptyStateProps) {
  return (
    <div className="px-4 py-12 text-center border border-dashed border-slate-200 dark:border-white/10 rounded-2xl bg-white/50 dark:bg-slate-900/50">
      <div className="size-16 mx-auto rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-4">
        {icon}
      </div>
      <h3 className="text-base font-bold mb-1">{title}</h3>
      <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs mx-auto mb-5">
        {subtitle}
      </p>
      {actionText && onAction && (
        <Button
          onClick={onAction}
          variant="outline"
          size="sm"
          leftIcon={actionIcon}
          className="w-auto"
        >
          {actionText}
        </Button>
      )}
    </div>
  );
}

import { Suspense } from "react";

export default function PlansDirectoryPage() {
  return (
    <Suspense
      fallback={
        <PageContainer>
          <div className="space-y-3 mb-8">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-4 w-64" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-32 w-full rounded-2xl" />
            ))}
          </div>
        </PageContainer>
      }
    >
      <PlansDirectoryPageContent />
    </Suspense>
  );
}

function CoverBadge({ gap }: { gap: number }) {
  const money = useMoney();
  return gap <= 0 ? (
    <Badge tone="green" icon={CheckCircle2}>
      Covered
    </Badge>
  ) : (
    <Badge tone="amber" icon={AlertTriangle}>
      Short {money.short(gap)}
    </Badge>
  );
}

/** Three equal columns, so no figure moves to another line. */
function CoverFigures({
  needed,
  balance,
  expected,
  className = "",
}: {
  needed: number;
  balance: number;
  expected: number;
  className?: string;
}) {
  const money = useMoney();
  return (
    <dl className={`grid grid-cols-3 gap-3 ${className}`}>
      {[
        ["Needed", needed, ""],
        ["Have now", balance, ""],
        [
          "By then",
          expected,
          expected >= needed
            ? "text-emerald-700 dark:text-emerald-400"
            : "text-rose-600 dark:text-rose-400",
        ],
      ].map(([label, amount, color]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs whitespace-nowrap text-slate-500 dark:text-slate-400">
            {label}
          </dt>
          <dd
            className={`mt-0.5 text-sm font-bold whitespace-nowrap tabular-nums sm:text-base ${color || "text-slate-900 dark:text-white"}`}
          >
            {money.short(Number(amount))}
          </dd>
        </div>
      ))}
    </dl>
  );
}
