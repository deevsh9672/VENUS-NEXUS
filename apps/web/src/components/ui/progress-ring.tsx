"use client";

import { motion } from "framer-motion";

export function ProgressRing({
  completed,
  limit,
  size = 156,
  label = "Ads Today",
}: {
  completed: number;
  limit: number;
  size?: number;
  label?: string;
}) {
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = limit > 0 ? Math.min(1, completed / limit) : 0;
  const dashOffset = circumference * (1 - ratio);

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-label={`${completed} of ${limit} ${label}`}>
        <defs>
          <linearGradient id="vnRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F5B041" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.07)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#vnRingGrad)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: dashOffset }}
          transition={{ duration: 0.85, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-2xl font-bold tabular-nums text-white">
          {completed}
          <span className="text-sm font-medium text-muted">/{limit}</span>
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-widest text-muted">{label}</span>
      </div>
    </div>
  );
}
