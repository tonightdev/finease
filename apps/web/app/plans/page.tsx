"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useSelector, useDispatch } from "react-redux";
import { RootState, AppDispatch } from "@/store";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { useAuth } from "@/components/auth/AuthProvider";
import toast from "react-hot-toast";

import { PageContainer } from "@/components/ui/PageContainer";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { LoadingOverlay } from "@/components/ui/LoadingOverlay";
import { Modal } from "@/components/ui/Modal";
import { NativeSelect } from "@/components/ui/NativeSelect";
import { Input } from "@/components/ui/Input";

// Icons
import {
  TrendingUp,
  Loader2,
  Zap,
  Plus,
  Trash2,
  Target,
  Bell,
  CheckCircle2,
  RefreshCw,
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
  updateStrategyEntry,
  removeStrategyEntry,
} from "@/store/slices/strategiesSlice";

// Shared Logic/Types
import {
  FinancialGoal,
  Simulation,
  SimAccount,
  SimExpense,
  Expiry,
  StrategyEntry,
} from "@repo/types";

// Modal Components
import { GoalCard } from "@/components/goals/GoalCard";
import { EditGoalModal } from "@/components/goals/EditGoalModal";
import { TopUpModal } from "@/components/goals/TopUpModal";
import { AddExpiryModal } from "@/components/expiries/AddExpiryModal";
import { ExpiryCountdown } from "@/components/expiries/ExpiryCountdown";

type TabType = "Expiries" | "Yearly" | "Goals" | "Simulations";

const PLAN_TABS: TabType[] = ["Expiries", "Yearly", "Goals", "Simulations"];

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
import { YearlyExpenseCard } from "@/components/planning/YearlyExpenseCard";
import { AddYearlyExpenseModal } from "@/components/planning/AddYearlyExpenseModal";

function PlansDirectoryPageContent() {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();

  // Tab State
  const [activeTab, setActiveTab] = useState<TabType>("Expiries");

  const {
    items: plans,
    loading: plansLoading,
    lastFetched: plansFetched,
  } = useSelector((state: RootState) => state.simulations);
  const {
    items: goals,
    loading: goalsLoading,
    lastFetched: goalsFetched,
  } = useSelector((state: RootState) => state.goals);
  const {
    items: expiries,
    loading: expiriesLoading,
    lastFetched: expiriesFetched,
  } = useSelector((state: RootState) => state.expiries);
  const {
    items: yearlyExpenses,
    loading: yearlyLoading,
    lastFetched: yearlyFetched,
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
  const [isNavigating, setIsNavigating] = useState(false);
  const [navMessage, setNavMessage] = useState("");

  // Modals Local State
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [isTopUpModalOpen, setIsTopUpModalOpen] = useState(false);
  const [isExpiryModalOpen, setIsExpiryModalOpen] = useState(false);
  const [isYearlyModalOpen, setIsYearlyModalOpen] = useState(false);

  const [selectedExpiry, setSelectedExpiry] = useState<Expiry | null>(null);
  const [editingGoal, setEditingGoal] = useState<FinancialGoal | null>(null);
  const [topUpGoal, setTopUpGoal] = useState<FinancialGoal | null>(null);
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

  // Sync tab with URL parameter
  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam) {
      const match = PLAN_TABS.find(
        (t) =>
          t.toLowerCase() === tabParam.toLowerCase() ||
          t.toLowerCase().startsWith(tabParam.toLowerCase()),
      );
      if (match) {
        setActiveTab(match);
      }
    }
    const accParam = searchParams.get("account");
    if (accParam) {
      setYearlyAccountFilter(accParam);
    }
  }, [searchParams]);

  const handleTabChange = useCallback((tab: TabType) => {
    setActiveTab(tab);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `/plans?tab=${tab}`);
    }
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

  useEffect(() => {
    if (user) {
      dispatch(fetchSimulations());
      dispatch(fetchGoals());
      dispatch(fetchExpiries());
      dispatch(fetchYearlyExpenses());
      dispatch(fetchAccounts());
      dispatch(fetchTransactions());
      dispatch(fetchStrategy());
    }
  }, [user, dispatch]);

  // Calculations
  const calculateGap = useCallback((goal: FinancialGoal) => {
    const today = new Date();
    const targetDate = new Date(goal.targetDate);
    const monthsRemaining =
      (targetDate.getFullYear() - today.getFullYear()) * 12 +
      (targetDate.getMonth() - today.getMonth());

    if (monthsRemaining <= 0) return 0;
    const shortfall = goal.targetAmount - goal.currentAmount;
    return shortfall / monthsRemaining;
  }, []);

  const totalRequiredMonthly = useMemo(() => {
    return goals.reduce(
      (acc: number, goal: FinancialGoal) => acc + calculateGap(goal),
      0,
    );
  }, [goals, calculateGap]);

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
          toast.success(`Strategy transfer removed for ${group.name}`);
        } catch {
          toast.error("Failed to remove strategy transfer");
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
      toast.error("Please select a source account");
      return;
    }
    const fromAcc = accounts.find((a) => a.id === selectedFromAccountId);
    if (!fromAcc) {
      toast.error("Invalid source account");
      return;
    }

    const monthlyAmt = Math.round(transferModalAccount.monthlyPlan);
    if (monthlyAmt <= 0) {
      toast.error("Monthly transfer amount must be greater than 0");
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
        `Strategy transfer added: ${fromAcc.name} → ${transferModalAccount.name}`,
      );
      setTransferModalAccount(null);
      setSelectedFromAccountId("");
      setTransferDescription("");
    } catch {
      toast.error("Failed to create strategy transfer");
    } finally {
      setIsSyncingTransfer(false);
    }
  };

  const syncLinkedStrategyTransfers = useCallback(
    async (accountIds: string[], nextExpenses: YearlyExpense[]) => {
      const entries = strategyCurrent?.entries || [];
      const uniqueIds = Array.from(new Set(accountIds.filter(Boolean)));
      for (const accId of uniqueIds) {
        const existingEntry = entries.find(
          (e) =>
            e.type === "transfer" &&
            (e.id === `yearly-transfer-${accId}` ||
              (e.toAccountId === accId &&
                e.id?.startsWith("yearly-transfer-"))),
        );
        if (!existingEntry) continue;

        const monthlyPlan = Math.round(
          nextExpenses
            .filter((exp) => exp.accountId === accId)
            .reduce(
              (sum, exp) => sum + (Number(exp.yearlyAmount) || 0) / 12,
              0,
            ),
        );

        if (monthlyPlan <= 0) {
          await dispatch(removeStrategyEntry(existingEntry.id)).unwrap();
        } else if (String(monthlyPlan) !== existingEntry.amount) {
          await dispatch(
            updateStrategyEntry({
              id: existingEntry.id,
              data: { ...existingEntry, amount: String(monthlyPlan) },
            }),
          ).unwrap();
        }
      }
    },
    [strategyCurrent?.entries, dispatch],
  );

  // Handlers
  const handleCreatePlan = async () => {
    setIsProcessing(true);
    try {
      const newPlan = {
        name: `Simulation ${plans.length + 1}`,
        createdAt: new Date().toISOString(),
        accounts: [],
        expenses: [],
        status: "ongoing" as const,
      };
      setNavMessage("Initializing Simulation...");
      setIsNavigating(true);
      const created = await dispatch(createSimulationAction(newPlan)).unwrap();
      toast.success("Simulation initialized");
      router.push(`/plans/${created.id}`);
    } catch {
      toast.error("Failed to initialize simulation");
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
      toast.error("Failed to update status");
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePurgeSimulation = async (id: string) => {
    setIsProcessing(true);
    try {
      await dispatch(deleteSimulationAction({ id, purge: true })).unwrap();
      toast.success("Simulation purged from lattice");
      setPlanToDelete(null);
    } catch {
      toast.error("Failed to purge simulation");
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
          title="Planning Hub"
          subtitle={
            activeTab === "Goals" ? (
              <div className="flex items-center gap-1.5 transition-all">
                Need{" "}
                <span className="text-primary font-bold">
                  {formatCurrency(Math.round(totalRequiredMonthly))}/mo
                </span>{" "}
                to meet all targets.
              </div>
            ) : activeTab === "Expiries" ? (
              "Active triggers and financial expiries"
            ) : activeTab === "Yearly" ? (
              effectiveAccountFilter !== "all" && displayedAccountGroups[0] ? (
                <div className="flex items-center gap-1.5 transition-all">
                  Reserve for{" "}
                  <span className="text-primary font-bold">
                    {displayedAccountGroups[0].name}
                  </span>
                  :{" "}
                  <span className="text-primary font-bold">
                    {formatCurrency(
                      Math.round(displayedAccountGroups[0].amount),
                    )}
                    /mo
                  </span>
                </div>
              ) : (
                `Monthly capital reserves: ${formatCurrency(Math.round(totalYearlyBurden))}/mo`
              )
            ) : (
              "Tactical simulations for capital management and events"
            )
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
                  className={`flex-1 sm:flex-none shrink-0 px-3 sm:px-4 h-full rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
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
                  {isProcessing ? "Initializing..." : "Initialize Simulation"}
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
                  Add Goal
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
                  Add Expiry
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
                  Add Commitment
                </Button>
              )}
            </div>
          </div>
        </PageHeader>

        <div className="mt-2 min-h-[500px] relative">
          {activeTab === "Simulations" && (
            <div
              key="simulations"
              className="space-y-6 sm:space-y-3 animate-in fade-in duration-150"
            >
              <div
                data-no-swipe
                className="px-3 pb-3 sm:p-3 sm:border sm:bg-white sm:dark:bg-slate-900 border-none bg-transparent shadow-none sm:shadow-sm sm:rounded-2xl rounded-none -mx-2 sm:mx-0 w-auto sm:w-full space-y-4 sm:space-y-3"
              >
                <div className="space-y-4">
                  <PlanningStatusFilter
                    activeStatus={simFilter}
                    onChange={setSimFilter}
                    options={[
                      { value: "ongoing", label: "Active Simulations" },
                      { value: "completed", label: "Historical Simulations" },
                    ]}
                  />

                  {plansLoading || !plansFetched ? (
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
                      {Array.from({ length: 4 }).map((_, i) => (
                        <div
                          key={`plan-skeleton-${i}`}
                          className="bg-white dark:bg-slate-900/50 border border-slate-100 dark:border-white/5 p-3 sm:p-4 rounded-xl space-y-3 h-full min-h-[130px]"
                        >
                          <div className="flex justify-between items-start">
                            <Skeleton className="size-6 rounded-lg" />
                            <Skeleton className="h-4 w-12 rounded" />
                          </div>
                          <div className="space-y-1.5">
                            <Skeleton className="h-3.5 w-full" />
                            <Skeleton className="h-2.5 w-2/3" />
                          </div>
                          <div className="pt-2 border-t border-slate-50 dark:border-white/5 flex justify-between items-end">
                            <div className="space-y-1">
                              <Skeleton className="h-2 w-10" />
                              <Skeleton className="h-3 w-16" />
                            </div>
                            <div className="flex gap-1">
                              <Skeleton className="size-5 rounded-lg" />
                              <Skeleton className="size-5 rounded-lg" />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : filteredPlans.length === 0 ? (
                    <div className="py-10 text-center border border-dashed border-slate-200 dark:border-white/10 rounded-xl bg-white/50 dark:bg-slate-900/50">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                        {simFilter === "completed"
                          ? "No historical simulations found"
                          : "No active simulations configured"}
                      </p>
                      {simFilter === "ongoing" && (
                        <Button
                          onClick={handleCreatePlan}
                          variant="outline"
                          size="sm"
                          leftIcon={<Plus className="w-3.5 h-3.5" />}
                          className="w-auto mt-4"
                        >
                          Initialize Simulation
                        </Button>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
                      {filteredPlans.map((plan: Simulation, planIdx) => (
                        <motion.div
                          key={plan.id || `sim-plan-${planIdx}`}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                          onClick={() => {
                            setNavMessage("Opening Environment...");
                            setIsNavigating(true);
                            router.push(`/plans/${plan.id}`);
                          }}
                          className={`group relative p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl border transition-all h-full flex flex-col justify-between cursor-pointer ${
                            plan.status === "completed"
                              ? "opacity-75 grayscale-[0.2]"
                              : ""
                          } bg-white/70 dark:bg-slate-900/60 backdrop-blur-xl border-slate-100 dark:border-white/5 hover:border-primary/40 hover:shadow-md overflow-hidden`}
                        >
                          {/* Animated Background Mesh Gradient (on hover) */}
                          <div className="absolute inset-0 opacity-0 group-hover:opacity-10 transition-opacity duration-700 bg-[radial-gradient(circle_at_top_right,var(--primary-light),transparent),radial-gradient(circle_at_bottom_left,var(--secondary-light),transparent)]" />

                          {/* Accent Edge */}
                          <div
                            className={`absolute top-0 left-0 w-full h-[2.5px] transition-all duration-300 ${plan.status === "completed" ? "bg-slate-300 dark:bg-slate-700" : "bg-gradient-to-r from-primary via-indigo-500 to-emerald-500"}`}
                          />

                          <div className="space-y-2.5 relative z-10">
                            <div className="flex items-start justify-between gap-1.5">
                              <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1">
                                <div className="size-7 sm:size-8 rounded-lg sm:rounded-xl border bg-gradient-to-br from-indigo-50 to-indigo-100/30 dark:from-indigo-900/40 dark:to-indigo-500/10 text-primary border-indigo-100 dark:border-indigo-500/20 flex items-center justify-center shrink-0 shadow-xs">
                                  <TrendingUp className="w-3.5 h-3.5" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <h4 className="text-[11px] sm:text-xs font-black tracking-tight text-slate-900 dark:text-white uppercase transition-colors group-hover:text-primary leading-tight line-clamp-1 break-words">
                                    {plan.name}
                                  </h4>
                                  <p className="text-[7px] sm:text-[8px] font-bold text-slate-400 uppercase tracking-widest mt-0.5 leading-none">
                                    {new Date(
                                      plan.createdAt,
                                    ).toLocaleDateString("en-IN", {
                                      day: "2-digit",
                                      month: "short",
                                      year: "numeric",
                                    })}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-0.5 bg-white/60 dark:bg-slate-800/60 backdrop-blur-sm p-0.5 rounded-lg border border-slate-100 dark:border-white/10 shrink-0">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleTogglePlanStatus(plan);
                                  }}
                                  className="p-1 text-slate-400 hover:text-emerald-500 transition-all rounded hover:bg-emerald-500/10"
                                  title={
                                    plan.status === "completed"
                                      ? "Reopen Strategy"
                                      : "Complete Strategy"
                                  }
                                >
                                  {plan.status === "completed" ? (
                                    <RefreshCw className="size-3" />
                                  ) : (
                                    <CheckCircle2 className="size-3" />
                                  )}
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPlanToDelete(plan.id);
                                  }}
                                  className={`p-1 transition-all rounded ${plan.status === "completed" ? "text-rose-500 hover:bg-rose-500/10" : "text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"}`}
                                  title={
                                    plan.status === "completed"
                                      ? "Purge Strategy"
                                      : "Delete Strategy"
                                  }
                                >
                                  {plan.status === "completed" ? (
                                    <Zap className="size-3" />
                                  ) : (
                                    <Trash2 className="size-3" />
                                  )}
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-100 dark:border-white/5">
                              {/* Stat Pill: Liquidity */}
                              <div className="flex flex-col p-1.5 rounded-lg bg-emerald-50/40 dark:bg-emerald-500/5 border border-emerald-100/60 dark:border-emerald-500/10 group-hover:border-emerald-300 dark:group-hover:border-emerald-500/30 transition-colors">
                                <span className="text-[6px] sm:text-[7px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-widest leading-none mb-0.5">
                                  Liquidity
                                </span>
                                <span className="text-kpi-sm text-slate-900 dark:text-white">
                                  {formatCurrency(
                                    (plan.accounts || []).reduce(
                                      (acc: number, a: SimAccount) =>
                                        acc + a.balance,
                                      0,
                                    ),
                                  )}
                                </span>
                              </div>

                              {/* Stat Pill: Burn Rate */}
                              <div className="flex flex-col p-1.5 rounded-lg bg-rose-50/40 dark:bg-rose-500/5 border border-rose-100/60 dark:border-rose-500/10 group-hover:border-rose-300 dark:group-hover:border-rose-500/30 transition-colors">
                                <span className="text-[6px] sm:text-[7px] font-black text-rose-600 dark:text-rose-400 uppercase tracking-widest leading-none mb-0.5">
                                  Burn Rate
                                </span>
                                <span className="text-kpi-sm text-rose-600 dark:text-rose-400">
                                  {formatCurrency(
                                    (plan.expenses || []).reduce(
                                      (acc: number, e: SimExpense) =>
                                        acc + e.amount,
                                      0,
                                    ),
                                  )}
                                </span>
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === "Goals" && (
            <div
              key="goals"
              className="space-y-6 sm:space-y-3 animate-in fade-in duration-150"
            >
              <div
                data-no-swipe
                className="px-3 pb-3 sm:p-3 sm:border sm:bg-white sm:dark:bg-slate-900 border-none bg-transparent shadow-none sm:shadow-sm sm:rounded-2xl rounded-none -mx-2 sm:mx-0 w-auto sm:w-full space-y-4 sm:space-y-3"
              >
                <div className="space-y-4">
                  <PlanningStatusFilter
                    activeStatus={goalFilter}
                    onChange={setGoalFilter}
                    options={[
                      { value: "ongoing", label: "Active Goals" },
                      { value: "completed", label: "Completed Goals" },
                    ]}
                  />

                  {goalsLoading || !goalsFetched ? (
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
                      {Array.from({ length: 4 }).map((_, i) => (
                        <div
                          key={`goal-skeleton-${i}`}
                          className="bg-white dark:bg-slate-900/50 border border-slate-100 dark:border-white/5 p-3 sm:p-4 rounded-xl space-y-3"
                        >
                          <div className="flex justify-between items-start mb-2">
                            <div className="space-y-1.5 flex-1">
                              <Skeleton className="h-3 w-20" />
                              <Skeleton className="h-2 w-14" />
                            </div>
                            <Skeleton className="h-4 w-9 rounded-lg" />
                          </div>
                          <div className="space-y-1.5">
                            <div className="flex justify-between">
                              <Skeleton className="h-2 w-10" />
                              <Skeleton className="h-2 w-10" />
                            </div>
                            <Skeleton className="h-1 w-full rounded-full" />
                          </div>
                          <div className="flex gap-1.5 pt-2">
                            <Skeleton className="h-7 flex-1 rounded-lg" />
                            <Skeleton className="size-7 rounded-lg" />
                            <Skeleton className="size-7 rounded-lg" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : filteredGoals.length === 0 ? (
                    <EmptyState
                      icon={<Target className="size-8" />}
                      title={
                        goalFilter === "completed"
                          ? "No completed goals"
                          : "No active goals set"
                      }
                      subtitle={
                        goalFilter === "completed"
                          ? "Your achievements will be archived here."
                          : "Define your first financial target to track progress with high precision."
                      }
                      actionText={
                        goalFilter === "ongoing"
                          ? "Add your first goal"
                          : undefined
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
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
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
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === "Expiries" && (
            <div
              key="expiries"
              className="space-y-6 sm:space-y-3 animate-in fade-in duration-150"
            >
              <div
                data-no-swipe
                className="px-3 pb-3 sm:p-3 sm:border sm:bg-white sm:dark:bg-slate-900 border-none bg-transparent shadow-none sm:shadow-sm sm:rounded-2xl rounded-none -mx-2 sm:mx-0 w-auto sm:w-full space-y-4 sm:space-y-3"
              >
                {expiriesLoading || !expiriesFetched ? (
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div
                        key={`expiry-skeleton-${i}`}
                        className="bg-white dark:bg-slate-900/50 border border-slate-100 dark:border-white/5 p-4 rounded-xl space-y-4 h-full min-h-[140px]"
                      >
                        <div className="flex justify-between items-start">
                          <Skeleton className="size-6 rounded-lg" />
                          <Skeleton className="h-4 w-12 rounded" />
                        </div>
                        <div className="space-y-2">
                          <Skeleton className="h-4 w-full" />
                          <Skeleton className="h-3 w-2/3" />
                        </div>
                        <div className="pt-2 border-t border-slate-50 dark:border-white/5 flex justify-between items-end">
                          <div className="space-y-1">
                            <Skeleton className="h-2 w-10" />
                            <Skeleton className="h-3 w-16" />
                          </div>
                          <div className="flex gap-1">
                            <Skeleton className="size-6 rounded-lg" />
                            <Skeleton className="size-6 rounded-lg" />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="bg-transparent">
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
          {activeTab === "Yearly" && (
            <div
              key="yearly"
              className="space-y-6 sm:space-y-3 animate-in fade-in duration-150"
            >
              <div className="px-3 pb-3 sm:p-3 sm:border sm:bg-white sm:dark:bg-slate-900 border-none bg-transparent shadow-none sm:shadow-sm sm:rounded-2xl rounded-none -mx-2 sm:mx-0 w-auto sm:w-full space-y-4 sm:space-y-3">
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
                          className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all shrink-0 cursor-pointer select-none active:scale-95 ${
                            effectiveAccountFilter === "all"
                              ? "bg-primary text-white shadow-xs shadow-primary/20"
                              : "bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                          }`}
                        >
                          <Layers className="size-3 shrink-0" />
                          <span>All</span>
                          <span
                            className={`text-[8px] px-1.5 py-0.2 rounded-full font-bold ${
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
                            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all shrink-0 cursor-pointer select-none active:scale-95 ${
                              isSelected
                                ? "bg-primary text-white shadow-xs shadow-primary/20"
                                : "bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                            }`}
                          >
                            <Wallet className="size-3 shrink-0" />
                            <span>{group.name}</span>
                            <span
                              className={`text-[8px] px-1.5 py-0.2 rounded-full font-bold ${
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
                        Reserve:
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
                            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shrink-0 cursor-pointer select-none active:scale-95 ${
                              isSelected
                                ? "bg-primary text-white shadow-xs shadow-primary/20"
                                : "bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                            }`}
                          >
                            <span>{m.short}</span>
                            {count > 0 && (
                              <span
                                className={`text-[8px] px-1.5 py-0.2 rounded-full font-bold ${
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
                      <p className="text-[10px] sm:text-[11px] font-medium text-slate-400 px-1">
                        Tap a month to filter, or tap two months for a range.
                      </p>
                    )}

                    {/* Summary Cards (visible when months are selected): Needed, Current & Projected */}
                    {selectedYearlyMonths.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        <div className="min-w-0 p-3 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/70 dark:border-white/10 flex flex-col justify-between space-y-1.5">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-label text-slate-400">
                              Needed
                            </span>
                            <button
                              type="button"
                              onClick={() => setSelectedYearlyMonths([])}
                              title="Clear selected months"
                              className="inline-flex items-center gap-1 text-badge font-mono px-1.5 py-0.5 rounded-md bg-primary/10 text-primary hover:bg-primary/20 transition-colors cursor-pointer"
                            >
                              <span>{yearlyRangeInfo.rangeLabel}</span>
                              <span className="text-[10px] leading-none">
                                ×
                              </span>
                            </button>
                          </div>
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-kpi text-slate-900 dark:text-white">
                              {formatCurrency(
                                Math.round(yearlySummaryMetrics.neededTotal),
                              )}
                            </span>
                            <span className="text-[9px] sm:text-[10px] font-bold text-slate-400 shrink-0">
                              {yearlySummaryMetrics.itemCount}{" "}
                              {yearlySummaryMetrics.itemCount === 1
                                ? "item"
                                : "items"}
                            </span>
                          </div>
                        </div>

                        <div
                          className={`min-w-0 p-3 rounded-2xl border flex flex-col justify-between space-y-1.5 ${
                            yearlySummaryMetrics.gap === 0
                              ? "bg-emerald-50/60 dark:bg-emerald-500/10 border-emerald-200/70 dark:border-emerald-500/20"
                              : "bg-slate-50/80 dark:bg-slate-800/40 border-slate-200/70 dark:border-white/10"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-label text-slate-400">
                              Current
                            </span>
                            <span
                              className={`text-badge px-1.5 py-0.5 rounded-md ${
                                yearlySummaryMetrics.gap === 0
                                  ? "bg-emerald-500/15 text-emerald-500"
                                  : "bg-amber-500/15 text-amber-500"
                              }`}
                            >
                              {yearlySummaryMetrics.gap === 0
                                ? "Covered"
                                : `Short ${formatCurrency(Math.round(yearlySummaryMetrics.gap))}`}
                            </span>
                          </div>
                          <div className="space-y-1.5">
                            <div
                              className={`text-kpi ${
                                yearlySummaryMetrics.gap === 0
                                  ? "text-emerald-500"
                                  : "text-slate-900 dark:text-white"
                              }`}
                            >
                              {formatCurrency(
                                Math.round(yearlySummaryMetrics.currentBalance),
                              )}
                            </div>
                            <div className="w-full h-1.5 bg-slate-200/70 dark:bg-white/10 rounded-full overflow-hidden">
                              <div
                                style={{
                                  width: `${Math.min(100, yearlySummaryMetrics.neededTotal > 0 ? (yearlySummaryMetrics.currentBalance / yearlySummaryMetrics.neededTotal) * 100 : 100)}%`,
                                }}
                                className={`h-full rounded-full transition-all duration-300 ${
                                  yearlySummaryMetrics.gap === 0
                                    ? "bg-emerald-500"
                                    : "bg-primary"
                                }`}
                              />
                            </div>
                          </div>
                        </div>

                        <div
                          className={`col-span-2 sm:col-span-1 min-w-0 p-3 rounded-2xl border flex flex-col justify-between space-y-1.5 ${
                            yearlySummaryMetrics.projectedBalance >=
                            yearlySummaryMetrics.neededTotal
                              ? "bg-emerald-50/60 dark:bg-emerald-500/10 border-emerald-200/70 dark:border-emerald-500/20"
                              : "bg-rose-50/60 dark:bg-rose-500/10 border-rose-200/70 dark:border-rose-500/20"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-label text-slate-500 dark:text-slate-400">
                              Projected
                            </span>
                            <span className="text-[9px] sm:text-[10px] font-mono font-bold text-slate-400">
                              +
                              {formatCurrency(
                                Math.round(yearlySummaryMetrics.monthlyPlan),
                              )}
                              /mo
                            </span>
                          </div>
                          <div className="flex items-baseline justify-between gap-2">
                            <span
                              className={`text-kpi ${
                                yearlySummaryMetrics.projectedBalance >=
                                yearlySummaryMetrics.neededTotal
                                  ? "text-emerald-500"
                                  : "text-rose-500"
                              }`}
                            >
                              {formatCurrency(
                                Math.round(
                                  yearlySummaryMetrics.projectedBalance,
                                ),
                              )}
                            </span>
                            <span className="text-[9px] sm:text-[10px] font-bold text-slate-400">
                              {yearlyRangeInfo.monthCount}m reserve
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {yearlyLoading || !yearlyFetched ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
                    {[1, 2, 3, 4].map((i) => (
                      <Skeleton key={i} className="h-32 w-full rounded-2xl" />
                    ))}
                  </div>
                ) : yearlyExpenses.length === 0 ? (
                  <EmptyState
                    icon={<TrendingUp className="size-8" />}
                    title="No yearly commitments"
                    subtitle="Track large annual expenses like insurance or taxes and break them into monthly targets."
                    actionText="Add Commitment"
                    onAction={() => {
                      setEditingYearly(null);
                      setIsYearlyModalOpen(true);
                    }}
                    actionIcon={<Plus className="w-3.5 h-3.5" />}
                  />
                ) : displayedAccountGroups.length === 0 ? (
                  <div className="py-10 text-center border border-dashed border-slate-200 dark:border-white/10 rounded-xl bg-white/50 dark:bg-slate-900/50">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                      No commitments found for this filter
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
                      Reset Filters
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
                                <h3 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider truncate">
                                  {group.name}
                                </h3>
                                <span className="text-[9px] font-bold text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 px-2 py-0.5 rounded-full border border-slate-200/50 dark:border-white/10 shrink-0">
                                  {group.expenses.length}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[9px] sm:text-[10px] font-mono font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-lg">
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
                                        ? `Active in Strategies (${existingTransferEntry.accountName} → ${group.name}). Click to remove.`
                                        : `Create monthly transfer to ${group.name} in Strategies`
                                    }
                                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-wider border transition-all cursor-pointer select-none active:scale-95 disabled:opacity-50 ${
                                      existingTransferEntry
                                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                                        : "bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200/70 dark:border-white/10 hover:border-primary/40 hover:text-primary"
                                    }`}
                                  >
                                    <ArrowRightLeft className="size-2.5 shrink-0" />
                                    <span className="truncate max-w-[90px]">
                                      {existingTransferEntry
                                        ? `From ${existingTransferEntry.accountName}`
                                        : "Strategy"}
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

                            {selectedYearlyMonths.length > 0 && (
                              <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-5 pt-1 sm:pt-0 border-t sm:border-t-0 border-slate-200/50 dark:border-white/5 flex-wrap">
                                <div className="flex flex-col">
                                  <span className="text-badge text-slate-400 leading-none mb-0.5">
                                    Current
                                  </span>
                                  <span className="text-kpi-sm text-slate-800 dark:text-slate-100">
                                    {formatCurrency(
                                      Math.round(group.currentBalance),
                                    )}
                                  </span>
                                </div>
                                <div className="flex flex-col">
                                  <span className="text-badge text-slate-400 leading-none mb-0.5">
                                    Needed
                                  </span>
                                  <span className="text-kpi-sm text-slate-900 dark:text-white">
                                    {formatCurrency(
                                      Math.round(group.neededTotal),
                                    )}
                                  </span>
                                </div>
                                <div className="flex flex-col">
                                  <span className="text-badge text-slate-400 leading-none mb-0.5">
                                    Projected
                                  </span>
                                  <span
                                    className={`text-kpi-sm ${
                                      group.projectedBalance >=
                                      group.neededTotal
                                        ? "text-emerald-500"
                                        : "text-rose-500"
                                    }`}
                                  >
                                    {formatCurrency(
                                      Math.round(group.projectedBalance),
                                    )}
                                  </span>
                                </div>
                                <span
                                  className={`text-badge px-2 py-1 rounded-lg shrink-0 ${
                                    group.gap === 0
                                      ? "bg-emerald-500/15 text-emerald-500"
                                      : "bg-amber-500/15 text-amber-500"
                                  }`}
                                >
                                  {group.gap === 0
                                    ? "Covered"
                                    : `Short ${formatCurrency(Math.round(group.gap))}`}
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Account Commitments Grid - 2 cards in a row on mobile */}
                          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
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
                          </div>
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
          title={
            plans.find((p: Simulation) => p.id === planToDelete)?.status ===
            "completed"
              ? "Purge Simulation"
              : "Destroy Simulation"
          }
          message={
            plans.find((p: Simulation) => p.id === planToDelete)?.status ===
            "completed"
              ? "This will permanently sanitize this simulation node from the ledger. This action is irreversible."
              : "This will completely remove this simulation environment and all child nodes."
          }
          confirmText={
            plans.find((p: Simulation) => p.id === planToDelete)?.status ===
            "completed"
              ? "Purge Node"
              : "Confirm Destruction"
          }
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
                    data: { ...editingGoal, ...data },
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
                    startDate: new Date().toISOString(),
                    category: "General",
                  }),
                ).unwrap();
                toast.success("Goal synchronized");
              }
              setIsGoalModalOpen(false);
            } catch {
              toast.error("Failed to sync goal");
            } finally {
              setIsProcessing(false);
            }
          }}
        />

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
                toast.success(
                  `Invested ₹${amount.toLocaleString("en-IN")} in ${topUpGoal.name}`,
                );
                setIsTopUpModalOpen(false);
              } catch {
                toast.error("Failed to process top-up");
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
                toast.success(
                  goalToDelete.currentAmount >= goalToDelete.targetAmount
                    ? "Goal purged"
                    : "Goal removed",
                );
                setIsGoalDeleteModalOpen(false);
              } catch {
                toast.error("Failed to remove goal");
              } finally {
                setIsProcessing(false);
              }
            }
          }}
          title={
            goalToDelete &&
            goalToDelete.currentAmount >= goalToDelete.targetAmount
              ? "Purge Goal"
              : "Remove Goal"
          }
          message={
            goalToDelete &&
            goalToDelete.currentAmount >= goalToDelete.targetAmount
              ? "This will permanently sanitize this goal artifact from your trajectory. This operation cannot be undone."
              : "Permanently remove this financial target from your trajectory?"
          }
          confirmText={
            goalToDelete &&
            goalToDelete.currentAmount >= goalToDelete.targetAmount
              ? "Purge Artifact"
              : "Confirm Removal"
          }
          isDestructive={true}
        />

        <LoadingOverlay
          isOpen={isNavigating}
          message={navMessage}
          subMessage="Parsing Lattice Fragments..."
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
                toast.success("Expiry updated.");
              } else {
                await dispatch(createExpiryAction(data)).unwrap();
                toast.success("Expiry synchronized.");
              }
              setIsExpiryModalOpen(false);
            } catch {
              toast.error("Failed to synchronize expiry");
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
                await syncLinkedStrategyTransfers(
                  [editingYearly.accountId, data.accountId],
                  nextExpenses,
                );
                toast.success("Commitment updated");
              } else {
                const created = await dispatch(
                  createYearlyExpense(data),
                ).unwrap();
                const nextExpenses = [...yearlyExpenses, created];
                await syncLinkedStrategyTransfers(
                  [created.accountId || data.accountId],
                  nextExpenses,
                );
                toast.success("Annual expenditure synchronized");
              }
              setIsYearlyModalOpen(false);
              setEditingYearly(null);
            } catch {
              toast.error("Failed to sync expenditure node");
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
                  await syncLinkedStrategyTransfers(
                    [deletedItem.accountId],
                    nextExpenses,
                  );
                }
                toast.success("Commitment sanitized from ledger");
                setYearlyToDelete(null);
              } catch {
                toast.error("Failed to sanitize commitment");
              } finally {
                setIsProcessing(false);
              }
            }
          }}
          isDestructive={true}
          title="Sanitize Commitment"
          message="Permanently remove this annual expenditure node? This will clear all historical allocation tracking for this item."
          confirmText="Confirm Sanitization"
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
          title="Add Strategy Transfer"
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
                className="flex-1 h-11 sm:h-10 rounded-xl font-bold text-xs uppercase tracking-wider"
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
                className="flex-[2] h-11 sm:h-10 rounded-xl font-bold text-xs uppercase tracking-wider"
                leftIcon={<ArrowRightLeft className="w-4 h-4" />}
              >
                Create Transfer
              </Button>
            </div>
          }
        >
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 block">
                  To Account
                </span>
                <span className="text-xs font-black text-slate-900 dark:text-white truncate block">
                  {transferModalAccount?.name}
                </span>
              </div>
              <div className="text-right shrink-0">
                <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 block">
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
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">
                From Account
              </label>
              {liquidSourceAccounts.length === 0 ? (
                <p className="text-xs font-bold text-rose-500 p-2 rounded-xl bg-rose-500/10 border border-rose-500/20">
                  No other active bank or cash accounts available.
                </p>
              ) : (
                <NativeSelect
                  value={selectedFromAccountId}
                  onChange={(e) => setSelectedFromAccountId(e.target.value)}
                  className="h-11 sm:h-10 text-xs font-bold"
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
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">
                Description
              </label>
              <Input
                type="text"
                value={transferDescription}
                onChange={(e) => setTransferDescription(e.target.value)}
                placeholder="Enter description..."
                className="h-11 sm:h-10 text-xs font-bold"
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
    <div className="py-20 text-center border border-dashed border-slate-200 dark:border-white/10 rounded-[2rem] bg-white/50 dark:bg-slate-900/50">
      <div className="size-16 mx-auto rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-4">
        {icon}
      </div>
      <h3 className="text-sm font-black uppercase tracking-widest mb-1">
        {title}
      </h3>
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest max-w-xs mx-auto mb-6">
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
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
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
