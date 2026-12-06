"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DayPoint } from "@/lib/db/types";
import { formatMoney } from "@/lib/format";

export function ProfitTrendChart({ data }: { data: DayPoint[] }) {
  const isPositive = data.length > 0 && data[data.length - 1].profit >= 0;

  return (
    <div aria-label="7-day profit trend chart" className="h-64 w-full touch-pan-x">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="profitGradient" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="5%"
                stopColor={isPositive ? "var(--chart-profit)" : "var(--chart-loss)"}
                stopOpacity={0.3}
              />
              <stop
                offset="95%"
                stopColor={isPositive ? "var(--chart-profit)" : "var(--chart-loss)"}
                stopOpacity={0}
              />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 11, fill: "var(--text-muted)" }}
            tickFormatter={(value: string) => value.slice(5)}
            interval="preserveStartEnd"
            stroke="var(--border)"
          />
          <YAxis
            tick={{ fontSize: 11, fill: "var(--text-muted)" }}
            width={54}
            stroke="var(--border)"
          />
          <Tooltip
            formatter={(value) => [formatMoney(Number(value)), "Profit"]}
            labelFormatter={(label) => String(label)}
            contentStyle={{
              backgroundColor: "var(--card-bg)",
              border: "1px solid var(--border)",
              borderRadius: "0.5rem",
              color: "var(--ink)",
            }}
          />
          <Area
            type="monotone"
            dataKey="profit"
            name="Profit"
            stroke={isPositive ? "var(--chart-profit)" : "var(--chart-loss)"}
            strokeWidth={2}
            fill="url(#profitGradient)"
            dot={{ r: 4, fill: isPositive ? "var(--chart-profit)" : "var(--chart-loss)" }}
            activeDot={{ r: 6 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
