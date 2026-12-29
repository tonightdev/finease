"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { TONES } from "@/components/ui/Badge";
import { EmptyNote } from "@/components/wealth/Panel";
import { CARD_STYLE } from "@/lib/cardColors";
import { percent, useMoney } from "@/lib/useMoney";
import { cn } from "@/lib/utils";
import type { WealthGroup, WealthItem, WealthPoint } from "@/lib/wealth";
import { GROUPS } from "@/components/dashboard/groups";

interface BreakdownModalProps {
  /** Which part to show; "all" is the whole net worth, null is closed. */
  open: WealthGroup | "all" | null;
  live: WealthPoint;
  /** How much net worth moved this month. */
  change: number;
  excludedCount: number;
  onClose: () => void;
}

const OWNED: WealthGroup[] = ["cash", "investments", "property"];

/** The accounts behind a total. */
export function BreakdownModal({
  open,
  live,
  change,
  excludedCount,
  onClose,
}: BreakdownModalProps) {
  const [shown, setShown] = useState<WealthGroup | null>(null);
  const itemsOf = (group: WealthGroup) =>
    live.items
      .filter((i) => i.group === group && i.value !== 0)
      .sort((a, b) => Math.abs(b.value) - Math.abs(a.value));

  return (
    <Modal
      isOpen={open !== null}
      onClose={() => {
        setShown(null);
        onClose();
      }}
      title={open && open !== "all" ? GROUPS[open].label : "Net worth"}
      maxWidth="max-w-lg"
    >
      {open === "all" ? (
        <>
          <Summary live={live} change={change} />
          <ul className="mt-3 space-y-2">
            {[...OWNED, "debt" as const]
              .filter((group) => live.totals[group] > 0)
              .map((group) => (
                <GroupRow
                  key={group}
                  group={group}
                  total={live.totals[group]}
                  assets={live.totals.assets}
                  items={itemsOf(group)}
                  open={shown === group}
                  onToggle={() => setShown(shown === group ? null : group)}
                />
              ))}
          </ul>
        </>
      ) : open && itemsOf(open).length > 0 ? (
        <>
          <GroupTotal group={open} total={live.totals[open]} />
          <Items group={open} total={live.totals[open]} items={itemsOf(open)} />
        </>
      ) : (
        <EmptyNote>No account with a balance here yet.</EmptyNote>
      )}
      {excludedCount > 0 && (
        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
          {excludedCount} {excludedCount === 1 ? "account is" : "accounts are"}{" "}
          left out of totals. You can change this when editing an account.
        </p>
      )}
    </Modal>
  );
}

/** What you own, less what you owe, is what is yours. */
function Summary({ live, change }: { live: WealthPoint; change: number }) {
  const money = useMoney();
  const { netWorth, assets, debt } = live.totals;
  const month = Math.round(change);
  return (
    <div style={CARD_STYLE} className="rounded-2xl p-4 text-white">
      <p className="text-xs text-white/85">What is really yours</p>
      <p className="text-[26px] leading-tight font-bold tracking-tight whitespace-nowrap tabular-nums">
        {money.full(netWorth)}
      </p>
      <p className="mt-0.5 text-xs text-white/85">
        {month === 0
          ? "No change this month"
          : `${money.shortChange(month)} this month`}
      </p>
      {assets > 0 && (
        <div aria-hidden className="mt-3 flex h-2.5 gap-0.5">
          {OWNED.filter((group) => live.totals[group] > 0).map((group) => (
            <span
              key={group}
              className="min-w-1 first:rounded-l-full last:rounded-r-full"
              style={{
                width: `${(live.totals[group] / assets) * 100}%`,
                // The usual blue would disappear on the blue card.
                backgroundColor:
                  group === "investments" ? "#8ab8ff" : GROUPS[group].color,
              }}
            />
          ))}
        </div>
      )}
      <dl className="mt-3 flex items-end gap-3 text-xs">
        <div>
          <dt className="text-white/85">You own</dt>
          <dd className="text-base font-bold">{money.short(assets)}</dd>
        </div>
        <span aria-hidden className="pb-0.5 text-base text-white/70">
          −
        </span>
        <div>
          <dt className="text-white/85">You owe</dt>
          <dd className="text-base font-bold">{money.short(debt)}</dd>
        </div>
        <span aria-hidden className="pb-0.5 text-base text-white/70">
          =
        </span>
        <div>
          <dt className="text-white/85">Yours</dt>
          <dd className="text-base font-bold">{money.short(netWorth)}</dd>
        </div>
      </dl>
    </div>
  );
}

function GroupRow({
  group,
  total,
  assets,
  items,
  open,
  onToggle,
}: {
  group: WealthGroup;
  total: number;
  assets: number;
  items: WealthItem[];
  open: boolean;
  onToggle: () => void;
}) {
  const money = useMoney();
  const { label, icon: Icon, tone } = GROUPS[group];
  const share = `${percent(total, assets)} of assets`;
  return (
    <li className="rounded-xl border border-slate-200/70 dark:border-white/10">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        disabled={items.length === 0}
        className="flex min-h-14 w-full cursor-pointer items-center gap-2.5 px-3 py-2 text-left disabled:cursor-default"
      >
        <span
          aria-hidden
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-lg max-[359px]:hidden",
            TONES[tone],
          )}
        >
          <Icon className="size-4.5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-slate-900 dark:text-white">
            {label}
          </span>
          <span className="block text-xs text-slate-500 dark:text-slate-400">
            {share}
          </span>
        </span>
        <span className="text-sm font-bold whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
          {group === "debt" ? `− ${money.fit(total)}` : money.fit(total)}
        </span>
        {items.length > 0 && (
          <ChevronDown
            aria-hidden
            className={cn(
              "size-4 shrink-0 text-slate-400 transition-transform",
              open && "rotate-180",
            )}
          />
        )}
      </button>
      {open && (
        <div className="border-t border-slate-100 px-3 dark:border-white/5">
          <Items group={group} total={total} items={items} />
        </div>
      )}
    </li>
  );
}

function GroupTotal({ group, total }: { group: WealthGroup; total: number }) {
  const money = useMoney();
  return (
    <p
      className={cn(
        "mb-1 rounded-xl px-3 py-2.5 text-xs font-medium",
        TONES[GROUPS[group].tone],
      )}
    >
      Total
      <span className="block text-xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
        {money.full(total)}
      </span>
    </p>
  );
}

/** Each account with its share of the group. */
function Items({
  group,
  total,
  items,
}: {
  group: WealthGroup;
  total: number;
  items: WealthItem[];
}) {
  const money = useMoney();
  return (
    <ul>
      {items.map((item) => {
        const value = Math.abs(item.value);
        return (
          <li key={item.id} className="py-2">
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 text-[13px] [overflow-wrap:anywhere] text-slate-700 dark:text-slate-200">
                {item.name}
              </span>
              <span className="shrink-0 text-[13px] font-bold whitespace-nowrap tabular-nums text-slate-900 dark:text-white">
                {money.fit(value)}
                <span className="ml-1.5 inline-block min-w-8 text-right text-xs font-medium text-slate-500 dark:text-slate-400">
                  {percent(value, total)}
                </span>
              </span>
            </div>
            <div
              aria-hidden
              className="mt-1 h-1 rounded-full bg-[var(--chart-grid)]"
            >
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.max(1, (value / total) * 100)}%`,
                  backgroundColor: GROUPS[group].color,
                }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
