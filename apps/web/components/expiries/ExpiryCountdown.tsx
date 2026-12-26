"use client";

import { useEffect, useState, useMemo } from "react";
import { ShieldAlert, FileText, Activity, RefreshCw } from "lucide-react";
import { Expiry } from "@repo/types";
import {
  deleteExpiryAction,
  createExpiryAction,
  fetchArchivedExpiries,
} from "@/store/slices/expiriesSlice";
import { PlanningStatusFilter } from "@/components/planning/PlanningStatusFilter";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/store";
import toast from "react-hot-toast";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { ListCard, ListGrid } from "@/components/ui/ListCard";
import { DateInput } from "@/components/ui/DateInput";
import { daysUntil, inDays } from "@/lib/upcoming";
import { useMoney } from "@/lib/useMoney";
import { formatDate } from "@/lib/utils";

interface ExpiryCountdownProps {
  expiries: Expiry[];
  onEdit?: (expiry: Expiry) => void;
}

export function ExpiryCountdown({ expiries, onEdit }: ExpiryCountdownProps) {
  const [expiryToDelete, setExpiryToDelete] = useState<Expiry | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isRenewModalOpen, setIsRenewModalOpen] = useState(false);
  const [completedExpiry, setCompletedExpiry] = useState<Expiry | null>(null);
  const [renewalDate, setRenewalDate] = useState("");
  const [viewArchive, setViewArchive] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const dispatch = useDispatch<AppDispatch>();
  const archivedExpiries = useSelector(
    (state: RootState) => state.expiries.archivedItems,
  );

  useEffect(() => {
    if (viewArchive) {
      dispatch(fetchArchivedExpiries());
    }
  }, [viewArchive, dispatch]);

  const handleComplete = (expiry: Expiry) => {
    setCompletedExpiry(expiry);
    const nextYear = new Date(expiry.expiryDate);
    if (Number.isNaN(nextYear.getTime())) nextYear.setTime(Date.now());
    nextYear.setFullYear(nextYear.getFullYear() + 1);
    setRenewalDate(nextYear.toISOString().split("T")[0] || "");
    setIsRenewModalOpen(true);
  };

  const confirmCompletion = async () => {
    if (!completedExpiry) return;

    setIsProcessing(true);
    try {
      await dispatch(deleteExpiryAction({ id: completedExpiry.id })).unwrap();
      toast.success("Marked as done");
      setIsRenewModalOpen(false);
      setCompletedExpiry(null);
    } catch {
      toast.error("Could not save. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  const confirmRenewal = async () => {
    if (!completedExpiry || !renewalDate) return;

    setIsProcessing(true);
    try {
      await dispatch(
        createExpiryAction({
          name: completedExpiry.name,
          type: completedExpiry.type,
          expiryDate: new Date(renewalDate).toISOString(),
          renewalAmount: completedExpiry.renewalAmount,
          cover: completedExpiry.cover ?? null,
          metadata: completedExpiry.metadata || {},
        }),
      ).unwrap();

      await dispatch(deleteExpiryAction({ id: completedExpiry.id })).unwrap();

      toast.success("Renewed");
      setIsRenewModalOpen(false);
      setCompletedExpiry(null);
    } catch {
      toast.error("Could not renew it. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  const sortedExpiries = useMemo(() => {
    const list = viewArchive ? archivedExpiries : expiries;
    return [...list].sort(
      (a, b) =>
        new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime(),
    );
  }, [expiries, archivedExpiries, viewArchive]);

  return (
    <div data-no-swipe className="space-y-4">
      <PlanningStatusFilter
        activeStatus={viewArchive ? "archived" : "active"}
        onChange={(val) => setViewArchive(val === "archived")}
        options={[
          { value: "active", label: "Active" },
          { value: "archived", label: "Done" },
        ]}
      />

      {sortedExpiries.length === 0 ? (
        <div className="px-6 py-10 text-center border border-dashed border-slate-200 dark:border-white/10 rounded-2xl bg-white/50 dark:bg-slate-900/50">
          <p className="mx-auto max-w-sm text-sm text-slate-500 dark:text-slate-400">
            {viewArchive
              ? "Nothing here yet"
              : "Add insurance, a passport or a licence to get reminders."}
          </p>
        </div>
      ) : (
        <ListGrid>
          {sortedExpiries.map((expiry) => (
            <ExpiryCard
              key={expiry.id}
              expiry={expiry}
              isArchived={viewArchive}
              onEdit={(expiry) => !viewArchive && onEdit?.(expiry)}
              onComplete={() => handleComplete(expiry)}
              onDelete={() => {
                setExpiryToDelete(expiry);
                setIsDeleteModalOpen(true);
              }}
            />
          ))}
        </ListGrid>
      )}

      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onCancel={() => {
          setIsDeleteModalOpen(false);
          setExpiryToDelete(null);
        }}
        onConfirm={async () => {
          if (!expiryToDelete) return;
          setIsProcessing(true);
          try {
            await dispatch(
              deleteExpiryAction({ id: expiryToDelete.id, purge: viewArchive }),
            ).unwrap();
            toast.success(viewArchive ? "Deleted" : "Moved to Done");
            setIsDeleteModalOpen(false);
            setExpiryToDelete(null);
          } catch {
            toast.error("Could not remove it. Please try again.");
          } finally {
            setIsProcessing(false);
          }
        }}
        isDestructive={true}
        title={viewArchive ? "Delete for good?" : "Remove expiry?"}
        message={
          viewArchive
            ? "It is deleted and cannot be brought back."
            : "It moves to Done, without reminders."
        }
        confirmText={viewArchive ? "Delete" : "Remove"}
      />

      <Modal
        isOpen={isRenewModalOpen && Boolean(completedExpiry)}
        onClose={() => {
          setIsRenewModalOpen(false);
          setCompletedExpiry(null);
        }}
        title={`Renew ${completedExpiry?.name ?? ""}`}
        maxWidth="max-w-sm"
        footer={
          <div className="flex w-full gap-3">
            <Button
              variant="secondary"
              onClick={confirmCompletion}
              disabled={isProcessing}
              className="flex-1 px-3"
            >
              Not renewing
            </Button>
            <Button
              onClick={confirmRenewal}
              isLoading={isProcessing}
              disabled={!renewalDate}
              className="flex-1 px-3"
            >
              Save new date
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            When does it run out next?
          </p>
          <DateInput
            label="New expiry date"
            value={renewalDate}
            onChange={(e) => setRenewalDate(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}

const TYPE_NAMES: Record<Expiry["type"], string> = {
  policy: "Policy",
  document: "Document",
  other: "Other",
};

function ExpiryCard({
  expiry,
  isArchived,
  onEdit,
  onComplete,
  onDelete,
}: {
  expiry: Expiry;
  isArchived: boolean;
  onEdit?: (expiry: Expiry) => void;
  onComplete: () => void;
  onDelete: () => void;
}) {
  const money = useMoney();
  const days = daysUntil(expiry.expiryDate, Date.now());
  const urgent = !isArchived && days < 7;
  const Icon =
    expiry.type === "policy"
      ? ShieldAlert
      : expiry.type === "document"
        ? FileText
        : Activity;

  return (
    <ListCard
      icon={Icon}
      tone={urgent ? "rose" : "amber"}
      highlight={urgent ? "rose" : undefined}
      title={expiry.name}
      subtitle={`${TYPE_NAMES[expiry.type] ?? "Other"} · ${formatDate(expiry.expiryDate)}`}
      value={
        <span className={urgent ? "text-rose-600 dark:text-rose-400" : ""}>
          {isArchived ? "Done" : Number.isNaN(days) ? "No date" : inDays(days)}
        </span>
      }
      note={
        expiry.renewalAmount > 0 ? money.fit(expiry.renewalAmount) : "No cost"
      }
      actions={
        isArchived
          ? []
          : [
              {
                label: "Renew",
                icon: RefreshCw,
                quick: true,
                onClick: onComplete,
              },
            ]
      }
      onEdit={!isArchived && onEdit ? () => onEdit(expiry) : undefined}
      onDelete={onDelete}
      deleteLabel={isArchived ? "Delete" : "Remove"}
    />
  );
}
