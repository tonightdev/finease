"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import toast from "react-hot-toast";
import { getErrorMessage, parseMoney } from "@/lib/validation";
import { Modal } from "@/components/ui/Modal";
import { FinancialGoal } from "@repo/types";
import { Button } from "@/components/ui/Button";
import { AmountInput } from "@/components/ui/AmountInput";

interface TopUpModalProps {
  isOpen: boolean;
  onClose: () => void;
  goal: FinancialGoal | null;
  onSave: (amount: number) => Promise<void> | void;
}

export function TopUpModal({ isOpen, onClose, goal, onSave }: TopUpModalProps) {
  const [amount, setAmount] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  if (!goal) return null;

  const handleSave = async () => {
    const val = parseMoney(amount);
    if (val === null || val <= 0) {
      toast.error("Please enter an amount above 0");
      return;
    }

    setIsSaving(true);
    try {
      await onSave(val);
      setAmount("");
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not add the top-up"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Add money to ${goal.name}`}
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
            disabled={!amount || parseFloat(amount) <= 0}
            className="flex-[2]"
            leftIcon={<Plus className="size-4" />}
          >
            Add money
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="p-4 rounded-xl bg-primary/5 ring-1 ring-primary/10">
          <div className="flex justify-between items-center mb-1">
            <span className="text-xs font-semibold text-slate-500">
              Saved so far
            </span>
            <span className="text-xs font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded-lg">
              {Math.round((goal.currentAmount / goal.targetAmount) * 100)}% done
            </span>
          </div>
          <div className="flex justify-between items-baseline mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
              ₹{goal.currentAmount.toLocaleString("en-IN")}
            </span>
            <span className="text-xs text-slate-400 font-bold">
              of ₹{goal.targetAmount.toLocaleString("en-IN")}
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
            Amount to add
          </label>
          <div className="relative">
            <AmountInput
              positive
              value={amount}
              onChange={(val) => setAmount(val)}
              disabled={isSaving}
              className="pl-8 text-base"
              placeholder="0"
            />
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">
              ₹
            </span>
          </div>
        </div>
      </div>
    </Modal>
  );
}
