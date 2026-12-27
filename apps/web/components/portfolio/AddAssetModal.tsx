"use client";

import { useState, useEffect } from "react";
import { Gem } from "lucide-react";
import { type Account } from "@repo/types";
import toast from "react-hot-toast";
import { getErrorMessage, parseMoney } from "@/lib/validation";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { AmountInput } from "@/components/ui/AmountInput";
import { Input } from "@/components/ui/Input";

interface AddAssetModalProps {
  isOpen: boolean;
  onClose: () => void;
  asset?: Partial<Account>;
  onSave: (data: {
    name: string;
    balance: string;
    excludeFromAnalytics?: boolean;
  }) => Promise<void> | void;
}

export function AddAssetModal({
  isOpen,
  onClose,
  asset,
  onSave,
}: AddAssetModalProps) {
  const [formData, setFormData] = useState({
    name: "",
    balance: "",
    excludeFromAnalytics: false,
  });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (asset) {
      setFormData({
        name: asset.name ?? "",
        balance: (asset.balance ?? 0).toString(),
        excludeFromAnalytics: asset.excludeFromAnalytics ?? false,
      });
    } else {
      setFormData({
        name: "",
        balance: "",
        excludeFromAnalytics: false,
      });
    }
  }, [asset, isOpen]);

  const handleSubmit = async () => {
    if (!formData.name.trim()) {
      toast.error("Please enter an asset name");
      return;
    }
    if ((parseMoney(formData.balance) ?? -1) < 0) {
      toast.error("Please enter the asset's value (0 or more)");
      return;
    }
    setIsSaving(true);
    try {
      await onSave(formData);
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not save the asset"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={asset ? "Edit asset" : "Add asset"}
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
            leftIcon={<Gem className="w-4 h-4" />}
          >
            {asset ? "Save changes" : "Add asset"}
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
            required
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="e.g. Gold, flat, car"
            maxLength={100}
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
            Value today (₹)
          </label>
          <AmountInput
            positive
            value={formData.balance}
            onChange={(val) => setFormData({ ...formData, balance: val })}
            disabled={isSaving}
            placeholder="0"
          />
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
