"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useSearchParams, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Clock, PlayCircle, RefreshCw, TrendingUp, Users, Wallet, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api";
import type { UserProfile } from "@/lib/types";
import { useAuthStore } from "@/store/auth.store";
import { useEarningsDaily, useEarningsHistory } from "@/hooks/useEarnings";
import { getDaysRemaining, isKycVerified } from "@/lib/auth";
import { formatDateTime, formatUSD } from "@/lib/utils";
import { AuthGuard } from "@/components/layout/auth-guard";
import { AppShell } from "@/components/layout/app-shell";
import { StatCard } from "@/components/ui/stat-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, KycBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProgressRing } from "@/components/ui/progress-ring";
import { Progress, Skeleton } from "@/components/ui/skeleton";

const EarningsChart = dynamic(
  () => import("@/components/charts/earnings-chart").then((m) => m.EarningsChart),
  { ssr: false, loading: () => <Skeleton className="h-72 w-full" /> }
);

function DashboardContent() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const search = useSearchParams();
  const router = useRouter();
  const qc = useQueryClient();
  const [verifyingTxn, setVerifyingTxn] = useState<string | null>(null);
  const { data: daily, isLoading } = useEarningsDaily(30);
  const { data: hist } = useEarningsHistory({ page: 1, limit: 5 });

  async function verifyPayment(txnId: string) {
    setVerifyingTxn(txnId);
    try {
      const res = await apiRequest<{ activated: boolean; paymentStatus: string; user: UserProfile | null }>(
        "/packages/verify-checkout",
        { method: "POST", body: JSON.stringify({ txnId }) }
      );
      if (res.data?.activated) {
        if (res.data.user) setUser(res.data.user);
        toast.success("Package activated! Your daily ads are now unlocked.");
        qc.invalidateQueries({ queryKey: ["earnings-daily"] });
        qc.invalidateQueries({ queryKey: ["earnings-history"] });
        qc.invalidateQueries({ queryKey: ["ads-today"] });
      } else {
        toast.info(`Stripe status: ${res.data?.paymentStatus || "pending"}`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not verify payment");
    } finally {
      setVerifyingTxn(null);
    }
  }

  useEffect(() => {
    const checkout = search.get("checkout");
    const txn = search.get("txn");
    if (checkout === "success" && txn) {
      verifyPayment(txn).finally(() => router.replace("/dashboard"));
    }
  }, [search]);

  // If user has no active package yet but has PENDING purchase orders, auto-sync once with Stripe
  const hasPendingPurchase = Boolean(
    hist?.items?.some((t) => t.type === "PACKAGE_PURCHASE" && t.status === "PENDING")
  );
  const [autoSynced, setAutoSynced] = useState(false);
  useEffect(() => {
    if (!autoSynced && user && !user.activePackageId && hasPendingPurchase && !search.get("txn")) {
      setAutoSynced(true);
      apiRequest<{ checked: number; activatedCount: number; user: UserProfile | null }>(
        "/packages/verify-pending",
        { method: "POST" }
      )
        .then((res) => {
          if (res.data?.user && (res.data.activatedCount ?? 0) > 0) {
            setUser(res.data.user);
            toast.success("Paid package verified & activated! Your daily ads are unlocked.");
            qc.invalidateQueries({ queryKey: ["earnings-daily"] });
            qc.invalidateQueries({ queryKey: ["earnings-history"] });
            qc.invalidateQueries({ queryKey: ["ads-today"] });
          }
        })
        .catch(() => {});
    }
  }, [autoSynced, user, hasPendingPurchase, search, setUser, qc]);

  const avail = Number(daily?.availableUSD ?? user?.availableUSD ?? 0);
  const pending = Number(daily?.pendingUSD ?? user?.pendingUSD ?? 0);
  const earned = Number(daily?.totalEarnedUSD ?? user?.totalEarnedUSD ?? 0);
  const withdrawn = Number(daily?.totalWithdrawnUSD ?? user?.totalWithdrawnUSD ?? 0);
  const daysLeft = getDaysRemaining(user?.packageExpiresAt);
  const todayEntry = daily?.series?.[daily.series.length - 1];
  const canWithdraw = avail >= 2000 && isKycVerified(user);

  return (
    <AuthGuard>
      <AppShell>
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold text-white">Treasury Dashboard</h1>
              <p className="text-sm text-muted">Live PostgreSQL USD ledger & daily verified ad revenue.</p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link href="/ads">
                <Button variant="outline">
                  <PlayCircle className="h-4 w-4 text-venus-light" /> Complete Ads
                </Button>
              </Link>
              <Link href="/withdraw">
                <Button disabled={!canWithdraw} title={!canWithdraw ? "Requires KYC VERIFIED & $2,000+ balance" : ""}>
                  <ArrowUpRight className="h-4 w-4" /> Withdraw
                </Button>
              </Link>
            </div>
          </div>

          {/* 4 Stat Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Available Balance" value={avail} icon={Wallet} accentClass="text-emerald" loading={isLoading} />
            <StatCard label="Pending Balance" value={pending} icon={Clock} accentClass="text-amber-400" loading={isLoading} />
            <StatCard label="Total Earned" value={earned} icon={TrendingUp} accentClass="text-venus-light" loading={isLoading} />
            <StatCard label="Total Withdrawn" value={withdrawn} icon={ArrowUpRight} accentClass="text-white" loading={isLoading} />
          </div>

          {/* Active Package + Chart + Progress Ring */}
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>30-Day Earnings Velocity</CardTitle>
                  <CardDescription>Verified eligible ad revenue commissions (USD)</CardDescription>
                </div>
                <Badge variant="gold">20% Share</Badge>
              </CardHeader>
              <CardContent>
                <EarningsChart data={daily?.series ?? []} />
              </CardContent>
            </Card>

            <Card className="flex flex-col">
              <CardHeader>
                <CardTitle>Daily Ads Quota</CardTitle>
                <CardDescription>
                  {user?.activePackage ? `${user.activePackage.name} • ${daysLeft}d left` : "No active package"}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col items-center justify-center gap-5">
                <ProgressRing
                  completed={todayEntry?.adsCompleted ?? 0}
                  limit={todayEntry?.adsLimit ?? user?.activePackage?.dailyAds ?? 0}
                />
                <div className="w-full space-y-2 rounded-xl border border-white/[0.06] bg-obsidian/60 p-3.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted">To $2,000 min payout</span>
                    <span className="font-semibold tabular-nums text-venus-light">
                      {Math.min(100, (avail / 2000) * 100).toFixed(1)}%
                    </span>
                  </div>
                  <Progress value={(avail / 2000) * 100} />
                </div>
                <Link href={user?.activePackage ? "/ads" : "/packages"} className="w-full">
                  <Button variant={user?.activePackage ? "emerald" : "gold"} className="w-full">
                    {user?.activePackage ? "Complete Ads" : "Activate Package"}
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>

          {/* Active Package + Quick Actions */}
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>{user?.activePackage?.name || "No Active Package"}</CardTitle>
                  <CardDescription>
                    {user?.activePackage
                      ? `${formatUSD(user.activePackage.priceUSD)} • ${user.activePackage.dailyAds} ads/day • ${daysLeft} days left`
                      : "Select a tier to unlock verified daily campaigns."}
                  </CardDescription>
                </div>
                <StatusBadge status={user?.packageStatus} />
              </CardHeader>
              <CardContent className="flex flex-wrap gap-3">
                <Link href="/packages">
                  <Button size="sm" variant={daysLeft <= 3 && user?.activePackage ? "gold" : "outline"}>
                    {user?.activePackage ? "Renew / Upgrade" : "Browse 5 Packages"}
                  </Button>
                </Link>
                <Link href="/referral">
                  <Button size="sm" variant="ghost">
                    <Users className="h-4 w-4 text-venus-light" /> Refer & Earn
                  </Button>
                </Link>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-emerald" /> Compliance Status
                  </CardTitle>
                  <CardDescription>KYC VERIFIED is mandatory for USD withdrawals.</CardDescription>
                </div>
                <KycBadge status={user?.kycStatus} />
              </CardHeader>
              <CardContent>
                <Link href="/kyc">
                  <Button size="sm" variant="outline">
                    {isKycVerified(user) ? "View KYC Profile" : "Complete KYC"}
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>

          {/* Recent Transactions */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Recent Ledger Activity</CardTitle>
              <Link href="/earnings" className="text-xs font-semibold text-venus-light hover:underline">
                View all →
              </Link>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/[0.06] text-[11px] uppercase tracking-wider text-muted">
                      <th className="py-2.5 pr-4">Date</th>
                      <th className="py-2.5 pr-4">Type</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {(hist?.items ?? []).length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-xs text-muted">
                          No transactions yet.
                        </td>
                      </tr>
                    ) : (
                      (hist?.items ?? []).map((t) => (
                        <tr key={t.id}>
                          <td className="py-3 pr-4 text-xs text-muted">{formatDateTime(t.createdAt)}</td>
                          <td className="py-3 pr-4 text-xs font-medium text-white">{t.type.replace(/_/g, " ")}</td>
                          <td className="py-3 pr-4">
                            <div className="flex items-center gap-2">
                              <StatusBadge status={t.status} />
                              {t.type === "PACKAGE_PURCHASE" && t.status === "PENDING" && (
                                <button
                                  type="button"
                                  disabled={verifyingTxn === t.txnId}
                                  onClick={() => verifyPayment(t.txnId)}
                                  className="inline-flex items-center gap-1 rounded-full border border-venus-light/30 bg-venus-light/10 px-2.5 py-0.5 text-[10px] font-semibold text-venus-light transition hover:bg-venus-light/20 disabled:opacity-50"
                                >
                                  <RefreshCw className={`h-3 w-3 ${verifyingTxn === t.txnId ? "animate-spin" : ""}`} />
                                  {verifyingTxn === t.txnId ? "Checking..." : "Verify"}
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="py-3 text-right font-semibold tabular-nums text-emerald">
                            {formatUSD(t.amountUSD)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      </AppShell>
    </AuthGuard>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-obsidian" />}>
      <DashboardContent />
    </Suspense>
  );
}
