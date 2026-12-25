"use client";

import { useState } from "react";
import { toast } from "react-hot-toast";
import api from "@/lib/api";
import { compactRupees } from "@/lib/utils";
import { ActivityList } from "@/components/admin/ActivityList";
import { useAdminStats } from "@/components/admin/useAdminStats";
import { Button } from "@/components/ui/Button";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { PageContainer } from "@/components/ui/PageContainer";
import { PageHeader } from "@/components/ui/PageHeader";
import { SkeletonShell } from "@/components/ui/SkeletonShell";
import { EmptyNote, Panel, PanelLink } from "@/components/wealth/Panel";

export default function AdminDashboard() {
  const { stats, state } = useAdminStats();
  const [confirming, setConfirming] = useState(false);

  const migrate = async () => {
    try {
      const res = await api.put("/admin/bulk-soft-delete-migration");
      toast.success(res.data.message || "Old records updated");
    } catch {
      toast.error("Could not update the old records");
    }
    setConfirming(false);
  };

  if (state === "loading") return <SkeletonShell />;

  return (
    <PageContainer>
      <PageHeader title="Admin" subtitle="Everyone who uses FinEase" />
      {!stats ? (
        <EmptyNote>The figures could not be loaded. Try again later.</EmptyNote>
      ) : (
        <>
          <div className="grid grid-cols-3 divide-x divide-slate-200/70 rounded-2xl border border-slate-200/70 bg-white py-4 shadow-sm dark:divide-white/10 dark:border-white/10 dark:bg-slate-900">
            {[
              ["Users", stats.totalUsers.toLocaleString("en-IN")],
              ["Active today", stats.activeUsers24h.toLocaleString("en-IN")],
              ["Money tracked", compactRupees(stats.totalAssetsTracked)],
            ].map(([label, value]) => (
              <div key={label} className="min-w-0 px-3 sm:px-5">
                <p className="text-xs text-slate-500 sm:text-[13px] dark:text-slate-400">
                  {label}
                </p>
                <p className="mt-0.5 text-lg font-bold text-slate-900 tabular-nums sm:text-2xl dark:text-white">
                  {value}
                </p>
              </div>
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel
              title="Latest activity"
              action={<PanelLink href="/admin/activities">All</PanelLink>}
            >
              <ActivityList
                items={(stats.recentActivities ?? []).slice(0, 5)}
              />
            </Panel>
            <Panel
              title="Update old records"
              subtitle="Only needed once, after moving from a very old version"
            >
              <p className="flex-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Adds the &quot;deleted&quot; mark to records saved before it
                existed, so that they show up in lists and totals.
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setConfirming(true)}
                className="mt-4 w-full sm:w-fit"
              >
                Update old records
              </Button>
            </Panel>
          </div>
        </>
      )}
      <ConfirmModal
        isOpen={confirming}
        title="Update old records?"
        message="Every record without the mark gets it. Nothing is deleted."
        confirmText="Update"
        isDestructive={false}
        onConfirm={migrate}
        onCancel={() => setConfirming(false)}
      />
    </PageContainer>
  );
}
