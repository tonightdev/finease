"use client";

import { useState, useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/store";
import { updateSnapshotAction } from "@/store/slices/accountsSlice";
import { TrendingUp, Landmark, CreditCard } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { getErrorMessage, parseMoney } from "@/lib/validation";
import toast from "react-hot-toast";
import { WealthSnapshot, AccountSnapshotItem } from "@repo/types";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { AmountInput } from "@/components/ui/AmountInput";
import { Input } from "@/components/ui/Input";

interface EditSnapshotModalProps {
  snapshot: WealthSnapshot | null;
  isOpen: boolean;
  onClose: () => void;
}

const isOwed = (acc: AccountSnapshotItem) =>
  acc.type === "debt" || acc.type === "card";

/** Money owed is shown and typed without a minus sign. */
const shown = (acc: AccountSnapshotItem, amount: unknown) =>
  isOwed(acc) ? Math.abs(Number(amount) || 0) : Number(amount) || 0;

export function EditSnapshotModal({
  snapshot,
  isOpen,
  onClose,
}: EditSnapshotModalProps) {
  const dispatch = useDispatch<AppDispatch>();
  const accounts = useSelector((state: RootState) => state.accounts.items);

  const [balances, setBalances] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (snapshot && isOpen) {
      const initial: Record<string, string> = {};
      snapshot.accountSnapshots?.forEach((acc) => {
        initial[acc.accountId] = String(shown(acc, acc.balance));
      });
      setBalances(initial);
      setNote(snapshot.note || "");
    }
  }, [snapshot, isOpen]);

  // Group accounts by asset classification
  const categorizedAccounts = useMemo(() => {
    const liquid: AccountSnapshotItem[] = [];
    const investments: AccountSnapshotItem[] = [];
    const liabilities: AccountSnapshotItem[] = [];

    (snapshot?.accountSnapshots || []).forEach((acc) => {
      if (acc.type === "debt" || acc.type === "card") {
        liabilities.push(acc);
      } else if (acc.type === "investment" || acc.type === "asset") {
        investments.push(acc);
      } else {
        liquid.push(acc);
      }
    });

    return { liquid, investments, liabilities };
  }, [snapshot]);

  // The same accounts count here as on the dashboard and in reports.
  const excluded = useMemo(
    () =>
      new Set(accounts.filter((a) => a.excludeFromAnalytics).map((a) => a.id)),
    [accounts],
  );

  const preview = useMemo(() => {
    let assets = 0;
    let liabilities = 0;
    let previous = 0;
    for (const acc of snapshot?.accountSnapshots ?? []) {
      if (excluded.has(acc.accountId)) continue;
      const balance =
        parseMoney(balances[acc.accountId]) ?? (Number(acc.balance) || 0);
      const before = Number(acc.previousBalance ?? acc.balance) || 0;
      if (isOwed(acc)) {
        liabilities += Math.abs(balance);
        previous -= Math.abs(before);
      } else {
        assets += Math.max(0, balance);
        previous += Math.max(0, before);
      }
    }
    const netWorth = assets - liabilities;
    return { netWorth, assets, liabilities, delta: netWorth - previous };
  }, [snapshot, balances, excluded]);

  if (!isOpen || !snapshot) return null;

  const handleSave = async () => {
    const invalid = snapshot.accountSnapshots?.find(
      (acc) => parseMoney(balances[acc.accountId]) === null,
    );
    if (invalid) {
      toast.error(`Enter a valid balance for ${invalid.accountName}`);
      return;
    }
    try {
      setIsSubmitting(true);
      await dispatch(
        updateSnapshotAction({
          id: snapshot.id,
          data: {
            note: note.trim(),
            // Only what was edited; the rest of the entry stays as it is.
            accountBalances: Object.fromEntries(
              (snapshot.accountSnapshots ?? []).flatMap((acc) => {
                const value = parseMoney(balances[acc.accountId]);
                return value !== null && value !== shown(acc, acc.balance)
                  ? [[acc.accountId, value]]
                  : [];
              }),
            ),
          },
        }),
      ).unwrap();

      toast.success("Update saved");
      onClose();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Could not save the update"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const formattedDate = new Date(
    snapshot.createdAt || snapshot.date,
  ).toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const renderAccountItem = (acc: AccountSnapshotItem, iconColor: string) => {
    const typed = balances[acc.accountId] ?? "";
    const currentVal = parseMoney(typed) ?? shown(acc, acc.balance);
    const prevBal = shown(acc, acc.previousBalance);
    const lineDelta = currentVal - prevBal;
    // Owing more is not a gain.
    const isLinePositive = isOwed(acc) ? lineDelta < 0 : lineDelta > 0;

    return (
      <div
        key={acc.accountId}
        className="flex items-center justify-between gap-3 py-2"
      >
        {/* Left: Account Icon and Details */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div
            className={`max-[389px]:hidden size-10 rounded-xl flex items-center justify-center font-bold shrink-0 ${iconColor}`}
          >
            {acc.type === "investment" || acc.type === "asset" ? (
              <TrendingUp className="size-3.5 sm:size-4" />
            ) : acc.type === "debt" || acc.type === "card" ? (
              <CreditCard className="size-3.5 sm:size-4" />
            ) : (
              <Landmark className="size-3.5 sm:size-4" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-2">
                {acc.accountName}
              </span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500 dark:text-slate-400">
              <span>Before: {formatCurrency(prevBal)}</span>
              {lineDelta !== 0 && (
                <span
                  className={`tabular-nums font-bold shrink-0 ${
                    isLinePositive
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {lineDelta > 0 ? "+" : ""}
                  {formatCurrency(lineDelta)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Input */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="relative w-32 sm:w-40">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400 pointer-events-none select-none z-10">
              ₹
            </span>
            <AmountInput
              label={`Balance of ${acc.accountName}`}
              value={typed}
              onChange={(value) =>
                setBalances((prev) => ({ ...prev, [acc.accountId]: value }))
              }
              placeholder="0"
              className="pr-3 pl-7 text-right tabular-nums"
            />
          </div>
        </div>
      </div>
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <>
          <h3 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
            Edit update
          </h3>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            Saved on {formattedDate}
          </p>
        </>
      }
      maxWidth="max-w-lg"
      footer={
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Net worth on that day
              </p>
              <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                {formatCurrency(preview.netWorth)}
              </p>
            </div>
            <div className="text-right text-xs text-slate-500 dark:text-slate-400">
              <p>You own {formatCurrency(preview.assets)}</p>
              <p>You owe {formatCurrency(preview.liabilities)}</p>
            </div>
          </div>
          <div className="flex gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSave}
              isLoading={isSubmitting}
              className="flex-[2]"
            >
              Save
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Optional Note / Milestone */}
        <div>
          <label className="block mb-1.5 text-[13px] font-medium text-slate-600 dark:text-slate-300">
            Note (optional)
          </label>
          <Input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Salary credited"
            maxLength={500}
          />
        </div>

        {/* Categorized Accounts List */}
        <div className="space-y-4">
          {/* Liquid Capital */}
          {categorizedAccounts.liquid.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-slate-600 dark:text-slate-300">
                <Landmark className="size-3.5 text-blue-500" />
                <span>Cash & bank</span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-white/5">
                {categorizedAccounts.liquid.map((acc) =>
                  renderAccountItem(
                    acc,
                    "bg-blue-500/10 text-blue-600 dark:text-blue-400",
                  ),
                )}
              </div>
            </div>
          )}

          {/* Investments */}
          {categorizedAccounts.investments.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-slate-600 dark:text-slate-300">
                <TrendingUp className="size-3.5 text-emerald-500" />
                <span>Investments & property</span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-white/5">
                {categorizedAccounts.investments.map((acc) =>
                  renderAccountItem(
                    acc,
                    "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
                  ),
                )}
              </div>
            </div>
          )}

          {/* Liabilities */}
          {categorizedAccounts.liabilities.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-slate-600 dark:text-slate-300">
                <CreditCard className="size-3.5 text-rose-500" />
                <span>Loans & cards</span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-white/5">
                {categorizedAccounts.liabilities.map((acc) =>
                  renderAccountItem(
                    acc,
                    "bg-rose-500/10 text-rose-600 dark:text-rose-400",
                  ),
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
