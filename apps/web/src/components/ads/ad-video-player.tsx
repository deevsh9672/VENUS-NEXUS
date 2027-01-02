"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Maximize2,
  Pause,
  Play,
  ShieldCheck,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { BrandMark, type BrandKey } from "./brand-mark";
import { Button } from "@/components/ui/button";
import { formatUSD } from "@/lib/utils";

export interface VideoScene {
  kicker: string;
  headline: string;
  subline: string;
  metricLabel: string;
  metricValue: string;
}

export interface VideoAdTask {
  id: string;
  title: string;
  advertiser: string;
  category: string;
  durationSeconds: number;
  eligibleRevenueUSD: string;
  estimatedCommissionUSD: string;
  targetUrl: string;
  brandKey: BrandKey;
  brandName: string;
  tagline: string;
  accentColor: string;
  secondaryColor: string;
  ctaLabel: string;
  videoUrl: string | null;
  scenes: VideoScene[];
}

export function extractYouTubeId(url: string | null): string | null {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

function isDirectMediaUrl(url: string | null): boolean {
  if (!url) return false;
  return /\.(mp4|webm|ogg)(\?.*)?$/i.test(url);
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

interface AdVideoPlayerProps {
  task: VideoAdTask;
  queueIndex: number;
  queueTotal: number;
  remainingQuota: number;
  elapsed: number;
  playing: boolean;
  onTogglePlay: () => void;
  onSkipNext: () => void;
  onClose: () => void;
  onClaim: (advanceToNext: boolean) => void;
  claiming: boolean;
  tabHidden: boolean;
}

export function AdVideoPlayer({
  task,
  queueIndex,
  queueTotal,
  remainingQuota,
  elapsed,
  playing,
  onTogglePlay,
  onSkipNext,
  onClose,
  onClaim,
  claiming,
  tabHidden,
}: AdVideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [muted, setMuted] = useState(true);
  const [mediaFailed, setMediaFailed] = useState(false);
  const [useFallback, setUseFallback] = useState(false);

  const ytId = useMemo(() => extractYouTubeId(task.videoUrl), [task.videoUrl]);
  const showYouTube = Boolean(ytId) && !useFallback;
  const directVideo = !showYouTube && !mediaFailed && isDirectMediaUrl(task.videoUrl);
  const progressPct = Math.min(100, (elapsed / Math.max(1, task.durationSeconds)) * 100);
  const completed = elapsed >= task.durationSeconds;
  const canAdvanceAfterClaim = remainingQuota > 1 && queueTotal > 1;

  // Storyboard motion fallback scene index
  const totalScenes = Math.max(1, task.scenes.length);
  const isIntro = elapsed < 2.2;
  const activeSceneIdx = isIntro
    ? -1
    : Math.min(
        totalScenes - 1,
        Math.floor(((elapsed - 2.2) / Math.max(1, task.durationSeconds - 2.2)) * totalScenes)
      );
  const currentScene = activeSceneIdx >= 0 ? task.scenes[activeSceneIdx] : null;

  useEffect(() => {
    setMediaFailed(false);
    setUseFallback(false);
  }, [task.id]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (playing && !tabHidden) {
      v.play().catch(() => {});
    } else {
      v.pause();
    }
  }, [playing, tabHidden]);

  function toggleFullscreen() {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      el.requestFullscreen?.().catch(() => {});
    }
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-venus-light/30 bg-[#0B0D12] shadow-2xl shadow-black/60">
      {/* Top Cinema Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] bg-[#0F1219] px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600/90 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
            <span className={`h-1.5 w-1.5 rounded-full bg-white ${playing && !tabHidden && !completed ? "animate-ping" : ""}`} />
            {completed ? "Verified" : "Now Playing"}
          </span>
          <span className="text-xs font-semibold text-white">
            Ad {queueIndex + 1} of {queueTotal}
          </span>
          <span className="hidden text-xs text-muted sm:inline">
            • {remainingQuota} daily claim{remainingQuota === 1 ? "" : "s"} remaining
          </span>
        </div>

        <div className="flex items-center gap-2">
          {ytId && (
            <button
              type="button"
              onClick={() => setUseFallback((v) => !v)}
              className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              {useFallback ? "Switch to YouTube" : "Video blocked? Fallback"}
            </button>
          )}
          <button
            type="button"
            onClick={onSkipNext}
            className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-semibold text-slate-200 transition hover:bg-white/15"
          >
            <SkipForward className="h-3 w-3" /> Next Ad
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close video player"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white transition hover:bg-white/15"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 16:9 Cinema Viewport */}
      <div
        ref={containerRef}
        className="relative aspect-video w-full overflow-hidden bg-black select-none"
      >
        {showYouTube && ytId ? (
          <iframe
            key={`${task.id}-${muted ? "m" : "u"}`}
            src={`https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&mute=${muted ? 1 : 0}&playsinline=1&rel=0&modestbranding=1&controls=1`}
            title={task.title}
            className="h-full w-full"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        ) : directVideo && task.videoUrl ? (
          <video
            ref={videoRef}
            src={task.videoUrl}
            autoPlay
            loop
            muted={muted}
            playsInline
            onError={() => setMediaFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="relative flex h-full w-full items-center justify-center overflow-hidden">
            <motion.div
              animate={{
                scale: playing && !tabHidden ? [1, 1.15, 1.05, 1] : 1,
                rotate: playing && !tabHidden ? [0, 8, -6, 0] : 0,
              }}
              transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
              className="pointer-events-none absolute -inset-24 opacity-45 blur-3xl"
              style={{
                background: `radial-gradient(circle at 30% 35%, ${task.accentColor} 0%, transparent 52%), radial-gradient(circle at 75% 70%, ${task.secondaryColor} 0%, transparent 55%)`,
              }}
            />
            <div className="relative z-10 w-full max-w-2xl px-6 text-center sm:px-10">
              <AnimatePresence mode="wait">
                {isIntro ? (
                  <motion.div
                    key="intro"
                    initial={{ opacity: 0, scale: 0.88 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 1.05 }}
                    className="flex flex-col items-center gap-4"
                  >
                    <BrandMark brandKey={task.brandKey} size="lg" />
                    <h2 className="text-2xl font-black text-white sm:text-4xl">{task.brandName}</h2>
                    <p className="text-xs text-slate-300 sm:text-sm">{task.tagline}</p>
                  </motion.div>
                ) : currentScene ? (
                  <motion.div
                    key={`scene-${activeSceneIdx}`}
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -16 }}
                    className="space-y-4"
                  >
                    <div className="text-[11px] font-bold uppercase tracking-[0.22em]" style={{ color: task.accentColor }}>
                      {currentScene.kicker}
                    </div>
                    <h2 className="text-2xl font-black text-white sm:text-4xl">{currentScene.headline}</h2>
                    <p className="mx-auto max-w-lg text-xs text-slate-200 sm:text-sm">{currentScene.subline}</p>
                    <div className="mx-auto inline-flex items-center gap-3 rounded-2xl border border-white/15 bg-black/45 px-5 py-2.5">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400">{currentScene.metricLabel}</span>
                      <span className="text-xl font-black tabular-nums" style={{ color: task.accentColor }}>{currentScene.metricValue}</span>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          </div>
        )}

        {/* Tab-Hidden Anti-Fraud Pause Overlay */}
        {tabHidden && !completed && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-black/85 text-center backdrop-blur-sm">
            <Pause className="h-10 w-10 text-venus-light" />
            <p className="text-sm font-bold text-white">Watch Timer Paused</p>
            <p className="text-xs text-slate-300">Stay on this tab to verify your ad view &amp; unlock your reward.</p>
          </div>
        )}

        {/* Completion Badge */}
        {completed && (
          <div className="pointer-events-none absolute right-3 top-3 z-20 inline-flex items-center gap-1.5 rounded-full border border-emerald/40 bg-black/75 px-3 py-1 text-xs font-semibold text-emerald backdrop-blur-md">
            <CheckCircle2 className="h-3.5 w-3.5" /> Verified • Ready to Claim
          </div>
        )}
      </div>

      {/* Verification Progress Bar + Controls */}
      <div className="space-y-3 border-t border-white/[0.06] bg-[#0D1017] px-4 py-3 sm:px-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onTogglePlay}
            disabled={completed}
            aria-label={playing ? "Pause verification timer" : "Resume verification timer"}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-40"
          >
            {playing && !completed ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${progressPct}%`,
                background: completed
                  ? "#10B981"
                  : `linear-gradient(90deg, ${task.accentColor}, #F5B041)`,
              }}
            />
          </div>
          <span className="shrink-0 font-mono text-xs tabular-nums text-slate-200">
            {formatClock(elapsed)} / {formatClock(task.durationSeconds)}
          </span>
          <button
            type="button"
            onClick={() => {
              const next = !muted;
              setMuted(next);
              if (videoRef.current) videoRef.current.muted = next;
            }}
            aria-label={muted ? "Unmute" : "Mute"}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label="Fullscreen"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Action Footer: Brand Info + Claim / Claim & Next Ad */}
        <div className="flex flex-col justify-between gap-4 border-t border-white/[0.06] pt-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <BrandMark brandKey={task.brandKey} size="md" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="truncate text-sm font-bold text-white sm:text-base">{task.title}</h3>
                <a
                  href={task.targetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden shrink-0 items-center gap-1 text-[11px] font-medium text-venus-light hover:underline sm:inline-flex"
                >
                  {task.ctaLabel} <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                <span>{task.advertiser}</span>
                <span>•</span>
                <span className="inline-flex items-center gap-1 text-emerald">
                  <ShieldCheck className="h-3.5 w-3.5" /> Real-time ledger credit
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            {completed && canAdvanceAfterClaim && (
              <Button variant="outline" size="sm" disabled={claiming} onClick={() => onClaim(false)}>
                Claim Only
              </Button>
            )}
            <Button
              variant={completed ? "emerald" : "outline"}
              disabled={!completed || claiming}
              onClick={() => onClaim(canAdvanceAfterClaim)}
            >
              {claiming ? (
                "Crediting..."
              ) : !completed ? (
                `Watch ${Math.max(0, task.durationSeconds - elapsed)}s left`
              ) : canAdvanceAfterClaim ? (
                <>
                  Claim {formatUSD(task.estimatedCommissionUSD)} &amp; Next Ad <ArrowRight className="h-4 w-4" />
                </>
              ) : (
                `Verify & Claim ${formatUSD(task.estimatedCommissionUSD)}`
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
