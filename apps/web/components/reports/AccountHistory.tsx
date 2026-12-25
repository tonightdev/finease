"use client";

import { useState } from "react";
import type { Account } from "@repo/types";
import { useMoney } from "@/lib/useMoney";
import { formatDate } from "@/lib/utils";
import type { WealthPoint } from "@/lib/wealth";
import { NativeSelect } from "@/components/ui/NativeSelect";
import { BalanceChart } from "@/components/wealth/charts";
import { EmptyNote, Panel } from "@/components/wealth/Panel";

/** The balance of one account over time. */
export function AccountHistory({
  accounts,
  history,
  live,
}: {
  accounts: Account[];
  history: WealthPoint[];
  live: WealthPoint;
}) {
  const money = useMoney();
  const [chosen, setChosen] = useState("");
  // Investments first: their balance moves on its own the most.
  const sorted = [...accounts].sort(
    (a, b) =>
      Number(b.type === "investment") - Number(a.type === "investment") ||
      Math.abs(b.balance) - Math.abs(a.balance),
  );
  // The chosen account can be deleted or excluded while this is open.
  const account = sorted.find((a) => a.id === chosen) ?? sorted[0];
  if (!account) return null;

  const rows = [...history, live].flatMap((p) => {
    const item = p.items.find((i) => i.id === account.id);
    return item ? [{ time: p.time, value: Math.abs(item.value) }] : [];
  });
  const first = rows[0];
  const last = rows[rows.length - 1];
  const owed = account.type === "debt" || account.type === "card";

  return (
    <Panel
      title="One account over time"
      subtitle={
        rows.length >= 2 && first && last
          ? `${money.short(first.value)} → ${money.short(last.value)}${owed ? " owed" : ""}`
          : undefined
      }
      wideAction={
        <NativeSelect
          aria-label="Account"
          value={account.id}
          onChange={(e) => setChosen(e.target.value)}
          className="sm:w-52"
        >
          {sorted.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </NativeSelect>
      }
    >
      {rows.length < 2 || !first || !last ? (
        <EmptyNote>Its line starts with your next monthly update.</EmptyNote>
      ) : (
        <BalanceChart
          rows={rows}
          series={[
            {
              key: "value",
              name: owed ? "Owed" : "Balance",
              color: "var(--chart-1)",
            },
          ]}
          label={`${account.name} from ${formatDate(first.time)} to today`}
        />
      )}
    </Panel>
  );
}
