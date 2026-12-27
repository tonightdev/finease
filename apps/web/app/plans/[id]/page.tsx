"use client";

import { useState, useEffect, use, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useSelector, useDispatch } from "react-redux";
import toast from "react-hot-toast";
import { CheckCircle2, Landmark, Plus, Receipt, RefreshCw } from "lucide-react";
import type { SimAccount, SimExpense, Simulation } from "@repo/types";
import type { AppDispatch, RootState } from "@/store";
import {
  updateSimulationAction,
  fetchSimulations,
} from "@/store/slices/simulationsSlice";
import { getErrorMessage, parseMoney } from "@/lib/validation";
import { useMoney } from "@/lib/useMoney";
import { AmountInput } from "@/components/ui/AmountInput";
import { Button } from "@/components/ui/Button";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { Input } from "@/components/ui/Input";
import { ListCard, ListGrid } from "@/components/ui/ListCard";
import { NativeSelect } from "@/components/ui/NativeSelect";
import { PageContainer } from "@/components/ui/PageContainer";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyNote, Panel } from "@/components/wealth/Panel";

type Item =
  | { kind: "account"; item: SimAccount }
  | { kind: "expense"; item: SimExpense };

const FIELD = "h-11 rounded-xl text-sm font-medium sm:h-10 sm:rounded-xl";

const MAX_NAME = 100;

const newId = () => Math.random().toString(36).substring(7);

export default function SimulationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: planId } = use(params);
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const money = useMoney();

  const { items, loading, lastFetched, error } = useSelector(
    (state: RootState) => state.simulations,
  );
  // Opened from a link, the list is not there yet; that is not "not found".
  const hasLoaded = !!lastFetched || !!error;
  const plan = items.find((p) => p.id === planId);

  const [planName, setPlanName] = useState(plan?.name || "");
  const [editing, setEditing] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Item | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    dispatch(fetchSimulations());
  }, [dispatch]);

  useEffect(() => {
    if (!plan && !loading && hasLoaded) {
      router.replace("/plans?tab=Simulations");
    }
  }, [plan, router, loading, hasLoaded]);

  const savedName = plan?.name;
  useEffect(() => {
    if (savedName) setPlanName(savedName);
  }, [savedName]);

  if (!plan) {
    if (!loading && hasLoaded) return null;
    return (
      <PageContainer>
        <Skeleton className="h-10 w-56 rounded-xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Skeleton className="h-80 w-full rounded-2xl" />
          <Skeleton className="h-80 w-full rounded-2xl" />
        </div>
      </PageContainer>
    );
  }

  const save = async (data: Partial<Simulation>, done: string) => {
    setSaving(true);
    try {
      await dispatch(updateSimulationAction({ id: planId, data })).unwrap();
      toast.success(done);
      return true;
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not save. Please try again."));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const saveName = async () => {
    const name = planName.trim();
    if (!name) {
      toast.error("Please enter a name");
      setPlanName(plan.name);
    } else if (name !== plan.name) {
      if (!(await save({ name }, "Name saved"))) setPlanName(plan.name);
    }
  };

  const saveAccount = async (name: string, balance: number, id?: string) => {
    // Two accounts with one name cannot be told apart when choosing one.
    const same = name.toLowerCase();
    if (
      plan.accounts.some(
        (a) => a.id !== id && a.name?.trim().toLowerCase() === same,
      )
    ) {
      toast.error("An account with this name is already here");
      return false;
    }
    const ok = await save(
      {
        accounts: id
          ? plan.accounts.map((a) =>
              a.id === id ? { ...a, name, balance } : a,
            )
          : [...plan.accounts, { id: newId(), name, balance }],
      },
      id ? "Account saved" : "Account added",
    );
    if (ok) setEditing(null);
    return ok;
  };

  const saveExpense = async (
    name: string,
    amount: number,
    id?: string,
    accountId = "",
  ) => {
    const ok = await save(
      {
        expenses: id
          ? plan.expenses.map((e) =>
              e.id === id ? { ...e, name, amount, accountId } : e,
            )
          : [
              ...plan.expenses,
              { id: newId(), name, amount, accountId, isPaid: false },
            ],
      },
      id ? "Expense saved" : "Expense added",
    );
    if (ok) setEditing(null);
    return ok;
  };

  const remove = async () => {
    if (!toDelete) return;
    const { id } = toDelete.item;
    const ok = await save(
      toDelete.kind === "account"
        ? {
            accounts: plan.accounts.filter((a) => a.id !== id),
            expenses: plan.expenses.map((e) =>
              e.accountId === id ? { ...e, accountId: "" } : e,
            ),
          }
        : { expenses: plan.expenses.filter((e) => e.id !== id) },
      toDelete.kind === "account" ? "Account removed" : "Expense removed",
    );
    if (ok) setToDelete(null);
  };

  const completed = plan.status === "completed";
  const total = plan.accounts.reduce((sum, a) => sum + a.balance, 0);
  const spent = plan.expenses.reduce((sum, e) => sum + e.amount, 0);
  const left = total - spent;
  const accounts = [...plan.accounts].sort((a, b) =>
    (a.name || "").localeCompare(b.name || "", undefined, {
      sensitivity: "base",
    }),
  );

  return (
    <PageContainer>
      <PageHeader
        backHref="/plans?tab=Simulations"
        backLabel="Back to simulations"
        title={
          <Input
            type="text"
            aria-label="Simulation name"
            value={planName}
            maxLength={MAX_NAME}
            autoComplete="off"
            onChange={(e) => setPlanName(e.target.value)}
            onBlur={saveName}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            className="-ml-2 h-10 w-full max-w-md truncate rounded-lg border-transparent bg-transparent px-2 text-xl font-bold tracking-tight hover:border-slate-200 sm:h-10 sm:rounded-lg sm:text-2xl dark:bg-transparent dark:hover:border-white/10"
          />
        }
        subtitle={completed ? "Completed" : "Your real accounts do not change"}
        actions={
          <Button
            size="sm"
            variant="outline"
            isLoading={saving}
            onClick={() =>
              save(
                { status: completed ? "ongoing" : "completed" },
                completed ? "Simulation reopened" : "Simulation completed",
              )
            }
            className="w-full md:w-auto"
            leftIcon={
              completed ? (
                <RefreshCw className="size-4" />
              ) : (
                <CheckCircle2 className="size-4" />
              )
            }
          >
            {completed ? "Reopen" : "Mark as completed"}
          </Button>
        }
      />

      <div className="grid grid-cols-3 divide-x divide-slate-200/70 rounded-2xl border border-slate-200/70 bg-white py-3 shadow-sm sm:py-4 dark:divide-white/10 dark:border-white/10 dark:bg-slate-900">
        {[
          ["Available", total],
          ["Planned", spent],
          [left < 0 ? "Short by" : "Left over", Math.abs(left)],
        ].map(([label, value], index) => (
          <div key={label} className="min-w-0 px-3 sm:px-5">
            <p className="text-xs text-slate-500 sm:text-[13px] dark:text-slate-400">
              {label}
            </p>
            <p
              className={`mt-0.5 text-base font-bold tabular-nums sm:text-xl ${
                index === 2 && left < 0
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-slate-900 dark:text-white"
              }`}
            >
              <span className="sm:hidden">{money.short(Number(value))}</span>
              <span className="hidden sm:inline">
                {money.full(Number(value))}
              </span>
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel title="Accounts" subtitle="Where the money would come from">
          <ListGrid layout="single" className="flex-1 content-start">
            {accounts.map((account) =>
              editing === account.id ? (
                <li key={account.id}>
                  <ItemForm
                    item={account}
                    amount={account.balance}
                    amountLabel="Balance"
                    saving={saving}
                    onCancel={() => setEditing(null)}
                    onSave={(name, balance) =>
                      saveAccount(name, balance, account.id)
                    }
                  />
                </li>
              ) : (
                <ListCard
                  key={account.id}
                  icon={Landmark}
                  title={account.name}
                  value={money.fit(account.balance)}
                  deleteLabel="Remove"
                  onEdit={() => setEditing(account.id)}
                  onDelete={() =>
                    setToDelete({ kind: "account", item: account })
                  }
                />
              ),
            )}
          </ListGrid>
          {accounts.length === 0 && (
            <EmptyNote>Add an account to start with.</EmptyNote>
          )}
          <ItemForm
            className="mt-3"
            namePlaceholder="Account"
            amountLabel="Balance"
            saving={saving}
            submitLabel="Add account"
            onSave={(name, balance) => saveAccount(name, balance)}
          />
        </Panel>

        <Panel title="Expenses" subtitle="What you are planning to pay for">
          <ListGrid layout="single" className="flex-1 content-start">
            {plan.expenses.map((expense) =>
              editing === expense.id ? (
                <li key={expense.id}>
                  <ItemForm
                    item={expense}
                    amount={expense.amount}
                    amountLabel="Amount"
                    accounts={accounts}
                    accountId={expense.accountId}
                    saving={saving}
                    onCancel={() => setEditing(null)}
                    onSave={(name, amount, accountId) =>
                      saveExpense(name, amount, expense.id, accountId)
                    }
                  />
                </li>
              ) : (
                <ListCard
                  key={expense.id}
                  icon={Receipt}
                  tone="rose"
                  title={expense.name}
                  value={money.fit(expense.amount)}
                  deleteLabel="Remove"
                  subtitle={
                    plan.accounts.find((a) => a.id === expense.accountId)
                      ?.name ?? "No account chosen"
                  }
                  onEdit={() => setEditing(expense.id)}
                  onDelete={() =>
                    setToDelete({ kind: "expense", item: expense })
                  }
                />
              ),
            )}
          </ListGrid>
          {plan.expenses.length === 0 && (
            <EmptyNote>
              {accounts.length === 0
                ? "Add an account first."
                : "No expenses yet."}
            </EmptyNote>
          )}
          <ItemForm
            className="mt-3"
            namePlaceholder="Expense, e.g. Flight tickets"
            amountLabel="Amount"
            accounts={accounts}
            saving={saving}
            submitLabel="Add expense"
            onSave={(name, amount, accountId) =>
              saveExpense(name, amount, undefined, accountId)
            }
          />
        </Panel>
      </div>

      {accounts.length > 0 && (
        <Panel
          title="What is left in each account"
          subtitle="After all planned expenses are paid"
        >
          <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-[repeat(auto-fit,minmax(260px,1fr))]">
            {accounts.map((account) => {
              const used = plan.expenses
                .filter((e) => e.accountId === account.id)
                .reduce((sum, e) => sum + e.amount, 0);
              const rest = account.balance - used;
              const share =
                account.balance > 0
                  ? Math.max(0, Math.min(100, (rest / account.balance) * 100))
                  : 0;
              return (
                <li key={account.id} className="min-w-0">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {account.name}
                    </span>
                    <span
                      className={`shrink-0 text-sm font-bold tabular-nums ${
                        rest < 0
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-slate-900 dark:text-white"
                      }`}
                    >
                      {rest < 0 && "Short "}
                      {money.full(Math.abs(rest))}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                    <div
                      className="h-full rounded-full bg-primary transition-[width] duration-300"
                      style={{ width: `${share}%` }}
                    />
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {money.full(used)} planned of {money.full(account.balance)}
                  </p>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}

      <ConfirmModal
        isOpen={!!toDelete}
        onCancel={() => setToDelete(null)}
        onConfirm={remove}
        title={
          toDelete?.kind === "account" ? "Remove account?" : "Remove expense?"
        }
        message={
          toDelete?.kind === "account"
            ? `"${toDelete.item.name}" is removed from this simulation. Its expenses stay, without an account.`
            : `"${toDelete?.item.name ?? ""}" is removed from this simulation.`
        }
        confirmText="Remove"
      />
    </PageContainer>
  );
}

/** Adds an item, or edits one when `item` is given. */
function ItemForm({
  item,
  amount: startAmount,
  amountLabel,
  namePlaceholder = "Name",
  accounts,
  accountId: startAccount = "",
  saving,
  submitLabel = "Save",
  onSave,
  onCancel,
  className = "",
}: {
  item?: { name: string };
  amount?: number;
  amountLabel: string;
  namePlaceholder?: string;
  accounts?: SimAccount[];
  accountId?: string;
  saving: boolean;
  submitLabel?: string;
  onSave: (name: string, amount: number, accountId: string) => Promise<boolean>;
  onCancel?: () => void;
  className?: string;
}) {
  const [name, setName] = useState(item?.name ?? "");
  const [amount, setAmount] = useState(startAmount?.toString() ?? "");
  const [accountId, setAccountId] = useState(startAccount);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const isExpense = !!accounts;
    const value = parseMoney(amount);
    if (!name.trim()) return void toast.error("Please enter a name");
    if (value === null) {
      return void toast.error(
        Number(amount) > 0
          ? "This amount is too large"
          : `Please enter the ${amountLabel.toLowerCase()}`,
      );
    }
    if (value < 0 || (isExpense && value === 0)) {
      return void toast.error(
        isExpense
          ? "The amount must be more than 0"
          : "The balance cannot be below 0",
      );
    }
    if (accounts && !accountId) {
      return void toast.error("Please choose an account");
    }
    if ((await onSave(name.trim(), value, accountId)) && !item) {
      setName("");
      setAmount("");
      setAccountId("");
    }
  };

  return (
    <form
      onSubmit={submit}
      className={`grid grid-cols-2 gap-2 rounded-xl border border-dashed border-slate-200 p-3 dark:border-white/15 ${className}`}
    >
      <Input
        autoFocus={!!item}
        aria-label="Name"
        placeholder={namePlaceholder}
        value={name}
        maxLength={MAX_NAME}
        autoComplete="off"
        onChange={(e) => setName(e.target.value)}
        className={`${FIELD} ${accounts ? "col-span-2" : ""}`}
      />
      <AmountInput
        label={amountLabel}
        positive
        placeholder={`${amountLabel} (₹)`}
        value={amount}
        onChange={setAmount}
        className={FIELD}
      />
      {accounts && (
        <NativeSelect
          aria-label="Account"
          value={accountId}
          onChange={(e) => setAccountId(e.target.value)}
          className={`${FIELD} px-3 pr-8`}
        >
          <option value="">Account</option>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </NativeSelect>
      )}
      <div className="col-span-2 flex gap-2">
        {onCancel && (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={onCancel}
            className="flex-1"
          >
            Cancel
          </Button>
        )}
        <Button
          type="submit"
          size="sm"
          disabled={saving || (!!accounts && accounts.length === 0)}
          className="flex-1"
          leftIcon={item ? undefined : <Plus className="size-4" />}
        >
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
