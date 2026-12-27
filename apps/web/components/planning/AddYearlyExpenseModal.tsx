"use client";

import { useState, useEffect, useMemo } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@/store";
import toast from "react-hot-toast";
import { getErrorMessage, parseMoney } from "@/lib/validation";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { AmountInput } from "@/components/ui/AmountInput";
import { Input } from "@/components/ui/Input";
import { NativeSelect } from "@/components/ui/NativeSelect";
import { Target, ShieldCheck } from "lucide-react";
import { YearlyExpense } from "@/store/slices/yearlySlice";

const MONTH_OPTIONS = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
];

interface YearlyExpenseFormData {
  title: string;
  yearlyAmount: number;
  month: number | null;
  accountId: string;
}

interface AddYearlyExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: YearlyExpenseFormData) => Promise<void>;
  editingExpense?: YearlyExpense | null;
}

export function AddYearlyExpenseModal({
  isOpen,
  onClose,
  onSave,
  editingExpense,
}: AddYearlyExpenseModalProps) {
  const allAccounts = useSelector((state: RootState) => state.accounts.items);

  // Only allow liquid nodes (Bank, Cash, Card) as per user request
  const accounts = useMemo(
    () =>
      allAccounts
        .filter((acc) => ["bank", "cash"].includes(acc.type) && !acc.isClosed)
        .sort((a, b) =>
          (a.name || "").localeCompare(b.name || "", undefined, {
            sensitivity: "base",
          }),
        ),
    [allAccounts],
  );

  const [formData, setFormData] = useState<
    Omit<YearlyExpenseFormData, "yearlyAmount">
  >({
    title: "",
    month: new Date().getMonth() + 1,
    accountId: "",
  });
  // Kept as typed: a number would lose the point of "99.5" on the way.
  const [amount, setAmount] = useState("");
  const yearlyAmount = parseMoney(amount) ?? 0;
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setAmount(editingExpense ? String(editingExpense.yearlyAmount) : "");
      if (editingExpense) {
        setFormData({
          title: editingExpense.title,
          month: editingExpense.month ?? null,
          accountId: editingExpense.accountId,
        });
      } else {
        setFormData((prev) => ({
          title: "",
          month: new Date().getMonth() + 1,
          accountId: prev.accountId,
        }));
      }
    }
  }, [isOpen, editingExpense]);

  // What is shown as selected is what gets saved: the first account until
  // another one is chosen.
  const accountId = accounts.some((acc) => acc.id === formData.accountId)
    ? formData.accountId
    : (accounts[0]?.id ?? "");

  const handleSave = async () => {
    if (!formData.title.trim()) {
      toast.error("Please enter a name");
      return;
    }
    if (!(yearlyAmount > 0)) {
      toast.error("Please enter a yearly amount above 0");
      return;
    }
    if (!accountId) {
      toast.error("Please add a bank or cash account first");
      return;
    }
    setIsSaving(true);
    try {
      await onSave({
        ...formData,
        accountId,
        title: formData.title.trim(),
        yearlyAmount,
      });
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not save the bill"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingExpense ? "Edit yearly bill" : "Add yearly bill"}
      maxWidth="max-w-sm"
      footer={
        <div className="flex gap-3 w-full">
          <Button
            variant="secondary"
            onClick={onClose}
            className="flex-1"
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            isLoading={isSaving}
            className="flex-[2]"
            leftIcon={<ShieldCheck className="w-4 h-4" />}
          >
            Save
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="space-y-2">
          <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
            Name
          </label>
          <div className="relative group">
            <Input
              type="text"
              value={formData.title}
              onChange={(e) =>
                setFormData({ ...formData, title: e.target.value })
              }
              placeholder="e.g. Life insurance"
              maxLength={200}
              className="pl-11 sm:pl-11 pr-3"
            />
            <Target className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-slate-400 group-focus-within:text-primary transition-colors pointer-events-none" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-2">
            <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
              Paid from
            </label>
            <NativeSelect
              value={accountId}
              onChange={(e) =>
                setFormData({ ...formData, accountId: e.target.value })
              }
            >
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} (₹{acc.balance.toLocaleString("en-IN")})
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-1 text-[13px] font-medium text-slate-600 dark:text-slate-300">
              <span>Due month</span>
            </label>
            <NativeSelect
              value={formData.month ?? ""}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  month: e.target.value ? Number(e.target.value) : null,
                })
              }
            >
              <option value="">Not set</option>
              {MONTH_OPTIONS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
            Amount per year (₹)
          </label>
          <AmountInput
            positive
            value={amount}
            onChange={setAmount}
            placeholder="0"
            disabled={isSaving}
          />
          <div className="pt-2 px-1">
            <p className="text-[13px] font-semibold text-primary dark:text-blue-400">
              Set aside each month: ₹
              {(yearlyAmount / 12).toLocaleString("en-IN", {
                maximumFractionDigits: 0,
              })}
            </p>
          </div>
        </div>
      </div>
    </Modal>
  );
}
