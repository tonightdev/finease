import React, { useState, useEffect } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Archive,
  ArchiveRestore,
  Banknote,
  CreditCard,
  Database,
  Landmark,
  Plus,
  Wallet,
} from "lucide-react";
import { useSelector, useDispatch } from "react-redux";
import toast from "react-hot-toast";
import { getErrorMessage } from "@/lib/validation";
import { RootState, AppDispatch } from "@/store";
import {
  fetchAccounts,
  createAccount,
  updateAccount,
  deleteAccount,
} from "@/store/slices/accountsSlice";
import { Account, AccountType } from "@repo/types";
import { Button } from "@/components/ui/Button";
import { Badge, type Tone } from "@/components/ui/Badge";
import { ListCard, ListGrid, ListSkeleton } from "@/components/ui/ListCard";
import { AddAccountModal } from "@/components/accounts/AddAccountModal";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { useMoney } from "@/lib/useMoney";

const TYPE_NAMES: Record<string, string> = {
  bank: "Bank account",
  cash: "Cash",
  card: "Credit card",
};

const BANK_LOOK: { icon: LucideIcon; tone: Tone } = {
  icon: Landmark,
  tone: "blue",
};
const TYPE_LOOKS: Record<string, { icon: LucideIcon; tone: Tone }> = {
  bank: BANK_LOOK,
  cash: { icon: Banknote, tone: "green" },
  card: { icon: CreditCard, tone: "orange" },
};

export function AccountsTab() {
  const money = useMoney();
  const dispatch = useDispatch<AppDispatch>();
  const bankAccounts = useSelector((state: RootState) => state.accounts.items);
  const bankAccountsLoading = useSelector(
    (state: RootState) => state.accounts.loading,
  );

  const [accountSubTab, setAccountSubTab] = useState<"active" | "closed">(
    "active",
  );
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [editingBankAccount, setEditingBankAccount] = useState<Account | null>(
    null,
  );
  const [accountToDelete, setAccountToDelete] = useState<Account | null>(null);

  useEffect(() => {
    dispatch(fetchAccounts());
  }, [dispatch]);

  const handleAccountAction = async (data: {
    name: string;
    type: string;
    balance: string;
    minimumBalance?: string;
    maxLimit?: string;
    excludeFromAnalytics?: boolean;
  }) => {
    try {
      if (editingBankAccount) {
        await dispatch(
          updateAccount({
            id: editingBankAccount.id,
            data: {
              ...data,
              type: data.type as AccountType,
              // Only a card's balance is edited here. An old figure sent along
              // for others could undo a newer one.
              balance:
                editingBankAccount.type === "card"
                  ? parseFloat(data.balance) || 0
                  : undefined,
              // An emptied limit is saved as "none".
              minimumBalance: parseFloat(data.minimumBalance || "") || 0,
              maxLimit: parseFloat(data.maxLimit || "") || 0,
            },
          }),
        ).unwrap();
      } else {
        await dispatch(
          createAccount({
            name: data.name,
            type: data.type as AccountType,
            assetType: "",
            balance: parseFloat(data.balance) || 0,
            minimumBalance: data.minimumBalance
              ? parseFloat(data.minimumBalance)
              : undefined,
            maxLimit: data.maxLimit ? parseFloat(data.maxLimit) : undefined,
            currency: "INR",
            excludeFromAnalytics: data.excludeFromAnalytics,
            isClosed: false,
          }),
        ).unwrap();
        setAccountSubTab("active");
      }
    } catch (error) {
      // The form stays open and shows the reason.
      console.error("Failed to save account:", error);
      throw error;
    }
  };

  const toggleAccountStatus = async (account: Account) => {
    try {
      await dispatch(
        updateAccount({
          id: account.id,
          data: { isClosed: !account.isClosed },
        }),
      ).unwrap();
      toast.success(account.isClosed ? "Account reopened" : "Account closed");
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not update the account"));
    }
  };

  const handleDeleteBankAccount = async () => {
    if (!accountToDelete) return;
    try {
      await dispatch(deleteAccount(accountToDelete.id)).unwrap();
      toast.success("Account deleted");
      setAccountToDelete(null);
    } catch {
      toast.error("Failed to delete account");
    }
  };

  const filteredAccounts = bankAccounts
    .filter(
      (acc) =>
        ["bank", "cash", "card"].includes(acc.type) &&
        (accountSubTab === "active" ? !acc.isClosed : acc.isClosed),
    )
    .sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
    );

  return (
    <>
      <div className="space-y-4 animate-in fade-in duration-200">
        {/* Controls Row: Sub-Tabs & Add Account Button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex bg-slate-100 dark:bg-white/5 p-1 rounded-xl w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setAccountSubTab("active")}
              className={`flex-1 sm:flex-none px-4 min-h-9 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                accountSubTab === "active"
                  ? "bg-white dark:bg-slate-800 text-primary shadow-xs"
                  : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              Active
            </button>
            <button
              type="button"
              onClick={() => setAccountSubTab("closed")}
              className={`flex-1 sm:flex-none px-4 min-h-9 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                accountSubTab === "closed"
                  ? "bg-white dark:bg-slate-800 text-rose-500 shadow-xs"
                  : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              Closed
            </button>
          </div>

          <Button
            onClick={() => {
              setEditingBankAccount(null);
              setIsAccountModalOpen(true);
            }}
            className="h-10 px-4 rounded-xl font-semibold text-sm gap-2 shadow-xs"
          >
            <Plus size={14} /> Add account
          </Button>
        </div>

        {/* Account Cards Grid */}
        {bankAccountsLoading ? (
          <ListSkeleton layout="pair" />
        ) : filteredAccounts.length === 0 ? (
          <div className="py-16 text-center bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-200 dark:border-white/10">
            <div className="size-16 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/5 flex items-center justify-center mx-auto mb-4 shadow-xs">
              {accountSubTab === "active" ? (
                <Wallet className="size-8 text-primary/40" />
              ) : (
                <Database className="size-8 text-slate-300 dark:text-white/20" />
              )}
            </div>
            <h5 className="text-sm font-bold text-slate-900 dark:text-white mb-1.5">
              {accountSubTab === "active"
                ? "No active accounts found"
                : "No closed accounts"}
            </h5>
            <p className="text-xs font-bold text-slate-400 max-w-[240px] mx-auto leading-relaxed">
              {accountSubTab === "active"
                ? "Add a bank, card, or cash account to begin tracking."
                : "Closed accounts will be saved here for your records."}
            </p>
          </div>
        ) : (
          <ListGrid layout="pair">
            {filteredAccounts.map((acc) => {
              const { icon, tone } = TYPE_LOOKS[acc.type] ?? BANK_LOOK;
              return (
                <ListCard
                  key={acc.id}
                  icon={icon}
                  tone={tone}
                  title={acc.name}
                  value={
                    <>
                      {/* The icon shows the type; this is for screen readers. */}
                      <span className="sr-only">
                        {TYPE_NAMES[acc.type] ?? acc.type}{" "}
                      </span>
                      {money.fit(acc.balance)}
                    </>
                  }
                  badge={
                    acc.excludeFromAnalytics ? (
                      <Badge>Not in totals</Badge>
                    ) : undefined
                  }
                  actions={[
                    {
                      label: acc.isClosed ? "Reopen" : "Close account",
                      icon: acc.isClosed ? ArchiveRestore : Archive,
                      onClick: () => toggleAccountStatus(acc),
                    },
                  ]}
                  onEdit={() => {
                    setEditingBankAccount(acc);
                    setIsAccountModalOpen(true);
                  }}
                  onDelete={() => setAccountToDelete(acc)}
                />
              );
            })}
          </ListGrid>
        )}
      </div>

      <AddAccountModal
        isOpen={isAccountModalOpen}
        onClose={() => {
          setIsAccountModalOpen(false);
          setEditingBankAccount(null);
        }}
        onSave={handleAccountAction}
        account={editingBankAccount}
      />

      <ConfirmModal
        isOpen={Boolean(accountToDelete)}
        onCancel={() => setAccountToDelete(null)}
        onConfirm={handleDeleteBankAccount}
        title="Delete account"
        message={`Are you sure you want to permanently delete "${accountToDelete?.name}"? This action cannot be undone.`}
        confirmText="Delete"
        isDestructive
      />
    </>
  );
}
