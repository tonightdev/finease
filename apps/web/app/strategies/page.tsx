"use client";

import { useState, useMemo, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSelector, useDispatch } from "react-redux";
import { RootState, AppDispatch } from "@/store";
import { parseMoney } from "@/lib/validation";
import { fetchCategories } from "@/store/slices/categoriesSlice";
import { fetchAccounts } from "@/store/slices/accountsSlice";
import {
  fetchStrategy,
  saveStrategy,
  addStrategyEntry,
  updateStrategyEntry,
  removeStrategyEntry,
  setStrategyBasis,
} from "@/store/slices/strategiesSlice";
import { Card } from "@/components/ui/Card";
import {
  Target,
  ArrowRight,
  TrendingUp,
  ArrowDownLeft,
  ArrowRightLeft,
  CalendarDays,
  Heart,
  Lock,
  PiggyBank,
  ShoppingBasket,
  type LucideIcon,
  Activity,
  AlertCircle,
  Save,
  Clock,
  Wallet,
  Building2,
  Filter,
  Loader2,
} from "lucide-react";

import { PageHeader } from "@/components/ui/PageHeader";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { PageContainer } from "@/components/ui/PageContainer";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/components/auth/AuthProvider";
import { Segmented } from "@/components/wealth/Segmented";
import { PlanOverview } from "@/components/strategies/PlanOverview";
import { Button } from "@/components/ui/Button";
import { AmountInput } from "@/components/ui/AmountInput";
import { Input } from "@/components/ui/Input";
import { WholeNumberInput } from "@/components/ui/WholeNumberInput";
import { Badge, type Tone } from "@/components/ui/Badge";
import { ListCard, ListGrid } from "@/components/ui/ListCard";
import { Modal } from "@/components/ui/Modal";
import { haptics } from "@/lib/haptics";
import { iconFor } from "@/lib/icons";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/Select";
import { budgetCategories } from "@/lib/budget";
import { ordinal } from "@/lib/monthlyBills";
import { cn, formatCurrency } from "@/lib/utils";
import { PLAN_COLORS, sliderStyle } from "@/lib/colors";
import { useMoney } from "@/lib/useMoney";
import toast from "react-hot-toast";
import { StrategyEntry, Account, Category } from "@repo/types";

export default function StrategiesPage() {
  const { user, loading: authLoading, updateProfile } = useAuth();
  const dispatch = useDispatch<AppDispatch>();
  const money = useMoney();
  const router = useRouter();
  const searchParams = useSearchParams();
  const categories = useSelector((state: RootState) => state.categories.items);
  const accounts = useSelector((state: RootState) => state.accounts.items);
  const { current, loading: strategyLoading } = useSelector(
    (state: RootState) => state.strategies,
  );

  useEffect(() => {
    dispatch(fetchCategories());
    dispatch(fetchAccounts({ force: true }));
    dispatch(fetchStrategy({ force: true }));
  }, [dispatch]);

  // Local state for sandbox strategy
  const [entries, setEntries] = useState<StrategyEntry[]>([]);
  const [protocol, setProtocol] = useState({
    needs: 50,
    wants: 30,
    savings: 20,
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  // Links that ask for spending figures open the form right away.
  const [mobileTab, setMobileTab] = useState<"overview" | "edit">(
    searchParams?.get("view") === "edit" ? "edit" : "overview",
  );
  const [projectionMonths, setProjectionMonths] = useState(12);
  const [selectedDeductFilter, setSelectedDeductFilter] =
    useState<string>("all");
  const [selectedCategoryFilter, setSelectedCategoryFilter] =
    useState<string>("all");
  const [isNetFlowModalOpen, setIsNetFlowModalOpen] = useState(false);
  const [entryToDelete, setEntryToDelete] = useState<StrategyEntry | null>(
    null,
  );
  const [isRunwayModalOpen, setIsRunwayModalOpen] = useState(false);
  const [isSavingsModalOpen, setIsSavingsModalOpen] = useState(false);
  const [isSavingEntry, setIsSavingEntry] = useState(false);

  // Helper for dynamic entry amount scaling based on basis
  const getEntryScaledAmount = (entry: StrategyEntry) => {
    let amt = parseFloat(entry.amount) || 0;
    if (current?.basis === "yearly" && (entry.isMonthly ?? true)) {
      amt *= 12;
    } else if (current?.basis === "monthly" && !(entry.isMonthly ?? true)) {
      amt /= 12;
    }
    return amt;
  };

  const sortedEntries = useMemo(() => {
    const getRank = (entry: StrategyEntry) => {
      if (entry.type === "income") return 0;
      if (entry.type === "transfer") return 4;
      const pt = entry.parentType?.toLowerCase() || "needs";
      if (pt === "needs") return 1;
      if (pt === "savings" || pt === "saving") return 2;
      if (pt === "wants") return 3;
      return 5;
    };

    // Default: Sort by income, needs, savings, wants, then transfer at last, then alphabetically
    return [...entries].sort((a, b) => {
      const rankA = getRank(a);
      const rankB = getRank(b);
      if (rankA !== rankB) return rankA - rankB;
      return (a.description || a.categoryName || "").localeCompare(
        b.description || b.categoryName || "",
        undefined,
        { sensitivity: "base" },
      );
    });
  }, [entries]);

  // Unique deduction accounts found across current entries
  const deductAccountOptions = useMemo(() => {
    const map = new Map<string, string>();
    entries.forEach((e) => {
      if (e.accountId) {
        const found = accounts.find((a) => a.id === e.accountId);
        const name = e.accountName || found?.name || "Account";
        map.set(e.accountId, name);
      }
    });
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
  }, [entries, accounts]);

  // Category counts across current entries for the entry filters
  const categoryCounts = useMemo(() => {
    const counts = {
      all: entries.length,
      needs: 0,
      wants: 0,
      savings: 0,
      transfer: 0,
      income: 0,
    };
    entries.forEach((e) => {
      if (e.type === "transfer") {
        counts.transfer += 1;
      } else if (e.type === "income" || e.parentType === "income") {
        counts.income += 1;
      } else {
        const pt = (e.parentType || "needs").toLowerCase();
        if (pt === "needs") counts.needs += 1;
        else if (pt === "wants") counts.wants += 1;
        else if (pt === "savings" || pt === "saving") counts.savings += 1;
        else counts.needs += 1;
      }
    });
    return counts;
  }, [entries]);

  // Entries of the chosen account and category
  const filteredEntries = useMemo(() => {
    return sortedEntries.filter((entry) => {
      // 1. Account filter
      if (
        selectedDeductFilter !== "all" &&
        entry.accountId !== selectedDeductFilter
      ) {
        return false;
      }

      // 2. Category / Classification filter (need, want, saving, transfer, income)
      if (selectedCategoryFilter !== "all") {
        if (selectedCategoryFilter === "transfer") {
          if (entry.type !== "transfer") return false;
        } else if (selectedCategoryFilter === "income") {
          if (entry.type !== "income" && entry.parentType !== "income")
            return false;
        } else {
          if (entry.type === "transfer" || entry.type === "income")
            return false;
          const pt = (entry.parentType || "needs").toLowerCase();
          if (selectedCategoryFilter === "needs" && pt !== "needs")
            return false;
          if (selectedCategoryFilter === "wants" && pt !== "wants")
            return false;
          if (
            selectedCategoryFilter === "savings" &&
            pt !== "savings" &&
            pt !== "saving"
          )
            return false;
        }
      }

      return true;
    });
  }, [sortedEntries, selectedDeductFilter, selectedCategoryFilter]);

  // What the entries on screen add up to. Money in, money out and transfers
  // are different things, so they are never mixed into one sum.
  const filteredTotals = useMemo(() => {
    const totals = { income: 0, out: 0, transfer: 0 };
    for (const entry of filteredEntries) {
      const monthly = entry.isMonthly ?? true;
      let amount = parseFloat(entry.amount) || 0;
      if (current?.basis === "yearly" && monthly) amount *= 12;
      else if (current?.basis !== "yearly" && !monthly) amount /= 12;
      if (entry.type === "transfer") totals.transfer += amount;
      else if (entry.type === "income" || entry.parentType === "income")
        totals.income += amount;
      else totals.out += amount;
    }
    return totals;
  }, [filteredEntries, current?.basis]);

  // New entry form state
  const [newEntry, setNewEntry] = useState<{
    amount: string;
    description: string;
    categoryId: string;
    type: "income" | "outflow" | "transfer";
    accountId: string;
    toAccountId: string;
    isMonthly: boolean;
  }>({
    amount: "",
    description: "",
    categoryId: "",
    type: "outflow",
    accountId: "",
    toAccountId: "",
    isMonthly: true,
  });

  // Keep local sandbox entries synchronized with Redux cloud strategy store
  useEffect(() => {
    if (current) {
      setEntries(current.entries || []);
      if (current.protocol) {
        setProtocol(current.protocol);
      } else if (user?.budgetTargets) {
        setProtocol(user.budgetTargets);
      }
    }
  }, [current, user?.budgetTargets]);

  useEffect(() => {
    if (user?.budgetTargets) {
      const { needs = 50, savings = 20, wants = 30 } = user.budgetTargets;
      setProtocol((prev) => {
        if (
          prev.needs !== needs ||
          prev.savings !== savings ||
          prev.wants !== wants
        ) {
          return { needs, savings, wants };
        }
        return prev;
      });
    }
  }, [user?.budgetTargets]);

  const isProtocolValid = useMemo(() => {
    const { needs, savings, wants } = protocol;
    return needs + savings + wants === 100;
  }, [protocol]);

  const isProtocolDirty = useMemo(() => {
    const base = current?.protocol || user?.budgetTargets;
    if (!base) return true;
    return (
      protocol.needs !== base.needs ||
      protocol.savings !== base.savings ||
      protocol.wants !== base.wants
    );
  }, [protocol, current?.protocol, user?.budgetTargets]);

  // Auto-save logic removed in favor of granular entry persistence

  const handleBasisToggle = (newBasis: "monthly" | "yearly") => {
    if (newBasis === current?.basis) return;
    dispatch(setStrategyBasis(newBasis));
  };

  const handleSaveProtocol = async () => {
    if (!isProtocolValid) {
      toast.error("Needs, savings and wants must add up to 100%.");
      return;
    }
    if (!isProtocolDirty) {
      toast.success("Your targets are already saved.");
      return;
    }
    try {
      // 1. Sync Strategy Cloud Store
      await dispatch(
        saveStrategy({
          protocol,
        }),
      ).unwrap();

      // 2. Simultaneously sync User Profile Financial Adherence Rules
      if (updateProfile) {
        await updateProfile({
          budgetTargets: {
            needs: protocol.needs,
            savings: protocol.savings,
            wants: protocol.wants,
          },
        });
      }

      toast.success("Targets saved");
    } catch {
      toast.error("Could not save. Please try again.");
    }
  };

  const filteredCategories = useMemo(() => {
    return categories
      .filter((c) =>
        newEntry.type === "income"
          ? c.type === "income" || c.parentType === "income"
          : c.type !== "income" && c.parentType !== "income",
      )
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
  }, [categories, newEntry.type]);

  const filteredAccounts = useMemo(() => {
    return accounts
      .filter((a: Account) => {
        const type = a.type?.toLowerCase() || "";
        return !["asset", "debt", "investment", "card"].includes(type);
      })
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
  }, [accounts]);

  // Derived calculations (Real-time)
  const strategyMetrics = useMemo(() => {
    let income = 0;
    let needsTotal = 0;
    let wantsTotal = 0;
    let savingsTotal = 0;

    const accountFlows: Record<
      string,
      { name: string; netFlow: number; income: number; outflow: number }
    > = {};

    entries.forEach((entry) => {
      let amt = parseFloat(entry.amount) || 0;

      // Dynamic Scaling
      if (current?.basis === "yearly" && (entry.isMonthly ?? true)) {
        amt *= 12;
      } else if (current?.basis === "monthly" && !(entry.isMonthly ?? true)) {
        amt /= 12;
      }

      if (entry.accountId) {
        if (!accountFlows[entry.accountId]) {
          accountFlows[entry.accountId] = {
            name: entry.accountName,
            netFlow: 0,
            income: 0,
            outflow: 0,
          };
        }
      }

      // If internal transfer, also ensure destination account is tracked in accountFlows
      if (entry.type === "transfer" && entry.toAccountId) {
        if (!accountFlows[entry.toAccountId]) {
          accountFlows[entry.toAccountId] = {
            name: entry.toAccountName || "Destination Account",
            netFlow: 0,
            income: 0,
            outflow: 0,
          };
        }
      }

      const flow = entry.accountId ? accountFlows[entry.accountId] : null;

      if (entry.type === "transfer") {
        // Internal account transfer: source loses funds, destination receives funds
        if (flow) {
          flow.netFlow -= amt;
          flow.outflow += amt;
        }
        if (entry.toAccountId && accountFlows[entry.toAccountId]) {
          const destFlow = accountFlows[entry.toAccountId];
          if (destFlow) {
            destFlow.netFlow += amt;
            destFlow.income += amt;
          }
        }
        // Transfers do not count as protocol income or external expense
      } else if (entry.type === "income") {
        income += amt;
        if (flow) {
          flow.netFlow += amt;
          flow.income += amt;
        }
      } else {
        if (flow) {
          flow.netFlow -= amt;
          flow.outflow += amt;
        }
        if (entry.parentType === "needs") needsTotal += amt;
        else if (entry.parentType === "wants") wantsTotal += amt;
        else if (entry.parentType === "savings") savingsTotal += amt;
        else needsTotal += amt;
      }
    });

    const totalOutflows = needsTotal + wantsTotal + savingsTotal;
    const surplus = income - totalOutflows;

    const needsPct = income > 0 ? (needsTotal / income) * 100 : 0;
    const wantsPct = income > 0 ? (wantsTotal / income) * 100 : 0;
    const savingsPct = income > 0 ? (savingsTotal / income) * 100 : 0;

    const suggestions: string[] = [];

    if (income === 0 && totalOutflows > 0) {
      suggestions.push("Add your income first.");
    } else {
      // AI-Logic: Needs Analysis
      if (needsPct > protocol.needs) {
        const excess = needsTotal - income * (protocol.needs / 100);
        suggestions.push(
          `Needs: spend ${money.short(excess)} less to reach ${protocol.needs}%.`,
        );
      }

      // AI-Logic: Wants Analysis
      if (wantsPct > protocol.wants) {
        const luxuryExcess = wantsTotal - income * (protocol.wants / 100);
        suggestions.push(
          `Wants: spend ${money.short(luxuryExcess)} less to reach ${protocol.wants}%.`,
        );
      }

      // AI-Logic: Next ₹1 lakh saved
      if (savingsPct < protocol.savings) {
        const gap = income * (protocol.savings / 100) - savingsTotal;
        suggestions.push(
          `Savings: add ${money.short(gap)} to reach ${protocol.savings}%.`,
        );
      }

      if (surplus < 0) {
        suggestions.unshift(
          `You spend ${money.short(Math.abs(surplus))} more than you earn.`,
        );
      } else if (suggestions.length === 0) {
        suggestions.push("Your plan meets all your targets.");
      }

      // 4. Emergency Fund Analysis (New)
      const monthlyNeeds =
        current?.basis === "yearly" ? needsTotal / 12 : needsTotal;
      const targetEF = monthlyNeeds * 6;
      const currentLiquidSavings = accounts
        .filter(
          (a) =>
            !a.isClosed &&
            !a.excludeFromAnalytics &&
            !["debt", "card", "asset"].includes(a.type?.toLowerCase() || ""),
        )
        .reduce((sum, a) => sum + (a.balance || 0), 0);

      const monthlySavingsFlow =
        current?.basis === "yearly" ? savingsTotal / 12 : savingsTotal;

      if (currentLiquidSavings < targetEF) {
        const efGap = targetEF - currentLiquidSavings;
        const monthsToEF =
          monthlySavingsFlow > 0
            ? Math.ceil(efGap / monthlySavingsFlow)
            : Infinity;

        if (monthsToEF === Infinity) {
          suggestions.push(
            `Plan savings for a ${money.short(targetEF)} reserve.`,
          );
        } else {
          suggestions.push(`6 months of needs saved in ${monthsToEF} months.`);
        }
      } else {
        suggestions.push(`Savings cover over 6 months of needs.`);
      }
    }

    const activeAccounts = Object.entries(accountFlows)
      .map(([id, data]) => {
        // Normalize monthly net flow before multiplying by projectionMonths
        const monthlyNetFlow =
          current?.basis === "yearly" ? data.netFlow / 12 : data.netFlow;
        const projectedBalance = monthlyNetFlow * projectionMonths;
        const account = accounts.find((a) => a.id === id && !a.isClosed);

        return {
          id,
          name: account?.name ?? data.name,
          type: account?.type,
          balance: account?.balance,
          netFlow: data.netFlow,
          monthlyNetFlow,
          projectedBalance,
          income: data.income,
          outflow: data.outflow,
        };
      })
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );

    return {
      income,
      needsTotal,
      wantsTotal,
      savingsTotal,
      totalOutflows,
      surplus,
      needsPct,
      wantsPct,
      savingsPct,
      suggestions: suggestions.slice(0, 4), // Keep it concise
      activeAccounts,
    };
  }, [entries, protocol, current?.basis, projectionMonths, accounts, money]);

  const hasData = entries.length > 0 && strategyMetrics.income > 0;

  const strategyIntelligence = useMemo(() => {
    const isYearly = current?.basis === "yearly";
    const liquidAccounts = accounts
      .filter(
        (a) =>
          !a.isClosed &&
          !a.excludeFromAnalytics &&
          !["debt", "card", "asset"].includes(a.type?.toLowerCase() || ""),
      )
      .sort((a, b) => (b.balance || 0) - (a.balance || 0));

    const liquidReserves = liquidAccounts.reduce(
      (sum, a) => sum + (a.balance || 0),
      0,
    );

    const monthlyNeeds = isYearly
      ? strategyMetrics.needsTotal / 12
      : strategyMetrics.needsTotal;
    const targetEF = monthlyNeeds * 6;
    const runwayMonths = monthlyNeeds > 0 ? liquidReserves / monthlyNeeds : 0;

    const monthlySavings = isYearly
      ? strategyMetrics.savingsTotal / 12
      : strategyMetrics.savingsTotal;
    const monthlySurplus = isYearly
      ? Math.max(0, strategyMetrics.surplus) / 12
      : Math.max(0, strategyMetrics.surplus);
    const annualSavings = monthlySavings * 12;
    const annualSurplus = monthlySurplus * 12;
    const annualWealthGain = annualSavings + annualSurplus;

    const savingsBreakdown: Array<{
      id: string;
      label: string;
      monthlyAmount: number;
      annualAmount: number;
    }> = [];
    let transferTotal = 0;

    entries.forEach((entry) => {
      let amt = parseFloat(entry.amount) || 0;
      if (isYearly && (entry.isMonthly ?? true)) amt *= 12;
      else if (!isYearly && !(entry.isMonthly ?? true)) amt /= 12;

      if (entry.type === "transfer") {
        transferTotal += amt;
        return;
      }
      if (entry.type === "income") return;

      const pt = (entry.parentType || "needs").toLowerCase();
      if (pt === "savings" || pt === "saving") {
        const monthlyAmt =
          (entry.isMonthly ?? true)
            ? parseFloat(entry.amount) || 0
            : (parseFloat(entry.amount) || 0) / 12;
        savingsBreakdown.push({
          id: entry.id,
          label: entry.description || entry.categoryName || "Savings",
          monthlyAmount: monthlyAmt,
          annualAmount: monthlyAmt * 12,
        });
      }
    });

    return {
      liquidAccounts,
      liquidReserves,
      monthlyNeeds,
      targetEF,
      runwayMonths,
      monthlySavings,
      monthlySurplus,
      annualSavings,
      annualSurplus,
      annualWealthGain,
      savingsBreakdown,
      transferTotal,
    };
  }, [entries, accounts, strategyMetrics, current?.basis]);

  const verdict = (() => {
    const good =
      "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20";
    const act =
      "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20";
    const watch =
      "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20";
    if (!hasData) return { label: "Add income to compare", style: watch };
    const over = [
      { label: "Save more", by: protocol.savings - strategyMetrics.savingsPct },
      {
        label: "Needs too high",
        by: strategyMetrics.needsPct - protocol.needs,
      },
      {
        label: "Wants too high",
        by: strategyMetrics.wantsPct - protocol.wants,
      },
    ].sort((a, b) => b.by - a.by)[0];
    if (strategyMetrics.surplus < 0) {
      return { label: "Spending more than you earn", style: act };
    }
    return over && over.by > 0
      ? { label: over.label, style: watch }
      : { label: "On target", style: good };
  })();

  const handleAddEntry = async () => {
    if (!((parseMoney(newEntry.amount) ?? 0) > 0)) {
      toast.error("Enter an amount above 0.");
      return;
    }
    if (!newEntry.description.trim()) {
      toast.error("Enter a description.");
      return;
    }
    if (!newEntry.accountId) {
      toast.error("Choose an account.");
      return;
    }

    const selectedAcc = accounts.find((a) => a.id === newEntry.accountId);
    if (!selectedAcc) {
      toast.error("Account not found. Choose another one.");
      return;
    }

    let toAcc: Account | undefined;
    let selectedCat: Category | undefined;

    if (newEntry.type === "transfer") {
      if (!newEntry.toAccountId) {
        toast.error("Choose the account the money goes to.");
        return;
      }
      if (newEntry.accountId === newEntry.toAccountId) {
        toast.error("Choose two different accounts.");
        return;
      }
      toAcc = accounts.find((a) => a.id === newEntry.toAccountId);
      if (!toAcc) {
        toast.error("Account not found. Choose another one.");
        return;
      }
    } else {
      selectedCat = categories.find((c) => c.id === newEntry.categoryId);
      if (!selectedCat) {
        toast.error("Choose a category.");
        return;
      }
    }

    if (isSavingEntry) return;

    const prevEntries = entries;
    const prevForm = { ...newEntry };
    const prevEditingId = editingId;

    const entryData: StrategyEntry = {
      id: prevEditingId || Math.random().toString(36).substring(7),
      amount: newEntry.amount,
      isMonthly: newEntry.isMonthly,
      description: newEntry.description.trim(),
      categoryId: selectedCat?.id || "transfer",
      categoryName: selectedCat?.name || "Transfer",
      accountId: selectedAcc.id,
      accountName: selectedAcc.name,
      toAccountId: toAcc?.id,
      toAccountName: toAcc?.name,
      parentType:
        newEntry.type === "transfer"
          ? undefined
          : selectedCat?.parentType ||
            (newEntry.type === "income" ? "income" : "needs"),
      type: newEntry.type,
    };

    setIsSavingEntry(true);
    if (prevEditingId) {
      setEntries((prev) =>
        prev.map((e) => (e.id === prevEditingId ? { ...e, ...entryData } : e)),
      );
      setEditingId(null);
    } else {
      setEntries((prev) => [...prev, entryData]);
    }
    setNewEntry({
      amount: "",
      description: "",
      categoryId: "",
      accountId: "",
      toAccountId: "",
      type: "outflow",
      isMonthly: true,
    });

    try {
      if (prevEditingId) {
        await dispatch(
          updateStrategyEntry({ id: prevEditingId, data: entryData }),
        ).unwrap();
        toast.success("Entry saved");
      } else {
        await dispatch(addStrategyEntry(entryData)).unwrap();
        toast.success("Entry added");
      }
    } catch (err) {
      console.error("Failed to save entry:", err);
      toast.error("The entry could not be saved. Please try again.");
      setEntries(prevEntries);
      setEditingId(prevEditingId);
      setNewEntry(prevForm);
    } finally {
      setIsSavingEntry(false);
    }
  };

  const handleEditEntry = (entry: StrategyEntry) => {
    setEditingId(entry.id);
    setNewEntry({
      amount: entry.amount,
      description: entry.description,
      categoryId: entry.categoryId || "",
      accountId: entry.accountId || "",
      toAccountId: entry.toAccountId || "",
      type: entry.type,
      isMonthly: entry.isMonthly ?? true,
    });
    setMobileTab("edit");
  };

  const handleRemoveEntry = async (id: string) => {
    const backup = entries;
    setEntries((prev) => prev.filter((o) => o.id !== id));
    try {
      await dispatch(removeStrategyEntry(id)).unwrap();
      toast.success("Entry deleted");
    } catch (err) {
      console.error("Failed to delete entry:", err);
      setEntries(backup);
      toast.error("The entry could not be deleted. Please try again.");
    }
  };

  const handleProtocolChange = (key: keyof typeof protocol, value: number) => {
    setProtocol((prev) => ({ ...prev, [key]: value }));
  };

  if (authLoading || (strategyLoading && !current)) {
    return (
      <PageContainer>
        <div className="space-y-2 mb-3">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-64" />
        </div>
        <div className="flex flex-col lg:flex-row gap-6 lg:gap-4 items-start">
          <div className="lg:w-[380px] w-full shrink-0 flex flex-col gap-4 sm:gap-4 lg:gap-5">
            <div className="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-100 dark:border-white/5 space-y-4">
              <Skeleton className="h-10 w-32 rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
              <div className="space-y-3">
                <Skeleton className="h-14 w-full rounded-xl" />
                <Skeleton className="h-14 w-full rounded-xl" />
                <Skeleton className="h-14 w-full rounded-xl" />
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-100 dark:border-white/5 space-y-4">
              <Skeleton className="h-10 w-32 rounded-xl" />
              <div className="space-y-6 pt-2">
                <Skeleton className="h-12 w-full rounded-xl" />
                <Skeleton className="h-12 w-full rounded-xl" />
                <Skeleton className="h-12 w-full rounded-xl" />
              </div>
            </div>
          </div>
          <div className="flex-1 w-full bg-white dark:bg-slate-900 p-3 sm:p-5 rounded-2xl border border-slate-100 dark:border-white/5 min-h-[600px] space-y-6">
            <div className="flex justify-between items-center border-b border-slate-50 dark:border-white/5 pb-4">
              <div className="flex items-center gap-3">
                <Skeleton className="size-10 rounded-xl" />
                <div className="space-y-2">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
              <Skeleton className="h-6 w-24 rounded-full" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-28 w-full rounded-2xl" />
              ))}
            </div>

            <div className="space-y-4 pt-4 border-t border-slate-50 dark:border-white/5">
              <div className="flex items-center justify-between">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-24" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50/50 dark:bg-white/5"
                  >
                    <Skeleton className="size-8 rounded-lg shrink-0" />
                    <div className="space-y-1 flex-1">
                      <Skeleton className="h-3 w-2/3" />
                      <Skeleton className="h-2 w-1/3" />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-slate-50/50 dark:bg-white/5 p-4 rounded-2xl space-y-3">
              <Skeleton className="h-4 w-40" />
              <div className="space-y-2">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-5/6" />
                <Skeleton className="h-3 w-4/6" />
              </div>
            </div>
          </div>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Strategies"
        subtitle="Plan your income and spending"
        actions={
          <div className="grid w-full grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:flex sm:w-auto">
            <Segmented
              label="Show amounts for"
              className="lg:w-52"
              options={[
                { value: "monthly", label: "Monthly" },
                { value: "yearly", label: "Yearly" },
              ]}
              value={current?.basis === "yearly" ? "yearly" : "monthly"}
              onChange={handleBasisToggle}
            />
            <Segmented
              label="View"
              className="lg:hidden"
              options={[
                { value: "overview", label: "Overview" },
                { value: "edit", label: "Edit plan" },
              ]}
              value={mobileTab}
              onChange={setMobileTab}
            />
          </div>
        }
      />

      <div className="flex flex-col lg:flex-row gap-6 lg:gap-4 items-start">
        <div
          className={`lg:w-[380px] shrink-0 flex flex-col gap-4 sm:gap-4 lg:gap-5 w-full min-w-0 ${mobileTab === "edit" ? "flex" : "hidden lg:flex"}`}
        >
          <Card className="p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 shadow-sm w-full space-y-3.5">
            <div className="flex p-1 mb-1 bg-slate-100 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-white/5">
              <button
                onClick={() =>
                  setNewEntry({ ...newEntry, type: "income", categoryId: "" })
                }
                className={`flex-1 min-h-10 lg:min-h-9 whitespace-nowrap rounded-xl font-semibold text-sm transition-all ${
                  newEntry.type === "income"
                    ? "bg-white dark:bg-slate-700 text-primary shadow-sm ring-1 ring-black/5 dark:ring-white/10"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                }`}
              >
                Income
              </button>
              <button
                onClick={() =>
                  setNewEntry({ ...newEntry, type: "outflow", categoryId: "" })
                }
                className={`flex-1 min-h-10 lg:min-h-9 whitespace-nowrap rounded-xl font-semibold text-sm transition-all ${
                  newEntry.type === "outflow"
                    ? "bg-white dark:bg-slate-700 text-primary shadow-sm ring-1 ring-black/5 dark:ring-white/10"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                }`}
              >
                Spending
              </button>
              <button
                onClick={() =>
                  setNewEntry({ ...newEntry, type: "transfer", categoryId: "" })
                }
                className={`flex-1 min-h-10 lg:min-h-9 whitespace-nowrap rounded-xl font-semibold text-sm transition-all ${
                  newEntry.type === "transfer"
                    ? "bg-white dark:bg-slate-700 text-primary shadow-sm ring-1 ring-black/5 dark:ring-white/10"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                }`}
              >
                Transfer
              </button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="block px-0.5 text-[13px] font-medium text-slate-600 dark:text-slate-300">
                  Amount
                </label>
                <div className="relative group">
                  <AmountInput
                    positive
                    label="Amount"
                    placeholder="Amount"
                    value={newEntry.amount}
                    onChange={(amount) => setNewEntry({ ...newEntry, amount })}
                    className="pr-36"
                  />
                  <div className="absolute right-1 top-1 bottom-1 flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl p-0.5 border border-slate-200 dark:border-white/5">
                    <button
                      onClick={() =>
                        setNewEntry({ ...newEntry, isMonthly: true })
                      }
                      className={`min-h-8 px-2.5 text-xs font-semibold rounded-lg transition-all ${newEntry.isMonthly ? "bg-white dark:bg-slate-700 text-primary shadow-sm" : "text-slate-500"}`}
                    >
                      Monthly
                    </button>
                    <button
                      onClick={() =>
                        setNewEntry({ ...newEntry, isMonthly: false })
                      }
                      className={`min-h-8 px-2.5 text-xs font-semibold rounded-lg transition-all ${!newEntry.isMonthly ? "bg-white dark:bg-slate-700 text-primary shadow-sm" : "text-slate-500"}`}
                    >
                      Yearly
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block px-0.5 text-[13px] font-medium text-slate-600 dark:text-slate-300">
                  Description
                </label>
                <Input
                  maxLength={100}
                  placeholder={
                    newEntry.type === "transfer"
                      ? "Transfer to savings"
                      : "Salary, rent, groceries"
                  }
                  value={newEntry.description}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setNewEntry({ ...newEntry, description: e.target.value })
                  }
                />
              </div>

              {newEntry.type === "transfer" ? (
                <div className="flex flex-row gap-2">
                  <div className="flex-1 space-y-1 min-w-0">
                    <label className="block px-0.5 text-[13px] font-medium text-slate-600 dark:text-slate-300">
                      From account
                    </label>
                    <Select
                      value={newEntry.accountId}
                      onValueChange={(val: string) =>
                        setNewEntry({ ...newEntry, accountId: val })
                      }
                    >
                      <SelectTrigger className="h-11 truncate">
                        <SelectValue placeholder="Choose" />
                      </SelectTrigger>
                      <SelectContent className="max-h-60">
                        {filteredAccounts.map((acc: Account) => (
                          <SelectItem
                            key={acc.id}
                            value={acc.id}
                            disabled={acc.id === newEntry.toAccountId}
                          >
                            {acc.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex-1 space-y-1 min-w-0">
                    <label className="block px-0.5 text-[13px] font-medium text-slate-600 dark:text-slate-300">
                      To account
                    </label>
                    <Select
                      value={newEntry.toAccountId}
                      onValueChange={(val: string) =>
                        setNewEntry({ ...newEntry, toAccountId: val })
                      }
                    >
                      <SelectTrigger className="h-11 truncate">
                        <SelectValue placeholder="Choose" />
                      </SelectTrigger>
                      <SelectContent className="max-h-60">
                        {filteredAccounts.map((acc: Account) => (
                          <SelectItem
                            key={acc.id}
                            value={acc.id}
                            disabled={acc.id === newEntry.accountId}
                          >
                            {acc.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              ) : (
                <div className="flex flex-row gap-2">
                  <div className="flex-1 space-y-1 min-w-0">
                    <label className="block px-0.5 text-[13px] font-medium text-slate-600 dark:text-slate-300">
                      Account
                    </label>
                    <Select
                      value={newEntry.accountId}
                      onValueChange={(val: string) =>
                        setNewEntry({ ...newEntry, accountId: val })
                      }
                    >
                      <SelectTrigger className="h-11 truncate">
                        <SelectValue placeholder="Choose" />
                      </SelectTrigger>
                      <SelectContent className="max-h-60">
                        {filteredAccounts.map((acc: Account) => (
                          <SelectItem key={acc.id} value={acc.id}>
                            {acc.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex-1 space-y-1 min-w-0">
                    <label className="block px-0.5 text-[13px] font-medium text-slate-600 dark:text-slate-300">
                      Category
                    </label>
                    <Select
                      value={newEntry.categoryId}
                      onValueChange={(val: string) =>
                        setNewEntry({ ...newEntry, categoryId: val })
                      }
                    >
                      <SelectTrigger className="h-11 truncate">
                        <SelectValue placeholder="Choose" />
                      </SelectTrigger>
                      <SelectContent className="max-h-60">
                        {filteredCategories.map((cat) => (
                          <SelectItem key={cat.id} value={cat.id}>
                            {cat.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}
              <Button
                onClick={handleAddEntry}
                disabled={isSavingEntry}
                className="w-full h-10 rounded-xl font-semibold text-sm mt-0.5 gap-2"
              >
                {isSavingEntry ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    <span>Syncing...</span>
                  </>
                ) : (
                  <>
                    {editingId ? "Save" : "Add"}{" "}
                    {newEntry.type === "income"
                      ? "income"
                      : newEntry.type === "transfer"
                        ? "transfer"
                        : "spending"}{" "}
                    <ArrowRight className="size-3.5" />
                  </>
                )}
              </Button>
              {editingId && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setEditingId(null);
                    setNewEntry({
                      amount: "",
                      description: "",
                      categoryId: "",
                      accountId: "",
                      toAccountId: "",
                      type: "outflow",
                      isMonthly: true,
                    });
                  }}
                  className="w-full h-9 text-sm font-semibold text-slate-500 dark:text-slate-400 mt-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </Button>
              )}
            </div>

            {entries.length > 0 && (
              <div className="pt-3 border-t border-slate-100 dark:border-white/5 space-y-2.5">
                <div className="flex flex-col gap-2 px-0.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <span>Your entries</span>
                      <span className="px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-xs tabular-nums font-bold text-slate-500">
                        {filteredEntries.length}
                        {selectedDeductFilter !== "all" ||
                        selectedCategoryFilter !== "all"
                          ? `/${entries.length}`
                          : ""}
                      </span>
                      {isSavingEntry && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-primary">
                          <Loader2 className="size-2.5 animate-spin" />
                          Syncing
                        </span>
                      )}
                    </span>
                    {(selectedDeductFilter !== "all" ||
                      selectedCategoryFilter !== "all") && (
                      <button
                        onClick={() => {
                          haptics.tick();
                          setSelectedDeductFilter("all");
                          setSelectedCategoryFilter("all");
                        }}
                        className="min-h-8 px-1 text-xs font-semibold whitespace-nowrap text-primary hover:underline transition-all cursor-pointer"
                      >
                        Clear filters
                      </button>
                    )}
                  </div>

                  {/* Category Classification Pills (Need, Want, Saving, Transfer) */}
                  <div
                    data-no-swipe
                    className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5 -mx-0.5 px-0.5"
                  >
                    {[
                      {
                        value: "all",
                        label: "All",
                        count: categoryCounts.all,
                      },
                      {
                        value: "needs",
                        color: PLAN_COLORS.needs.color,
                        label: "Needs",
                        count: categoryCounts.needs,
                      },
                      {
                        value: "wants",
                        color: PLAN_COLORS.wants.color,
                        label: "Wants",
                        count: categoryCounts.wants,
                      },
                      {
                        value: "savings",
                        color: PLAN_COLORS.savings.color,
                        label: "Savings",
                        count: categoryCounts.savings,
                      },
                      {
                        value: "transfer",
                        label: "Transfers",
                        count: categoryCounts.transfer,
                      },
                      ...(categoryCounts.income > 0
                        ? [
                            {
                              value: "income",
                              color: PLAN_COLORS.income.color,
                              label: "Income",
                              count: categoryCounts.income,
                            },
                          ]
                        : []),
                    ].map((cat) => {
                      const isSelected = selectedCategoryFilter === cat.value;
                      return (
                        <button
                          key={cat.value}
                          type="button"
                          onClick={() => {
                            haptics.tick();
                            setSelectedCategoryFilter(cat.value);
                          }}
                          className={`px-2 min-h-8 whitespace-nowrap rounded-lg text-xs font-semibold shrink-0 transition-all flex items-center gap-1 cursor-pointer ${
                            isSelected
                              ? "bg-primary text-white"
                              : "bg-slate-100 dark:bg-white/5 text-slate-500 hover:text-slate-900 dark:hover:text-white border border-slate-200/60 dark:border-white/5"
                          }`}
                        >
                          {"color" in cat && (
                            <span
                              aria-hidden
                              className="size-2 rounded-full"
                              style={{ backgroundColor: cat.color }}
                            />
                          )}
                          <span>{cat.label}</span>
                          <span
                            className={`text-xs tabular-nums px-1 py-0.2 rounded-md ${
                              isSelected
                                ? "bg-white/20 text-white"
                                : "bg-slate-200/80 dark:bg-white/10 text-slate-500 dark:text-slate-400"
                            }`}
                          >
                            {cat.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {deductAccountOptions.length > 0 && (
                    <div className="w-full">
                      <Select
                        value={selectedDeductFilter}
                        onValueChange={(val: string) => {
                          haptics.tick();
                          setSelectedDeductFilter(val);
                        }}
                      >
                        <SelectTrigger className="h-9 text-xs font-semibold bg-slate-50/80 dark:bg-slate-800/60 border-slate-200/80 dark:border-white/10 rounded-xl px-2.5 py-0 shadow-none">
                          <div className="flex items-center gap-1.5 truncate">
                            <Filter className="size-3 text-slate-500 dark:text-slate-400 shrink-0" />
                            <SelectValue placeholder="Filter by account" />
                          </div>
                        </SelectTrigger>
                        <SelectContent className="max-h-56">
                          <SelectItem
                            value="all"
                            className="text-xs font-semibold"
                          >
                            All accounts ({entries.length})
                          </SelectItem>
                          {deductAccountOptions.map((acc) => {
                            const count = entries.filter(
                              (e) => e.accountId === acc.id,
                            ).length;
                            return (
                              <SelectItem
                                key={acc.id}
                                value={acc.id}
                                className="text-[13px]"
                              >
                                {acc.name} ({count})
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>

                {/* On large screens it stands next to the list instead. */}
                <EntryTotals
                  className="lg:hidden"
                  totals={filteredTotals}
                  count={filteredEntries.length}
                  period={current?.basis === "yearly" ? "year" : "month"}
                />

                <div className="-mr-1.5 max-h-[290px] overflow-y-auto pr-1.5">
                  {filteredEntries.length === 0 ? (
                    <div className="py-8 px-3 text-center rounded-xl bg-slate-50/50 dark:bg-slate-800/20 border border-dashed border-slate-200 dark:border-white/10">
                      <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                        No entries match the selected filters.
                      </p>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          haptics.tick();
                          setSelectedDeductFilter("all");
                          setSelectedCategoryFilter("all");
                        }}
                        className="mt-2 text-xs font-semibold text-primary cursor-pointer"
                      >
                        Clear filters
                      </Button>
                    </div>
                  ) : (
                    <ListGrid layout="single">
                      {filteredEntries.map((entry) => {
                        const { icon, tone } = entryLook(entry, categories);
                        return (
                          <ListCard
                            key={entry.id}
                            icon={icon}
                            tone={tone}
                            title={entry.description || "Transfer"}
                            subtitle={
                              entry.type === "transfer"
                                ? `${entry.accountName} → ${entry.toAccountName || "Account"}`
                                : [entry.categoryName, entry.accountName]
                                    .filter(Boolean)
                                    .join(" · ")
                            }
                            value={`${entry.type === "income" ? "+" : ""}${formatCurrency(parseFloat(entry.amount) || 0)}`}
                            note={
                              (entry.isMonthly ?? true) ? "a month" : "a year"
                            }
                            {...(isYearlyTransfer(entry)
                              ? {
                                  // Its amount follows the yearly bills.
                                  badge: (
                                    <Badge tone="violet" icon={Lock}>
                                      Yearly bills
                                    </Badge>
                                  ),
                                  href: "/plans?tab=Yearly",
                                  actions: [
                                    {
                                      label: "Change in Yearly bills",
                                      icon: CalendarDays,
                                      onClick: () =>
                                        router.push("/plans?tab=Yearly"),
                                    },
                                  ],
                                }
                              : entry.loanId
                                ? {
                                    // Its amount follows the loan.
                                    badge: (
                                      <Badge tone="violet" icon={Lock}>
                                        Loan EMI
                                      </Badge>
                                    ),
                                    href: "/plans?tab=Monthly",
                                    actions: [
                                      {
                                        label: "Change in Monthly bills",
                                        icon: CalendarDays,
                                        onClick: () =>
                                          router.push("/plans?tab=Monthly"),
                                      },
                                    ],
                                  }
                                : {
                                    badge: entry.dueDay ? (
                                      <Badge>Due {ordinal(entry.dueDay)}</Badge>
                                    ) : undefined,
                                    onEdit: () => {
                                      haptics.tap();
                                      handleEditEntry(entry);
                                    },
                                    onDelete: () => {
                                      haptics.impact();
                                      setEntryToDelete(entry);
                                    },
                                  })}
                          />
                        );
                      })}
                    </ListGrid>
                  )}
                </div>
              </div>
            )}
          </Card>

          <Card className="p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 shadow-sm w-full space-y-3.5">
            <div className="flex items-center justify-between py-1 mb-2 border-b border-slate-100 dark:border-white/5 sm:border-none">
              <div className="flex items-center gap-2.5">
                <div className="size-8 rounded-xl bg-slate-50 dark:bg-white/10 flex items-center justify-center">
                  <Target className="size-5 text-primary" />
                </div>
                <div>
                  <h3 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                    Your targets
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Share of your income
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div
                  className={`text-sm font-bold ${isProtocolValid ? "text-emerald-700 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}
                >
                  {protocol.needs + protocol.savings + protocol.wants}%
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {(["needs", "savings", "wants"] as const).map((key) => {
                const label = {
                  needs: "Needs",
                  savings: "Savings",
                  wants: "Wants",
                }[key];
                const { color } = PLAN_COLORS[key];
                const target = protocol[key];
                return (
                  <div key={key} className="space-y-2">
                    <div className="flex justify-between items-center px-0.5">
                      <span className="flex items-center gap-2 text-[13px] font-semibold text-slate-900 dark:text-white">
                        <span
                          aria-hidden
                          className="size-2.5 rounded-full"
                          style={{ backgroundColor: color }}
                        />
                        {label}
                      </span>
                      <div className="flex items-center gap-2">
                        <WholeNumberInput
                          min={0}
                          max={100}
                          value={target}
                          onChange={(val) => handleProtocolChange(key, val)}
                          aria-label={`${label} in percent`}
                          className="h-8 w-16 rounded-lg text-center text-sm font-bold"
                        />
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          %
                        </span>
                      </div>
                    </div>
                    <div className="px-1">
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="1"
                        value={target}
                        onChange={(e) =>
                          handleProtocolChange(key, parseInt(e.target.value))
                        }
                        aria-label={label}
                        style={sliderStyle(target, color)}
                        className="slider"
                      />
                    </div>
                  </div>
                );
              })}

              {!isProtocolValid && (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs font-bold text-rose-600 dark:text-rose-400 leading-tight">
                  <div className="size-6 rounded-full bg-rose-500/20 flex items-center justify-center shrink-0">
                    <AlertCircle className="size-4" />
                  </div>
                  <span>
                    The three shares must add up to 100%. Now:{" "}
                    {protocol.needs + protocol.savings + protocol.wants}%
                  </span>
                </div>
              )}

              <Button
                variant="primary"
                onClick={handleSaveProtocol}
                isLoading={strategyLoading}
                className={`w-full h-11 rounded-xl font-semibold text-sm mt-1 gap-2 shadow-2xl transition-all ${isProtocolDirty ? "bg-primary text-white shadow-primary/20 hover:opacity-90" : "bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 shadow-none border border-slate-200 dark:border-white/5"} hover:scale-[1.02] active:scale-95 disabled:opacity-50 disabled:scale-100`}
              >
                <Save className="size-4" /> Save targets
              </Button>
            </div>
          </Card>
        </div>

        <div
          className={`flex-1 w-full min-w-0 ${mobileTab === "overview" ? "block" : "hidden lg:block"}`}
        >
          <div>
            {!isProtocolValid ? (
              <div className="flex flex-col items-center justify-center text-center rounded-2xl border border-slate-200/70 bg-white px-4 py-12 space-y-5 shadow-sm dark:border-white/10 dark:bg-slate-900">
                <div className="size-16 rounded-2xl bg-rose-500/10 flex items-center justify-center border border-dashed border-rose-500/30">
                  <AlertCircle className="size-7 text-rose-600 dark:text-rose-400" />
                </div>
                <div className="max-w-sm space-y-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Your targets add up to{" "}
                    {protocol.needs + protocol.wants + protocol.savings}%
                  </h4>
                  <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    Needs, savings and wants must make 100% together.
                  </p>
                </div>
              </div>
            ) : entries.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-center rounded-2xl border border-slate-200/70 bg-white px-4 py-12 space-y-5 shadow-sm dark:border-white/10 dark:bg-slate-900">
                <div className="size-16 rounded-2xl bg-slate-50 dark:bg-slate-800/30 flex items-center justify-center border border-dashed border-slate-200 dark:border-white/10 relative">
                  <Activity className="size-7 text-slate-500 dark:text-slate-400" />
                </div>
                <div className="max-w-sm space-y-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Start your plan
                  </h4>
                  <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    Add your income and spending to see what is left.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <EntryTotals
                  className="hidden lg:flex"
                  totals={filteredTotals}
                  count={filteredEntries.length}
                  period={current?.basis === "yearly" ? "year" : "month"}
                />
                <PlanOverview
                  yearly={current?.basis === "yearly"}
                  income={strategyMetrics.income}
                  surplus={strategyMetrics.surplus}
                  buckets={[
                    {
                      key: "needs",
                      total: strategyMetrics.needsTotal,
                      target: protocol.needs,
                    },
                    {
                      key: "savings",
                      total: strategyMetrics.savingsTotal,
                      target: protocol.savings,
                    },
                    {
                      key: "wants",
                      total: strategyMetrics.wantsTotal,
                      target: protocol.wants,
                    },
                  ]}
                  categories={budgetCategories(
                    entries,
                    current?.basis === "yearly",
                  )}
                  savedCategories={categories}
                  verdict={verdict}
                  savedInYear={strategyIntelligence.annualWealthGain}
                  runwayMonths={strategyIntelligence.runwayMonths}
                  reserves={strategyIntelligence.liquidReserves}
                  suggestions={strategyMetrics.suggestions}
                  accounts={strategyMetrics.activeAccounts}
                  months={projectionMonths}
                  onMonths={setProjectionMonths}
                  onLeftOver={() => setIsNetFlowModalOpen(true)}
                  onSaved={() => setIsSavingsModalOpen(true)}
                  onRunway={() => setIsRunwayModalOpen(true)}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Net Monthly Flow Breakdown Modal */}
      <Modal
        isOpen={isNetFlowModalOpen}
        onClose={() => setIsNetFlowModalOpen(false)}
        maxWidth="max-w-xl"
        title={
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-xl bg-primary/10 dark:bg-primary/20 text-primary flex items-center justify-center shrink-0">
              <Wallet className="size-4.5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-tight truncate">
                What is left over
              </h3>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                For each account in your plan
              </p>
            </div>
          </div>
        }
        footer={
          <div className="flex items-center justify-between gap-3 w-full">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400 hidden sm:block">
              {strategyMetrics.activeAccounts.length} active account
              {strategyMetrics.activeAccounts.length === 1 ? "" : "s"}
            </div>
            <Button
              variant="primary"
              onClick={() => setIsNetFlowModalOpen(false)}
              className="w-full sm:w-auto px-6 h-10 text-sm font-semibold rounded-xl"
            >
              Done
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-1">
          {/* Hero Overall Net Flow Pill */}
          <div
            className={`p-3.5 sm:p-4 rounded-2xl border transition-all ${
              strategyMetrics.surplus < 0
                ? "bg-rose-50/70 dark:bg-rose-500/10 border-rose-200/80 dark:border-rose-500/20"
                : "bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200/80 dark:border-emerald-500/20"
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Left over each {current?.basis === "yearly" ? "year" : "month"}
              </span>
              <span
                className={`text-xs font-bold px-2 py-0.5 rounded-full border ${
                  strategyMetrics.surplus < 0
                    ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20"
                    : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
                }`}
              >
                {strategyMetrics.surplus >= 0 ? "Money left" : "Short"}
              </span>
            </div>
            <div
              className={`text-2xl sm:text-3xl font-bold tabular-nums tracking-tight my-1 ${
                strategyMetrics.surplus < 0
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-emerald-700 dark:text-emerald-400"
              }`}
            >
              {strategyMetrics.surplus > 0 ? "+" : ""}
              {formatCurrency(strategyMetrics.surplus)}
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2.5 mt-2 border-t border-slate-200/60 dark:border-white/5">
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Income
                </span>
                <span className="text-xs tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                  +{formatCurrency(strategyMetrics.income)}
                </span>
              </div>
              <div className="flex flex-col text-right">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Spending
                </span>
                <span className="text-xs tabular-nums font-bold text-rose-600 dark:text-rose-400">
                  -{formatCurrency(strategyMetrics.totalOutflows)}
                </span>
              </div>
            </div>
          </div>

          {/* Account Breakdown List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Building2 className="size-3.5 text-primary" />
                <span>Accounts</span>
              </h4>
              <span className="text-xs tabular-nums font-bold text-slate-500 dark:text-slate-400">
                {current?.basis === "yearly" ? "A year" : "A month"}
              </span>
            </div>

            {strategyMetrics.activeAccounts.length === 0 ? (
              <div className="py-8 px-4 text-center rounded-2xl bg-slate-50 dark:bg-slate-800/20 border border-dashed border-slate-200 dark:border-white/10 space-y-2">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  No account in your plan yet
                </p>
                <p className="text-xs font-bold text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                  Choose an account for each entry.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {strategyMetrics.activeAccounts.map((acc) => {
                  const accountObj = accounts.find((a) => a.id === acc.id);
                  const currentBalance = accountObj?.balance ?? 0;
                  const institution = accountObj?.institutionName;
                  const accountType = accountObj?.type;

                  // Find all strategy entries that touch this account
                  const relevantEntries = entries.filter(
                    (e) => e.accountId === acc.id || e.toAccountId === acc.id,
                  );

                  return (
                    <div
                      key={acc.id}
                      className="p-3.5 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-white/5 space-y-2.5"
                    >
                      {/* Account Header */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {acc.name}
                            </span>
                            {institution && (
                              <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-slate-200/60 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300">
                                {institution}
                              </span>
                            )}
                            {accountType && (
                              <span className="capitalize text-xs font-bold text-slate-500 dark:text-slate-400">
                                · {accountType}
                              </span>
                            )}
                          </div>
                          <div className="text-xs tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                            Current balance:{" "}
                            <span className="font-bold text-slate-600 dark:text-slate-300">
                              {formatCurrency(currentBalance)}
                            </span>
                          </div>
                        </div>

                        {/* Net Account Delta */}
                        <div className="text-right shrink-0">
                          <div
                            className={`text-sm tabular-nums font-bold ${
                              acc.netFlow > 0
                                ? "text-emerald-700 dark:text-emerald-400"
                                : acc.netFlow < 0
                                  ? "text-rose-600 dark:text-rose-400"
                                  : "text-slate-500 dark:text-slate-400"
                            }`}
                          >
                            {acc.netFlow > 0 ? "+" : ""}
                            {formatCurrency(acc.netFlow)}
                          </div>
                          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                            each{" "}
                            {current?.basis === "yearly" ? "year" : "month"}
                          </div>
                        </div>
                      </div>

                      {/* Inflow vs Outflow Mini Summary Bar */}
                      <div className="grid grid-cols-2 gap-1.5 p-2 rounded-xl bg-white/70 dark:bg-slate-900/60 border border-slate-200/60 dark:border-white/5 text-xs tabular-nums">
                        <div className="flex items-center justify-between px-1">
                          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                            In
                          </span>
                          <span className="font-bold text-emerald-700 dark:text-emerald-400">
                            +{formatCurrency(acc.income)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between px-1 border-l border-slate-200/60 dark:border-white/5">
                          <span className="text-xs font-bold text-rose-600 dark:text-rose-400">
                            Out
                          </span>
                          <span className="font-bold text-rose-600 dark:text-rose-400">
                            -{formatCurrency(acc.outflow)}
                          </span>
                        </div>
                      </div>

                      {/* Entries Breakdown List for this Account */}
                      {relevantEntries.length > 0 && (
                        <div className="pt-1.5 space-y-1.5 border-t border-slate-200/40 dark:border-white/5">
                          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block px-0.5">
                            Entries
                          </span>
                          <div className="space-y-1">
                            {relevantEntries.map((entry) => {
                              const scaledAmt = getEntryScaledAmount(entry);
                              const isTransferSource =
                                entry.type === "transfer" &&
                                entry.accountId === acc.id;
                              const isTransferDest =
                                entry.type === "transfer" &&
                                entry.toAccountId === acc.id;
                              const isInflow =
                                entry.type === "income" || isTransferDest;

                              return (
                                <div
                                  key={entry.id}
                                  className="flex items-center justify-between py-1 px-2 rounded-lg bg-white/40 dark:bg-slate-900/40 text-xs"
                                >
                                  <div className="flex items-center gap-1.5 min-w-0 pr-2">
                                    <div
                                      className={`size-1.5 rounded-full shrink-0 ${
                                        isInflow
                                          ? "bg-emerald-500"
                                          : entry.type === "transfer"
                                            ? "bg-slate-500"
                                            : "bg-rose-500"
                                      }`}
                                    />
                                    <span className="font-bold text-slate-700 dark:text-slate-200 truncate">
                                      {entry.description ||
                                        entry.categoryName ||
                                        "Entry"}
                                    </span>
                                    {entry.type === "transfer" ? (
                                      <span className="text-xs text-slate-600 dark:text-slate-300 font-bold shrink-0">
                                        {isTransferSource
                                          ? `➔ ${entry.toAccountName || "Transfer"}`
                                          : `⇠ ${entry.accountName || "Transfer"}`}
                                      </span>
                                    ) : (
                                      entry.categoryName && (
                                        <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                          ({entry.categoryName})
                                        </span>
                                      )
                                    )}
                                  </div>
                                  <span
                                    className={`tabular-nums font-bold shrink-0 ${
                                      isInflow
                                        ? "text-emerald-700 dark:text-emerald-400"
                                        : "text-rose-600 dark:text-rose-400"
                                    }`}
                                  >
                                    {isInflow ? "+" : "-"}
                                    {formatCurrency(scaledAmt)}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </Modal>

      <ConfirmModal
        isOpen={!!entryToDelete}
        title="Delete entry"
        message={`Delete "${entryToDelete?.description || "Transfer"}" of ${formatCurrency(parseFloat(entryToDelete?.amount ?? "") || 0)} from your plan? This cannot be undone.`}
        confirmText="Delete"
        onConfirm={async () => {
          if (!entryToDelete) return;
          await handleRemoveEntry(entryToDelete.id);
          setEntryToDelete(null);
        }}
        onCancel={() => setEntryToDelete(null)}
      />

      {/* How long cash lasts */}
      <Modal
        isOpen={isRunwayModalOpen}
        onClose={() => setIsRunwayModalOpen(false)}
        maxWidth="max-w-lg"
        title={
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Clock className="size-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-tight truncate">
                How long cash lasts
              </h3>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                Savings divided by monthly needs
              </p>
            </div>
          </div>
        }
        footer={
          <div className="flex items-center justify-between gap-3 w-full">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400 hidden sm:block">
              {strategyIntelligence.liquidAccounts.length} account
              {strategyIntelligence.liquidAccounts.length === 1 ? "" : "s"}
            </div>
            <Button
              variant="primary"
              onClick={() => setIsRunwayModalOpen(false)}
              className="w-full sm:w-auto px-6 h-10 text-sm font-semibold rounded-xl"
            >
              Done
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-1">
          {/* How long the cash lasts */}
          <div className="p-3.5 sm:p-4 rounded-2xl border bg-slate-50/80 dark:bg-slate-800/40 border-slate-200/80 dark:border-white/10 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Months covered
              </span>
              <span
                className={`text-xs font-bold px-2 py-0.5 rounded-full border ${
                  strategyIntelligence.runwayMonths >= 6
                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
                    : "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20"
                }`}
              >
                {strategyIntelligence.runwayMonths >= 6
                  ? "6 months covered"
                  : "Below 6 months"}
              </span>
            </div>

            <div className="text-2xl sm:text-3xl font-bold tabular-nums tracking-tight text-slate-900 dark:text-white">
              {strategyIntelligence.targetEF > 0
                ? `${strategyIntelligence.runwayMonths.toFixed(1)} months`
                : "—"}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-slate-200/60 dark:border-white/5">
              <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/60 dark:border-white/5">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                  Savings
                </span>
                <span className="text-xs tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                  {money.short(strategyIntelligence.liquidReserves)}
                </span>
              </div>
              <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/60 dark:border-white/5">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                  Needs
                </span>
                <span className="text-xs tabular-nums font-bold text-amber-700 dark:text-amber-400">
                  {formatCurrency(strategyIntelligence.monthlyNeeds)}
                </span>
              </div>
              <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/60 dark:border-white/5">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                  6 months
                </span>
                <span className="text-xs tabular-nums font-bold text-slate-700 dark:text-slate-200">
                  {money.short(strategyIntelligence.targetEF)}
                </span>
              </div>
            </div>
          </div>

          {/* Accounts counted */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Building2 className="size-3.5 text-primary" />
                <span>Counted</span>
              </h4>
              <span className="text-xs tabular-nums font-bold text-slate-500 dark:text-slate-400">
                No loans or property
              </span>
            </div>

            {strategyIntelligence.liquidAccounts.length === 0 ? (
              <div className="py-6 px-4 text-center rounded-2xl bg-slate-50 dark:bg-slate-800/20 border border-dashed border-slate-200 dark:border-white/10 text-xs font-bold text-slate-500 dark:text-slate-400">
                No bank, cash or investment account yet.
              </div>
            ) : (
              <div className="space-y-1.5">
                {strategyIntelligence.liquidAccounts.map((acc) => (
                  <div
                    key={acc.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/70 dark:border-white/5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                        {acc.name}
                      </div>
                      <div className="text-xs font-bold text-slate-500 dark:text-slate-400 truncate capitalize">
                        {acc.type}
                        {acc.institutionName ? ` · ${acc.institutionName}` : ""}
                      </div>
                    </div>
                    <span className="text-xs tabular-nums font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                      {formatCurrency(acc.balance || 0)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Modal>

      {/* Saved in a year Modal */}
      <Modal
        isOpen={isSavingsModalOpen}
        onClose={() => setIsSavingsModalOpen(false)}
        maxWidth="max-w-lg"
        title={
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-xl bg-violet-500/10 text-violet-700 dark:text-violet-400 flex items-center justify-center shrink-0">
              <TrendingUp className="size-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-tight truncate">
                Saved in a year
              </h3>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                Planned savings plus what is left over
              </p>
            </div>
          </div>
        }
        footer={
          <div className="flex items-center justify-between gap-3 w-full">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400 hidden sm:block">
              {strategyIntelligence.savingsBreakdown.length} savings{" "}
              {strategyIntelligence.savingsBreakdown.length === 1
                ? "entry"
                : "entries"}
            </div>
            <Button
              variant="primary"
              onClick={() => setIsSavingsModalOpen(false)}
              className="w-full sm:w-auto px-6 h-10 text-sm font-semibold rounded-xl"
            >
              Done
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-1">
          {/* Hero Saved in a year Formula Card */}
          <div className="p-3.5 sm:p-4 rounded-2xl border bg-violet-50/50 dark:bg-violet-500/10 border-violet-200/80 dark:border-violet-500/20 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                In 12 months
              </span>
            </div>

            <div className="text-2xl sm:text-3xl font-bold tabular-nums tracking-tight text-violet-700 dark:text-violet-400">
              +{money.short(strategyIntelligence.annualWealthGain)}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2.5 border-t border-violet-200/50 dark:border-white/5">
              <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/60 dark:border-white/5 space-y-0.5">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                  Planned savings
                </span>
                <span className="text-xs tabular-nums font-bold text-violet-700 dark:text-violet-400 block">
                  +{money.short(strategyIntelligence.annualSavings)}
                </span>
                <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400 block">
                  {formatCurrency(strategyIntelligence.monthlySavings)} a month
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/60 dark:border-white/5 space-y-0.5">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                  Left over
                </span>
                <span className="text-xs tabular-nums font-bold text-emerald-700 dark:text-emerald-400 block">
                  +{money.short(strategyIntelligence.annualSurplus)}
                </span>
                <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400 block">
                  {formatCurrency(strategyIntelligence.monthlySurplus)} a month
                </span>
              </div>
            </div>
          </div>

          {/* Planned Savings Vectors List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Wallet className="size-3.5 text-violet-700 dark:text-violet-400" />
                <span>Savings entries</span>
              </h4>
              <span className="text-xs tabular-nums font-bold text-slate-500 dark:text-slate-400">
                In 12 months
              </span>
            </div>

            {strategyIntelligence.savingsBreakdown.length === 0 ? (
              <div className="py-6 px-4 text-center rounded-2xl bg-slate-50 dark:bg-slate-800/20 border border-dashed border-slate-200 dark:border-white/10 text-xs font-bold text-slate-500 dark:text-slate-400">
                No savings entries yet.
              </div>
            ) : (
              <div className="space-y-1.5">
                {strategyIntelligence.savingsBreakdown.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/70 dark:border-white/5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                        {item.label}
                      </div>
                      <div className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {formatCurrency(item.monthlyAmount)} a month
                      </div>
                    </div>
                    <span className="text-xs tabular-nums font-bold text-violet-700 dark:text-violet-400 shrink-0">
                      +{formatCurrency(item.annualAmount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Modal>
    </PageContainer>
  );
}

/** Colour and icon of an entry, the same as its filter. */
/** Added from the yearly bills in Plans, and kept up to date from there. */
const isYearlyTransfer = (entry: StrategyEntry) =>
  !!entry.id?.startsWith("yearly-transfer-");

/** The colour says what the entry counts as, the icon what it is for. */
function entryLook(
  entry: StrategyEntry,
  categories: Category[],
): { icon: LucideIcon; tone: Tone } {
  if (entry.type === "transfer") return { icon: ArrowRightLeft, tone: "slate" };
  const pick = (fallback: LucideIcon) =>
    iconFor(
      categories.find((c) => c.id === entry.categoryId)?.icon,
      [entry.description, entry.categoryName],
      fallback,
    );
  if (entry.type === "income") {
    return { icon: pick(ArrowDownLeft), tone: "blue" };
  }
  if (entry.parentType === "wants") return { icon: pick(Heart), tone: "pink" };
  if (entry.parentType === "savings") {
    return { icon: pick(PiggyBank), tone: "violet" };
  }
  return { icon: pick(ShoppingBasket), tone: "amber" };
}

/** What the filtered entries add up to, in one slim strip. */
function EntryTotals({
  totals,
  count,
  period,
  className,
}: {
  totals: { income: number; out: number; transfer: number };
  count: number;
  period: "month" | "year";
  className?: string;
}) {
  const money = useMoney();
  if (count === 0) return null;
  const parts = [
    { label: "In", value: totals.income, color: PLAN_COLORS.left.color },
    { label: "Out", value: totals.out, color: "var(--chart-2)" },
    { label: "Moved", value: totals.transfer, color: "var(--chart-text)" },
  ].filter((p) => p.value > 0);

  return (
    <div
      aria-live="polite"
      className={cn(
        "flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl bg-primary/5 px-3 py-2 dark:bg-primary/15",
        className,
      )}
    >
      <span className="text-xs text-slate-600 dark:text-slate-300">
        {count} {count === 1 ? "entry" : "entries"} a {period}
      </span>
      <dl className="flex flex-wrap gap-x-4 gap-y-1">
        {parts.map((p) => (
          <div key={p.label} className="flex items-center gap-1.5 text-[13px]">
            <span
              aria-hidden
              className="size-2 rounded-full"
              style={{ backgroundColor: p.color }}
            />
            <dt className="text-xs text-slate-500 dark:text-slate-400">
              {p.label}
            </dt>
            <dd className="font-bold whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
              {money.short(p.value)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
