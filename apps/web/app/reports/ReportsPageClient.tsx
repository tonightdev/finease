"use client";

import { useSearchParams } from "next/navigation";
import { useSelector } from "react-redux";
import type { RootState } from "@/store";
import { useWealth } from "@/lib/useWealth";
import { useWealthData } from "@/lib/useWealthData";
import { PageContainer } from "@/components/ui/PageContainer";
import { PullToRefresh } from "@/components/ui/PullToRefresh";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { Segmented } from "@/components/wealth/Segmented";
import { AnalyticsView } from "@/components/reports/AnalyticsView";
import { TrajectoryView } from "@/components/reports/TrajectoryView";

const TABS = [
  { value: "analytics", label: "Wealth Analytics" },
  { value: "trajectory", label: "History" },
] as const;

type Tab = (typeof TABS)[number]["value"];

export default function ReportsPageClient() {
  // The address decides the tab, so links, back and reload all agree.
  // "history" is how older links and notifications call the second tab.
  const param = useSearchParams()?.get("tab");
  const tab: Tab =
    param === "trajectory" || param === "history" ? "trajectory" : "analytics";
  const wealth = useWealth();
  useWealthData();
  const loading = useSelector(
    (s: RootState) => s.accounts.loading || s.accounts.snapshotsLoading,
  );

  return (
    <PullToRefresh>
      <PageContainer>
        <PageHeader
          title="Reports"
          subtitle={
            tab === "analytics"
              ? "What your money is made of and how it performs"
              : "How your net worth moved over time"
          }
          actions={
            <Segmented
              label="Report"
              options={TABS}
              value={tab}
              onChange={(next) =>
                window.history.replaceState(null, "", `/reports?tab=${next}`)
              }
              className="flex w-full md:w-80"
            />
          }
        />
        {loading && wealth.allAccounts.length === 0 ? (
          <>
            <Skeleton className="h-24 w-full rounded-2xl" />
            <Skeleton className="h-80 w-full rounded-2xl" />
            <Skeleton className="h-80 w-full rounded-2xl" />
          </>
        ) : tab === "analytics" ? (
          <AnalyticsView wealth={wealth} />
        ) : (
          <TrajectoryView wealth={wealth} />
        )}
      </PageContainer>
    </PullToRefresh>
  );
}
