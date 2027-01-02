"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  ExternalLink,
  Maximize2,
  Pause,
  Play,
  ShieldCheck,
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

function getYouTubeEmbedUrl(url: string | null): string | null {
  if (!url) return null;
  const ytMatch = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return ytMatch ? `https://www.youtube-nocookie.com/embed/${ytMatch[1]}?autoplay=1&rel=0&modestbranding=1` : null;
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
  elapsed: number;
  playing: boolean;
  onTogglePlay: () => void;
  onClose: () => void;
  onClaim: () => void;
  claiming: boolean;
  tabHidden: boolean;
}

export function AdVideoPlayer({
  task,
  elapsed,
  playing,
  onTogglePlay,
  onClose,
  onClaim,
  claiming,
  tabHidden,
}: AdVideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [muted, setMuted] = useState(true);
  const [mediaFailed, setMediaFailed] = useState(false);

  const ytEmbed = useMemo(() => getYouTubeEmbedUrl(task.videoUrl), [task.videoUrl]);
  const directVideo = !mediaFailed && isDirectMediaUrl(task.videoUrl);
  const progressPct = Math.min(100, (elapsed / Math.max(1, task.durationSeconds)) * 100);
  const completed = elapsed >= task.durationSeconds;

  // Map elapsed time smoothly to Intro (0..2s) + campaign storyboard scenes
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

  // Subtle Web Audio chime when video finishes (only if unmuted)
  useEffect(() => {
    if (!completed || muted || typeof window === "undefined") return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } catch {
      // Ignore browser autoplay audio restrictions
    }
  }, [completed, muted]);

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
      {/* 16:9 Cinema Viewport */}
      <div
        ref={containerRef}
        className="relative aspect-video w-full overflow-hidden bg-black select-none"
      >
        {/* Mode 1: YouTube Embed if configured */}
        {ytEmbed ? (
          <iframe
            src={ytEmbed}
            title={task.title}
            className="h-full w-full"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        ) : directVideo && task.videoUrl ? (
          /* Mode 2: Native MP4/WebM streaming with auto-fallback */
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
          /* Mode 3: Built-in MNC Brand Commercial Motion Video */
          <div className="relative flex h-full w-full items-center justify-center overflow-hidden">
            {/* Animated Brand Backdrop */}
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
            {/* Subtle cinema perspective grid */}
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.12]"
              style={{
                backgroundImage:
                  "linear-gradient(rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.22) 1px, transparent 1px)",
                backgroundSize: "48px 48px",
              }}
            />
            {/* Sweeping commercial light beam */}
            {playing && !tabHidden && (
              <motion.div
                initial={{ x: "-120%" }}
                animate={{ x: "220%" }}
                transition={{ duration: 4.5, repeat: Infinity, ease: "linear" }}
                className="pointer-events-none absolute inset-y-0 w-1/3 skew-x-[-22deg] bg-gradient-to-r from-transparent via-white/[0.09] to-transparent"
              />
            )}

            {/* Animated Commercial Storyboard */}
            <div className="relative z-10 w-full max-w-2xl px-6 text-center sm:px-10">
              <AnimatePresence mode="wait">
                {isIntro ? (
                  <motion.div
                    key="intro"
                    initial={{ opacity: 0, scale: 0.85, y: 12 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 1.08, y: -12 }}
                    transition={{ duration: 0.45 }}
                    className="flex flex-col items-center gap-4"
                  >
                    <BrandMark brandKey={task.brandKey} size="lg" />
                    <div
                      className="text-xs font-bold uppercase tracking-[0.28em]"
                      style={{ color: task.accentColor }}
                    >
                      Featured Global Partner
                    </div>
                    <h2 className="text-2xl font-black tracking-tight text-white sm:text-4xl">
                      {task.brandName}
                    </h2>
                    <p className="max-w-md text-xs text-slate-300 sm:text-sm">{task.tagline}</p>
                  </motion.div>
                ) : currentScene ? (
                  <motion.div
                    key={`scene-${activeSceneIdx}`}
                    initial={{ opacity: 0, y: 22, filter: "blur(6px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={{ opacity: 0, y: -18, filter: "blur(4px)" }}
                    transition={{ duration: 0.5 }}
                    className="space-y-4"
                  >
                    <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/40 px-3.5 py-1 backdrop-blur-md">
                      <BrandMark brandKey={task.brandKey} size="sm" />
                      <span
                        className="text-[11px] font-bold uppercase tracking-[0.2em]"
                        style={{ color: task.accentColor }}
                      >
                        {currentScene.kicker}
                      </span>
                    </div>

                    <h2 className="text-2xl font-black leading-tight tracking-tight text-white sm:text-4xl">
                      {currentScene.headline}
                    </h2>

                    <p className="mx-auto max-w-lg text-xs leading-relaxed text-slate-200/90 sm:text-sm">
                      {currentScene.subline}
                    </p>

                    <div className="mx-auto inline-flex items-center gap-3 rounded-2xl border border-white/15 bg-black/45 px-5 py-2.5 backdrop-blur-md">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                        {currentScene.metricLabel}
                      </span>
                      <span
                        className="text-xl font-black tabular-nums sm:text-2xl"
                        style={{ color: task.accentColor }}
                      >
                        {currentScene.metricValue}
                      </span>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          </div>
        )}

        {/* Top Player Overlay */}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/80 via-black/30 to-transparent p-3 sm:p-4">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600/90 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              <span className={`h-1.5 w-1.5 rounded-full bg-white ${playing && !tabHidden && !completed ? "animate-ping" : ""}`} />
              {completed ? "Verified" : "Ad Playing"}
            </span>
            <span className="hidden rounded-full border border-white/15 bg-black/50 px-2.5 py-0.5 text-[10px] font-semibold text-slate-200 backdrop-blur sm:inline-flex">
              HD 1080p • Campaign Preview
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close video player"
            className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/50 text-white backdrop-blur transition hover:bg-black/80"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tab-Hidden Anti-Fraud Pause Overlay */}
        {tabHidden && !completed && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-black/80 text-center backdrop-blur-sm">
            <Pause className="h-10 w-10 text-venus-light" />
            <p className="text-sm font-bold text-white">Verification Paused</p>
            <p className="text-xs text-slate-300">Keep this tab visible to finish watching the ad.</p>
          </div>
        )}

        {/* Completion Overlay Badge */}
        {completed && (
          <div className="absolute bottom-14 right-4 z-20 hidden items-center gap-1.5 rounded-full border border-emerald/40 bg-emerald/20 px-3 py-1 text-xs font-semibold text-emerald backdrop-blur-md sm:flex">
            <CheckCircle2 className="h-3.5 w-3.5" /> Watch Verified • Ready to Claim
          </div>
        )}

        {/* Bottom Video Control Bar */}
        <div className="absolute inset-x-0 bottom-0 space-y-2 bg-gradient-to-t from-black/95 via-black/65 to-transparent px-3 pb-3 pt-6 sm:px-4">
          {/* Non-skippable progress bar */}
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/20">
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

          <div className="flex items-center justify-between gap-2 text-xs text-white">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onTogglePlay}
                disabled={completed}
                aria-label={playing ? "Pause ad" : "Play ad"}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 transition hover:bg-white/25 disabled:opacity-40"
              >
                {playing && !completed ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !muted;
                  setMuted(next);
                  if (videoRef.current) videoRef.current.muted = next;
                }}
                aria-label={muted ? "Unmute" : "Mute"}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20"
              >
                {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
              <span className="font-mono text-[11px] tabular-nums text-slate-200">
                {formatClock(elapsed)} / {formatClock(task.durationSeconds)}
              </span>
              {/* Animated equalizer bars while playing */}
              {playing && !tabHidden && !completed && (
                <span className="hidden items-end gap-[2px] sm:inline-flex" aria-hidden="true">
                  {[0, 0.15, 0.3, 0.45].map((delay, i) => (
                    <motion.span
                      key={i}
                      animate={{ height: [4, 12, 6, 14, 4] }}
                      transition={{ duration: 1, repeat: Infinity, delay }}
                      className="w-[2px] rounded-full"
                      style={{ backgroundColor: task.accentColor }}
                    />
                  ))}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <a
                href={task.targetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white transition hover:bg-white/20 sm:inline-flex"
              >
                {task.ctaLabel} <ExternalLink className="h-3 w-3" />
              </a>
              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label="Toggle fullscreen"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Action Footer */}
      <div className="flex flex-col justify-between gap-4 border-t border-white/[0.06] bg-surface p-4 sm:flex-row sm:items-center sm:px-5">
        <div className="flex items-center gap-3">
          <BrandMark brandKey={task.brandKey} size="md" />
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white sm:text-base">{task.title}</h3>
            </div>
            <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
              <span>{task.advertiser}</span>
              <span>•</span>
              <span className="inline-flex items-center gap-1 text-emerald">
                <ShieldCheck className="h-3.5 w-3.5" /> FingerprintJS + Anti-Fraud
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:justify-end">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
          <Button
            variant={completed ? "emerald" : "outline"}
            disabled={!completed || claiming}
            onClick={onClaim}
          >
            {claiming
              ? "Crediting..."
              : !completed
                ? `Watch ${Math.max(0, task.durationSeconds - elapsed)}s left`
                : `Verify & Claim ${formatUSD(task.estimatedCommissionUSD)}`}
          </Button>
        </div>
      </div>
    </div>
  );
}
