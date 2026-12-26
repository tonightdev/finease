"use client";

import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import type { Lending } from "@repo/types";
import { ArrowDownLeft, ArrowUpRight, CheckCircle2, Undo2 } from "lucide-react";
import toast from "react-hot-toast";
import type { AppDispatch, RootState } from "@/store";
import {
  createLending,
  deleteLending,
  fetchLendings,
  updateLending,
} from "@/store/slices/lendingsSlice";
import { daysUntil, inDays } from "@/lib/upcoming";
import { useMoney } from "@/lib/useMoney";
import { cn, formatDate } from "@/lib/utils";
import { getErrorMessage } from "@/lib/validation";
import { Badge, TONES } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { ListCard, ListGrid, ListSkeleton } from "@/components/ui/ListCard";
import { EmptyNote } from "@/components/wealth/Panel";
import { PlanningStatusFilter } from "@/components/planning/PlanningStatusFilter";
import { LendingModal } from "@/components/lendings/LendingModal";
import { PaybackModal } from "@/components/lendings/PaybackModal";

const leftOf = (l: Lending) => Math.max(0, l.amount - l.returned);

/** Money between the user and other people. */
export function LendingTab({
  adding,
  onAdd,
  onAdded,
}: {
  /** The page header has the "add" button. */
  adding: boolean;
  onAdd: () => void;
  onAdded: () => void;
}) {
  const dispatch = useDispatch<AppDispatch>();
  const money = useMoney();
  const { items, loading, error, lastFetched } = useSelector(
    (state: RootState) => state.lendings,
  );
  const [now] = useState(() => Date.now());
  const [filter, setFilter] = useState<"open" | "settled">("open");
  const [editing, setEditing] = useState<Lending | null>(null);
  const [paying, setPaying] = useState<Lending | null>(null);
  const [toDelete, setToDelete] = useState<Lending | null>(null);

  const open = items.filter((l) => leftOf(l) > 0);
  const total = (direction: Lending["direction"]) =>
    open
      .filter((l) => l.direction === direction)
      .reduce((sum, l) => sum + leftOf(l), 0);
  const due = (l: Lending) =>
    l.dueDate ? daysUntil(l.dueDate, now) : Infinity;
  const shown = items
    .filter((l) => leftOf(l) > 0 === (filter === "open"))
    .sort(
      (a, b) =>
        // Same or no due date: the newest first.
        (due(a) === due(b) ? 0 : due(a) - due(b)) ||
        b.date.localeCompare(a.date),
    );

  const reopen = async (l: Lending) => {
    try {
      await dispatch(
        updateLending({ id: l.id, data: { returned: 0 } }),
      ).unwrap();
      toast.success("Open again");
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not save it"));
    }
  };

  let list;
  if (!lastFetched && error && !loading) {
    list = (
      <EmptyNote
        action={
          <Button size="sm" onClick={() => dispatch(fetchLendings())}>
            Try again
          </Button>
        }
      >
        This could not be loaded. Check your connection and try again.
      </EmptyNote>
    );
  } else if (!lastFetched && items.length === 0) {
    list = <ListSkeleton />;
  } else if (shown.length === 0) {
    list = (
      <EmptyNote
        action={
          filter === "open" ? (
            <Button size="sm" onClick={onAdd}>
              Add entry
            </Button>
          ) : undefined
        }
      >
        {filter === "open"
          ? "Note money you lent or borrowed, and get a reminder."
          : "Entries that are paid back are listed here."}
      </EmptyNote>
    );
  } else {
    list = (
      <ListGrid>
        {shown.map((l) => {
          const left = leftOf(l);
          const lent = l.direction === "lent";
          const days = due(l);
          return (
            <ListCard
              key={l.id}
              icon={lent ? ArrowUpRight : ArrowDownLeft}
              tone={lent ? "blue" : "amber"}
              title={l.person}
              subtitle={`${lent ? "You lent" : "You borrowed"} · ${formatDate(l.date)}`}
              value={money.fit(left > 0 ? left : l.amount)}
              note={
                left > 0 && l.returned > 0
                  ? `of ${money.short(l.amount)}`
                  : undefined
              }
              badge={
                left === 0 ? (
                  <Badge tone="green" icon={CheckCircle2}>
                    Paid back
                  </Badge>
                ) : l.dueDate ? (
                  <Badge
                    tone={days < 0 ? "rose" : days <= 7 ? "amber" : "slate"}
                  >
                    {days > 30 ? formatDate(l.dueDate) : inDays(days)}
                  </Badge>
                ) : undefined
              }
              footer={l.note ? [l.note] : undefined}
              actions={
                left > 0
                  ? [
                      {
                        label: "Paid back",
                        icon: CheckCircle2,
                        quick: true,
                        onClick: () => setPaying(l),
                      },
                    ]
                  : [
                      {
                        label: "Open again",
                        icon: Undo2,
                        onClick: () => void reopen(l),
                      },
                    ]
              }
              onEdit={() => setEditing(l)}
              onDelete={() => setToDelete(l)}
            />
          );
        })}
      </ListGrid>
    );
  }

  return (
    <div data-no-swipe className="space-y-3">
      <dl className="grid grid-cols-2 gap-2.5">
        {[
          { label: "To get back", value: total("lent"), tone: TONES.blue },
          { label: "To pay back", value: total("borrowed"), tone: TONES.amber },
        ].map((t) => (
          <div key={t.label} className={cn("min-w-0 rounded-2xl p-3", t.tone)}>
            <dt className="text-xs font-semibold">{t.label}</dt>
            <dd className="mt-0.5 text-lg font-bold tracking-tight whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
              {money.fit(t.value)}
            </dd>
          </div>
        ))}
      </dl>
      <PlanningStatusFilter
        activeStatus={filter}
        onChange={(value) => setFilter(value as typeof filter)}
        options={[
          { value: "open", label: "Open" },
          { value: "settled", label: "Paid back" },
        ]}
      />
      {list}
      <p className="text-center text-xs text-slate-500 dark:text-slate-400">
        Not counted in your net worth
      </p>

      {(adding || editing) && (
        <LendingModal
          lending={editing}
          onClose={() => {
            setEditing(null);
            onAdded();
          }}
          onSave={async (data) => {
            if (editing) {
              await dispatch(updateLending({ id: editing.id, data })).unwrap();
              toast.success("Entry saved");
            } else {
              await dispatch(createLending(data)).unwrap();
              toast.success("Entry added");
              setFilter("open");
            }
          }}
        />
      )}
      {paying && (
        <PaybackModal
          lending={paying}
          left={leftOf(paying)}
          onClose={() => setPaying(null)}
          onSave={async (amount) => {
            await dispatch(
              updateLending({
                id: paying.id,
                data: { returned: paying.returned + amount },
              }),
            ).unwrap();
            toast.success(
              amount >= leftOf(paying) ? "All paid back" : "Payment saved",
            );
          }}
        />
      )}
      <ConfirmModal
        isOpen={!!toDelete}
        title="Delete entry"
        message={`Delete the entry for ${toDelete?.person}? This cannot be undone.`}
        confirmText="Delete"
        onConfirm={async () => {
          if (!toDelete) return;
          try {
            await dispatch(deleteLending(toDelete.id)).unwrap();
            toast.success("Entry deleted");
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
