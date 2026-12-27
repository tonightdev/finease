"use client";

import { useState, useEffect } from "react";
import {
  draftLoan,
  emiDayFor,
  isoDay,
  loanFreeMonth,
  loanPlan,
  monthsText,
  nextEmi,
} from "@/lib/loanPlan";
import { dueAfter, runLoan } from "@/lib/loanSchedule";
import { rupees } from "@/lib/utils";
import { loanProgress } from "@/lib/wealth";
import { Home } from "lucide-react";
import { type Account } from "@repo/types";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { AmountInput } from "@/components/ui/AmountInput";
import { DateInput } from "@/components/ui/DateInput";
import { NativeSelect } from "@/components/ui/NativeSelect";
import { Input } from "@/components/ui/Input";
import { NextEmi } from "@/components/portfolio/NextEmi";
import { Segmented } from "@/components/wealth/Segmented";
import toast from "react-hot-toast";
import { getErrorMessage } from "@/lib/validation";

const LABEL =
  "block text-[13px] font-medium text-slate-600 dark:text-slate-300";
const HINT = "text-xs text-slate-500 dark:text-slate-400";

/** How the repaid amounts are known, and how interest is counted. */
const EMPTY_TERMS = {
  fromStart: false,
  start: "",
  firstEmi: "",
  daily: true,
  applyFrom: "",
};

interface AddLiabilityModalProps {
  isOpen: boolean;
  onClose: () => void;
  liability?: Partial<Account>;
  onSave: (data: {
    name: string;
    type: string;
    initialAmount: string;
    repaidCapital: string;
    burnedInterest: string;
    /** All optional, so they can be empty. */
    interestRate: string;
    emi: string;
    emiDay: string;
    /** Set when the loan is worked out from the day it was paid out. */
    start: string | null;
    firstEmi: string | null;
    daily: boolean;
    /** From when a changed rate or EMI counts. */
    applyFrom: string | null;
    excludeFromAnalytics?: boolean;
  }) => Promise<void> | void;
}

export function AddLiabilityModal({
  isOpen,
  onClose,
  liability,
  onSave,
}: AddLiabilityModalProps) {
  const [formData, setFormData] = useState({
    name: "",
    type: "debt",
    initialAmount: "",
    repaidCapital: "",
    burnedInterest: "",
    interestRate: "",
    emi: "",
    emiDay: "",
    ...EMPTY_TERMS,
    excludeFromAnalytics: false,
  });
  const [now, setNow] = useState(() => Date.now());
  const [isSaving, setIsSaving] = useState(false);

  const today = isoDay(now);
  const schedule = liability?.loan ?? null;
  const total = parseFloat(formData.initialAmount) || 0;
  const typed = {
    repaid: parseFloat(formData.repaidCapital) || 0,
    interest: parseFloat(formData.burnedInterest) || 0,
    rate:
      formData.interestRate === "" ? null : parseFloat(formData.interestRate),
    emi: parseFloat(formData.emi) || null,
  };
  const emiDay = formData.fromStart
    ? formData.firstEmi
      ? emiDayFor(formData.firstEmi, liability?.emiDay)
      : null
    : parseInt(formData.emiDay, 10) || null;
  const switched = formData.fromStart !== (schedule?.fromStart ?? false);

  // A new rate or EMI of a running loan has a day on which it begins.
  const state = schedule && runLoan(schedule, today);
  const begun = !!(state?.lastDue || schedule?.lastCounted);
  const newTerms =
    begun &&
    !switched &&
    typed.rate !== null &&
    typed.emi !== null &&
    (typed.rate !== state?.rate || typed.emi !== state?.emi);
  const amountsEdited =
    !!state &&
    !formData.fromStart &&
    (total !== Math.round((state.left + state.repaid) * 100) / 100 ||
      typed.repaid !== state.repaid);

  // Everything below the fields follows what is typed.
  const complete =
    typed.rate !== null &&
    typed.emi !== null &&
    emiDay !== null &&
    emiDay >= 1 &&
    emiDay <= 31 &&
    (!formData.fromStart || (formData.start !== "" && formData.start <= today));
  let draft = complete
    ? draftLoan(
        {
          total,
          repaid: typed.repaid,
          interest: typed.interest,
          rate: typed.rate ?? 0,
          emi: typed.emi ?? 0,
          day: emiDay ?? 1,
          daily: formData.daily,
          start: formData.fromStart ? formData.start : null,
          firstEmi: formData.firstEmi || null,
        },
        now,
      )
    : null;
  if (draft && schedule && formData.fromStart) {
    // What was saved about the loan so far still counts.
    const applyFrom = formData.applyFrom || today;
    draft = {
      ...draft,
      ...(!switched && { rate: schedule.rate, emi: schedule.emi }),
      changes: [
        ...schedule.changes,
        ...(newTerms
          ? (["rate", "emi"] as const).map((kind) => ({
              id: kind,
              kind,
              date: applyFrom > draft!.from ? applyFrom : draft!.from,
              value: typed[kind] ?? 0,
            }))
          : []),
      ],
    };
  }
  const run = draft && runLoan(draft, today);
  const balance = run ? run.left : Math.max(0, total - typed.repaid);
  const next = nextEmi({ loan: draft }, now);
  const draftAccount = {
    balance,
    interestRate: typed.rate,
    emi: typed.emi,
    loan: draft,
  };
  const plan = loanPlan(draftAccount, now);

  useEffect(() => {
    if (isOpen) {
      setNow(Date.now());
      if (liability) {
        const loan = liability.loan;
        // From the balance, so saving never changes what is still owed.
        const { total, repaid } = loanProgress({
          ...liability,
          balance: liability.balance ?? 0,
        });
        setFormData({
          name: liability.name ?? "",
          type: liability.type ?? "debt",
          initialAmount: total > 0 ? total.toString() : "",
          repaidCapital: repaid.toString(),
          burnedInterest: (liability.burnedInterest ?? 0).toString(),
          interestRate: liability.interestRate?.toString() ?? "",
          emi: liability.emi ? liability.emi.toString() : "",
          emiDay: liability.emiDay ? liability.emiDay.toString() : "",
          ...EMPTY_TERMS,
          ...(loan?.fromStart && {
            fromStart: true,
            start: loan.from,
            firstEmi: loan.fullFrom,
          }),
          daily: loan?.daily ?? true,
          excludeFromAnalytics: liability.excludeFromAnalytics ?? false,
        });
      } else {
        setFormData({
          name: "",
          type: "debt",
          initialAmount: "",
          repaidCapital: "0",
          burnedInterest: "0",
          interestRate: "",
          emi: "",
          emiDay: "",
          ...EMPTY_TERMS,
          excludeFromAnalytics: false,
        });
      }
    }
  }, [liability, isOpen]);

  const handleSubmit = async () => {
    if (!formData.name.trim()) {
      toast.error("Please enter a name");
      return;
    }
    const totalLoanNum = parseFloat(formData.initialAmount);
    if (!formData.initialAmount || isNaN(totalLoanNum) || totalLoanNum <= 0) {
      toast.error("Please enter the loan amount");
      return;
    }
    if (formData.fromStart) {
      if (!formData.start || formData.start > today) {
        toast.error("Enter the start date, today or earlier");
        return;
      }
      if (!formData.firstEmi || formData.firstEmi <= formData.start) {
        toast.error("The first EMI must be after the start date");
        return;
      }
      if (typed.rate === null || !typed.emi) {
        toast.error("Add the interest rate and the EMI too");
        return;
      }
    } else if (typed.repaid < 0 || typed.interest < 0) {
      // An empty box shows 0, so it means 0.
      toast.error("The amounts paid must be 0 or more");
      return;
    } else if (typed.repaid > totalLoanNum) {
      toast.error("The amount paid cannot be more than the loan");
      return;
    }

    if ((parseFloat(formData.interestRate) || 0) > 100) {
      toast.error("The interest rate cannot be above 100%");
      return;
    }

    if (!formData.fromStart && formData.emiDay) {
      const day = Number(formData.emiDay);
      if (!Number.isInteger(day) || day < 1 || day > 31) {
        toast.error("The EMI day must be 1 to 31");
        return;
      }
      if (typed.rate === null || !typed.emi) {
        toast.error("Add the interest rate and the EMI too");
        return;
      }
    }
    if (draft && balance > 0 && !plan) {
      toast.error("The EMI does not cover the interest");
      return;
    }
    if (newTerms && !formData.applyFrom) {
      toast.error("Add the day of the new rate or EMI");
      return;
    }

    setIsSaving(true);
    try {
      await onSave({
        ...formData,
        emiDay: emiDay?.toString() ?? "",
        start: formData.fromStart ? formData.start : null,
        firstEmi: formData.fromStart ? formData.firstEmi : null,
        applyFrom: newTerms ? formData.applyFrom : null,
      });
      onClose();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Could not save the loan"));
    } finally {
      setIsSaving(false);
    }
  };

  const interestOnly =
    formData.fromStart &&
    formData.start !== "" &&
    formData.firstEmi !== "" &&
    emiDay !== null &&
    formData.firstEmi > dueAfter(formData.start, emiDay);
  const lines: [string, string][] = [
    ["Still to pay", rupees(Math.round(balance))],
  ];
  if (plan && plan.months > 0) {
    lines.push(
      ["EMIs left", monthsText(plan.months)],
      ["Loan ends", loanFreeMonth(draftAccount, plan.months, now)],
    );
    const saved = liability?.loan && loanPlan(liability as Account, now);
    const cut = saved ? saved.months - plan.months : 0;
    if (cut !== 0) {
      lines.push([cut > 0 ? "Cuts" : "Adds", monthsText(Math.abs(cut))]);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={liability ? "Edit loan" : "Add loan"}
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
            onClick={handleSubmit}
            isLoading={isSaving}
            className="flex-[2]"
            leftIcon={<Home className="w-4 h-4" />}
          >
            Save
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
            placeholder="e.g. Home loan, car loan"
            maxLength={100}
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
            Loan amount (₹)
          </label>
          <AmountInput
            positive
            value={formData.initialAmount}
            onChange={(val) => setFormData({ ...formData, initialAmount: val })}
            placeholder="0"
          />
        </div>

        <div className="space-y-2">
          <Segmented
            label="How the repaid amount is known"
            className="flex"
            options={[
              { value: "typed", label: "Enter repaid" },
              { value: "start", label: "From start date" },
            ]}
            value={formData.fromStart ? "start" : "typed"}
            onChange={(value) => {
              const fromStart = value === "start";
              setFormData({ ...formData, fromStart, applyFrom: "" });
            }}
          />
          {formData.fromStart ? (
            <>
              <div className="flex flex-wrap gap-3">
                <div className="min-w-[140px] flex-1">
                  <DateInput
                    label="Loan start date"
                    aria-label="Loan start date"
                    max={today}
                    value={formData.start}
                    onChange={(e) =>
                      setFormData({ ...formData, start: e.target.value })
                    }
                  />
                </div>
                <div className="min-w-[140px] flex-1">
                  <DateInput
                    label="First full EMI"
                    aria-label="First full EMI"
                    min={formData.start || undefined}
                    value={formData.firstEmi}
                    onChange={(e) =>
                      setFormData({ ...formData, firstEmi: e.target.value })
                    }
                  />
                </div>
              </div>
              <p className={HINT}>
                {interestOnly
                  ? "Before the first full EMI only interest counts."
                  : "Repaid and interest are worked out for you."}
              </p>
            </>
          ) : (
            <>
              <div className="flex flex-wrap gap-3">
                {(
                  [
                    ["repaidCapital", "Loan repaid (₹)"],
                    ["burnedInterest", "Interest paid (₹)"],
                  ] as const
                ).map(([field, label]) => (
                  <label
                    key={field}
                    className="block min-w-[120px] flex-1 space-y-1.5"
                  >
                    <span className={LABEL}>{label}</span>
                    <AmountInput
                      positive
                      value={formData[field]}
                      onChange={(val) =>
                        setFormData({ ...formData, [field]: val })
                      }
                      placeholder="0"
                    />
                  </label>
                ))}
              </div>
              {amountsEdited && schedule.changes.length > 0 && (
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  These amounts replace your saved changes.
                </p>
              )}
            </>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          {(
            [
              ["interestRate", "Interest rate (%)", "e.g. 8.5"],
              ["emi", "Monthly EMI (₹)", "0"],
              ...(formData.fromStart
                ? []
                : ([["emiDay", "EMI day", "1 to 31"]] as const)),
            ] as const
          ).map(([field, label, placeholder]) => (
            <label key={field} className="block min-w-0 space-y-1.5">
              <span className={LABEL}>{label}</span>
              <AmountInput
                positive
                value={formData[field]}
                onChange={(val) => setFormData({ ...formData, [field]: val })}
                placeholder={placeholder}
                whole={field === "emiDay"}
              />
            </label>
          ))}
          <label
            className={
              formData.fromStart
                ? "col-span-2 block min-w-0 space-y-1.5"
                : "block min-w-0 space-y-1.5"
            }
          >
            <span className={LABEL}>Interest counted</span>
            <NativeSelect
              value={formData.daily ? "day" : "month"}
              onChange={(e) =>
                setFormData({ ...formData, daily: e.target.value === "day" })
              }
            >
              <option value="day">Daily</option>
              <option value="month">Monthly</option>
            </NativeSelect>
          </label>
        </div>
        {newTerms ? (
          <DateInput
            label="New rate or EMI counts from"
            aria-label="New rate or EMI counts from"
            value={formData.applyFrom}
            onChange={(e) =>
              setFormData({ ...formData, applyFrom: e.target.value })
            }
          />
        ) : (
          <p className={`-mt-2 ${HINT}`}>
            {formData.fromStart && (!schedule || switched)
              ? "Use the first rate and EMI. Add changes later."
              : formData.fromStart
                ? "Most banks count interest by the day."
                : "Optional. Each EMI is then counted on its day."}
          </p>
        )}

        <dl className="space-y-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-[13px] dark:border-white/5 dark:bg-slate-950">
          {lines.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
              <dd className="font-bold tabular-nums text-slate-900 dark:text-white">
                {value}
              </dd>
            </div>
          ))}
        </dl>
        {next && (
          <NextEmi
            row={next}
            className="border border-slate-100 bg-slate-50 dark:border-white/5 dark:bg-slate-950"
          />
        )}

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            role="switch"
            aria-checked={formData.excludeFromAnalytics}
            onClick={() =>
              setFormData({
                ...formData,
                excludeFromAnalytics: !formData.excludeFromAnalytics,
              })
            }
            className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
              formData.excludeFromAnalytics
                ? "bg-primary"
                : "bg-slate-200 dark:bg-slate-700"
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                formData.excludeFromAnalytics
                  ? "translate-x-3"
                  : "translate-x-0"
              }`}
            />
          </button>
          <div className="flex flex-col">
            <label className="block leading-none text-[13px] font-medium text-slate-600 dark:text-slate-300">
              Leave out of totals
            </label>
            <span className="text-xs text-slate-400 font-medium">
              Not counted in net worth, totals or past charts
            </span>
          </div>
        </div>
      </div>
    </Modal>
  );
}
