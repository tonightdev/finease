"use client";

import { useMemo, useState } from "react";
import { useSelector } from "react-redux";
import type { Account, StrategyEntry } from "@repo/types";
import toast from "react-hot-toast";
import type { RootState } from "@/store";
import { canBeBill, likelyEntry, monthKey, ordinal } from "@/lib/monthlyBills";
import { useMoney } from "@/lib/useMoney";
import { getErrorMessage, parseMoney } from "@/lib/validation";
import { AmountInput } from "@/components/ui/AmountInput";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { NativeSelect } from "@/components/ui/NativeSelect";

const label =
  "block text-[13px] font-medium text-slate-600 dark:text-slate-300";

const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

/**
 * Adds or changes a monthly bill, which is an entry of the plan. With `loan`
 * the bill is its EMI, so the amount and the day are not asked for.
 */
export function MonthlyBillModal({
  entry,
  loan,
  now,
  ahead,
  onClose,
  onSave,
}: {
  entry: StrategyEntry | null;
  loan?: Account;
  now: number;
  /** Opened from the list of next month. */
  ahead: boolean;
  onClose: () => void;
  /** Without `id` it is a new entry. */
  onSave: (data: Partial<StrategyEntry>, id?: string) => Promise<void>;
}) {
  const money = useMoney();
  const allAccounts = useSelector((state: RootState) => state.accounts.items);
  const allCategories = useSelector(
    (state: RootState) => state.categories.items,
  );
  const entries = useSelector(
    (state: RootState) => state.strategies.current?.entries,
  );
  const accounts = useMemo(
    () =>
      allAccounts
        .filter(
          (a) =>
            (["bank", "cash"].includes(a.type) && !a.isClosed) ||
            a.id === entry?.accountId,
        )
        .sort(byName),
    [allAccounts, entry],
  );
  const categories = useMemo(
    () =>
      allCategories
        .filter((c) => c.type !== "income" && c.parentType !== "income")
        .sort(byName),
    [allCategories],
  );
  // An EMI may be in the plan already; it must not be counted twice.
  const candidates = useMemo(
    () =>
      loan && !entry
        ? (entries ?? []).filter((e) => canBeBill(e) && !e.loanId)
        : [],
    [entries, entry, loan],
  );

  const today = new Date(now).getDate();
  const month = monthKey(now);
  // The mark is about this month, so it has no place in next month's list.
  const asksPaid = !loan && !(ahead && entry?.dueDay);
  const [form, setForm] = useState({
    name: entry?.description ?? (loan ? `${loan.name} EMI`.slice(0, 100) : ""),
    amount: entry?.amount ?? "",
    day: entry?.dueDay ? String(entry.dueDay) : "",
    accountId: entry?.accountId ?? "",
    categoryId: entry?.categoryId ?? "",
  });
  /** Null until chosen: then a day that has passed counts as paid. */
  const [paidChoice, setPaidChoice] = useState<boolean | null>(
    entry?.dueDay ? (entry.paidFor ?? "") >= month : null,
  );
  const [linkTo, setLinkTo] = useState(
    () => (loan?.emi && likelyEntry(candidates, loan.emi)?.id) || "",
  );
  const [saving, setSaving] = useState(false);
  const set = (change: Partial<typeof form>) => setForm({ ...form, ...change });

  const day = Number(form.day) || 0;
  const paid = paidChoice ?? (day > 0 && day < today);
  // What is shown as selected is what gets saved.
  const account = accounts.find((a) => a.id === form.accountId) ?? accounts[0];
  const category = categories.find((c) => c.id === form.categoryId);
  const existing = candidates.find((e) => e.id === linkTo);

  const save = async () => {
    const amount = parseMoney(form.amount) ?? 0;
    const problem = existing
      ? null
      : !form.name.trim()
        ? "Please enter a name"
        : !loan && !(amount > 0)
          ? "Please enter an amount above 0"
          : !loan && !(day >= 1 && day <= 31)
            ? "The due day must be 1 to 31"
            : !account
              ? "Please add a bank or cash account first"
              : !category && !entry?.categoryId
                ? "Please choose a category"
                : null;
    if (problem) {
      toast.error(problem);
      return;
    }
    setSaving(true);
    try {
      if (existing && loan) {
        await onSave({ loanId: loan.id }, existing.id);
      } else if (account) {
        await onSave(
          {
            type: "outflow",
            isMonthly: true,
            description: form.name.trim(),
            accountId: account.id,
            accountName: account.name,
            ...(category && {
              categoryId: category.id,
              categoryName: category.name,
              parentType: category.parentType || "needs",
            }),
            ...(loan
              ? { loanId: loan.id, amount: String(loan.emi) }
              : {
                  amount: String(amount),
                  dueDay: day,
                  ...(asksPaid && { paidFor: paid ? month : null }),
                }),
          },
          entry?.id,
        );
      }
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not save the bill"));
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={
        loan ? "Loan EMI" : entry?.dueDay ? "Edit monthly bill" : "Monthly bill"
      }
      maxWidth="max-w-sm"
      footer={
        <div className="flex gap-3">
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={saving}
            className="flex-1"
          >
            Cancel
          </Button>
          <Button onClick={save} isLoading={saving} className="flex-[2]">
            {existing ? "Link" : "Save"}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {loan && (
          <p className="rounded-xl bg-primary/5 px-3 py-2 text-[13px] leading-relaxed text-slate-600 dark:bg-primary/15 dark:text-slate-300">
            <b className="text-slate-900 dark:text-white">
              {money.full(loan.emi ?? 0)} on the {ordinal(loan.emiDay ?? 1)}
            </b>
            . Follows {loan.name} in Portfolio.
          </p>
        )}
        {candidates.length > 0 && (
          <label className="block space-y-1.5">
            <span className={label}>Already in your plan?</span>
            <NativeSelect
              value={linkTo}
              onChange={(e) => setLinkTo(e.target.value)}
            >
              <option value="">No, add it</option>
              {candidates.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.description} ({money.full(parseFloat(e.amount) || 0)})
                </option>
              ))}
            </NativeSelect>
          </label>
        )}
        {!existing && (
          <>
            <label className="block space-y-1.5">
              <span className={label}>Name</span>
              <Input
                value={form.name}
                onChange={(e) => set({ name: e.target.value })}
                placeholder="e.g. House rent"
                maxLength={100}
              />
            </label>
            {!loan && (
              <div className="grid grid-cols-2 gap-3">
                <label className="block min-w-0 space-y-1.5">
                  <span className={label}>Amount (₹)</span>
                  <AmountInput
                    positive
                    value={form.amount}
                    onChange={(amount) => set({ amount })}
                    placeholder="0"
                  />
                </label>
                <label className="block min-w-0 space-y-1.5">
                  <span className={label}>Due day</span>
                  <AmountInput
                    positive
                    whole
                    value={form.day}
                    onChange={(value) => {
                      if (Number(value) <= 31) set({ day: value });
                    }}
                    placeholder="1 to 31"
                  />
                </label>
              </div>
            )}
            <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2">
              <label className="block min-w-0 space-y-1.5">
                <span className={label}>Paid from</span>
                <NativeSelect
                  value={account?.id ?? ""}
                  onChange={(e) => set({ accountId: e.target.value })}
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <label className="block min-w-0 space-y-1.5">
                <span className={label}>Category</span>
                <NativeSelect
                  value={category?.id ?? ""}
                  onChange={(e) => set({ categoryId: e.target.value })}
                >
                  {!category && (
                    <option value="">{entry?.categoryName || "Choose"}</option>
                  )}
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </NativeSelect>
              </label>
            </div>
            {asksPaid && (
              <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-3.5 text-sm font-medium text-slate-900 dark:border-white/10 dark:text-white">
                <input
                  type="checkbox"
                  checked={paid}
                  onChange={(e) => setPaidChoice(e.target.checked)}
                  className="size-5 shrink-0 cursor-pointer accent-primary"
                />
                Paid for{" "}
                {new Date(now).toLocaleDateString("en-IN", { month: "long" })}
              </label>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
