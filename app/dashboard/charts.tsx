"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DayPoint } from "@/lib/db/types";
import { formatMoney } from "@/lib/format";

export function SalesExpensesChart({ data }: { data: DayPoint[] }) {
  return (
    <div aria-label="Daily sales and expenses chart" className="h-64 w-full touch-pan-x">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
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
            formatter={(value) => formatMoney(Number(value))}
            labelFormatter={(label) => String(label)}
            contentStyle={{
              backgroundColor: "var(--card-bg)",
              border: "1px solid var(--border)",
              borderRadius: "0.5rem",
              color: "var(--ink)",
            }}
          />
          <Legend
            formatter={(value) => (
              <span style={{ color: "var(--text)" }}>{value}</span>
            )}
          />
          <Bar dataKey="sales" name="Sales" fill="var(--chart-sales)" radius={[4, 4, 0, 0]} />
          <Bar dataKey="expenses" name="Expenses" fill="var(--chart-expenses)" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
