"use client";

import { useState, useEffect } from "react";
import { CheckCircle2 } from "lucide-react";
import { PLAN_COLORS } from "@/lib/colors";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { IconPicker } from "@/components/ui/IconPicker";
import { Input } from "@/components/ui/Input";
import { CategoryParentType } from "@repo/types";
import toast from "react-hot-toast";

const PARENT_TYPES: {
  value: CategoryParentType;
  label: string;
  color: string;
}[] = [
  { value: "income", label: "Income", color: PLAN_COLORS.income.color },
  { value: "needs", label: "Needs", color: PLAN_COLORS.needs.color },
  { value: "savings", label: "Savings", color: PLAN_COLORS.savings.color },
  { value: "wants", label: "Wants", color: PLAN_COLORS.wants.color },
];

const PRESET_COLORS = [
  "#6366f1",
  "#3b82f6",
  "#10b981",
  "#f97316",
  "#f43f5e",
  "#a855f7",
  "#ec4899",
  "#f59e0b",
  "#14b8a6",
  "#64748b",
];

export interface AddCategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: {
    id?: string;
    name: string;
    color: string;
    parentType?: CategoryParentType;
    type?: "expense" | "income";
    icon?: string;
  }) => Promise<void> | void;
  category?: {
    id: string;
    name: string;
    color: string;
    parentType?: string;
    type?: "expense" | "income";
    icon?: string;
  } | null;
  existingCategories?: { name: string; color: string; id: string }[];
  defaultType?: "expense" | "income";
  defaultParentType?: CategoryParentType;
}

export function AddCategoryModal({
  isOpen,
  onClose,
  onSave,
  category,
  existingCategories = [],
  defaultType = "expense",
  defaultParentType = "needs",
}: AddCategoryModalProps) {
  const [name, setName] = useState("");
  const [color, setColor] = useState("#6366f1");
  const [type, setType] = useState<"expense" | "income">("expense");
  const [parentType, setParentType] = useState<CategoryParentType>("needs");
  const [icon, setIcon] = useState<string | undefined>();
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (category) {
        setName(category.name);
        setColor(category.color || "#6366f1");
        setIcon(category.icon);
        const resolvedType =
          category.type ||
          (category.parentType === "income" ? "income" : "expense");
        setType(resolvedType);
        setParentType(
          (category.parentType as CategoryParentType) ||
            (resolvedType === "income" ? "income" : "needs"),
        );
      } else {
        setName("");
        setColor("#6366f1");
        setIcon(undefined);
        setType(defaultType);
        setParentType(
          defaultParentType || (defaultType === "income" ? "income" : "needs"),
        );
      }
    }
  }, [category, isOpen, defaultType, defaultParentType]);

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error("Please enter a name");
      return;
    }

    const isDuplicate = existingCategories.some(
      (c) =>
        c.name.trim().toLowerCase() === name.trim().toLowerCase() &&
        c.color === color &&
        c.id !== category?.id,
    );

    if (isDuplicate) {
      toast.error("You already have this name in this colour");
      return;
    }

    setIsSaving(true);
    try {
      await onSave({
        id: category?.id,
        name: name.trim(),
        color,
        parentType,
        type,
        icon,
      });
      onClose();
    } catch {
      // Error handled by parent
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={category ? "Edit category" : "Add category"}
      maxWidth="max-w-md"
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
            disabled={!name.trim()}
            className="flex-[2]"
            leftIcon={<CheckCircle2 className="w-4 h-4" />}
          >
            {category ? "Save changes" : "Add category"}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Name */}
        <div className="space-y-1.5">
          <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
            Name
          </label>
          <Input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={isSaving}
            placeholder="e.g. Groceries, salary"
            maxLength={60}
          />
        </div>

        {/* Type Toggle: Expense / Income */}
        <div className="space-y-1.5">
          <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
            Type
          </label>
          <div className="flex gap-2">
            {(["expense", "income"] as const).map((t) => (
              <button
                key={t}
                type="button"
                disabled={isSaving}
                onClick={() => {
                  setType(t);
                  if (t === "income") {
                    setParentType("income");
                  } else if (parentType === "income") {
                    setParentType("needs");
                  }
                }}
                className={`flex-1 min-h-10 rounded-xl text-[13px] font-semibold capitalize transition-all cursor-pointer ${
                  type === t
                    ? "bg-primary text-white"
                    : "bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-white/10"
                } disabled:opacity-50`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Counts as (parentType) */}
        <div className="space-y-1.5">
          <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
            Counts as
          </label>
          <div className="grid grid-cols-2 gap-2">
            {PARENT_TYPES.map((pt) => {
              const isSelected = parentType === pt.value;
              return (
                <button
                  key={pt.value}
                  type="button"
                  disabled={isSaving}
                  onClick={() => {
                    setParentType(pt.value);
                    if (pt.value === "income") {
                      setType("income");
                    } else if (type === "income") {
                      setType("expense");
                    }
                  }}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-2 ${
                    isSelected
                      ? "border border-primary bg-primary/10 text-primary"
                      : "bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-white/10"
                  } disabled:opacity-50`}
                >
                  <span
                    className="size-2 rounded-full shrink-0"
                    style={{
                      backgroundColor: pt.color,
                    }}
                  />
                  {pt.label}
                </button>
              );
            })}
          </div>
        </div>

        <IconPicker
          value={icon}
          name={name}
          onChange={setIcon}
          disabled={isSaving}
        />

        {/* Colour */}
        <div className="space-y-1.5">
          <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
            Colour
          </label>
          <div className="flex items-center gap-2 flex-wrap px-1 py-1">
            {PRESET_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                disabled={isSaving}
                onClick={() => setColor(c)}
                className="size-8 rounded-lg border-2 transition-all hover:scale-110 active:scale-95 cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: c,
                  borderColor: color === c ? "white" : "transparent",
                  outline: color === c ? `2px solid ${c}` : "none",
                  outlineOffset: "2px",
                }}
              />
            ))}
            <input
              type="color"
              disabled={isSaving}
              value={color.startsWith("#") ? color : "#6366f1"}
              onChange={(e) => setColor(e.target.value)}
              className="size-7 rounded-lg cursor-pointer border border-slate-200 dark:border-white/10 bg-transparent disabled:opacity-50"
              title="Custom colour"
            />
          </div>
        </div>
      </div>
    </Modal>
  );
}
