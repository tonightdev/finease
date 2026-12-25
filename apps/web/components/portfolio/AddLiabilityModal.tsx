"use client";

import { useState, useEffect } from "react";
import { Home } from "lucide-react";
import { type Account } from "@repo/types";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { AmountInput } from "@/components/ui/AmountInput";
import { Input } from "@/components/ui/Input";
import toast from "react-hot-toast";
import { getErrorMessage } from "@/lib/validation";

interface AddLiabilityModalProps {
  isOpen: boolean;
  onClose: () => void;
  liability?: Partial<Account>;
  onSave: (data: {
    name: string;
    type: string;
    initialAmount: string;
    repaidCapital: string;
    burnedInterest: string;
    excludeFromAnalytics?: boolean;
  }) => Promise<void> | void;
}

export function AddLiabilityModal({
  isOpen,
  onClose,
  liability,
  onSave,
}: AddLiabilityModalProps) {
  const [formData, setFormData] = useState({
    name: "",
    type: "debt",
    initialAmount: "",
    repaidCapital: "",
    burnedInterest: "",
    excludeFromAnalytics: false,
  });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (liability) {
        const absBalance = Math.abs(liability.balance ?? 0);
        const totalLoan =
          liability.initialAmount && Number(liability.initialAmount) > 0
            ? Number(liability.initialAmount)
            : absBalance + (liability.repaidCapital ?? 0);
        setFormData({
          name: liability.name ?? "",
          type: liability.type ?? "debt",
          initialAmount: totalLoan > 0 ? totalLoan.toString() : "",
          repaidCapital: (liability.repaidCapital ?? 0).toString(),
          burnedInterest: (liability.burnedInterest ?? 0).toString(),
          excludeFromAnalytics: liability.excludeFromAnalytics ?? false,
        });
      } else {
        setFormData({
          name: "",
          type: "debt",
          initialAmount: "",
          repaidCapital: "0",
          burnedInterest: "0",
          excludeFromAnalytics: false,
        });
      }
    }
  }, [liability, isOpen]);

  const handleSubmit = async () => {
    if (!formData.name.trim()) {
      toast.error("Please enter a name");
      return;
    }
    const totalLoanNum = parseFloat(formData.initialAmount);
    if (!formData.initialAmount || isNaN(totalLoanNum) || totalLoanNum <= 0) {
      toast.error("Please enter the loan amount");
      return;
    }
    const repaidNum = parseFloat(formData.repaidCapital);
    if (isNaN(repaidNum) || repaidNum < 0) {
      toast.error("Please enter the amount paid (0 or more)");
      return;
    }
    if (repaidNum > totalLoanNum) {
      toast.error("The amount paid cannot be more than the loan");
      return;
    }
    const interestNum = parseFloat(formData.burnedInterest);
    if (isNaN(interestNum) || interestNum < 0) {
      toast.error("Please enter the interest paid (0 or more)");
      return;
    }

    setIsSaving(true);
    try {
      await onSave(formData);
      onClose();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Could not save the loan"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={liability ? "Edit loan" : "Add loan"}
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
            onClick={handleSubmit}
            isLoading={isSaving}
            className="flex-[2]"
            leftIcon={<Home className="w-4 h-4" />}
          >
            Save
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
            Name
          </label>
          <Input
            type="text"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="e.g. Home loan, car loan"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
            Loan amount (₹)
          </label>
          <AmountInput
            value={formData.initialAmount}
            onChange={(val) => setFormData({ ...formData, initialAmount: val })}
            placeholder="0"
          />
        </div>

        <div className="flex flex-wrap gap-3">
          <div className="flex-1 min-w-[120px] space-y-1.5">
            <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
              Loan repaid (₹)
            </label>
            <AmountInput
              value={formData.repaidCapital}
              onChange={(val) =>
                setFormData({ ...formData, repaidCapital: val })
              }
              placeholder="0"
            />
          </div>
          <div className="flex-1 min-w-[120px] space-y-1.5">
            <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
              Interest paid (₹)
            </label>
            <AmountInput
              value={formData.burnedInterest}
              onChange={(val) =>
                setFormData({ ...formData, burnedInterest: val })
              }
              placeholder="0"
            />
          </div>
        </div>

        {/* Real-time Summary Card */}
        <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl space-y-2 border border-slate-100 dark:border-white/5">
          <div className="flex justify-between items-center text-[13px]">
            <span className="text-slate-500 dark:text-slate-400">
              Paid so far
            </span>
            <span className="font-bold text-slate-900 dark:text-white">
              ₹
              {(
                (parseFloat(formData.repaidCapital) || 0) +
                (parseFloat(formData.burnedInterest) || 0)
              ).toLocaleString("en-IN")}
            </span>
          </div>
          <div className="flex justify-between items-center text-[13px]">
            <span className="text-slate-500 dark:text-slate-400">
              Still to pay
            </span>
            <span className="font-bold text-slate-900 dark:text-white">
              ₹
              {Math.max(
                0,
                (parseFloat(formData.initialAmount) || 0) -
                  (parseFloat(formData.repaidCapital) || 0),
              ).toLocaleString("en-IN")}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            role="switch"
            aria-checked={formData.excludeFromAnalytics}
            onClick={() =>
              setFormData({
                ...formData,
                excludeFromAnalytics: !formData.excludeFromAnalytics,
              })
            }
            className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
              formData.excludeFromAnalytics
                ? "bg-primary"
                : "bg-slate-200 dark:bg-slate-700"
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                formData.excludeFromAnalytics
                  ? "translate-x-3"
                  : "translate-x-0"
              }`}
            />
          </button>
          <div className="flex flex-col">
            <label className="block leading-none text-[13px] font-medium text-slate-600 dark:text-slate-300">
              Leave out of totals
            </label>
            <span className="text-xs text-slate-400 font-medium">
              Not counted in net worth, totals or past charts
            </span>
          </div>
        </div>
      </div>
    </Modal>
  );
}
