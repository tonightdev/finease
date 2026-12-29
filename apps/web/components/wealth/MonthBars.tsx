"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useMoney } from "@/lib/useMoney";
import { ChartTip, monthLabel, TipRow } from "@/components/wealth/BalanceChart";
import type { WealthMonth } from "@/lib/wealth";

const colorOf = (change: number) =>
  change < 0 ? "var(--chart-down)" : "var(--chart-1)";

/** How much net worth went up or down in each month. */
export default function MonthBars({ months }: { months: WealthMonth[] }) {
  const money = useMoney();
  const rows = months.flatMap((m) =>
    m.change === null ? [] : [{ start: m.start, change: m.change }],
  );
  return (
    <div
      className="h-56 sm:h-64 lg:h-[19.5rem]"
      role="img"
      aria-label="Change in net worth for each month"
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis
            dataKey="start"
            tickFormatter={monthLabel}
            tick={{ fontSize: 11, fill: "var(--chart-text)" }}
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={16}
          />
          <YAxis
            width={56}
            tickCount={5}
            tickFormatter={money.short}
            tick={{ fontSize: 11, fill: "var(--chart-text)" }}
            tickLine={false}
            axisLine={false}
          />
          <ReferenceLine y={0} stroke="var(--chart-text)" />
          <Tooltip
            cursor={{ fill: "var(--chart-grid)", fillOpacity: 0.4 }}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as
                | { start: number; change: number }
                | undefined;
              if (!active || !row) return null;
              return (
                <ChartTip
                  title={new Date(row.start).toLocaleDateString("en-IN", {
                    month: "long",
                    year: "numeric",
                  })}
                >
                  <TipRow
                    color={colorOf(row.change)}
                    name="Change"
                    value={money.change(row.change)}
                  />
                </ChartTip>
              );
            }}
          />
          <Bar
            dataKey="change"
            maxBarSize={24}
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          >
            {rows.map((row) => (
              <Cell key={row.start} fill={colorOf(row.change)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
