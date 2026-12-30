"use client";

import { CalendarDays, HandCoins, Repeat, ShieldAlert } from "lucide-react";
import { useMoney } from "@/lib/useMoney";
import { billTotal } from "@/lib/safeToInvest";
import type { UpcomingItem } from "@/lib/upcoming";
import { ListRow, RowList } from "@/components/ui/ListCard";
import { EmptyNote, Panel, PanelLink } from "@/components/wealth/Panel";

/** Bills and renewals ahead, and whether the cash at hand covers them. */
export function ComingUp({
  items,
  cash,
}: {
  items: UpcomingItem[];
  cash: number;
}) {
  const money = useMoney();
  const total = billTotal(items);
  const shown = items.slice(0, 4);
  const more = items.length - shown.length;

  return (
    <Panel
      title="Coming up"
      info="Renewals, yearly bills and money between people in the next 60 days, and each monthly bill once, compared with your cash and bank balance."
      action={<PanelLink href="/plans?tab=Expiries">Expiries</PanelLink>}
    >
      {items.length === 0 ? (
        <EmptyNote>Nothing due in the next 60 days.</EmptyNote>
      ) : (
        <>
          <RowList>
            {shown.map((item) => {
              const urgent =
                item.days < 0 || (item.days <= 3 && item.when !== "This month");
              const bill = item.href.includes("Yearly");
              const monthly = item.href.includes("Monthly");
              return (
                <ListRow
                  key={item.id}
                  href={item.href}
                  icon={
                    item.href.includes("Lent")
                      ? HandCoins
                      : monthly
                        ? Repeat
                        : bill
                          ? CalendarDays
                          : ShieldAlert
                  }
                  tone={
                    item.incoming
                      ? "green"
                      : urgent
                        ? "rose"
                        : monthly
                          ? "blue"
                          : bill
                            ? "violet"
                            : "amber"
                  }
                  title={item.title}
                  subtitle={
                    <span
                      className={
                        urgent
                          ? "font-semibold text-rose-600 dark:text-rose-400"
                          : ""
                      }
                    >
                      {item.when}
                    </span>
                  }
                  value={
                    item.incoming
                      ? money.change(item.amount)
                      : item.amount > 0
                        ? money.fit(item.amount)
                        : "No cost"
                  }
                />
              );
            })}
          </RowList>
          <div className="mt-2 flex items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-white/5 dark:text-slate-400">
            <span>
              Total{" "}
              <b className="text-slate-900 dark:text-white">
                {money.fit(total)}
              </b>
              {more > 0 && `, ${more} more`}
            </span>
            <span
              className={
                cash >= total
                  ? "font-semibold text-emerald-700 dark:text-emerald-400"
                  : "font-semibold text-rose-600 dark:text-rose-400"
              }
            >
              {cash >= total
                ? "Cash covers it"
                : `${money.short(total - cash)} short`}
            </span>
          </div>
        </>
      )}
    </Panel>
  );
}
