"use client";

import { useState, useEffect } from "react";
import { Flag } from "lucide-react";
import toast from "react-hot-toast";
import { ITEM_ICONS } from "@/lib/icons";
import { getErrorMessage, parseMoney } from "@/lib/validation";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { AmountInput } from "@/components/ui/AmountInput";
import { Input } from "@/components/ui/Input";
import { IconPicker } from "@/components/ui/IconPicker";
import { DateInput } from "@/components/ui/DateInput";

interface GoalFormData {
  name: string;
  targetAmount: number;
  targetDate: string;
  /** Undefined until one is chosen. */
  icon?: string;
}

interface EditGoalModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (goalId: string | null, data: GoalFormData) => Promise<void> | void;
  editingGoal?: {
    id: string;
    name: string;
    targetAmount: number;
    targetDate: string;
    icon?: string;
  } | null;
}

export function EditGoalModal({
  isOpen,
  onClose,
  onSave,
  editingGoal,
}: EditGoalModalProps) {
  const [formData, setFormData] = useState<Omit<GoalFormData, "targetAmount">>({
    name: "",
    targetDate: "",
  });
  // Kept as typed: a number would lose the point of "99.5" on the way.
  const [amount, setAmount] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setAmount(editingGoal ? String(editingGoal.targetAmount) : "");
    if (editingGoal) {
      setFormData({
        name: editingGoal.name,
        targetDate: editingGoal.targetDate,
        icon: ITEM_ICONS.find((i) => i.id === editingGoal.icon)?.id,
      });
    } else {
      setFormData({ name: "", targetDate: "" });
    }
  }, [editingGoal, isOpen]);

  const handleSave = async () => {
    if (!formData.name.trim()) {
      toast.error("Please enter a goal name");
      return;
    }
    const targetAmount = parseMoney(amount) ?? 0;
    if (targetAmount < 1) {
      toast.error("Please enter a target amount");
      return;
    }
    if (!formData.targetDate) {
      toast.error("Please choose a target date");
      return;
    }
    const today = new Date().toLocaleDateString("en-CA");
    if (
      formData.targetDate !== editingGoal?.targetDate &&
      formData.targetDate.slice(0, 10) <= today
    ) {
      toast.error("Choose a target date after today");
      return;
    }
    setIsSaving(true);
    try {
      await onSave(editingGoal?.id || null, {
        ...formData,
        name: formData.name.trim(),
        targetAmount,
      });
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not save the goal"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingGoal ? "Edit goal" : "Add goal"}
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
            leftIcon={<Flag className="w-4 h-4" />}
          >
            Save goal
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
            placeholder="e.g. Europe trip"
            maxLength={100}
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
            Target amount (₹)
          </label>
          <AmountInput
            positive
            value={amount}
            onChange={setAmount}
            placeholder="0"
            disabled={isSaving}
          />
        </div>

        <div>
          <DateInput
            label="Target date"
            value={formData.targetDate}
            onChange={(e) =>
              setFormData({ ...formData, targetDate: e.target.value })
            }
            disabled={isSaving}
          />
        </div>

        <IconPicker
          value={formData.icon}
          name={formData.name}
          onChange={(icon) => setFormData({ ...formData, icon })}
          disabled={isSaving}
        />
      </div>
    </Modal>
  );
}
