"use client";

import { useState, useEffect } from "react";
import { useSelector, useDispatch } from "react-redux";
import { RootState, AppDispatch } from "@/store";
import {
  fetchAccounts,
  createAccount,
  updateAccount,
  deleteAccount,
} from "@/store/slices/accountsSlice";
import { fetchAssetClasses } from "@/store/slices/assetClassesSlice";
import { fetchTransactions } from "@/store/slices/transactionsSlice";
import { parseMoney } from "@/lib/validation";
import { AddInvestmentModal } from "@/components/portfolio/AddInvestmentModal";
import { AddLiabilityModal } from "@/components/portfolio/AddLiabilityModal";
import { dayDate, nextEmi, loanFreeMonth, loanMonths } from "@/lib/loanPlan";
import { LoanPlanModal } from "@/components/portfolio/LoanPlanModal";
import { AddAssetTypeModal } from "@/components/portfolio/AddAssetTypeModal";
import { AddAssetModal } from "@/components/portfolio/AddAssetModal";

import {
  addAssetClassAction,
  updateAssetClassAction,
  removeAssetClassAction,
} from "@/store/slices/assetClassesSlice";
import { Account } from "@repo/types";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageContainer } from "@/components/ui/PageContainer";
import { PullToRefresh } from "@/components/ui/PullToRefresh";
import {
  Building2,
  ChevronDown,
  ChevronUp,
  Calculator,
  CreditCard,
  Edit2,
  Plus,
  TrendingUp,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "@/components/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { Facts } from "@/components/reports/Facts";
import {
  currentPoint,
  investedIn,
  isCounted,
  loanProgress,
} from "@/lib/wealth";
import { percent, useMoney } from "@/lib/useMoney";
import { formatDate } from "@/lib/utils";
import { Change } from "@/components/wealth/Change";
import { Badge } from "@/components/ui/Badge";
import { ListCard } from "@/components/ui/ListCard";
import { Holdings } from "@/components/portfolio/Holdings";
import { Pagination } from "@/components/ui/Pagination";

export default function PortfolioPageClient() {
  const { user, loading: authLoading } = useAuth();
  const dispatch = useDispatch<AppDispatch>();
  const money = useMoney();

  useEffect(() => {
    if (user) {
      dispatch(fetchAccounts());
      dispatch(fetchAssetClasses());
      dispatch(fetchTransactions());
    }
  }, [dispatch, user]);

  const [isAddInvestmentOpen, setIsAddInvestmentOpen] = useState(false);
  const [isAssetTypeModalOpen, setIsAssetTypeModalOpen] = useState(false);
  const [editingAssetType, setEditingAssetType] = useState<{
    id: string;
    name: string;
    color: string;
  } | null>(null);
  const [editingInvestment, setEditingInvestment] = useState<Account | null>(
    null,
  );
  const [isAddLiabilityOpen, setIsAddLiabilityOpen] = useState(false);
  const [editingLiability, setEditingLiability] = useState<Account | null>(
    null,
  );
  const [planningLoan, setPlanningLoan] = useState<string | null>(null);
  const [isAddAssetOpen, setIsAddAssetOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<Account | null>(null);

  // Delete confirmation state
  const [itemToDelete, setItemToDelete] = useState<{
    id: string;
    name?: string;
    type: "account" | "assetClass";
  } | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  const accounts = useSelector((state: RootState) => state.accounts.items);
  const assetTypes = useSelector(
    (state: RootState) => state.assetClasses.items,
  );
  const accountsLoading = useSelector(
    (state: RootState) => state.accounts.loading,
  );
  // Figures stay on screen while they are refreshed in the background.
  const loading = accountsLoading && accounts.length === 0;
  const [showAllAssetClasses, setShowAllAssetClasses] = useState(false);

  const [investmentPage, setInvestmentPage] = useState(1);
  const [liabilityPage, setLiabilityPage] = useState(1);
  const itemsPerPage = 10;

  const activeAccounts = accounts.filter((a) => !a.isClosed);
  const investments = activeAccounts.filter((a) => a.type === "investment");
  const [now] = useState(() => Date.now());
  const debts = activeAccounts.filter((a) => a.type === "debt");
  const otherAssets = activeAccounts.filter((a) => a.type === "asset");

  const totalInvestmentPages = Math.ceil(investments.length / itemsPerPage);
  const paginatedInvestments = investments.slice(
    (investmentPage - 1) * itemsPerPage,
    investmentPage * itemsPerPage,
  );

  const totalDebtPages = Math.ceil(debts.length / itemsPerPage);
  const paginatedDebts = debts.slice(
    (liabilityPage - 1) * itemsPerPage,
    liabilityPage * itemsPerPage,
  );

  // The same totals as on the dashboard and in reports.
  const counted = accounts.filter(isCounted);
  const { totals } = currentPoint(accounts, 0);
  const totalCapitalInvested = counted
    .filter((a) => a.type === "investment")
    .reduce((sum, a) => sum + investedIn(a), 0);

  // Links such as /portfolio#loans wait for the lists above to be there.
  const ready = !authLoading && !loading;
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (ready && id) document.getElementById(id)?.scrollIntoView();
  }, [ready]);

  const notCounted = (a: Account) =>
    a.excludeFromAnalytics ? <Badge>Not in totals</Badge> : undefined;
  const askDelete = (a: Account) => {
    setItemToDelete({ id: a.id, name: a.name, type: "account" });
    setIsDeleteModalOpen(true);
  };

  if (!ready) {
    return (
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 w-full space-y-6 pb-20">
        <div className="h-10 w-48 bg-slate-100 dark:bg-slate-800 rounded-lg" />
        <div className="flex flex-wrap gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={`skeleton-${i}`}
              className="h-24 flex-1 min-w-[140px] bg-slate-100 dark:bg-slate-800 rounded-2xl"
            />
          ))}
        </div>
        <div className="h-64 bg-slate-100 dark:bg-slate-800 rounded-3xl" />
      </div>
    );
  }

  if (!user) return null;

  return (
    <PullToRefresh>
      <PageContainer>
        <PageHeader
          title="Portfolio"
          subtitle="Your investments, property and loans"
          className="space-y-2"
          actions={
            <div className="grid w-full grid-cols-3 gap-2 md:flex md:w-auto">
              <Button
                size="sm"
                className="px-3 max-[359px]:px-1 max-[359px]:text-xs max-[359px]:[&_svg]:hidden"
                onClick={() => setIsAddInvestmentOpen(true)}
                leftIcon={<Plus className="size-4" />}
              >
                Investment
              </Button>
              <Button
                size="sm"
                variant="secondary"
                className="px-3 max-[359px]:px-1 max-[359px]:text-xs max-[359px]:[&_svg]:hidden"
                onClick={() => setIsAddAssetOpen(true)}
                leftIcon={<Plus className="size-4" />}
              >
                Asset
              </Button>
              <Button
                size="sm"
                variant="secondary"
                className="px-3 max-[359px]:px-1 max-[359px]:text-xs max-[359px]:[&_svg]:hidden"
                onClick={() => setIsAddLiabilityOpen(true)}
                leftIcon={<Plus className="size-4" />}
              >
                Loan
              </Button>
            </div>
          }
        >
          <div
            className={`flex items-center gap-2 py-0.5 ${showAllAssetClasses ? "flex-wrap" : "overflow-x-auto overflow-y-hidden no-scrollbar"}`}
          >
            <button
              onClick={() => {
                setEditingAssetType(null);
                setIsAssetTypeModalOpen(true);
              }}
              className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-slate-100 px-3 text-xs font-semibold whitespace-nowrap text-primary transition-colors dark:bg-slate-800 dark:text-blue-400"
            >
              <Plus className="size-3.5" />
              Category
            </button>
            {(showAllAssetClasses ? assetTypes : assetTypes.slice(0, 5)).map(
              (c, index) => (
                <div
                  key={c.id || index}
                  className="relative group/cat shrink-0"
                >
                  <div className="flex items-center gap-2 pl-3 pr-10 h-9 whitespace-nowrap bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-white/5 transition-all">
                    <div className={`size-1.5 rounded-full ${c.color}`} />
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {c.name}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      setEditingAssetType(c);
                      setIsAssetTypeModalOpen(true);
                    }}
                    aria-label={`Edit ${c.name}`}
                    className="absolute top-0.5 right-0.5 size-8 inline-flex items-center justify-center rounded-lg z-10 hover:bg-primary/10"
                  >
                    <Edit2 className="size-3.5 text-primary" />
                  </button>
                </div>
              ),
            )}
            {assetTypes.length > 5 && (
              <button
                onClick={() => setShowAllAssetClasses(!showAllAssetClasses)}
                className="flex-shrink-0 flex items-center gap-1.5 px-3 h-9 whitespace-nowrap rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-primary transition-all border border-transparent hover:border-primary/20"
              >
                {showAllAssetClasses
                  ? "Show fewer"
                  : `+${assetTypes.length - 5} more`}
                {showAllAssetClasses ? (
                  <ChevronUp className="size-3.5" />
                ) : (
                  <ChevronDown className="size-3.5" />
                )}
              </button>
            )}
          </div>
        </PageHeader>

        <Facts
          facts={[
            {
              label: "Property",
              value: money.fit(totals.property),
              note: "Estimated value",
            },
            {
              label: "Investments today",
              value: money.full(totals.investments),
              note:
                totalCapitalInvested > 0
                  ? `${money.shortChange(totals.investments - totalCapitalInvested)} (${percent(totals.investments - totalCapitalInvested, totalCapitalInvested)})`
                  : "Nothing invested yet",
            },
            {
              label: "Put in",
              value: money.full(totalCapitalInvested),
              note: "Your own money",
            },
            {
              label: "You owe",
              value: money.full(totals.debt),
              note: "Loans and cards",
            },
          ]}
        />

        <Holdings
          id="investments"
          title="Investments"
          count={investments.length}
          empty="Add your funds, stocks, deposits and gold to follow their value."
          onAdd={() => setIsAddInvestmentOpen(true)}
          addLabel="Add investment"
        >
          {paginatedInvestments.map((inv) => {
            const invested = investedIn(inv);
            const gain = Math.round(inv.balance - invested);
            const type = assetTypes.find((a) => a.id === inv.assetType);
            return (
              <ListCard
                key={inv.id}
                icon={TrendingUp}
                tone="blue"
                title={inv.name}
                subtitle={type?.name ?? "Other"}
                badge={notCounted(inv)}
                value={money.fit(inv.balance)}
                note={
                  <Change
                    zero="No gain yet"
                    value={gain}
                    text={`${money.shortChange(gain)} (${percent(gain, invested)})`}
                  />
                }
                onEdit={() => {
                  setEditingInvestment(inv);
                  setIsAddInvestmentOpen(true);
                }}
                onDelete={() => askDelete(inv)}
              />
            );
          })}
        </Holdings>
        <Pagination
          currentPage={investmentPage}
          totalPages={totalInvestmentPages}
          totalEntries={investments.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setInvestmentPage}
          scrollTo="investments"
        />

        <Holdings
          id="assets"
          title="Property and other assets"
          count={otherAssets.length}
          empty="Add a home, car or anything else of value."
          onAdd={() => setIsAddAssetOpen(true)}
          addLabel="Add asset"
        >
          {otherAssets.map((asset) => (
            <ListCard
              key={asset.id}
              icon={Building2}
              tone="amber"
              title={asset.name}
              subtitle="Estimated value"
              badge={notCounted(asset)}
              value={money.fit(asset.balance)}
              onEdit={() => {
                setEditingAsset(asset);
                setIsAddAssetOpen(true);
              }}
              onDelete={() => askDelete(asset)}
            />
          ))}
        </Holdings>

        <Holdings
          id="loans"
          title="Loans"
          count={debts.length}
          empty="Add a loan to see how much is left and what the interest costs."
          onAdd={() => setIsAddLiabilityOpen(true)}
          addLabel="Add loan"
        >
          {paginatedDebts.map((debt) => {
            const { total, left, share } = loanProgress(debt);
            const next = nextEmi(debt, now);
            const months = loanMonths(debt, now);
            return (
              <ListCard
                key={debt.id}
                icon={CreditCard}
                tone="orange"
                title={debt.name}
                subtitle={
                  next
                    ? `EMI on ${formatDate(dayDate(next.date))}`
                    : "Left to repay"
                }
                badge={notCounted(debt)}
                value={money.fit(left)}
                progress={share}
                note={`of ${money.short(total)}`}
                footer={[
                  `${Math.floor(share)}% repaid`,
                  `${money.short(debt.burnedInterest ?? 0)} interest paid`,
                ]}
                details={
                  months && months.left > 0
                    ? [
                        `${months.left} of ${months.exact ? "" : "about "}${months.total} months left`,
                        `Ends ${loanFreeMonth(debt, months.left, now)}`,
                      ]
                    : undefined
                }
                actions={[
                  {
                    label: "Plan payoff",
                    icon: Calculator,
                    quick: true,
                    onClick: () => setPlanningLoan(debt.id),
                  },
                ]}
                onEdit={() => {
                  setEditingLiability(debt);
                  setIsAddLiabilityOpen(true);
                }}
                onDelete={() => askDelete(debt)}
              />
            );
          })}
        </Holdings>
        <Pagination
          currentPage={liabilityPage}
          totalPages={totalDebtPages}
          totalEntries={debts.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setLiabilityPage}
          scrollTo="loans"
        />

        <AddInvestmentModal
          isOpen={isAddInvestmentOpen}
          investment={editingInvestment}
          onClose={() => {
            setIsAddInvestmentOpen(false);
            setEditingInvestment(null);
          }}
          onSave={async (data) => {
            if (editingInvestment) {
              await dispatch(
                updateAccount({
                  id: editingInvestment.id,
                  data: {
                    name: data.assetName,
                    assetType: data.assetType || "",
                    balance:
                      parseMoney(data.currentAmount) ??
                      editingInvestment.balance,
                    investedAmount: isNaN(parseFloat(data.investedAmount))
                      ? (editingInvestment.investedAmount ??
                        editingInvestment.balance)
                      : parseFloat(data.investedAmount),
                    excludeFromAnalytics: data.excludeFromAnalytics,
                  },
                }),
              ).unwrap();
            } else {
              await dispatch(
                createAccount({
                  name: data.assetName,
                  type: "investment",
                  assetType: data.assetType ?? "",
                  balance: parseFloat(data.currentAmount) || 0,
                  initialAmount: parseFloat(data.currentAmount) || 0,
                  investedAmount: parseFloat(data.investedAmount) || 0,
                  currency: "INR",
                  excludeFromAnalytics: data.excludeFromAnalytics,
                }),
              ).unwrap();
            }
          }}
        />

        <LoanPlanModal
          loan={debts.find((d) => d.id === planningLoan) ?? null}
          onClose={() => setPlanningLoan(null)}
          onEdit={(loan) => {
            setPlanningLoan(null);
            setEditingLiability(loan);
            setIsAddLiabilityOpen(true);
          }}
        />
        <AddLiabilityModal
          isOpen={isAddLiabilityOpen}
          liability={editingLiability || undefined}
          onClose={() => {
            setIsAddLiabilityOpen(false);
            setEditingLiability(null);
          }}
          onSave={async (data) => {
            const totalLoan = parseFloat(data.initialAmount) || 0;
            const repaid = parseFloat(data.repaidCapital) || 0;
            const interest = parseFloat(data.burnedInterest) || 0;
            const terms = {
              name: data.name,
              // Empty means not known, which is not the same as 0%.
              interestRate:
                data.interestRate === "" ? null : parseFloat(data.interestRate),
              emi: parseFloat(data.emi) || null,
              emiDay: parseInt(data.emiDay, 10) || null,
              excludeFromAnalytics: data.excludeFromAnalytics,
              loanTerms: {
                start: data.start,
                firstEmi: data.firstEmi,
                daily: data.daily,
                ...(data.applyFrom && { applyFrom: data.applyFrom }),
              },
            };

            if (editingLiability) {
              const stored = editingLiability;
              await dispatch(
                updateAccount({
                  id: stored.id,
                  data: {
                    ...terms,
                    // Only what differs from what is stored: an EMI may have
                    // been counted since this form was opened. From a start
                    // date, the repaid amounts are worked out.
                    ...(totalLoan !== stored.initialAmount && {
                      initialAmount: totalLoan,
                    }),
                    ...(!data.start &&
                      repaid !== (stored.repaidCapital ?? 0) && {
                        repaidCapital: repaid,
                      }),
                    ...(!data.start &&
                      interest !== (stored.burnedInterest ?? 0) && {
                        burnedInterest: interest,
                      }),
                  },
                }),
              ).unwrap();
              toast.success("Loan saved");
            } else {
              await dispatch(
                createAccount({
                  ...terms,
                  type: "debt",
                  assetType: "",
                  initialAmount: totalLoan,
                  repaidCapital: data.start ? 0 : repaid,
                  burnedInterest: data.start ? 0 : interest,
                  balance: -(data.start
                    ? totalLoan
                    : Math.max(0, totalLoan - repaid)),
                  currency: "INR",
                }),
              ).unwrap();
              toast.success("Loan added");
            }
          }}
        />

        <AddAssetModal
          isOpen={isAddAssetOpen}
          asset={editingAsset || undefined}
          onClose={() => {
            setIsAddAssetOpen(false);
            setEditingAsset(null);
          }}
          onSave={async (data) => {
            if (editingAsset) {
              await dispatch(
                updateAccount({
                  id: editingAsset.id,
                  data: {
                    name: data.name,
                    balance: parseMoney(data.balance) ?? editingAsset.balance,
                    excludeFromAnalytics: data.excludeFromAnalytics,
                  },
                }),
              ).unwrap();
            } else {
              await dispatch(
                createAccount({
                  name: data.name,
                  type: "asset",
                  assetType: "",
                  balance: parseFloat(data.balance) || 0,
                  initialAmount: parseFloat(data.balance) || 0,
                  currency: "INR",
                  excludeFromAnalytics: data.excludeFromAnalytics,
                }),
              ).unwrap();
            }
          }}
        />

        <AddAssetTypeModal
          isOpen={isAssetTypeModalOpen}
          assetType={editingAssetType}
          existingClasses={assetTypes}
          onClose={() => setIsAssetTypeModalOpen(false)}
          onSave={async (data) => {
            if (data.id) {
              await dispatch(
                updateAssetClassAction({
                  id: data.id,
                  data: {
                    name: data.name,
                    color: data.color,
                  },
                }),
              ).unwrap();
              toast.success("Category saved");
            } else {
              await dispatch(
                addAssetClassAction({
                  name: data.name,
                  color: data.color,
                }),
              ).unwrap();
              toast.success("Category added");
            }
          }}
          onDelete={async (id) => {
            setItemToDelete({
              id,
              name: assetTypes.find((a) => a.id === id)?.name,
              type: "assetClass",
            });
            setIsDeleteModalOpen(true);
          }}
        />
        <ConfirmModal
          isOpen={isDeleteModalOpen}
          onCancel={() => {
            setIsDeleteModalOpen(false);
            setItemToDelete(null);
          }}
          onConfirm={async () => {
            if (!itemToDelete) return;
            if (itemToDelete.type === "account") {
              await dispatch(deleteAccount(itemToDelete.id)).unwrap();
              toast.success("Deleted");
            } else {
              await dispatch(removeAssetClassAction(itemToDelete.id)).unwrap();
              toast.success("Category deleted");
            }

            setIsDeleteModalOpen(false);
            setItemToDelete(null);
          }}
          title={
            itemToDelete?.type === "assetClass"
              ? "Delete category"
              : "Delete from portfolio"
          }
          message={`Delete ${itemToDelete?.name ? `"${itemToDelete.name}"` : "this entry"}? This cannot be undone.`}
          confirmText="Delete"
        />
      </PageContainer>
    </PullToRefresh>
  );
}
