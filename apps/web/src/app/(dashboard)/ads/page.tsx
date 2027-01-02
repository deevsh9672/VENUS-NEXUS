"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Clock, PlayCircle, RefreshCw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api";
import { getDeviceFingerprint, getDevTurnstileToken } from "@/lib/fingerprint";
import { useAuthStore } from "@/store/auth.store";
import type { UserProfile } from "@/lib/types";
import { formatUSD } from "@/lib/utils";
import { AuthGuard } from "@/components/layout/auth-guard";
import { AppShell } from "@/components/layout/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProgressRing } from "@/components/ui/progress-ring";
import { Progress } from "@/components/ui/skeleton";

interface AdTask {
  id: string;
  title: string;
  advertiser: string;
  category: string;
  durationSeconds: number;
  eligibleRevenueUSD: string;
  estimatedCommissionUSD: string;
  targetUrl: string;
}

interface AdsPayload {
  packageActive: boolean;
  packageName: string | null;
  dailyAdsLimit: number;
  adsCompleted: number;
  remainingCount: number;
  earnedTodayUSD: string;
  commissionRate: number;
  tasks: AdTask[];
}

export default function AdsPage() {
  const qc = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);
  const [active, setActive] = useState<AdTask | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [claiming, setClaiming] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const { data } = useQuery({
    queryKey: ["ads-today"],
    queryFn: async () => (await apiRequest<AdsPayload>("/ads/today")).data!,
    staleTime: 0,
  });

  async function syncPendingPayments() {
    setSyncing(true);
    try {
      const res = await apiRequest<{ checked: number; activatedCount: number; user: UserProfile | null }>(
        "/packages/verify-pending",
        { method: "POST" }
      );
      if (res.data?.user) setUser(res.data.user);
      if ((res.data?.activatedCount ?? 0) > 0) {
        toast.success(`Activated ${res.data?.activatedCount} paid package(s)! Ads unlocked.`);
        qc.invalidateQueries({ queryKey: ["ads-today"] });
        qc.invalidateQueries({ queryKey: ["earnings-daily"] });
      } else {
        toast.info(`Checked ${res.data?.checked ?? 0} pending order(s) — no completed Stripe payment found yet.`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Payment sync failed");
    } finally {
      setSyncing(false);
    }
  }

  useEffect(() => {
    if (!active) return;
    setElapsed(0);
    const id = setInterval(() => {
      setElapsed((s) => (s >= active.durationSeconds ? active.durationSeconds : s + 1));
    }, 1000);
    return () => clearInterval(id);
  }, [active]);

  async function claim(task: AdTask) {
    setClaiming(true);
    try {
      const deviceFingerprint = await getDeviceFingerprint();
      const turnstileToken = getDevTurnstileToken();
      const res = await apiRequest<{
        commissionUSD?: string;
        availableUSD?: string;
        totalEarnedUSD?: string;
      }>(`/ads/${task.id}/complete`, {
        method: "POST",
        body: JSON.stringify({ deviceFingerprint, turnstileToken, viewDurationSeconds: elapsed }),
      });
      const currentUser = useAuthStore.getState().user;
      if (currentUser && res.data?.availableUSD) {
        setUser({
          ...currentUser,
          availableUSD: res.data.availableUSD,
          totalEarnedUSD: res.data.totalEarnedUSD ?? currentUser.totalEarnedUSD,
        });
      }
      toast.success(`+${formatUSD(res.data?.commissionUSD ?? task.estimatedCommissionUSD)} credited to your balance!`);
      setActive(null);
      qc.invalidateQueries({ queryKey: ["ads-today"] });
      qc.invalidateQueries({ queryKey: ["earnings-daily"] });
      qc.invalidateQueries({ queryKey: ["earnings-history"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Verification failed");
    } finally {
      setClaiming(false);
    }
  }

  return (
    <AuthGuard>
      <AppShell>
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold text-white">Verified Ad Task Engine</h1>
              <p className="text-sm text-muted">Anti-fraud active: no VPN, one verified device per account.</p>
            </div>
            <Badge variant="gold">{Math.round((data?.commissionRate ?? 0.2) * 100)}% Eligible Commission</Badge>
          </div>

          {!data?.packageActive && (
            <Card className="border-amber-500/30 bg-amber-500/10">
              <CardContent className="flex flex-col items-start justify-between gap-3 p-5 sm:flex-row sm:items-center">
                <div className="flex items-center gap-2 text-sm text-amber-200">
                  <AlertCircle className="h-5 w-5" /> Activate a package to unlock daily verified ads.
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" disabled={syncing} onClick={syncPendingPayments}>
                    <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
                    {syncing ? "Checking Stripe..." : "Verify Paid Package"}
                  </Button>
                  <Link href="/packages"><Button size="sm">Choose Package</Button></Link>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardContent className="flex flex-col items-center justify-between gap-6 p-6 sm:flex-row">
              <ProgressRing completed={data?.adsCompleted ?? 0} limit={data?.dailyAdsLimit ?? 0} />
              <div className="grid flex-1 grid-cols-2 gap-4 sm:grid-cols-3">
                <div><div className="text-xs text-muted">Remaining</div><div className="text-xl font-bold text-white">{data?.remainingCount ?? 0}</div></div>
                <div><div className="text-xs text-muted">Earned Today</div><div className="text-xl font-bold text-emerald">{formatUSD(data?.earnedTodayUSD ?? 0)}</div></div>
                <div><div className="text-xs text-muted">Active Tier</div><div className="text-xl font-bold text-venus-light">{data?.packageName || "None"}</div></div>
              </div>
            </CardContent>
          </Card>

          {active && (
            <Card className="active-glow">
              <CardHeader>
                <CardTitle>{active.title}</CardTitle>
                <CardDescription>{active.advertiser} • {active.category}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between text-xs text-muted">
                  <span className="flex items-center gap-1.5"><Clock className="h-4 w-4 text-venus-light" /> {elapsed}s / {active.durationSeconds}s</span>
                  <span className="flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5 text-emerald" /> Turnstile + FingerprintJS</span>
                </div>
                <Progress value={(elapsed / active.durationSeconds) * 100} />
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" onClick={() => setActive(null)}>Cancel</Button>
                  <Button variant="emerald" disabled={elapsed < active.durationSeconds || claiming} onClick={() => claim(active)}>
                    {claiming ? "Verifying..." : elapsed < active.durationSeconds ? `Wait ${active.durationSeconds - elapsed}s` : `Verify & Claim ${formatUSD(active.estimatedCommissionUSD)}`}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {(data?.tasks ?? []).map((task) => (
              <Card key={task.id}>
                <CardHeader className="pb-3">
                  <div className="flex justify-between"><Badge variant="muted">{task.category}</Badge><span className="text-xs text-muted">{task.durationSeconds}s</span></div>
                  <CardTitle className="mt-2 text-base">{task.title}</CardTitle>
                  <CardDescription>{task.advertiser}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between rounded-xl bg-obsidian/60 p-3 text-xs">
                    <span className="text-muted">Est. Share</span>
                    <strong className="text-emerald">+{formatUSD(task.estimatedCommissionUSD)}</strong>
                  </div>
                  <Button
                    size="sm"
                    className="w-full"
                    disabled={!data?.packageActive || (data?.remainingCount ?? 0) <= 0}
                    onClick={() => setActive(task)}
                  >
                    <PlayCircle className="h-4 w-4" /> Start
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </AppShell>
    </AuthGuard>
  );
}
