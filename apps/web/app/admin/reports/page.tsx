"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ActivityList } from "@/components/admin/ActivityList";
import { useAdminStats } from "@/components/admin/useAdminStats";
import { PageContainer } from "@/components/ui/PageContainer";
import { PageHeader } from "@/components/ui/PageHeader";
import { SkeletonShell } from "@/components/ui/SkeletonShell";
import { ChartTip, TipRow } from "@/components/wealth/BalanceChart";
import { EmptyNote, Panel, PanelLink } from "@/components/wealth/Panel";

export default function AdminReportsPage() {
  const { stats, state } = useAdminStats();
  if (state === "loading") return <SkeletonShell />;

  const share = stats?.totalUsers
    ? Math.round((stats.activeUsers24h / stats.totalUsers) * 100)
    : 0;
  const joined = (stats?.userGrowth ?? []).reduce((sum, d) => sum + d.count, 0);

  return (
    <PageContainer>
      <PageHeader title="Usage" subtitle="Who joined and who is active" />
      {!stats ? (
        <EmptyNote>The figures could not be loaded. Try again later.</EmptyNote>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel
              title="Active today"
              subtitle="Opened the app in the last 24 hours"
            >
              <p className="text-2xl font-bold text-slate-900 tabular-nums dark:text-white">
                {stats.activeUsers24h}
                <span className="ml-1.5 text-sm font-medium text-slate-500 dark:text-slate-400">
                  of {stats.totalUsers} users ({share}%)
                </span>
              </p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${share}%` }}
                />
              </div>
            </Panel>
            <Panel
              title="Latest activity"
              action={<PanelLink href="/admin/activities">All</PanelLink>}
            >
              <ActivityList
                items={(stats.recentActivities ?? []).slice(0, 3)}
              />
            </Panel>
          </div>
          <Panel
            title="New users"
            subtitle={`${joined} joined in the last 7 days`}
          >
            <div
              className="h-56 sm:h-64"
              role="img"
              aria-label="New users for each of the last 7 days"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={stats.userGrowth}
                  margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
                >
                  <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                  <XAxis
                    dataKey="day"
                    tick={{ fontSize: 11, fill: "var(--chart-text)" }}
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                  />
                  <YAxis
                    width={28}
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "var(--chart-text)" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--chart-grid)", fillOpacity: 0.4 }}
                    content={({ active, payload }) => {
                      const row = payload?.[0]?.payload as
                        | { day: string; count: number }
                        | undefined;
                      if (!active || !row) return null;
                      return (
                        <ChartTip title={row.day}>
                          <TipRow
                            color="var(--chart-1)"
                            name="New users"
                            value={String(row.count)}
                          />
                        </ChartTip>
                      );
                    }}
                  />
                  <Bar
                    dataKey="count"
                    fill="var(--chart-1)"
                    maxBarSize={24}
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        </>
      )}
    </PageContainer>
  );
}
