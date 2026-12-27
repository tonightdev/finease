"use client";

import { useState, useEffect, useMemo } from "react";
import { TrendingUp } from "lucide-react";
import { useSelector } from "react-redux";
import { RootState } from "@/store";
import { Account } from "@repo/types";
import toast from "react-hot-toast";
import { getErrorMessage, parseMoney } from "@/lib/validation";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { AmountInput } from "@/components/ui/AmountInput";
import { Input } from "@/components/ui/Input";
import { NativeSelect } from "@/components/ui/NativeSelect";

interface AddInvestmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: {
    assetName: string;
    assetType: string;
    investedAmount: string;
    currentAmount: string;
    excludeFromAnalytics?: boolean;
  }) => Promise<void> | void;
  investment?: Account | null;
}

export function AddInvestmentModal({
  isOpen,
  onClose,
  onSave,
  investment,
}: AddInvestmentModalProps) {
  const rawAssetTypes = useSelector(
    (state: RootState) => state.assetClasses.items,
  );
  const assetTypes = useMemo(() => {
    return [...(rawAssetTypes || [])].sort((a, b) =>
      (a.name || "").localeCompare(b.name || "", undefined, {
        sensitivity: "base",
      }),
    );
  }, [rawAssetTypes]);
  const [formData, setFormData] = useState({
    assetName: "",
    assetType: "",
    investedAmount: "",
    currentAmount: "",
    excludeFromAnalytics: false,
  });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (investment) {
        setFormData({
          assetName: investment.name,
          assetType: investment.assetType || "",
          investedAmount: String(
            investment.investedAmount ?? investment.balance,
          ),
          currentAmount: String(investment.balance),
          excludeFromAnalytics: investment.excludeFromAnalytics ?? false,
        });
      } else {
        setFormData({
          assetName: "",
          assetType: "",
          investedAmount: "",
          currentAmount: "",
          excludeFromAnalytics: false,
        });
      }
    }
  }, [investment, isOpen]);

  // What is shown as selected is what gets saved. Worked out here, so a list
  // that arrives late does not empty a form being filled in.
  const assetType =
    assetTypes.find(
      (type) =>
        type.id === formData.assetType || type.name === formData.assetType,
    )?.id ??
    (investment
      ? // Its category was deleted: ask for a new one.
        assetTypes.length > 0
        ? ""
        : formData.assetType
      : (assetTypes[0]?.id ?? ""));

  const handleSave = async () => {
    if (!formData.assetName.trim()) {
      toast.error("Please enter a name");
      return;
    }
    if (!assetType) {
      toast.error("Please choose a type");
      return;
    }
    if ((parseMoney(formData.investedAmount) ?? -1) < 0) {
      toast.error("Please enter the invested amount (0 or more)");
      return;
    }
    if ((parseMoney(formData.currentAmount) ?? -1) < 0) {
      toast.error("Please enter today's value (0 or more)");
      return;
    }

    setIsSaving(true);
    try {
      await onSave({ ...formData, assetType });
      toast.success(investment ? "Investment saved" : "Investment added");
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not save the investment"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={investment ? "Edit investment" : "Add investment"}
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
            leftIcon={<TrendingUp className="w-4 h-4" />}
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
            value={formData.assetName}
            onChange={(e) =>
              setFormData({ ...formData, assetName: e.target.value })
            }
            placeholder="e.g. Nifty 50 index fund"
            maxLength={100}
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
            Type
          </label>
          <NativeSelect
            value={assetType}
            onChange={(e) =>
              setFormData({ ...formData, assetType: e.target.value })
            }
          >
            <option value="" disabled>
              Choose a type
            </option>
            {assetTypes.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </NativeSelect>
        </div>

        <div className="flex flex-wrap gap-3">
          <div className="flex-1 min-w-[120px] space-y-1.5">
            <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
              Invested (₹)
            </label>
            <AmountInput
              positive
              value={formData.investedAmount}
              onChange={(val) =>
                setFormData({ ...formData, investedAmount: val })
              }
              placeholder="0"
              disabled={isSaving}
            />
          </div>
          <div className="flex-1 min-w-[120px] space-y-1.5">
            <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
              Value today (₹)
            </label>
            <AmountInput
              positive
              value={formData.currentAmount}
              onChange={(val) =>
                setFormData({ ...formData, currentAmount: val })
              }
              placeholder="0"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 pt-2">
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
