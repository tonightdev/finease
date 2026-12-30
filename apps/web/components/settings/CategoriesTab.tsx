"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Tag, Plus } from "lucide-react";
import { useSelector, useDispatch } from "react-redux";
import toast from "react-hot-toast";
import { getErrorMessage } from "@/lib/validation";
import { RootState, AppDispatch } from "@/store";
import {
  fetchCategories,
  addCategoryAction,
  updateCategoryAction,
  removeCategoryAction,
} from "@/store/slices/categoriesSlice";
import { Category, CategoryParentType } from "@repo/types";
import { Button } from "@/components/ui/Button";
import { iconFor } from "@/lib/icons";
import { PLAN_COLORS } from "@/lib/colors";
import { ListCard, ListGrid, ListSkeleton } from "@/components/ui/ListCard";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { AddCategoryModal } from "@/components/categories/AddCategoryModal";

export function CategoriesTab() {
  const dispatch = useDispatch<AppDispatch>();
  const categories = useSelector((state: RootState) => state.categories.items);
  const loading = useSelector((state: RootState) => state.categories.loading);

  const [filterType, setFilterType] = useState<"all" | "expense" | "income">(
    "all",
  );
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [categoryToDelete, setCategoryToDelete] = useState<Category | null>(
    null,
  );

  useEffect(() => {
    dispatch(fetchCategories({ force: true }));
  }, [dispatch]);

  // Group and sort categories according to requested hierarchy
  // "all": incomes, needs, saving, wants
  // "expense": needs, saving, wants
  // "income": incomes
  const groupedCategories = useMemo(() => {
    type GroupDef = {
      key: CategoryParentType | "other";
      label: string;
      color: string;
      matcher: (c: Category) => boolean;
    };

    let groupDefs: GroupDef[] = [];

    if (filterType === "all") {
      groupDefs = [
        {
          key: "income",
          label: "Income",
          color: PLAN_COLORS.income.color,
          matcher: (c) => c.type === "income" || c.parentType === "income",
        },
        {
          key: "needs",
          label: "Needs",
          color: PLAN_COLORS.needs.color,
          matcher: (c) =>
            c.type !== "income" &&
            c.parentType !== "income" &&
            (c.parentType === "needs" || !c.parentType),
        },
        {
          key: "savings",
          label: "Savings",
          color: PLAN_COLORS.savings.color,
          matcher: (c) =>
            c.type !== "income" &&
            c.parentType !== "income" &&
            c.parentType === "savings",
        },
        {
          key: "wants",
          label: "Wants",
          color: PLAN_COLORS.wants.color,
          matcher: (c) =>
            c.type !== "income" &&
            c.parentType !== "income" &&
            c.parentType === "wants",
        },
        {
          key: "other",
          label: "Other",
          color: PLAN_COLORS.other.color,
          matcher: (c) =>
            c.type !== "income" &&
            c.parentType !== "income" &&
            c.parentType !== "needs" &&
            c.parentType !== "savings" &&
            c.parentType !== "wants",
        },
      ];
    } else if (filterType === "expense") {
      groupDefs = [
        {
          key: "needs",
          label: "Needs",
          color: PLAN_COLORS.needs.color,
          matcher: (c) =>
            c.type !== "income" && (c.parentType === "needs" || !c.parentType),
        },
        {
          key: "savings",
          label: "Savings",
          color: PLAN_COLORS.savings.color,
          matcher: (c) => c.type !== "income" && c.parentType === "savings",
        },
        {
          key: "wants",
          label: "Wants",
          color: PLAN_COLORS.wants.color,
          matcher: (c) => c.type !== "income" && c.parentType === "wants",
        },
        {
          key: "other",
          label: "Other",
          color: PLAN_COLORS.other.color,
          matcher: (c) =>
            c.type !== "income" &&
            c.parentType !== "needs" &&
            c.parentType !== "savings" &&
            c.parentType !== "wants",
        },
      ];
    } else {
      // Income tab
      groupDefs = [
        {
          key: "income",
          label: "Income",
          color: PLAN_COLORS.income.color,
          matcher: (c) => c.type === "income" || c.parentType === "income",
        },
      ];
    }

    return groupDefs
      .map((g) => {
        const items = categories
          .filter(g.matcher)
          .sort((a, b) =>
            a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
          );
        return {
          ...g,
          items,
        };
      })
      .filter((g) => g.items.length > 0);
  }, [categories, filterType]);

  const totalFilteredCount = useMemo(
    () => groupedCategories.reduce((sum, g) => sum + g.items.length, 0),
    [groupedCategories],
  );

  const handleSaveCategory = async (data: {
    id?: string;
    name: string;
    color: string;
    parentType?: CategoryParentType;
    type?: "expense" | "income";
    icon?: string;
  }) => {
    try {
      if (editingCategory) {
        await dispatch(
          updateCategoryAction({
            id: editingCategory.id,
            data: {
              name: data.name,
              color: data.color,
              type: data.type,
              parentType: data.parentType,
              icon: data.icon,
            },
          }),
        ).unwrap();
        toast.success("Category updated");
      } else {
        await dispatch(
          addCategoryAction({
            name: data.name,
            color: data.color,
            icon: data.icon,
            type: data.type || (filterType === "income" ? "income" : "expense"),
            parentType:
              data.parentType || (filterType === "income" ? "income" : "needs"),
          }),
        ).unwrap();
        toast.success("Category created");
      }
      setIsCategoryModalOpen(false);
      setEditingCategory(null);
      dispatch(fetchCategories({ force: true }));
    } catch (error) {
      // The form stays open.
      toast.error(getErrorMessage(error, "Could not save the category"));
      throw error;
    }
  };

  const handleDeleteCategory = async () => {
    if (!categoryToDelete) return;
    try {
      await dispatch(removeCategoryAction(categoryToDelete.id)).unwrap();
      toast.success("Category deleted");
      setCategoryToDelete(null);
      if (isCategoryModalOpen && editingCategory?.id === categoryToDelete.id) {
        setIsCategoryModalOpen(false);
        setEditingCategory(null);
      }
      dispatch(fetchCategories({ force: true }));
    } catch {
      toast.error("Failed to delete category");
    }
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* Controls Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex bg-slate-100 dark:bg-white/5 p-1 rounded-xl w-full sm:w-auto">
          {(["all", "expense", "income"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setFilterType(t);
              }}
              className={`flex-1 sm:flex-none px-3 min-h-9 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                filterType === t
                  ? "bg-white dark:bg-slate-800 text-primary shadow-xs"
                  : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              {t === "all" ? "All" : t === "expense" ? "Expenses" : "Income"}
            </button>
          ))}
        </div>

        <Button
          onClick={() => {
            setEditingCategory(null);
            setIsCategoryModalOpen(true);
          }}
          className="h-10 px-4 rounded-xl font-semibold text-sm gap-2 shadow-xs"
        >
          <Plus size={14} /> Add category
        </Button>
      </div>

      {/* Category Groups */}
      {loading ? (
        <ListSkeleton count={8} layout="pair" />
      ) : totalFilteredCount === 0 ? (
        <div className="py-16 text-center bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-200 dark:border-white/10">
          <div className="size-16 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/5 flex items-center justify-center mx-auto mb-4">
            <Tag className="size-8 text-primary/40" />
          </div>
          <h5 className="text-sm font-bold text-slate-900 dark:text-white mb-1.5">
            No categories found
          </h5>
          <p className="text-xs font-bold text-slate-400 max-w-[240px] mx-auto leading-relaxed">
            Create categories to sort your income and spending.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {groupedCategories.map((group) => (
            <div key={group.key} className="space-y-3">
              {/* Group Section Header */}
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span
                    className="size-2.5 rounded-full shadow-xs"
                    style={{ backgroundColor: group.color }}
                  />
                  <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {group.label}
                  </h3>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400">
                    {group.items.length}
                  </span>
                </div>
              </div>

              {/* Grid of categories in this group */}
              <ListGrid layout="pair">
                {group.items.map((cat) => (
                  <ListCard
                    key={cat.id}
                    icon={iconFor(cat.icon, [cat.name], Tag)}
                    color={cat.color}
                    title={cat.name}
                    onEdit={() => {
                      setEditingCategory(cat);
                      setIsCategoryModalOpen(true);
                    }}
                    onDelete={() => setCategoryToDelete(cat)}
                  />
                ))}
              </ListGrid>
            </div>
          ))}
        </div>
      )}

      {/* Category Create / Edit Modal */}
      <AddCategoryModal
        isOpen={isCategoryModalOpen}
        category={editingCategory}
        existingCategories={categories}
        defaultType={filterType === "income" ? "income" : "expense"}
        defaultParentType={filterType === "income" ? "income" : "needs"}
        onClose={() => {
          setIsCategoryModalOpen(false);
          setEditingCategory(null);
        }}
        onSave={handleSaveCategory}
      />

      {/* Category Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(categoryToDelete)}
        onCancel={() => setCategoryToDelete(null)}
        onConfirm={handleDeleteCategory}
        title="Delete Category?"
        message={`Are you sure you want to permanently delete "${categoryToDelete?.name}"? This action cannot be undone.`}
        confirmText="Delete Category"
        isDestructive
      />
    </div>
  );
}
