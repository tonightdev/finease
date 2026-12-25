"use client";

import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useMoney } from "@/lib/useMoney";
import { formatDate } from "@/lib/utils";

export interface ChartSeries {
  key: string;
  name: string;
  color: string;
}

export type ChartRow = { time: number } & Record<string, number>;

/** "Jan ’26", so the year is not read as a day. */
export const monthLabel = (time: number) => {
  const date = new Date(time);
  const month = date.toLocaleDateString("en-IN", { month: "short" });
  return `${month} ’${String(date.getFullYear()).slice(-2)}`;
};

/** Room around a balance that hardly moves, so its labels differ. */
function flatDomain(values: number[]): [number, number] | null {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const size = Math.max(Math.abs(low), Math.abs(high));
  if (high - low > size * 0.04) return null;
  const room = size * 0.05 || 1000;
  return [low < 0 ? low - room : Math.max(0, low - room), high + room];
}

const DAY = 24 * 60 * 60 * 1000;

/** About four labels: starts of months, or plain days for a short period. */
function timeTicks(from: number, to: number): number[] {
  const months: number[] = [];
  const date = new Date(from);
  date.setHours(0, 0, 0, 0);
  date.setDate(1);
  while (date.getTime() <= to) {
    if (date.getTime() >= from) months.push(date.getTime());
    date.setMonth(date.getMonth() + 1);
  }
  if (months.length >= 3) {
    const step = Math.ceil(months.length / 4);
    return months.filter((_, i) => i % step === 0);
  }
  return [from, to];
}

export interface BalanceChartProps {
  rows: ChartRow[];
  series: ChartSeries[];
  label: string;
  className?: string;
}

/** Balances over time, placed by their real dates and joined by straight lines. */
export default function BalanceChart({
  rows,
  series,
  label,
  className = "h-56 sm:h-64",
}: BalanceChartProps) {
  const money = useMoney();
  const from = rows[0]?.time ?? 0;
  const to = rows[rows.length - 1]?.time ?? 0;
  const inDays = to - from < 75 * DAY;
  const ticks = timeTicks(from, to);
  const only = series[0];
  const flat = only ? flatDomain(rows.map((r) => r[only.key] ?? 0)) : null;

  return (
    <div>
      {series.length > 1 && (
        <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1">
          {series.map((s) => (
            <li
              key={s.key}
              className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300"
            >
              <span
                className="h-0.5 w-4 rounded-full"
                style={{ background: s.color }}
              />
              {s.name}
            </li>
          ))}
        </ul>
      )}
      <div className={className} role="img" aria-label={label}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={rows}
            margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
          >
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis
              dataKey="time"
              type="number"
              scale="time"
              domain={[from, to]}
              ticks={ticks}
              interval="preserveStartEnd"
              tickFormatter={(t: number) =>
                inDays
                  ? new Date(t).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                    })
                  : monthLabel(t)
              }
              tick={{ fontSize: 11, fill: "var(--chart-text)" }}
              tickLine={false}
              axisLine={false}
              tickMargin={8}
            />
            <YAxis
              width={56}
              domain={
                series.length > 1 ? [0, "auto"] : (flat ?? ["auto", "auto"])
              }
              tickCount={4}
              tickFormatter={money.short}
              tick={{ fontSize: 11, fill: "var(--chart-text)" }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              cursor={{ stroke: "var(--chart-text)", strokeWidth: 1 }}
              content={({ active, payload }) => {
                const row = payload?.[0]?.payload as ChartRow | undefined;
                if (!active || !row) return null;
                return (
                  <ChartTip title={formatDate(row.time)}>
                    {series.map((s) => (
                      <TipRow
                        key={s.key}
                        color={s.color}
                        name={s.name}
                        value={money.full(row[s.key] ?? 0)}
                      />
                    ))}
                  </ChartTip>
                );
              }}
            />
            {series.length === 1 && series[0] && (
              <Area
                dataKey={series[0].key}
                type="linear"
                stroke="none"
                fill={series[0].color}
                fillOpacity={0.08}
                activeDot={false}
                isAnimationActive={false}
              />
            )}
            {series.map((s) => (
              <Line
                key={s.key}
                dataKey={s.key}
                type="linear"
                stroke={s.color}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                dot={
                  rows.length <= 14
                    ? { r: 3, fill: s.color, strokeWidth: 0 }
                    : false
                }
                activeDot={{ r: 5, fill: s.color, strokeWidth: 0 }}
                isAnimationActive={false}
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function ChartTip({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-white/10 dark:bg-slate-800">
      <p className="mb-1 text-slate-500 dark:text-slate-400">{title}</p>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

export function TipRow({
  color,
  name,
  value,
}: {
  color: string;
  name: string;
  value: string;
}) {
  return (
    <p className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
      <span className="h-0.5 w-3 rounded-full" style={{ background: color }} />
      {name}
      <span className="ml-auto pl-3 font-bold text-slate-900 dark:text-white">
        {value}
      </span>
    </p>
  );
}
