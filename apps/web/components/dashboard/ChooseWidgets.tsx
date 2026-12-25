"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import toast from "react-hot-toast";
import { HOME_WIDGETS, homeLayout, type HomeWidget } from "@/lib/homeWidgets";
import { cn } from "@/lib/utils";
import { getErrorMessage } from "@/lib/validation";
import { useAuth } from "@/components/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

const LABELS = Object.fromEntries(
  HOME_WIDGETS.map((w) => [w.id, w.label]),
) as Record<HomeWidget, string>;

/** Show, hide and reorder the widgets on Home. Saved for all devices. */
export function ChooseWidgets({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const { user, updateProfile } = useAuth();
  const [draft, setDraft] = useState(() => homeLayout(undefined));
  const [wasOpen, setWasOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) setDraft(homeLayout(user?.preferences?.homeWidgets));
  }

  const move = (index: number, by: -1 | 1) => {
    const order = [...draft.order];
    const [id] = order.splice(index, 1);
    if (id) order.splice(index + by, 0, id);
    setDraft({ ...draft, order });
  };
  const toggle = (id: HomeWidget) =>
    setDraft({
      ...draft,
      hidden: draft.hidden.includes(id)
        ? draft.hidden.filter((h) => h !== id)
        : [...draft.hidden, id],
    });

  const save = async () => {
    setSaving(true);
    try {
      await updateProfile({
        preferences: { ...user?.preferences, homeWidgets: draft },
      });
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not save your widgets"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Choose widgets"
      maxWidth="max-w-sm"
      footer={
        <div className="flex gap-3">
          <Button
            variant="secondary"
            onClick={() => setDraft(homeLayout(undefined))}
            disabled={saving}
            className="flex-1"
          >
            Reset
          </Button>
          <Button onClick={save} isLoading={saving} className="flex-[2]">
            Save
          </Button>
        </div>
      }
    >
      <ul className="-my-2 divide-y divide-slate-100 dark:divide-white/5">
        {draft.order.map((id, index) => {
          const shown = !draft.hidden.includes(id);
          return (
            <li key={id} className="flex min-h-12 items-center gap-1">
              <button
                type="button"
                role="switch"
                aria-checked={shown}
                onClick={() => toggle(id)}
                className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
              >
                <span
                  aria-hidden
                  className={cn(
                    "flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors",
                    shown ? "bg-primary" : "bg-slate-300 dark:bg-slate-600",
                  )}
                >
                  <span
                    className={cn(
                      "size-5 rounded-full bg-white shadow transition-transform",
                      shown && "translate-x-4",
                    )}
                  />
                </span>
                <span
                  className={cn(
                    "truncate text-sm font-semibold",
                    shown
                      ? "text-slate-900 dark:text-white"
                      : "text-slate-500 dark:text-slate-400",
                  )}
                >
                  {LABELS[id]}
                </span>
              </button>
              {([-1, 1] as const).map((by) => {
                const Icon = by < 0 ? ArrowUp : ArrowDown;
                return (
                  <button
                    key={by}
                    type="button"
                    aria-label={`Move ${LABELS[id]} ${by < 0 ? "up" : "down"}`}
                    disabled={
                      by < 0 ? index === 0 : index === draft.order.length - 1
                    }
                    onClick={() => move(index, by)}
                    className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:cursor-default disabled:opacity-30 dark:text-slate-400 dark:hover:bg-white/10"
                  >
                    <Icon aria-hidden className="size-4" />
                  </button>
                );
              })}
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
