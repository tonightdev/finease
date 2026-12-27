"use client";

import { useState } from "react";
import type { Lending } from "@repo/types";
import toast from "react-hot-toast";
import { getErrorMessage } from "@/lib/validation";
import { useMoney } from "@/lib/useMoney";
import { AmountInput } from "@/components/ui/AmountInput";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

/** Records that all or a part was paid back. */
export function PaybackModal({
  lending,
  left,
  onClose,
  onSave,
}: {
  lending: Lending;
  left: number;
  onClose: () => void;
  onSave: (amount: number) => Promise<void>;
}) {
  const money = useMoney();
  const [text, setText] = useState(String(Math.round(left * 100) / 100));
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const amount = parseFloat(text) || 0;
    if (amount <= 0 || amount > left) {
      toast.error(`Enter an amount up to ${money.full(left)}`);
      return;
    }
    setSaving(true);
    try {
      await onSave(amount);
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not save it"));
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Paid back"
      maxWidth="max-w-xs"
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
          <Button onClick={save} isLoading={saving} className="flex-1">
            Save
          </Button>
        </div>
      }
    >
      <label className="block space-y-1.5">
        <span className="block text-[13px] font-medium break-words text-slate-600 dark:text-slate-300">
          {lending.direction === "lent"
            ? `${lending.person} paid you (₹)`
            : `You paid ${lending.person} (₹)`}
        </span>
        <AmountInput positive value={text} onChange={setText} placeholder="0" />
      </label>
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
        {money.full(left)} open. Enter less for a part.
      </p>
    </Modal>
  );
}
