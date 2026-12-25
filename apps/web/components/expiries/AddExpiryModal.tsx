"use client";

import { useState, useEffect } from "react";
import {
  Bell,
  IndianRupee,
  ShieldAlert,
  FileText,
  Activity,
  CheckCircle2,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Expiry } from "@repo/types";
import { Button } from "@/components/ui/Button";
import { AmountInput } from "@/components/ui/AmountInput";
import { Input } from "@/components/ui/Input";
import { DateInput } from "@/components/ui/DateInput";
import toast from "react-hot-toast";
import { getErrorMessage } from "@/lib/validation";

interface AddExpiryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (
    data: Omit<Expiry, "id" | "userId" | "createdAt">,
  ) => Promise<void> | void;
  expiry?: Expiry | null;
}

export function AddExpiryModal({
  isOpen,
  onClose,
  onSave,
  expiry,
}: AddExpiryModalProps) {
  const [formData, setFormData] = useState<{
    name: string;
    type: Expiry["type"];
    expiryDate: string;
    renewalAmount: string;
  }>({
    name: "",
    type: "policy",
    expiryDate: "",
    renewalAmount: "",
  });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (expiry) {
        setFormData({
          name: expiry.name || "",
          type: expiry.type || "policy",
          expiryDate: expiry.expiryDate
            ? expiry.expiryDate.split("T")[0] || ""
            : "",
          renewalAmount:
            expiry.renewalAmount && expiry.renewalAmount > 0
              ? String(expiry.renewalAmount)
              : "",
        });
      } else {
        setFormData({
          name: "",
          type: "policy",
          expiryDate: new Date().toISOString().split("T")[0] || "",
          renewalAmount: "",
        });
      }
    }
  }, [expiry, isOpen]);

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (!formData.name.trim()) {
      toast.error("Please enter an expiry name");
      return;
    }

    if (!formData.expiryDate) {
      toast.error("Please select an expiry date");
      return;
    }

    setIsSaving(true);
    try {
      await onSave({
        name: formData.name.trim(),
        type: formData.type,
        expiryDate: new Date(formData.expiryDate).toISOString(),
        renewalAmount: parseFloat(formData.renewalAmount) || 0,
        metadata: expiry?.metadata || {},
      });
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not save the expiry"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={expiry ? "Edit expiry" : "Add expiry"}
      maxWidth="max-w-sm sm:max-w-md"
      footer={
        <div className="flex gap-2.5 w-full">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            className="flex-1"
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => handleSave()}
            isLoading={isSaving}
            className="flex-[2]"
            leftIcon={<CheckCircle2 className="w-4 h-4" />}
          >
            {expiry ? "Save changes" : "Add expiry"}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSave} className="space-y-3.5 sm:space-y-4">
        {/* Expiry Name */}
        <div className="space-y-1.5">
          <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
            Name
          </label>
          <div className="relative group">
            <Input
              type="text"
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
              placeholder="e.g. Life insurance, passport"
              className="pl-10 sm:pl-10 pr-3"
              autoFocus
            />
            <Bell className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-slate-400 group-focus-within:text-primary transition-colors pointer-events-none" />
          </div>
        </div>

        {/* Category (Interactive Pills) */}
        <div className="space-y-1.5">
          <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
            Type
          </label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: "policy", icon: ShieldAlert, label: "Policy" },
              { id: "document", icon: FileText, label: "Document" },
              { id: "other", icon: Activity, label: "Other" },
            ].map((cat) => {
              const isSelected = formData.type === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() =>
                    setFormData({
                      ...formData,
                      type: cat.id as Expiry["type"],
                    })
                  }
                  className={`h-11 rounded-xl border flex items-center justify-center gap-1 sm:gap-1.5 px-1 transition-all cursor-pointer font-semibold select-none ${
                    isSelected
                      ? "bg-primary text-white border-primary shadow-sm shadow-primary/25"
                      : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:border-slate-300 dark:hover:border-white/20"
                  }`}
                >
                  <cat.icon className="size-3.5 shrink-0" />
                  <span className="text-[13px] whitespace-nowrap">
                    {cat.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Renewal Amount */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-1">
            <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
              Renewal cost (₹)
            </label>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Optional
            </span>
          </div>
          <div className="relative group">
            <AmountInput
              value={formData.renewalAmount}
              onChange={(val) =>
                setFormData({ ...formData, renewalAmount: val })
              }
              placeholder="0"
              disabled={isSaving}
              className="pl-10 sm:pl-10 pr-3"
            />
            <IndianRupee className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-slate-400 group-focus-within:text-primary transition-colors pointer-events-none" />
          </div>
        </div>

        {/* Expiry Date */}
        <div className="space-y-1.5">
          <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
            Expiry date
          </label>
          <DateInput
            value={formData.expiryDate}
            onChange={(e) =>
              setFormData({ ...formData, expiryDate: e.target.value })
            }
            disabled={isSaving}
          />
        </div>
      </form>
    </Modal>
  );
}
