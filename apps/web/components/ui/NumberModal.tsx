"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { getErrorMessage } from "@/lib/validation";
import { AmountInput } from "@/components/ui/AmountInput";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

interface NumberModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  label: string;
  hint: string;
  value: number | undefined;
  max: number;
  onSave: (value: number) => Promise<void>;
  /** Goes back to the figure the app uses by itself. */
  onReset?: { label: string; run: () => Promise<void> };
}

/** Asks for one figure. */
export function NumberModal(props: NumberModalProps) {
  // A fresh form each time, so it always starts from the saved figure.
  return props.isOpen ? <NumberForm {...props} /> : null;
}

function NumberForm({
  onClose,
  title,
  label,
  hint,
  value,
  max,
  onSave,
  onReset,
}: NumberModalProps) {
  const [text, setText] = useState(value === undefined ? "" : String(value));
  const [saving, setSaving] = useState(false);

  const run = async (action: () => Promise<void>) => {
    setSaving(true);
    try {
      await action();
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not save"));
      setSaving(false);
    }
  };

  const save = async () => {
    const number = parseFloat(text);
    if (!(number >= 0 && number <= max)) {
      toast.error(`Enter a number from 0 to ${max.toLocaleString("en-IN")}`);
      return;
    }
    await run(() => onSave(number));
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={title}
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
        <span className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
          {label}
        </span>
        <AmountInput positive value={text} onChange={setText} placeholder="0" />
      </label>
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{hint}</p>
      {onReset && (
        <button
          type="button"
          disabled={saving}
          onClick={() => void run(onReset.run)}
          className="mt-1 -ml-2 min-h-10 rounded-lg px-2 text-[13px] font-semibold text-primary hover:bg-primary/5"
        >
          {onReset.label}
        </button>
      )}
    </Modal>
  );
}
