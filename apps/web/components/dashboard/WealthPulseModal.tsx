"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useSelector, useDispatch } from "react-redux";
import { RootState, AppDispatch } from "@/store";
import { closeModal, openModal } from "@/store/slices/uiSlice";
import { batchSyncAccounts } from "@/store/slices/accountsSlice";
import { Landmark, RotateCcw, Wallet } from "lucide-react";
import { formatCurrency, cn } from "@/lib/utils";
import toast from "react-hot-toast";
import { Account } from "@repo/types";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Change } from "@/components/wealth/Change";
import { useAuth } from "@/components/auth/AuthProvider";
import { UpdateResult } from "@/components/dashboard/UpdateResult";
import { takeMilestone } from "@/lib/milestoneSeen";
import { haptics } from "@/lib/haptics";
import { getErrorMessage, parseMoney } from "@/lib/validation";

export function WealthPulseModal() {
  const dispatch = useDispatch<AppDispatch>();
  const { user } = useAuth();
  const isOpen = useSelector(
    (state: RootState) => state.ui.modals.isWealthPulseOpen,
  );
  const allAccounts = useSelector((state: RootState) => state.accounts.items);

  const activeAccounts = useMemo(
    () => allAccounts.filter((a) => !a.isClosed && !a.excludeFromAnalytics),
    [allAccounts],
  );

  // Group liquid accounts (bank & cash only)
  const liquidAccounts = useMemo(
    () => activeAccounts.filter((a) => a.type === "bank" || a.type === "cash"),
    [activeAccounts],
  );

  // Local state for balances (string | number to support fluid typing)
  const [balances, setBalances] = useState<Record<string, string | number>>({});
  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  /** Set once saved: the popup then shows what the update did. */
  const [result, setResult] = useState<{ milestone: number | null } | null>(
    null,
  );
  const prevIsOpenRef = useRef(false);

  useEffect(() => {
    // Fill the fields once per opening. Opened from a phone shortcut, the form
    // can appear before the accounts have loaded, so wait for them.
    if (isOpen && liquidAccounts.length === 0) return;
    if (isOpen && !prevIsOpenRef.current) {
      const initial: Record<string, string | number> = {};
      liquidAccounts.forEach((acc) => {
        initial[acc.id] = acc.balance;
      });
      setBalances(initial);
      setNote("");
    }
    prevIsOpenRef.current = isOpen;
  }, [isOpen, liquidAccounts]);

  // Live real-time calculations
  const { previewNetWorth, netDelta } = useMemo(() => {
    let oldAssets = 0;
    let oldLiabilities = 0;
    let newAssets = 0;
    let newLiabilities = 0;

    activeAccounts.forEach((acc) => {
      const oldBal = Number(acc.balance) || 0;
      const isLiquid = acc.type === "bank" || acc.type === "cash";
      const newBal =
        isLiquid && balances[acc.id] !== undefined
          ? Number(balances[acc.id]) || 0
          : oldBal;

      if (acc.type === "debt" || acc.type === "card") {
        oldLiabilities += Math.abs(oldBal);
        newLiabilities += Math.abs(newBal);
      } else {
        oldAssets += Math.max(0, oldBal);
        newAssets += Math.max(0, newBal);
      }
    });

    const oldNW = oldAssets - oldLiabilities;
    const newNW = newAssets - newLiabilities;
    return {
      previewNetWorth: newNW,
      netDelta: newNW - oldNW,
    };
  }, [activeAccounts, balances]);

  if (!isOpen) return null;

  const close = () => {
    setResult(null);
    dispatch(closeModal("isWealthPulseOpen"));
  };

  if (result) {
    return (
      <UpdateResult
        milestone={result.milestone}
        onClose={close}
        onRecap={() => {
          close();
          dispatch(openModal("isRecapOpen"));
        }}
      />
    );
  }

  const handleBalanceChange = (accountId: string, value: string) => {
    // Keep digits, a decimal point and a leading minus (an overdrawn account)
    const clean = value.replace(/[^0-9.-]/g, "").replace(/(?!^)-/g, "");
    const parts = clean.split(".");
    const sanitized =
      parts.length > 2 ? `${parts[0]}.${parts.slice(1).join("")}` : clean;

    setBalances((prev) => ({
      ...prev,
      [accountId]: sanitized,
    }));
  };

  const handleResetAccount = (accountId: string, originalBalance: number) => {
    haptics.tick();
    setBalances((prev) => ({
      ...prev,
      [accountId]: originalBalance,
    }));
  };

  const handleSave = async () => {
    const itemsToSync: { accountId: string; balance: number }[] = [];
    for (const acc of liquidAccounts) {
      const balance = parseMoney(balances[acc.id] ?? acc.balance);
      if (balance === null) {
        // A cleared box must not quietly save as ₹0.
        toast.error(`Enter a balance for ${acc.name}, or 0 if it is empty`);
        return;
      }
      itemsToSync.push({ accountId: acc.id, balance });
    }
    if (itemsToSync.length === 0) {
      toast.error("Add a bank or cash account first");
      return;
    }

    try {
      setIsSubmitting(true);
      const noteToSave = note.trim();

      // Dispatch API batch sync with explicit user-provided note
      await dispatch(
        batchSyncAccounts({
          accounts: itemsToSync,
          note: noteToSave || undefined,
        }),
      ).unwrap();

      haptics.success();
      setResult({
        milestone: takeMilestone(
          user?.uid,
          previewNetWorth,
          previewNetWorth - netDelta,
        ),
      });
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Could not save the balances"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderAccount = (acc: Account) => {
    const value = balances[acc.id] ?? acc.balance;
    const isChanged = Math.abs((Number(value) || 0) - acc.balance) > 0.01;
    const Icon = acc.type === "cash" ? Wallet : Landmark;

    return (
      <li key={acc.id} className="flex items-center gap-3 py-2">
        <span className="hidden size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary min-[360px]:flex dark:text-blue-400">
          <Icon aria-hidden className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <label
            htmlFor={`pulse-${acc.id}`}
            className="line-clamp-2 text-sm leading-snug font-semibold text-slate-900 dark:text-white"
          >
            {acc.name}
          </label>
          {isChanged ? (
            <button
              type="button"
              onClick={() => handleResetAccount(acc.id, acc.balance)}
              className="flex cursor-pointer items-center gap-1 text-xs font-medium text-primary dark:text-blue-400"
            >
              <RotateCcw className="size-3" />
              Was {formatCurrency(acc.balance)}
            </button>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {acc.type === "cash" ? "Cash" : "Bank"}
            </p>
          )}
        </div>
        <div className="relative w-36 shrink-0 sm:w-44">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-slate-400">
            ₹
          </span>
          <input
            id={`pulse-${acc.id}`}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={value}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => handleBalanceChange(acc.id, e.target.value)}
            placeholder="0"
            className={cn(
              "h-11 w-full rounded-xl border bg-white pr-3 pl-7 text-right text-sm font-semibold tabular-nums outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 dark:bg-slate-950 dark:text-white",
              isChanged
                ? "border-primary"
                : "border-slate-200 dark:border-white/10",
            )}
          />
        </div>
      </li>
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={close}
      maxWidth="max-w-lg"
      title={
        <>
          <h3 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
            Monthly update
          </h3>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            Enter today&apos;s bank and cash balances
          </p>
        </>
      }
      footer={
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Net worth after saving
              </p>
              <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                {formatCurrency(previewNetWorth)}
              </p>
            </div>
            <Change
              value={netDelta}
              text={`${netDelta > 0 ? "+" : ""}${formatCurrency(netDelta)}`}
            />
          </div>
          <div className="flex gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={close}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={isSubmitting || liquidAccounts.length === 0}
              isLoading={isSubmitting}
              onClick={handleSave}
              className="flex-[2]"
            >
              Save
            </Button>
          </div>
        </div>
      }
    >
      {liquidAccounts.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
          Add a bank or cash account under Settings, Accounts first.
        </p>
      ) : (
        <>
          <ul className="-mt-2 divide-y divide-slate-100 dark:divide-white/5">
            {liquidAccounts.map(renderAccount)}
          </ul>
          <Input
            aria-label="Note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Note (optional)"
            maxLength={500}
            className="mt-3"
          />
        </>
      )}
    </Modal>
  );
}
