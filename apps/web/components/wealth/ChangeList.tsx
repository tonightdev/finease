"use client";

import { useMoney } from "@/lib/useMoney";
import type { WealthChange } from "@/lib/wealth";
import { ListRow, RowList } from "@/components/ui/ListCard";
import { Change } from "@/components/wealth/Change";

/** Which accounts moved, and by how much. */
export function ChangeList({ changes }: { changes: WealthChange[] }) {
  const money = useMoney();
  return (
    <RowList>
      {changes.map((c) => (
        <ListRow
          key={c.id}
          title={c.name}
          subtitle={
            c.kind === "added"
              ? "New account"
              : c.kind === "removed"
                ? "Closed or deleted"
                : `${money.short(Math.abs(c.from))} → ${money.short(Math.abs(c.to))}${c.group === "debt" ? " owed" : ""}`
          }
          value={<Change value={c.delta} text={money.change(c.delta)} />}
        />
      ))}
    </RowList>
  );
}
