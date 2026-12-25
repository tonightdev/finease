"use client";

import { useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import toast from "react-hot-toast";
import { Sparkles } from "lucide-react";
import type { WealthSnapshot } from "@repo/types";
import type { AppDispatch } from "@/store";
import { deleteSnapshotAction } from "@/store/slices/accountsSlice";
import { openModal } from "@/store/slices/uiSlice";
import { useMoney } from "@/lib/useMoney";
import type { useWealth } from "@/lib/useWealth";
import { formatDate } from "@/lib/utils";
import { compare } from "@/lib/wealth";
import { Button } from "@/components/ui/Button";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { ListCard, ListGrid } from "@/components/ui/ListCard";
import { Modal } from "@/components/ui/Modal";
import { EditSnapshotModal } from "@/components/dashboard/EditSnapshotModal";
import { Change } from "@/components/wealth/Change";
import { ChangeList } from "@/components/wealth/ChangeList";
import { EmptyNote, Panel, PanelButton } from "@/components/wealth/Panel";

const PAGE = 6;
/** Saved by the server when no note was typed; older entries have the first. */
const DEFAULT_NOTES = ["Monthly Wealth Pulse", "Monthly update"];

/** Every saved pulse, newest first, with the accounts that moved in it. */
export function PulseHistory({
  wealth,
}: {
  wealth: ReturnType<typeof useWealth>;
}) {
  const { history, snapshots } = wealth;
  const money = useMoney();
  const dispatch = useDispatch<AppDispatch>();
  const [openId, setOpenId] = useState<string | null>(null);
  const [visible, setVisible] = useState(PAGE);
  const [toEdit, setToEdit] = useState<WealthSnapshot | null>(null);
  const [toDelete, setToDelete] = useState<WealthSnapshot | null>(null);

  const entries = useMemo(() => {
    const saved = new Map((snapshots ?? []).map((s) => [s.id, s]));
    return history
      .flatMap((point, index) => {
        const snapshot = point.id ? saved.get(point.id) : undefined;
        if (!snapshot) return [];
        const previous = history[index - 1];
        return [
          {
            snapshot,
            point,
            change: previous
              ? point.totals.netWorth - previous.totals.netWorth
              : null,
            changes: previous ? compare(previous, point) : [],
          },
        ];
      })
      .reverse();
  }, [history, snapshots]);

  const opened = entries.find((e) => e.snapshot.id === openId);

  if (entries.length === 0) {
    return (
      <Panel title="Your updates">
        <EmptyNote
          action={
            <Button
              size="sm"
              onClick={() => dispatch(openModal("isWealthPulseOpen"))}
              leftIcon={<Sparkles className="size-3.5" />}
            >
              Monthly update
            </Button>
          }
        >
          Save a monthly update to see what changed.
        </EmptyNote>
      </Panel>
    );
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
          Your updates
        </h2>
        <PanelButton onClick={() => dispatch(openModal("isRecapOpen"))}>
          Monthly recap
        </PanelButton>
      </div>
      <ListGrid>
        {entries.slice(0, visible).map(({ snapshot, point, change }) => (
          <ListCard
            key={snapshot.id}
            icon={Sparkles}
            tone={change !== null && change < 0 ? "rose" : "green"}
            title={formatDate(point.time)}
            subtitle={
              snapshot.note && !DEFAULT_NOTES.includes(snapshot.note)
                ? snapshot.note
                : undefined
            }
            value={money.fit(point.totals.netWorth)}
            note={
              change === null ? (
                "First update"
              ) : (
                <Change
                  value={Math.round(change)}
                  text={money.shortChange(change)}
                />
              )
            }
            onOpen={() => setOpenId(snapshot.id)}
            onEdit={() => setToEdit(snapshot)}
            onDelete={() => setToDelete(snapshot)}
          />
        ))}
      </ListGrid>
      {entries.length > visible && (
        <Button
          variant="secondary"
          className="w-full"
          onClick={() => setVisible(visible + PAGE)}
        >
          Show older
        </Button>
      )}

      <Modal
        isOpen={!!opened}
        onClose={() => setOpenId(null)}
        title={opened ? formatDate(opened.point.time) : ""}
        maxWidth="max-w-lg"
      >
        {opened && opened.changes.length > 0 ? (
          <ChangeList changes={opened.changes} />
        ) : (
          <EmptyNote>
            {opened?.change === null
              ? "Later updates are compared with this one."
              : "No balance changed."}
          </EmptyNote>
        )}
      </Modal>

      <ConfirmModal
        isOpen={!!toDelete}
        title="Delete update"
        message={`Delete the entry from ${toDelete ? formatDate(toDelete.createdAt || toDelete.date) : ""}? If it is your latest entry, accounts that have not changed since go back to their previous balance. This cannot be undone.`}
        confirmText="Delete"
        onConfirm={async () => {
          if (!toDelete) return;
          await dispatch(deleteSnapshotAction(toDelete.id)).unwrap();
          toast.success("Update deleted");
          setToDelete(null);
        }}
        onCancel={() => setToDelete(null)}
      />
      <EditSnapshotModal
        isOpen={!!toEdit}
        snapshot={toEdit}
        onClose={() => setToEdit(null)}
      />
    </section>
  );
}
