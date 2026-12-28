"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Gift, Users, CheckCircle2, Clock } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { formatDateShort, formatUSD } from "@/lib/utils";
import { AuthGuard } from "@/components/layout/auth-guard";
import { AppShell } from "@/components/layout/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/badge";
import { CopyButton } from "@/components/ui/copy-button";
import { Input } from "@/components/ui/input";

interface RefStats {
  referralCode: string;
  shareUrl: string;
  configuredBonusUSD: string;
  totalReferred: number;
  pendingBonusesUSD: string;
  approvedBonusesUSD: string;
  referredUsers: Array<{ id: string; name: string; emailMasked: string; packageName: string | null; packageStatus: string; joinedAt: string }>;
}

export default function ReferralPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["referral-stats"],
    queryFn: async () => (await apiRequest<RefStats>("/referral/stats")).data!,
  });

  return (
    <AuthGuard>
      <AppShell>
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-white">Refer & Earn</h1>
            <p className="text-sm text-muted">
              Earn {formatUSD(data?.configuredBonusUSD ?? 25)} bonus when your referral purchases a package.
            </p>
          </div>

          <Card className="active-glow">
            <CardHeader>
              <CardTitle>Your Invitation Link</CardTitle>
              <CardDescription>Bonuses move Pending → Approved after admin compliance check.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 sm:flex-row">
              <Input readOnly value={data?.shareUrl ?? "Loading..."} className="font-mono text-xs" />
              <CopyButton value={data?.shareUrl ?? ""} label="Copy Link" variant="gold" size="default" />
              <CopyButton value={data?.referralCode ?? ""} label={data?.referralCode ?? "Code"} size="default" />
            </CardContent>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Total Referred" value={data?.totalReferred ?? 0} prefix="" decimals={0} icon={Users} loading={isLoading} />
            <StatCard label="Pending Bonus" value={Number(data?.pendingBonusesUSD ?? 0)} icon={Clock} accentClass="text-amber-400" loading={isLoading} />
            <StatCard label="Approved Bonus" value={Number(data?.approvedBonusesUSD ?? 0)} icon={CheckCircle2} accentClass="text-emerald" loading={isLoading} />
            <StatCard label="Bonus Per Tier" value={Number(data?.configuredBonusUSD ?? 25)} icon={Gift} loading={isLoading} />
          </div>

          <Card>
            <CardHeader><CardTitle>Referred Users</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[11px] uppercase tracking-wider text-muted">
                    <th className="py-2.5 pr-4">Name</th>
                    <th className="py-2.5 pr-4">Email</th>
                    <th className="py-2.5 pr-4">Package</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {(data?.referredUsers ?? []).length === 0 ? (
                    <tr><td colSpan={5} className="py-8 text-center text-xs text-muted">No referrals yet.</td></tr>
                  ) : (
                    (data?.referredUsers ?? []).map((u) => (
                      <tr key={u.id}>
                        <td className="py-3 pr-4 font-medium text-white">{u.name}</td>
                        <td className="py-3 pr-4 text-xs text-muted">{u.emailMasked}</td>
                        <td className="py-3 pr-4 text-xs text-slate-300">{u.packageName || "None"}</td>
                        <td className="py-3 pr-4"><StatusBadge status={u.packageStatus} /></td>
                        <td className="py-3 text-right text-xs text-muted">{formatDateShort(u.joinedAt)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      </AppShell>
    </AuthGuard>
  );
}
