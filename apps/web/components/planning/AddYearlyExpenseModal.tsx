"use client";

import { useState, useEffect, useMemo } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@/store";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { AmountInput } from "@/components/ui/AmountInput";
import { Input } from "@/components/ui/Input";
import { NativeSelect } from "@/components/ui/NativeSelect";
import { Target, ShieldCheck, Calendar } from "lucide-react";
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

  const [formData, setFormData] = useState<YearlyExpenseFormData>({
    title: "",
    yearlyAmount: 0,
    month: new Date().getMonth() + 1,
    accountId: "",
  });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (editingExpense) {
        setFormData({
          title: editingExpense.title,
          yearlyAmount: editingExpense.yearlyAmount,
          month: editingExpense.month ?? null,
          accountId: editingExpense.accountId,
        });
      } else {
        setFormData((prev) => ({
          title: "",
          yearlyAmount: 0,
          month: new Date().getMonth() + 1,
          accountId: prev.accountId,
        }));
      }
    }
  }, [isOpen, editingExpense]);

  // Set default account if none selected and accounts are available
  useEffect(() => {
    if (isOpen && !formData.accountId && accounts.length > 0) {
      setFormData((prev) => ({ ...prev, accountId: accounts[0]?.id || "" }));
    }
  }, [accounts, isOpen, formData.accountId]);

  const handleSave = async () => {
    if (!formData.title || formData.yearlyAmount <= 0 || !formData.accountId)
      return;
    setIsSaving(true);
    try {
      await onSave(formData);
      onClose();
    } catch (error) {
      console.error("Save failure:", error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingExpense ? "Update Expenditure" : "New Yearly Commitment"}
      maxWidth="max-w-sm"
      footer={
        <div className="flex gap-3 w-full">
          <Button
            variant="secondary"
            onClick={onClose}
            className="flex-1"
            disabled={isSaving}
          >
            Abort
          </Button>
          <Button
            onClick={handleSave}
            isLoading={isSaving}
            className="flex-[2]"
            leftIcon={<ShieldCheck className="w-4 h-4" />}
          >
            Commit
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="space-y-2">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">
            Commitment Title
          </label>
          <div className="relative group">
            <Input
              type="text"
              value={formData.title}
              onChange={(e) =>
                setFormData({ ...formData, title: e.target.value })
              }
              placeholder="e.g. Life Insurance"
              className="h-12 pl-11 sm:pl-11 pr-3 text-[11px]"
            />
            <Target className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-slate-400 group-focus-within:text-primary transition-colors pointer-events-none" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">
              Target Account (Node)
            </label>
            <NativeSelect
              value={formData.accountId}
              onChange={(e) =>
                setFormData({ ...formData, accountId: e.target.value })
              }
              className="h-12 text-[11px]"
            >
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} (₹{acc.balance.toLocaleString("en-IN")})
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1 flex items-center gap-1">
              <Calendar className="size-3 text-primary" />
              <span>Due Month</span>
            </label>
            <NativeSelect
              value={formData.month ?? ""}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  month: e.target.value ? Number(e.target.value) : null,
                })
              }
              className="h-12 text-[11px]"
            >
              <option value="">Unspecified</option>
              {MONTH_OPTIONS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">
            Yearly Magnitude (₹)
          </label>
          <AmountInput
            value={
              formData.yearlyAmount === 0 ? "" : String(formData.yearlyAmount)
            }
            onChange={(val) =>
              setFormData({ ...formData, yearlyAmount: Number(val) })
            }
            placeholder="0.00"
            disabled={isSaving}
          />
          <div className="pt-2 px-1">
            <p className="text-[9px] font-black text-primary uppercase tracking-[0.2em]">
              Estimated Monthly Burden: ₹
              {(formData.yearlyAmount / 12).toLocaleString("en-IN", {
                maximumFractionDigits: 0,
              })}
            </p>
          </div>
        </div>
      </div>
    </Modal>
  );
}
