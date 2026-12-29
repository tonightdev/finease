"use client";

import { useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import type { Account, LoanSchedule } from "@repo/types";
import { CalendarCheck, CalendarMinus, PiggyBank } from "lucide-react";
import toast from "react-hot-toast";
import { sliderStyle } from "@/lib/colors";
import {
  dayDate,
  fullRun,
  isoDay,
  loanFreeMonth,
  loanMonths,
  loanPlan,
  loanSavings,
  monthsText,
  nextEmi,
  type Extra,
} from "@/lib/loanPlan";
import { runLoan } from "@/lib/loanSchedule";
import { useMoney } from "@/lib/useMoney";
import { getErrorMessage } from "@/lib/validation";
import type { AppDispatch } from "@/store";
import { addLoanChange } from "@/store/slices/accountsSlice";
import { AmountInput } from "@/components/ui/AmountInput";
import { TONES } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DateInput } from "@/components/ui/DateInput";
import { Modal } from "@/components/ui/Modal";
import { LoanChanges } from "@/components/portfolio/LoanChanges";
import { LoanScheduleTable } from "@/components/portfolio/LoanScheduleTable";
import { NextEmi } from "@/components/portfolio/NextEmi";
import { Segmented } from "@/components/wealth/Segmented";
import { cn, formatDate } from "@/lib/utils";

interface LoanPlanModalProps {
  loan: Account | null;
  onClose: () => void;
  onEdit: (loan: Account) => void;
}

const VIEWS = [
  { value: "plan", label: "Plan" },
  { value: "schedule", label: "Schedule" },
  { value: "changes", label: "Changes" },
] as const;

/** When a loan ends, every EMI until then, and what paying more changes. */
export function LoanPlanModal({ loan, onClose, onEdit }: LoanPlanModalProps) {
  if (!loan) return null;
  return (
    <LoanPlan key={loan.id} loan={loan} onClose={onClose} onEdit={onEdit} />
  );
}

/** A tenth of the EMI, rounded to an amount people would choose. */
function stepFor(emi: number): number {
  for (const step of [100, 500, 1000, 2500, 5000, 10000]) {
    if (emi / step <= 25) return step;
  }
  return 25000;
}

function LoanPlan({
  loan,
  onClose,
  onEdit,
}: LoanPlanModalProps & { loan: Account }) {
  const money = useMoney();
  const [now] = useState(() => Date.now());
  const [view, setView] = useState<(typeof VIEWS)[number]["value"]>("plan");
  const emi = loan.emi ?? 0;
  const known = loan.interestRate != null && emi > 0;
  const schedule = loan.loan ?? null;
  const run = useMemo(
    () => schedule && fullRun(schedule, now),
    [schedule, now],
  );
  const asIs = loanPlan(loan, now);
  const count = loanMonths(loan, now);
  const next = nextEmi(loan, now);

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={loan.name}
      maxWidth="max-w-md"
      footer={
        <div className="flex gap-3">
          <Button
            variant="secondary"
            onClick={() => onEdit(loan)}
            className="flex-1"
          >
            {known ? "Edit loan" : "Add details"}
          </Button>
          <Button onClick={onClose} className="flex-1">
            Done
          </Button>
        </div>
      }
    >
      {schedule && (
        <Segmented
          label="View"
          className="mb-3 flex"
          options={VIEWS}
          value={view}
          onChange={setView}
        />
      )}
      {schedule && run && view === "schedule" ? (
        <LoanScheduleTable run={run} today={isoDay(now)} />
      ) : schedule && view === "changes" ? (
        <LoanChanges loanId={loan.id} schedule={schedule} today={isoDay(now)} />
      ) : !asIs ? (
        <p className="py-4 text-center text-sm text-slate-600 dark:text-slate-300">
          {known
            ? `The EMI of ${money.fit(emi)} does not cover the interest, so this loan never ends. Check the rate and the EMI.`
            : "Add the interest rate and the EMI to see when this loan ends."}
        </p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-2.5">
            <Tile label="Loan-free">
              {asIs.months === 0
                ? "Now"
                : loanFreeMonth(loan, asIs.months, now)}
            </Tile>
            <Tile label="Interest to go">{money.fit(asIs.interest)}</Tile>
            {count && (
              <>
                <Tile label="Months left">{asIs.months}</Tile>
                <Tile
                  label={count.exact ? "Total months" : "Total months, about"}
                >
                  {count.total}
                </Tile>
              </>
            )}
          </dl>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {money.short(Math.abs(loan.balance))} left at {loan.interestRate}%,
            EMI {money.fit(emi)}
          </p>
          {next ? (
            <NextEmi row={next} className="mt-3 bg-slate-50 dark:bg-white/5" />
          ) : (
            asIs.months > 0 && (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Add the EMI day to count each EMI and see the schedule.
              </p>
            )
          )}
          {asIs.months > 1 && <PayMore loan={loan} now={now} />}
        </>
      )}
    </Modal>
  );
}

/** What a part payment or a higher EMI would save. */
function PayMore({ loan, now }: { loan: Account; now: number }) {
  const money = useMoney();
  const dispatch = useDispatch<AppDispatch>();
  const today = isoDay(now);
  const schedule: LoanSchedule | null = loan.loan ?? null;
  const emi = loan.emi ?? 0;
  const step = stepFor(emi);
  const most = Math.max(step, Math.ceil(emi / step) * step);
  const [way, setWay] = useState<"once" | "monthly">("once");
  const [monthly, setMonthly] = useState(
    Math.max(step, Math.round(emi / 10 / step) * step),
  );
  const [text, setText] = useState("");
  const [date, setDate] = useState(today);
  const [saving, setSaving] = useState(false);

  const amount = parseFloat(text) || 0;
  const left =
    schedule && date ? runLoan(schedule, date).left : Math.abs(loan.balance);
  const badDate = !date || (schedule !== null && date < schedule.from);
  const usable = amount > 0 && amount <= left && !badDate;
  const extra: Extra | null =
    way === "monthly"
      ? { monthly }
      : usable
        ? { once: { date, amount } }
        : null;
  const saved = extra && loanSavings(loan, now, extra);

  const add = async () => {
    setSaving(true);
    try {
      await dispatch(
        addLoanChange({
          id: loan.id,
          change: { kind: "payment", date, value: amount },
        }),
      ).unwrap();
      toast.success("Payment added");
      setText("");
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not add the payment"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mt-4">
      <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
        Pay more, save interest
      </h4>
      <Segmented
        label="How to pay more"
        className="mt-2 flex"
        options={[
          { value: "once", label: "One time" },
          { value: "monthly", label: "Every month" },
        ]}
        value={way}
        onChange={setWay}
      />
      {way === "monthly" ? (
        <label className="mt-3 block">
          <span className="flex items-baseline justify-between gap-3 text-[13px] text-slate-600 dark:text-slate-300">
            Extra each month
            <span className="text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
              {money.fit(monthly)}
            </span>
          </span>
          <input
            type="range"
            min={step}
            max={most}
            step={step}
            value={monthly}
            onChange={(e) => setMonthly(Number(e.target.value))}
            style={sliderStyle(
              most > step ? ((monthly - step) / (most - step)) * 100 : 100,
            )}
            className="slider mt-1"
          />
        </label>
      ) : (
        <div className="mt-3 flex flex-wrap gap-3">
          <label className="block min-w-[120px] flex-1 space-y-1">
            <span className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
              Amount (₹)
            </span>
            <AmountInput
              positive
              value={text}
              onChange={setText}
              placeholder="e.g. 50,000"
            />
          </label>
          {schedule && (
            <div className="min-w-[140px] flex-1">
              <DateInput
                label="Date"
                aria-label="Date"
                min={schedule.from}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
          )}
        </div>
      )}
      {saved ? (
        <ul className="mt-3 space-y-2" aria-live="polite">
          <Saving icon={PiggyBank} label="Interest saved">
            {money.fit(saved.interest)}
          </Saving>
          <Saving icon={CalendarMinus} label="Cuts">
            {saved.months > 0 ? monthsText(saved.months) : "Under a month"}
          </Saving>
          <Saving icon={CalendarCheck} label="Loan ends">
            {saved.end}
          </Saving>
        </ul>
      ) : (
        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
          {way === "once" && schedule && badDate
            ? `Choose ${formatDate(dayDate(schedule.from))} or later.`
            : amount > left
              ? `Only ${money.fit(left)} is left on that day.`
              : "Enter an amount to see what it saves."}
        </p>
      )}
      {way === "once" && schedule && usable && date <= today && (
        <Button
          variant="outline"
          onClick={add}
          isLoading={saving}
          className="mt-3 w-full"
        >
          I paid this, add it
        </Button>
      )}
      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
        The EMI stays the same. Fees are not included.
      </p>
    </section>
  );
}

function Tile({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-xl bg-slate-50 p-3 dark:bg-white/5">
      <dt className="text-xs text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className="mt-0.5 text-[15px] font-bold tracking-tight text-slate-900 dark:text-white">
        {children}
      </dd>
    </div>
  );
}

function Saving({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof PiggyBank;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <li
      className={cn(
        "flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2",
        TONES.green,
      )}
    >
      <Icon aria-hidden className="size-4.5 shrink-0" />
      <span className="min-w-0 flex-1 text-[13px]">{label}</span>
      <span className="text-sm font-bold whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
        {children}
      </span>
    </li>
  );
}
