"use client";

import { Modal } from "@/components/ui/Modal";
import { ListRow, RowList } from "@/components/ui/ListCard";
import { EmptyNote } from "@/components/wealth/Panel";
import { percent, useMoney } from "@/lib/useMoney";
import type { WealthGroup, WealthPoint } from "@/lib/wealth";
import { GROUPS } from "@/components/dashboard/groups";

interface BreakdownModalProps {
  /** Which part to show; "all" is the whole net worth, null is closed. */
  open: WealthGroup | "all" | null;
  live: WealthPoint;
  excludedCount: number;
  onClose: () => void;
}

/** The accounts behind a total. */
export function BreakdownModal({
  open,
  live,
  excludedCount,
  onClose,
}: BreakdownModalProps) {
  const money = useMoney();
  const groups: WealthGroup[] =
    open === "all"
      ? ["cash", "investments", "property", "debt"]
      : open
        ? [open]
        : [];
  const sections = groups
    .map((group) => ({
      group,
      total: live.totals[group],
      items: live.items
        .filter((i) => i.group === group && i.value !== 0)
        .sort((a, b) => Math.abs(b.value) - Math.abs(a.value)),
    }))
    .filter((s) => s.items.length > 0);

  return (
    <Modal
      isOpen={open !== null}
      onClose={onClose}
      title={open && open !== "all" ? GROUPS[open].label : "Net worth"}
      maxWidth="max-w-lg"
    >
      <div className="space-y-5">
        {open === "all" && (
          <p className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {money.full(live.totals.netWorth)}
          </p>
        )}
        {sections.length === 0 && (
          <EmptyNote>No account with a balance here yet.</EmptyNote>
        )}
        {sections.map(({ group, total, items }) => (
          <div key={group}>
            <div className="flex items-baseline justify-between gap-3 border-b border-slate-200 pb-2 text-sm font-bold text-slate-900 dark:border-white/10 dark:text-white">
              <span>{open === "all" ? GROUPS[group].label : "Total"}</span>
              <span className="tabular-nums">
                {money.full(
                  group === "debt" && open === "all" ? -total : total,
                )}
              </span>
            </div>
            <RowList>
              {items.map((item) => (
                <ListRow
                  key={item.id}
                  title={item.name}
                  value={money.full(Math.abs(item.value))}
                  note={percent(Math.abs(item.value), total)}
                />
              ))}
            </RowList>
          </div>
        ))}
        {excludedCount > 0 && (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {excludedCount} excluded{" "}
            {excludedCount === 1 ? "account is" : "accounts are"} not counted.
            You can change this when editing the account.
          </p>
        )}
      </div>
    </Modal>
  );
}
