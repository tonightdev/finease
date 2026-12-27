"use client";

import { useState } from "react";
import { useDispatch } from "react-redux";
import type { LoanChange, LoanSchedule } from "@repo/types";
import { HandCoins, Percent, Trash2, Wallet } from "lucide-react";
import toast from "react-hot-toast";
import { dayDate, monthsCutBy } from "@/lib/loanPlan";
import { useMoney } from "@/lib/useMoney";
import { cn, formatDate } from "@/lib/utils";
import { getErrorMessage } from "@/lib/validation";
import type { AppDispatch } from "@/store";
import { addLoanChange, removeLoanChange } from "@/store/slices/accountsSlice";
import { AmountInput } from "@/components/ui/AmountInput";
import { TONES } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { DateInput } from "@/components/ui/DateInput";
import { Segmented } from "@/components/wealth/Segmented";

const KINDS = {
  payment: {
    title: "Part payment",
    name: "part payment",
    field: "Amount (₹)",
    placeholder: "e.g. 50,000",
    icon: HandCoins,
    tone: TONES.green,
  },
  rate: {
    title: "New rate",
    name: "new rate",
    field: "Interest rate (%)",
    placeholder: "e.g. 8.5",
    icon: Percent,
    tone: TONES.amber,
  },
  emi: {
    title: "New EMI",
    name: "new EMI",
    field: "Monthly EMI (₹)",
    placeholder: "0",
    icon: Wallet,
    tone: TONES.blue,
  },
} as const;

/** Part payments and new rates or EMIs, each from its own day. */
export function LoanChanges({
  loanId,
  schedule,
  today,
}: {
  loanId: string;
  schedule: LoanSchedule;
  today: string;
}) {
  const money = useMoney();
  const dispatch = useDispatch<AppDispatch>();
  const [kind, setKind] = useState<LoanChange["kind"]>("payment");
  const [text, setText] = useState("");
  const [date, setDate] = useState(today);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<LoanChange | null>(null);
  const changes = [...schedule.changes].sort((a, b) =>
    b.date.localeCompare(a.date),
  );
  const amountOf = (change: LoanChange) =>
    change.kind === "rate" ? `${change.value}%` : money.fit(change.value);

  const add = async () => {
    const value = parseFloat(text);
    if (!(kind === "rate" ? value >= 0 && value <= 100 : value >= 1)) {
      toast.error(
        kind === "rate" ? "Enter a rate from 0 to 100" : "Enter an amount",
      );
      return;
    }
    if (!date || date < schedule.from) {
      toast.error(`Choose ${formatDate(dayDate(schedule.from))} or later`);
      return;
    }
    if (kind === "payment" && date > today) {
      toast.error("Choose today or an earlier day");
      return;
    }
    setSaving(true);
    try {
      await dispatch(
        addLoanChange({ id: loanId, change: { kind, date, value } }),
      ).unwrap();
      toast.success(`${KINDS[kind].title} added`);
      setText("");
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not add it"));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!removing) return;
    try {
      await dispatch(
        removeLoanChange({ id: loanId, changeId: removing.id }),
      ).unwrap();
      toast.success("Removed");
      setRemoving(null);
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not remove it"));
    }
  };

  return (
    <>
      <Segmented
        label="Kind of change"
        className="flex"
        options={[
          { value: "payment", label: "Payment" },
          { value: "rate", label: "Rate" },
          { value: "emi", label: "EMI" },
        ]}
        value={kind}
        onChange={(value) => {
          setKind(value);
          setText("");
        }}
      />
      <div className="mt-3 flex flex-wrap gap-3">
        <label className="block min-w-[120px] flex-1 space-y-1">
          <span className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
            {KINDS[kind].field}
          </span>
          <AmountInput
            positive
            value={text}
            onChange={setText}
            placeholder={KINDS[kind].placeholder}
          />
        </label>
        <div className="min-w-[140px] flex-1">
          <DateInput
            label={kind === "payment" ? "Paid on" : "Counts from"}
            aria-label={kind === "payment" ? "Paid on" : "Counts from"}
            min={schedule.from}
            max={kind === "payment" ? today : undefined}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
      </div>
      <Button onClick={add} isLoading={saving} className="mt-3 w-full">
        Add {KINDS[kind].name}
      </Button>

      {changes.length > 0 && (
        <ul className="mt-4 divide-y divide-slate-100 dark:divide-white/5">
          {changes.map((change) => {
            const { icon: Icon, title, name, tone } = KINDS[change.kind];
            const cut =
              change.kind === "payment" ? monthsCutBy(schedule, change.id) : 0;
            return (
              <li key={change.id} className="flex items-center gap-2.5 py-1.5">
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-lg",
                    tone,
                  )}
                >
                  <Icon aria-hidden className="size-4" />
                </span>
                <span className="min-w-0 flex-1 text-[13px] font-semibold text-slate-900 dark:text-white">
                  {title}
                  <span className="block text-xs font-normal text-slate-500 dark:text-slate-400">
                    {formatDate(dayDate(change.date))}
                    {cut > 0 &&
                      ` · ${cut} ${cut === 1 ? "month" : "months"} less`}
                  </span>
                </span>
                <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                  {amountOf(change)}
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${name} of ${formatDate(dayDate(change.date))}`}
                  onClick={() => setRemoving(change)}
                  className="flex size-10 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                >
                  <Trash2 aria-hidden className="size-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
        {schedule.fromStart
          ? "Add every change since the start."
          : `Only add what is not in the loan amounts yet. They count from ${formatDate(dayDate(schedule.from))}.`}
      </p>

      <ConfirmModal
        isOpen={removing !== null}
        title={removing ? `Remove ${KINDS[removing.kind].name}?` : ""}
        message={
          removing
            ? `${amountOf(removing)} from ${formatDate(dayDate(removing.date))}. The loan is worked out again without it.`
            : ""
        }
        confirmText="Remove"
        onConfirm={remove}
        onCancel={() => setRemoving(null)}
      />
    </>
  );
}
