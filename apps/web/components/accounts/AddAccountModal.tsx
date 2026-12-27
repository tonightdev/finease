"use client";

import { useState, useEffect } from "react";
import { Building2, CreditCard, Wallet, CheckCircle2 } from "lucide-react";
import { Account } from "@repo/types";
import toast from "react-hot-toast";
import { getErrorMessage, parseMoney } from "@/lib/validation";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { AmountInput } from "@/components/ui/AmountInput";
import { Input } from "@/components/ui/Input";

interface AddAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: {
    name: string;
    type: string;
    balance: string;
    minimumBalance?: string;
    maxLimit?: string;
    excludeFromAnalytics?: boolean;
  }) => Promise<void> | void;
  account?: Account | null;
}

export function AddAccountModal({
  isOpen,
  onClose,
  onSave,
  account,
}: AddAccountModalProps) {
  const [formData, setFormData] = useState({
    name: "",
    type: "bank",
    balance: "",
    minimumBalance: "",
    maxLimit: "",
    excludeFromAnalytics: false,
  });
  const [isSaving, setIsSaving] = useState(false);
  const isCard = (account?.type ?? formData.type) === "card";
  // Bank and cash balances change through the monthly update. Cards are not part of
  // it, so what is owed on a card is edited here.
  const isBalanceLocked = !!account && !isCard;

  useEffect(() => {
    if (isOpen) {
      if (account) {
        setFormData({
          name: account.name,
          type: account.type,
          balance: String(
            account.type === "card"
              ? Math.abs(account.balance)
              : account.balance,
          ),
          minimumBalance: account.minimumBalance
            ? String(account.minimumBalance)
            : "",
          maxLimit: account.maxLimit ? String(account.maxLimit) : "",
          excludeFromAnalytics: account.excludeFromAnalytics ?? false,
        });
      } else {
        setFormData({
          name: "",
          type: "bank",
          balance: "",
          minimumBalance: "",
          maxLimit: "",
          excludeFromAnalytics: false,
        });
      }
    }
  }, [account, isOpen]);

  const handleSave = async () => {
    if (!formData.name.trim()) {
      toast.error("Please enter an account name");
      return;
    }
    if (parseMoney(formData.balance) === null) {
      toast.error("Please enter a valid balance");
      return;
    }
    const limits = [formData.minimumBalance, formData.maxLimit];
    if (limits.some((limit) => limit && (parseMoney(limit) ?? -1) < 0)) {
      toast.error("Limits must be 0 or more");
      return;
    }

    setIsSaving(true);
    try {
      await onSave(formData);
      toast.success(account ? "Account saved" : "Account added");
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not save the account"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={account ? "Edit account" : "Add account"}
      maxWidth="max-w-sm"
      footer={
        <div className="flex gap-2 w-full">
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
            leftIcon={<CheckCircle2 className="w-4 h-4" />}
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
            placeholder="e.g. Salary account"
            maxLength={100}
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
            Type
          </label>
          <div className="flex flex-wrap gap-2">
            {[
              { id: "bank", icon: Building2, label: "Bank" },
              { id: "card", icon: CreditCard, label: "Card" },
              { id: "cash", icon: Wallet, label: "Cash" },
            ].map((node) => (
              <button
                key={node.id}
                disabled={!!account || isSaving}
                onClick={(e) => {
                  e.preventDefault();
                  setFormData({ ...formData, type: node.id });
                }}
                className={`flex-1 h-11 rounded-xl border-none ring-1 flex items-center justify-center gap-1.5 transition-colors disabled:cursor-not-allowed ${
                  formData.type === node.id
                    ? "bg-primary text-white ring-primary"
                    : "bg-slate-50 dark:bg-slate-950 ring-slate-200 dark:ring-white/10 text-slate-600 dark:text-slate-300 hover:ring-slate-200 dark:hover:ring-white/10"
                }`}
              >
                <node.icon className="size-4" />
                <span className="text-[13px] font-semibold">{node.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between px-1">
            <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
              {isCard ? "Amount owed (₹)" : "Balance today (₹)"}
            </label>
            {isBalanceLocked && (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Set in Monthly update
              </span>
            )}
          </div>
          <AmountInput
            value={formData.balance}
            onChange={(val) => setFormData({ ...formData, balance: val })}
            placeholder="0"
            disabled={isBalanceLocked || isSaving}
            className={
              isBalanceLocked
                ? "bg-slate-100 dark:bg-slate-800 text-slate-500 ring-slate-200 dark:ring-white/5 cursor-not-allowed"
                : ""
            }
          />
        </div>

        {formData.type === "bank" && (
          <div className="space-y-1.5">
            <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
              Minimum balance (₹)
            </label>
            <AmountInput
              positive
              value={formData.minimumBalance}
              onChange={(val) =>
                setFormData({ ...formData, minimumBalance: val })
              }
              placeholder="0"
            />
          </div>
        )}

        {formData.type === "card" && (
          <div className="space-y-1.5">
            <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
              Credit limit (₹)
            </label>
            <AmountInput
              positive
              value={formData.maxLimit}
              onChange={(val) => setFormData({ ...formData, maxLimit: val })}
              placeholder="0"
            />
          </div>
        )}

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
