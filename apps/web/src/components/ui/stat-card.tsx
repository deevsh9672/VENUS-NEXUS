"use client";

import React from "react";
import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "./card";
import { CountUp } from "./count-up";
import { Skeleton } from "./skeleton";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  prefix = "$",
  decimals = 2,
  sublabel,
  icon: Icon,
  accentClass = "text-venus-light",
  loading = false,
  className,
}: {
  label: string;
  value: number;
  prefix?: string;
  decimals?: number;
  sublabel?: string;
  icon: LucideIcon;
  accentClass?: string;
  loading?: boolean;
  className?: string;
}) {
  return (
    <Card className={cn("transition-colors hover:border-white/15", className)}>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</span>
          <div className={cn("flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.04]", accentClass)}>
            <Icon className="h-4 w-4" />
          </div>
        </div>
        {loading ? (
          <Skeleton className="mt-3 h-8 w-32" />
        ) : (
          <div className="mt-2.5 text-2xl font-bold tracking-tight text-white">
            <CountUp value={value} prefix={prefix} decimals={decimals} />
          </div>
        )}
        {sublabel && <div className="mt-1 text-xs text-muted">{sublabel}</div>}
      </CardContent>
    </Card>
  );
}
