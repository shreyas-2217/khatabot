"use client";

import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { Entry, EntryType } from "@/lib/db/types";
import { formatMoney } from "@/lib/format";

const COLORS: Record<EntryType, string> = {
  sale: "var(--chart-sales)",
  expense: "var(--chart-expenses)",
  credit_given: "var(--chart-credit-given)",
  credit_received: "var(--chart-credit-received)",
};

const LABELS: Record<EntryType, string> = {
  sale: "Sales",
  expense: "Expenses",
  credit_given: "Credit Given",
  credit_received: "Credit Received",
};

interface DistributionData {
  name: string;
  value: number;
  count: number;
  type: EntryType;
}

function aggregateByType(entries: Entry[]): DistributionData[] {
  const grouped = entries.reduce(
    (acc, entry) => {
      if (!acc[entry.type]) {
        acc[entry.type] = { total: 0, count: 0 };
      }
      acc[entry.type].total += entry.amount;
      acc[entry.type].count += 1;
      return acc;
    },
    {} as Record<EntryType, { total: number; count: number }>
  );

  return Object.entries(grouped).map(([type, data]) => ({
    name: LABELS[type as EntryType],
    value: data.total,
    count: data.count,
    type: type as EntryType,
  }));
}

function CustomTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: DistributionData }> }) {
  if (!active || !payload?.length) return null;

  const data = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-lg dark:border-slate-700 dark:bg-slate-800">
      <p className="font-medium">{data.name}</p>
      <p className="text-sm text-slate-600 dark:text-slate-300">
        {formatMoney(data.value)} · {data.count} {data.count === 1 ? "entry" : "entries"}
      </p>
    </div>
  );
}

export function EntryDistributionChart({ entries }: { entries: Entry[] }) {
  const data = aggregateByType(entries);

  if (data.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-slate-500 dark:text-slate-400">
        No entries to display
      </div>
    );
  }

  return (
    <div aria-label="Entry type distribution chart" className="h-64 w-full touch-pan-x">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={50}
            outerRadius={80}
            paddingAngle={2}
            dataKey="value"
            strokeWidth={0}
          >
            {data.map((entry) => (
              <Cell key={entry.type} fill={COLORS[entry.type]} />
            ))}
          </Pie>
          <Tooltip content={<CustomTooltip />} />
          <Legend
            verticalAlign="bottom"
            height={36}
            formatter={(value) => (
              <span className="text-xs text-slate-700 dark:text-slate-300">{value}</span>
            )}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
