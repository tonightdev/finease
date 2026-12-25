import type { AdminStats } from "@repo/types";
import { ListRow, RowList } from "@/components/ui/ListCard";
import { EmptyNote } from "@/components/wealth/Panel";

/** Who did what, newest first. */
export function ActivityList({
  items,
}: {
  items: AdminStats["recentActivities"];
}) {
  if (items.length === 0) return <EmptyNote>No activity yet.</EmptyNote>;
  return (
    <RowList>
      {items.map((item) => (
        <ListRow
          key={item.id}
          title={item.userName}
          subtitle={item.description || `${item.action} ${item.entityType}`}
          note={item.time}
        />
      ))}
    </RowList>
  );
}
