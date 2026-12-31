"use client";

import { useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import type { Account, StrategyEntry } from "@repo/types";
import {
  CalendarPlus,
  CalendarX,
  ChevronDown,
  Landmark,
  Link2Off,
  ReceiptText,
} from "lucide-react";
import toast from "react-hot-toast";
import type { AppDispatch, RootState } from "@/store";
import {
  addStrategyEntry,
  fetchStrategy,
  removeStrategyEntry,
  updateStrategyEntry,
} from "@/store/slices/strategiesSlice";
import {
  accountNeeds,
  byBank,
  canBeBill,
  type MonthlyBill,
  monthKey,
  monthlyBills,
  monthProgress,
  nextMonth,
  ordinal,
  unlinkedLoans,
} from "@/lib/monthlyBills";
import { iconFor } from "@/lib/icons";
import { daysUntil, inDays } from "@/lib/upcoming";
import { useMoney } from "@/lib/useMoney";
import { cn } from "@/lib/utils";
import { getErrorMessage } from "@/lib/validation";
import type { CardAction } from "@/components/ui/ActionMenu";
import { Badge, type Tone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { ListCard, ListGrid, ListSkeleton } from "@/components/ui/ListCard";
import { EmptyNote, Panel } from "@/components/wealth/Panel";
import { Segmented } from "@/components/wealth/Segmented";
import { BillList } from "@/components/planning/BillList";
import { MonthlyBillModal } from "@/components/planning/MonthlyBillModal";

const monthName = (time: number) =>
  new Date(time).toLocaleDateString("en-IN", { month: "short" });

const newId = () =>
  `bill-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/** The outflows of the plan that are due on a day of the month. */
export function MonthlyTab({
  adding,
  onAdded,
}: {
  /** The page header has the "add" button. */
  adding: boolean;
  onAdded: () => void;
}) {
  const dispatch = useDispatch<AppDispatch>();
  const money = useMoney();
  const { current, loading, error, lastFetched } = useSelector(
    (state: RootState) => state.strategies,
  );
  const { items: accounts, lastFetched: accountsLoaded } = useSelector(
    (state: RootState) => state.accounts,
  );
  const categories = useSelector((state: RootState) => state.categories.items);
  const [now] = useState(() => Date.now());
  /** Marks that are being saved, shown before the answer arrives. */
  const [marks, setMarks] = useState<Record<string, string | null>>({});
  const [editing, setEditing] = useState<StrategyEntry | null>(null);
  const [linking, setLinking] = useState<Account | null>(null);
  const [toDelete, setToDelete] = useState<StrategyEntry | null>(null);
  /** Null until chosen. */
  const [showUndated, setShowUndated] = useState<boolean | null>(null);
  const [month, setMonth] = useState<"this" | "next">("this");
  const ahead = month === "next";
  const untilNext = daysUntil(new Date(nextMonth(now)).toISOString(), now);

  const entries = useMemo(
    () =>
      (current?.entries ?? []).map((e) =>
        e.id in marks ? { ...e, paidFor: marks[e.id] } : e,
      ),
    [current, marks],
  );
  const bills = useMemo(
    () =>
      monthlyBills(
        entries,
        accountsLoaded ? accounts : null,
        ahead ? nextMonth(now) : now,
      ).filter((b) => !ahead || !b.finished),
    [entries, accounts, accountsLoaded, now, ahead],
  );
  const banks = useMemo(() => byBank(bills), [bills]);
  const progress = monthProgress(bills);
  // Next month's salary is not known, so only this month is compared.
  const needs = useMemo(
    () => (ahead ? [] : accountNeeds(bills, accounts)),
    [ahead, bills, accounts],
  );
  const share = (progress.paid / (progress.total || 1)) * 100;
  const loans = lastFetched ? unlinkedLoans(entries, accounts) : [];
  const undated = entries.filter((e) => canBeBill(e) && !e.dueDay);
  // Folded away once there are bills; before that it shows where to start.
  const unfolded = showUndated ?? bills.length === 0;

  const save = async (data: Partial<StrategyEntry>, id?: string) => {
    if (id) {
      await dispatch(updateStrategyEntry({ id, data })).unwrap();
      toast.success(data.loanId ? "Loan linked" : "Bill saved");
    } else {
      await dispatch(
        addStrategyEntry({ ...data, id: newId() } as StrategyEntry),
      ).unwrap();
      toast.success("Bill added");
    }
  };

  const change = async (
    entry: StrategyEntry,
    data: Partial<StrategyEntry>,
    done: string,
  ) => {
    try {
      await dispatch(updateStrategyEntry({ id: entry.id, data })).unwrap();
      toast.success(done);
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not save it"));
    }
  };

  const togglePaid = async ({ entry, paid }: MonthlyBill) => {
    const paidFor = paid ? null : monthKey(now);
    setMarks((all) => ({ ...all, [entry.id]: paidFor }));
    try {
      await dispatch(
        updateStrategyEntry({ id: entry.id, data: { paidFor } }),
      ).unwrap();
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not save it"));
    } finally {
      setMarks((all) => {
        const rest = { ...all };
        delete rest[entry.id];
        return rest;
      });
    }
  };

  const look = (entry: StrategyEntry) =>
    iconFor(
      categories.find((c) => c.id === entry.categoryId)?.icon,
      [entry.description, entry.categoryName],
      ReceiptText,
    );

  /** What the pill says: only what is late or close gets a colour. */
  const status = (bill: MonthlyBill): { label: string; tone: Tone } => {
    if (bill.finished) return { label: "Loan finished", tone: "slate" };
    // The bills of next month are counted from its first day.
    const days = bill.days + (ahead ? untilNext : 0);
    return {
      label: inDays(days),
      tone: days < 0 ? "rose" : days <= 3 ? "amber" : "slate",
    };
  };

  const actions = (bill: MonthlyBill): CardAction[] => {
    const { entry } = bill;
    if (ahead) return [];
    if (entry.loanId) {
      return [
        {
          label: "Unlink loan",
          icon: Link2Off,
          onClick: () => void change(entry, { loanId: null }, "Unlinked"),
        },
      ];
    }
    return [
      {
        label: "Remove due day",
        icon: CalendarX,
        onClick: () =>
          void change(
            entry,
            { dueDay: null, paidFor: null },
            "Kept in your plan only",
          ),
      },
    ];
  };

  const card = (bill: MonthlyBill) => {
    const { entry } = bill;
    const { label, tone } = status(bill);
    // The ticked box says it already.
    const isPaid = !ahead && !bill.finished && bill.paid;
    return (
      <ListCard
        key={entry.id}
        icon={bill.loan ? Landmark : look(entry)}
        tone={
          entry.parentType === "wants"
            ? "pink"
            : entry.parentType === "savings"
              ? "violet"
              : "amber"
        }
        title={entry.description}
        subtitle={`Due ${ordinal(bill.day)}`}
        value={money.fit(bill.amount)}
        note={
          isPaid ? undefined : (
            <Badge tone={tone} className="py-0">
              {label}
            </Badge>
          )
        }
        check={
          ahead || bill.finished || (entry.loanId && !bill.paid)
            ? undefined
            : {
                // The EMI of a loan leaves the account on its own.
                label: entry.loanId ? "Paid automatically" : "Paid",
                checked: bill.paid,
                busy: entry.id in marks,
                onChange: entry.loanId
                  ? undefined
                  : () => void togglePaid(bill),
              }
        }
        actions={actions(bill)}
        onEdit={bill.finished ? undefined : () => setEditing(entry)}
        onDelete={() => setToDelete(entry)}
      />
    );
  };

  if (!lastFetched && entries.length === 0) {
    return error && !loading ? (
      <EmptyNote
        action={
          <Button size="sm" onClick={() => dispatch(fetchStrategy())}>
            Try again
          </Button>
        }
      >
        This could not be loaded. Check your connection and try again.
      </EmptyNote>
    ) : (
      <ListSkeleton />
    );
  }

  return (
    <div data-no-swipe className="space-y-3">
      {progress.count > 0 && (
        <Panel
          title={
            ahead
              ? `${money.fit(progress.total)} due in ${monthName(nextMonth(now))}`
              : progress.left > 0
                ? `${money.fit(progress.left)} left to pay`
                : "All paid this month"
          }
          subtitle={
            ahead
              ? `${progress.count} ${progress.count === 1 ? "bill" : "bills"}`
              : `${money.fit(progress.paid)} of ${money.fit(progress.total)} paid`
          }
          info="Bills with a due day, for this calendar month. EMIs of linked loans count as paid after their day. “Add” says how much a bank is short for its open bills and those of the next 7 days, with your minimum balance kept aside. Marking a bill as paid does not change your balances."
          action={
            <Segmented
              compact
              label="Month"
              options={[
                { value: "this", label: monthName(now) },
                { value: "next", label: monthName(nextMonth(now)) },
              ]}
              value={month}
              onChange={setMonth}
            />
          }
          className="p-3.5 sm:p-4"
        >
          {!ahead && (
            <div
              role="progressbar"
              aria-label="Paid this month"
              aria-valuenow={Math.round(share)}
              aria-valuemin={0}
              aria-valuemax={100}
              className="-mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--chart-grid)]"
            >
              <div
                className="h-full rounded-full bg-emerald-500 transition-[width]"
                style={{ width: `${share}%` }}
              />
            </div>
          )}
          {/* On phones the bars of the banks have no room for this. */}
          {needs
            .filter((need) => need.short > 0)
            .map((need) => (
              <p
                key={need.id}
                className="mt-2 flex gap-1 text-xs font-medium whitespace-nowrap text-rose-600 sm:hidden dark:text-rose-400"
              >
                <span className="shrink-0">Add {money.fit(need.short)} to</span>
                <span className="truncate">{need.name}</span>
                <span className="shrink-0">by {ordinal(need.day ?? 1)}</span>
              </p>
            ))}
        </Panel>
      )}

      {loans.length > 0 && (
        <ListGrid>
          {loans.map((loan) => (
            <ListCard
              key={loan.id}
              icon={Landmark}
              tone="violet"
              title={`Add the EMI of ${loan.name}`}
              subtitle={`Due on the ${ordinal(loan.emiDay ?? 1)}`}
              value={money.fit(loan.emi ?? 0)}
              onOpen={() => setLinking(loan)}
              actions={[
                {
                  label: "Add EMI",
                  icon: CalendarPlus,
                  quick: true,
                  onClick: () => setLinking(loan),
                },
              ]}
            />
          ))}
        </ListGrid>
      )}

      {bills.length === 0 ? (
        <EmptyNote>
          Add rent, SIPs or subscriptions with their due day.
        </EmptyNote>
      ) : (
        <div className="space-y-4">
          {banks.map((bank) => {
            const short = needs.find((n) => n.id === bank.id && n.short > 0);
            const open = !ahead && bank.left > 0;
            const account = accounts.find((a) => a.id === bank.id);
            return (
              <BillList
                key={bank.id}
                name={account?.name ?? bank.name}
                count={bank.bills.length}
                figure={`${money.fit(bank.total)} going out`}
                columns={[
                  ...(account
                    ? [{ label: "Bal", value: money.short(account.balance) }]
                    : []),
                  {
                    label: "Out",
                    value: money.short(bank.total),
                    className: "text-primary dark:text-blue-400",
                  },
                  ...(ahead
                    ? []
                    : [
                        {
                          label: "Unpaid",
                          value: money.short(bank.left),
                          className: !open
                            ? "text-emerald-700 dark:text-emerald-400"
                            : short
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-amber-700 dark:text-amber-400",
                        },
                      ]),
                ]}
                aside={
                  <div className="flex items-center gap-1.5">
                    {account && (
                      <span className="pr-1">
                        Balance {money.fit(account.balance)}
                      </span>
                    )}
                    {open && (
                      <Badge tone={short ? "rose" : "amber"}>
                        {money.fit(bank.left)} not paid
                      </Badge>
                    )}
                    {!ahead && !open && bank.total > 0 && (
                      <Badge tone="green">All paid</Badge>
                    )}
                    {short && (
                      <Badge tone="rose">
                        Add {money.fit(short.short)} by{" "}
                        {ordinal(short.day ?? 1)}
                      </Badge>
                    )}
                  </div>
                }
              >
                {bank.bills.map(card)}
              </BillList>
            );
          })}
        </div>
      )}

      {undated.length > 0 && (
        <section className="space-y-1">
          <button
            type="button"
            onClick={() => setShowUndated(!unfolded)}
            aria-expanded={unfolded}
            className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-1 text-sm font-semibold text-slate-600 dark:text-slate-300"
          >
            {undated.length} in your plan without a due day
            <ChevronDown
              aria-hidden
              className={cn(
                "size-4 shrink-0 transition-transform",
                unfolded && "rotate-180",
              )}
            />
          </button>
          {unfolded && (
            <ListGrid>
              {undated.map((entry) => (
                <ListCard
                  key={entry.id}
                  icon={look(entry)}
                  tone="slate"
                  title={entry.description}
                  subtitle={entry.accountName}
                  value={money.fit(parseFloat(entry.amount) || 0)}
                  onOpen={() => setEditing(entry)}
                  actions={[
                    {
                      label: "Set due day",
                      icon: CalendarPlus,
                      quick: true,
                      onClick: () => setEditing(entry),
                    },
                  ]}
                />
              ))}
            </ListGrid>
          )}
        </section>
      )}

      {(adding || editing || linking) && (
        <MonthlyBillModal
          key={editing?.id ?? linking?.id ?? "new"}
          entry={editing}
          loan={
            linking ??
            (editing?.loanId
              ? accounts.find((a) => a.id === editing.loanId)
              : undefined)
          }
          now={now}
          ahead={ahead}
          onClose={() => {
            setEditing(null);
            setLinking(null);
            onAdded();
          }}
          onSave={save}
        />
      )}
      <ConfirmModal
        isOpen={!!toDelete}
        title="Delete bill"
        message={`Delete ${toDelete?.description}? It is also removed from your plan in Strategies.`}
        confirmText="Delete"
        onConfirm={async () => {
          if (!toDelete) return;
          try {
            await dispatch(removeStrategyEntry(toDelete.id)).unwrap();
            toast.success("Bill deleted");
            setToDelete(null);
          } catch (err) {
            toast.error(getErrorMessage(err, "Could not delete it"));
          }
        }}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
