"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, Film, Play, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api";
import { getDeviceFingerprint, getDevTurnstileToken } from "@/lib/fingerprint";
import { useAuthStore } from "@/store/auth.store";
import type { UserProfile } from "@/lib/types";
import { formatUSD } from "@/lib/utils";
import { AuthGuard } from "@/components/layout/auth-guard";
import { AppShell } from "@/components/layout/app-shell";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProgressRing } from "@/components/ui/progress-ring";
import { AdVideoPlayer, extractYouTubeId, type VideoAdTask } from "@/components/ads/ad-video-player";
import { BrandMark, type BrandKey } from "@/components/ads/brand-mark";

interface RawAdTask {
  id: string;
  title: string;
  advertiser: string;
  category: string;
  durationSeconds: number;
  eligibleRevenueUSD: string;
  estimatedCommissionUSD: string;
  targetUrl: string;
  brandKey?: BrandKey;
  brandName?: string;
  tagline?: string;
  accentColor?: string;
  secondaryColor?: string;
  ctaLabel?: string;
  videoUrl?: string | null;
  scenes?: VideoAdTask["scenes"];
}

interface AdsPayload {
  packageActive: boolean;
  packageName: string | null;
  dailyAdsLimit: number;
  adsCompleted: number;
  remainingCount: number;
  earnedTodayUSD: string;
  commissionRate: number;
  tasks: RawAdTask[];
}

const KNOWN_BRANDS: BrandKey[] = [
  "amazon",
  "google",
  "microsoft",
  "apple",
  "nvidia",
  "stripe",
  "nike",
  "cocacola",
  "tesla",
  "netflix",
  "flipkart",
  "zomato",
  "swiggy",
];

function hydrateTask(raw: RawAdTask): VideoAdTask {
  const hay = `${raw.advertiser} ${raw.title}`.toLowerCase();
  const brandKey: BrandKey =
    raw.brandKey ||
    KNOWN_BRANDS.find((b) => hay.includes(b) || (b === "cocacola" && hay.includes("coca-cola"))) ||
    "generic";

  const colorMap: Record<BrandKey, [string, string]> = {
    amazon: ["#FF9900", "#146EB4"],
    google: ["#4285F4", "#34A853"],
    microsoft: ["#00A4EF", "#7FBA00"],
    apple: ["#E5E7EB", "#94A3B8"],
    nvidia: ["#76B900", "#A3E635"],
    stripe: ["#635BFF", "#00D4FF"],
    nike: ["#F97316", "#E5E7EB"],
    cocacola: ["#F40009", "#FF5C5C"],
    tesla: ["#E82127", "#94A3B8"],
    netflix: ["#E50914", "#B20710"],
    flipkart: ["#2874F0", "#FFE500"],
    zomato: ["#E23744", "#FF6B6B"],
    swiggy: ["#FC8019", "#FFB347"],
    generic: ["#F5B041", "#D4AF37"],
  };
  const [accent, secondary] = colorMap[brandKey];

  return {
    ...raw,
    brandKey,
    brandName: raw.brandName || raw.advertiser,
    tagline: raw.tagline || `${raw.category} • Official USA Brand Campaign`,
    accentColor: raw.accentColor || accent,
    secondaryColor: raw.secondaryColor || secondary,
    ctaLabel: raw.ctaLabel || "Visit Brand",
    videoUrl: raw.videoUrl ?? null,
    scenes:
      raw.scenes && raw.scenes.length > 0
        ? raw.scenes
        : [
            { kicker: raw.category.toUpperCase(), headline: raw.title, subline: `Presented by ${raw.advertiser}. Watch full duration to unlock verified reward.`, metricLabel: "SHARE", metricValue: `+${formatUSD(raw.estimatedCommissionUSD)}` },
          ],
  };
}

export default function AdsPage() {
  const qc = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);
  const playerAnchorRef = useRef<HTMLDivElement | null>(null);

  const [active, setActive] = useState<VideoAdTask | null>(null);
  const [playing, setPlaying] = useState(true);
  const [tabHidden, setTabHidden] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [claiming, setClaiming] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [category, setCategory] = useState("All");
  const [claimedIds, setClaimedIds] = useState<string[]>([]);

  const { data } = useQuery({
    queryKey: ["ads-today"],
    queryFn: async () => (await apiRequest<AdsPayload>("/ads/today")).data!,
    staleTime: 0,
  });

  const tasks = useMemo(() => (data?.tasks ?? []).map(hydrateTask), [data?.tasks]);
  const categories = useMemo(
    () => ["All", ...Array.from(new Set(tasks.map((t) => t.category)))],
    [tasks]
  );
  const filteredTasks = useMemo(
    () => (category === "All" ? tasks : tasks.filter((t) => t.category === category)),
    [tasks, category]
  );

  const activeIdx = active ? tasks.findIndex((t) => t.id === active.id) : -1;

  function openTask(task: VideoAdTask) {
    setActive(task);
    setElapsed(0);
    setPlaying(true);
    setTimeout(() => {
      playerAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  }

  function skipToNext() {
    if (tasks.length === 0) return;
    const nextIdx = activeIdx >= 0 ? (activeIdx + 1) % tasks.length : 0;
    openTask(tasks[nextIdx]);
  }

  // Track tab visibility for anti-fraud watch verification
  useEffect(() => {
    const onVis = () => setTabHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // Increment verified watch timer ONLY while playing and tab is visible
  useEffect(() => {
    if (!active || !playing || tabHidden) return;
    const id = setInterval(() => {
      setElapsed((s) => (s >= active.durationSeconds ? active.durationSeconds : s + 1));
    }, 1000);
    return () => clearInterval(id);
  }, [active, playing, tabHidden]);

  async function syncPendingPayments() {
    setSyncing(true);
    try {
      const res = await apiRequest<{
        checked: number;
        activatedCount: number;
        expiredCount: number;
        errors?: Array<{ txnId: string; reason: string }>;
        user: UserProfile | null;
      }>("/packages/verify-pending", { method: "POST" });
      if (res.data?.user) setUser(res.data.user);
      if ((res.data?.activatedCount ?? 0) > 0) {
        toast.success(`Activated ${res.data?.activatedCount} paid package(s)! Ads unlocked.`);
        qc.invalidateQueries({ queryKey: ["ads-today"] });
        qc.invalidateQueries({ queryKey: ["earnings-daily"] });
        qc.invalidateQueries({ queryKey: ["earnings-history"] });
      } else if (res.data?.errors && res.data.errors.length > 0) {
        toast.error(`Stripe error: ${res.data.errors[0].reason}`);
      } else if ((res.data?.expiredCount ?? 0) > 0) {
        toast.info(`Cleared ${res.data?.expiredCount} expired unpaid checkout(s).`);
      } else {
        toast.info(`Checked ${res.data?.checked ?? 0} pending order(s) — no completed Stripe payment found yet.`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Payment sync failed");
    } finally {
      setSyncing(false);
    }
  }

  async function claim(task: VideoAdTask, advanceToNext: boolean) {
    setClaiming(true);
    try {
      const deviceFingerprint = await getDeviceFingerprint();
      const turnstileToken = getDevTurnstileToken();
      const res = await apiRequest<{
        commissionUSD?: string;
        availableUSD?: string;
        totalEarnedUSD?: string;
        adsCompleted?: number;
        adsLimit?: number;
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

      setClaimedIds((prev) => (prev.includes(task.id) ? prev : [...prev, task.id]));
      toast.success(`+${formatUSD(res.data?.commissionUSD ?? task.estimatedCommissionUSD)} credited to your balance!`);

      await Promise.all([
        qc.invalidateQueries({ queryKey: ["ads-today"] }),
        qc.invalidateQueries({ queryKey: ["earnings-daily"] }),
        qc.invalidateQueries({ queryKey: ["earnings-history"] }),
      ]);

      const newRemaining =
        res.data?.adsLimit !== undefined && res.data?.adsCompleted !== undefined
          ? res.data.adsLimit - res.data.adsCompleted
          : Math.max(0, (data?.remainingCount ?? 1) - 1);

      if (advanceToNext && newRemaining > 0 && tasks.length > 1) {
        const nextIdx = (activeIdx + 1) % tasks.length;
        openTask(tasks[nextIdx]);
      } else {
        setActive(null);
        if (newRemaining <= 0) {
          toast.success("Daily video ad quota completed! Resets at 00:00 UTC.");
        }
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Verification failed");
    } finally {
      setClaiming(false);
    }
  }

  const quotaComplete = Boolean(data?.packageActive) && (data?.remainingCount ?? 0) <= 0;

  return (
    <AuthGuard>
      <AppShell>
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
                <Film className="h-6 w-6 text-venus-light" /> USA MNC Video Ad Theater
              </h1>
              <p className="text-sm text-muted">
                Watch official videos from Amazon, Google, Microsoft, Apple, NVIDIA, Stripe, Nike, Coca-Cola, Tesla &amp; Netflix.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="gold">{Math.round((data?.commissionRate ?? 0.2) * 100)}% Eligible Commission</Badge>
              {data?.packageActive && !quotaComplete && !active && tasks.length > 0 && (
                <Button size="sm" variant="emerald" onClick={() => openTask(tasks[0])}>
                  <Play className="h-3.5 w-3.5 fill-current" /> Start Queue
                </Button>
              )}
            </div>
          </div>

          {!data?.packageActive && (
            <Card className="border-amber-500/30 bg-amber-500/10">
              <CardContent className="flex flex-col items-start justify-between gap-3 p-5 sm:flex-row sm:items-center">
                <div className="flex items-center gap-2 text-sm text-amber-200">
                  <AlertCircle className="h-5 w-5" /> Activate a package to unlock daily verified video ads.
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

          {quotaComplete && (
            <Card className="border-emerald/40 bg-emerald/10">
              <CardContent className="flex flex-col items-start justify-between gap-3 p-5 sm:flex-row sm:items-center">
                <div className="flex items-center gap-2 text-sm font-medium text-emerald">
                  <CheckCircle2 className="h-5 w-5" /> Daily ad quota complete ({data?.adsCompleted}/{data?.dailyAdsLimit}). Next batch unlocks at 00:00 UTC.
                </div>
                <Link href="/earnings"><Button size="sm" variant="emerald">View Earnings Ledger</Button></Link>
              </CardContent>
            </Card>
          )}

          {/* Daily Quota Summary */}
          <Card>
            <CardContent className="flex flex-col items-center justify-between gap-6 p-6 sm:flex-row">
              <ProgressRing completed={data?.adsCompleted ?? 0} limit={data?.dailyAdsLimit ?? 0} />
              <div className="grid flex-1 grid-cols-2 gap-4 sm:grid-cols-3">
                <div>
                  <div className="text-xs text-muted">Remaining Today</div>
                  <div className="text-xl font-bold text-white">{data?.remainingCount ?? 0}</div>
                </div>
                <div>
                  <div className="text-xs text-muted">Earned Today</div>
                  <div className="text-xl font-bold text-emerald">{formatUSD(data?.earnedTodayUSD ?? 0)}</div>
                </div>
                <div>
                  <div className="text-xs text-muted">Active Tier</div>
                  <div className="text-xl font-bold text-venus-light">{data?.packageName || "None"}</div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Active Cinema Video Player */}
          <div ref={playerAnchorRef} className="scroll-mt-20">
            {active && (
              <AdVideoPlayer
                task={active}
                queueIndex={Math.max(0, activeIdx)}
                queueTotal={tasks.length}
                remainingQuota={data?.remainingCount ?? 0}
                elapsed={elapsed}
                playing={playing}
                onTogglePlay={() => setPlaying((p) => !p)}
                onSkipNext={skipToNext}
                onClose={() => setActive(null)}
                onClaim={(advance) => claim(active, advance)}
                claiming={claiming}
                tabHidden={tabHidden}
              />
            )}
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  category === cat
                    ? "border-venus-light/40 bg-venus-light/15 text-venus-light"
                    : "border-white/10 bg-surface text-muted hover:text-white"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Real YouTube Video Campaign Grid */}
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredTasks.map((task) => {
              const disabled = !data?.packageActive || (data?.remainingCount ?? 0) <= 0;
              const isSelected = active?.id === task.id;
              const isClaimed = claimedIds.includes(task.id);
              const ytId = extractYouTubeId(task.videoUrl);
              const thumbUrl = ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : null;

              return (
                <Card
                  key={task.id}
                  className={`group overflow-hidden transition hover:border-white/20 ${isSelected ? "active-glow" : ""}`}
                >
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => openTask(task)}
                    className="relative flex aspect-video w-full items-center justify-center overflow-hidden bg-[#0D1017] text-left disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={task.title}
                        loading="lazy"
                        className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div
                        className="absolute inset-0 opacity-45"
                        style={{
                          background: `radial-gradient(circle at 25% 25%, ${task.accentColor}, transparent 60%), radial-gradient(circle at 80% 80%, ${task.secondaryColor}, transparent 60%)`,
                        }}
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/40" />

                    {/* Top badges */}
                    <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                      <Badge variant="muted" className="bg-black/65 backdrop-blur">
                        {task.category}
                      </Badge>
                      <div className="flex items-center gap-1.5">
                        {isClaimed && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald/90 px-2 py-0.5 text-[10px] font-bold text-obsidian">
                            <CheckCircle2 className="h-3 w-3" /> Claimed
                          </span>
                        )}
                        <span className="rounded-md bg-black/80 px-2 py-0.5 font-mono text-[10px] font-semibold text-white backdrop-blur">
                          0:{String(task.durationSeconds).padStart(2, "0")} HD
                        </span>
                      </div>
                    </div>

                    {/* Center Play Button */}
                    <span
                      className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full border border-white/40 bg-black/60 text-white shadow-xl backdrop-blur transition group-hover:scale-110"
                      style={{ boxShadow: `0 0 28px ${task.accentColor}66` }}
                    >
                      <Play className="ml-0.5 h-5 w-5 fill-white" />
                    </span>

                    {/* Bottom Brand Strip */}
                    <div className="absolute inset-x-3 bottom-2.5 flex items-center gap-2">
                      <BrandMark brandKey={task.brandKey} size="sm" />
                      <span className="truncate text-xs font-bold text-white drop-shadow">
                        {task.brandName}
                      </span>
                    </div>
                  </button>

                  <CardContent className="space-y-3 p-4">
                    <div>
                      <h3 className="line-clamp-1 text-sm font-bold text-white">{task.title}</h3>
                      <p className="text-xs text-muted">{task.advertiser}</p>
                    </div>

                    <div className="flex items-center justify-between rounded-xl bg-obsidian/70 px-3 py-2 text-xs">
                      <span className="text-muted">Your 20% Share</span>
                      <strong className="font-bold tabular-nums text-emerald">
                        +{formatUSD(task.estimatedCommissionUSD)}
                      </strong>
                    </div>

                    <Button
                      size="sm"
                      variant={isSelected ? "emerald" : "gold"}
                      className="w-full"
                      disabled={disabled}
                      onClick={() => openTask(task)}
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      {isSelected ? "Now Playing" : `Watch Video (${task.durationSeconds}s)`}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </AppShell>
    </AuthGuard>
  );
}
