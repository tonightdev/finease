"use client";

import { useState } from "react";
import type { Lending } from "@repo/types";
import toast from "react-hot-toast";
import { getErrorMessage } from "@/lib/validation";
import type { LendingInput } from "@/store/slices/lendingsSlice";
import { AmountInput } from "@/components/ui/AmountInput";
import { Button } from "@/components/ui/Button";
import { DateInput } from "@/components/ui/DateInput";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Segmented } from "@/components/wealth/Segmented";

const label =
  "block text-[13px] font-medium text-slate-600 dark:text-slate-300";

/** The local date as the date field wants it. */
const today = () => {
  const now = new Date();
  const two = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
};

/** Adds or changes money lent or borrowed. Mount it to open it. */
export function LendingModal({
  lending,
  onClose,
  onSave,
}: {
  lending: Lending | null;
  onClose: () => void;
  onSave: (data: LendingInput) => Promise<void>;
}) {
  const [form, setForm] = useState({
    direction: lending?.direction ?? ("lent" as Lending["direction"]),
    person: lending?.person ?? "",
    amount: lending ? String(lending.amount) : "",
    returned: lending?.returned ? String(lending.returned) : "",
    date: lending?.date.slice(0, 10) ?? today(),
    dueDate: lending?.dueDate?.slice(0, 10) ?? "",
    note: lending?.note ?? "",
  });
  const [saving, setSaving] = useState(false);
  const set = (change: Partial<typeof form>) => setForm({ ...form, ...change });

  const save = async () => {
    const amount = parseFloat(form.amount) || 0;
    const returned = parseFloat(form.returned) || 0;
    const problem = !form.person.trim()
      ? "Please enter a name"
      : amount < 1
        ? "Please enter an amount"
        : returned > amount
          ? "The amount paid back cannot be more than the total"
          : !form.date
            ? "Please choose a date"
            : form.dueDate && form.dueDate < form.date
              ? "The due date cannot be before the start date"
              : null;
    if (problem) {
      toast.error(problem);
      return;
    }
    setSaving(true);
    try {
      await onSave({
        ...form,
        person: form.person.trim(),
        amount,
        returned,
        dueDate: form.dueDate || null,
        note: form.note.trim(),
      });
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
      title={lending ? "Edit entry" : "Lent or borrowed"}
      maxWidth="max-w-sm"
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
          <Button onClick={save} isLoading={saving} className="flex-[2]">
            Save
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Segmented
          label="Direction"
          options={[
            { value: "lent", label: "I lent" },
            { value: "borrowed", label: "I borrowed" },
          ]}
          value={form.direction}
          onChange={(direction) => set({ direction })}
          className="flex w-full"
        />
        <label className="block space-y-1.5">
          <span className={label}>
            {form.direction === "lent" ? "To" : "From"}
          </span>
          <Input
            value={form.person}
            onChange={(e) => set({ person: e.target.value })}
            placeholder="Name"
            maxLength={100}
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block min-w-0 space-y-1.5">
            <span className={label}>Amount (₹)</span>
            <AmountInput
              positive
              value={form.amount}
              onChange={(amount) => set({ amount })}
              placeholder="0"
            />
          </label>
          <label className="block min-w-0 space-y-1.5">
            <span className={label}>Paid back (₹)</span>
            <AmountInput
              positive
              value={form.returned}
              onChange={(returned) => set({ returned })}
              placeholder="0"
            />
          </label>
        </div>
        <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2">
          <label className="block min-w-0 space-y-1.5">
            <span className={label}>Date</span>
            <DateInput
              value={form.date}
              onChange={(e) => set({ date: e.target.value })}
            />
          </label>
          <label className="block min-w-0 space-y-1.5">
            <span className={label}>Due back (optional)</span>
            <DateInput
              value={form.dueDate}
              onChange={(e) => set({ dueDate: e.target.value })}
            />
          </label>
        </div>
        <label className="block space-y-1.5">
          <span className={label}>Note (optional)</span>
          <Input
            value={form.note}
            onChange={(e) => set({ note: e.target.value })}
            placeholder="e.g. For the hospital bill"
            maxLength={200}
          />
        </label>
      </div>
    </Modal>
  );
}
