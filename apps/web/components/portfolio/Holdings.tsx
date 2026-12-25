import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { ListGrid } from "@/components/ui/ListCard";
import { EmptyNote } from "@/components/wealth/Panel";

interface HoldingsProps {
  /** Target of links such as /portfolio#loans. */
  id: string;
  title: string;
  count: number;
  empty: string;
  addLabel: string;
  onAdd: () => void;
  children: ReactNode;
}

export function Holdings({
  id,
  title,
  count,
  empty,
  addLabel,
  onAdd,
  children,
}: HoldingsProps) {
  return (
    <section
      id={id}
      className="scroll-mt-[calc(4.5rem+env(safe-area-inset-top))] space-y-2.5 pt-2"
    >
      <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
        {title}
        {count > 0 && (
          <span className="ml-2 text-sm font-medium text-slate-500 dark:text-slate-400">
            {count}
          </span>
        )}
      </h2>
      {count === 0 ? (
        <EmptyNote
          action={
            <Button size="sm" onClick={onAdd}>
              {addLabel}
            </Button>
          }
        >
          {empty}
        </EmptyNote>
      ) : (
        <ListGrid>{children}</ListGrid>
      )}
    </section>
  );
}
