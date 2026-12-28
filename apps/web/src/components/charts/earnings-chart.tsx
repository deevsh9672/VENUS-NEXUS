"use client";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { formatUSD } from "@/lib/utils";

export function EarningsChart({
  data,
}: {
  data: Array<{ date: string; earnedUSD: number; adsCompleted: number }>;
}) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="venusGoldArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#F5B041" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#D4AF37" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fill: "#6B7280", fontSize: 11 }}
            tickFormatter={(v) => String(v).slice(5)}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: "#6B7280", fontSize: 11 }}
            tickFormatter={(v) => `$${v}`}
            axisLine={false}
            tickLine={false}
            width={52}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#12151C",
              border: "1px solid rgba(245,176,65,0.3)",
              borderRadius: "12px",
              color: "#F9FAFB",
              fontSize: "12px",
            }}
            formatter={(value: number) => [formatUSD(value), "Earned"]}
          />
          <Area
            type="monotone"
            dataKey="earnedUSD"
            stroke="#F5B041"
            strokeWidth={2.5}
            fillOpacity={1}
            fill="url(#venusGoldArea)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
