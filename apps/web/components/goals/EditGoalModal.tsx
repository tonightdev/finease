"use client";

import { useState, useEffect } from "react";
import { Flag } from "lucide-react";
import toast from "react-hot-toast";
import { ITEM_ICONS } from "@/lib/icons";
import { getErrorMessage } from "@/lib/validation";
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
  const [formData, setFormData] = useState<GoalFormData>({
    name: "",
    targetAmount: 0,
    targetDate: "",
  });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (editingGoal) {
      setFormData({
        name: editingGoal.name,
        targetAmount: editingGoal.targetAmount,
        targetDate: editingGoal.targetDate,
        icon: ITEM_ICONS.find((i) => i.id === editingGoal.icon)?.id,
      });
    } else {
      setFormData({ name: "", targetAmount: 0, targetDate: "" });
    }
  }, [editingGoal, isOpen]);

  const handleSave = async () => {
    if (!formData.name.trim()) {
      toast.error("Please enter a goal name");
      return;
    }
    if (!(formData.targetAmount >= 1)) {
      toast.error("Please enter a target amount");
      return;
    }
    if (!formData.targetDate) {
      toast.error("Please choose a target date");
      return;
    }
    setIsSaving(true);
    try {
      await onSave(editingGoal?.id || null, formData);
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
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
            Target amount (₹)
          </label>
          <AmountInput
            value={String(formData.targetAmount || "")}
            onChange={(val) =>
              setFormData({ ...formData, targetAmount: Number(val) })
            }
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
