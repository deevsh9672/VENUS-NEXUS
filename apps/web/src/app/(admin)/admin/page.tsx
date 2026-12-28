"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { DollarSign, FileBarChart2, ShieldAlert, Users, Vault } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { formatUSD } from "@/lib/utils";
import { AuthGuard } from "@/components/layout/auth-guard";
import { AppShell } from "@/components/layout/app-shell";
import { StatCard } from "@/components/ui/stat-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/skeleton";

interface ReportData {
  summary: {
    grossPackageRevenueUSD: string;
    commissionsPaidUSD: string;
    referralBonusesPaidUSD: string;
    withdrawalsPaidUSD: string;
    pendingPayoutsUSD: string;
    pendingPayoutsCount: number;
    dailyUsedWithdrawalUSD: string;
    dailyGlobalCapUSD: string;
  };
}

export default function AdminHomePage() {
  const { data, isLoading } = useQuery({
    queryKey: ["admin-report-summary"],
    queryFn: async () => (await apiRequest<ReportData>("/admin/reports/financial?format=json")).data!,
  });

  const s = data?.summary;
  const used = Number(s?.dailyUsedWithdrawalUSD ?? 0);
  const cap = Number(s?.dailyGlobalCapUSD ?? 50000);

  return (
    <AuthGuard requireAdmin>
      <AppShell isAdmin>
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold text-white">Admin Command Center</h1>
              <p className="text-sm text-muted">Enterprise treasury telemetry, payout approvals, and risk controls.</p>
            </div>
            <div className="flex gap-2">
              <Link href="/admin/withdrawals"><Button size="sm"><Vault className="h-4 w-4" /> Review Withdrawals</Button></Link>
              <Link href="/admin/reports"><Button size="sm" variant="outline"><FileBarChart2 className="h-4 w-4" /> Reports</Button></Link>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Gross Revenue" value={Number(s?.grossPackageRevenueUSD ?? 0)} icon={DollarSign} loading={isLoading} />
            <StatCard label="Commissions Paid" value={Number(s?.commissionsPaidUSD ?? 0)} icon={Users} accentClass="text-emerald" loading={isLoading} />
            <StatCard label="Pending Payouts" value={Number(s?.pendingPayoutsUSD ?? 0)} icon={Vault} accentClass="text-amber-400" sublabel={`${s?.pendingPayoutsCount ?? 0} awaiting review`} loading={isLoading} />
            <StatCard label="Withdrawals Settled" value={Number(s?.withdrawalsPaidUSD ?? 0)} icon={ShieldAlert} loading={isLoading} />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Daily Global Withdrawal Cap ($50,000)</CardTitle>
              <CardDescription>Atomic Redis Lua + PostgreSQL SystemLimit singleton status</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="font-semibold text-white">{formatUSD(used)} used</span>
                <span className="text-emerald">{formatUSD(Math.max(0, cap - used))} remaining</span>
              </div>
              <Progress value={cap > 0 ? (used / cap) * 100 : 0} />
            </CardContent>
          </Card>
        </div>
      </AppShell>
    </AuthGuard>
  );
}
