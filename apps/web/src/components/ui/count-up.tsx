"use client";

import React, { useEffect, useState } from "react";

export function CountUp({
  value,
  prefix = "$",
  decimals = 2,
  duration = 700,
  className = "",
}: {
  value: number;
  prefix?: string;
  decimals?: number;
  duration?: number;
  className?: string;
}) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const startVal = 0;
    const endVal = Number.isFinite(value) ? value : 0;
    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(startVal + (endVal - startVal) * eased);
      if (progress < 1) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(display);

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {formatted}
    </span>
  );
}
