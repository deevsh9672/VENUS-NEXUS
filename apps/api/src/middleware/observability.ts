import type { Request, Response, NextFunction } from "express";
import crypto from "crypto";
import { prisma } from "../config/db";
import { redis } from "../config/redis";
import mongoose from "mongoose";
import { collectDefaultMetrics, Counter, Histogram, Gauge, Registry } from "prom-client";

export const metricsRegistry = new Registry();
collectDefaultMetrics({ register: metricsRegistry, prefix: "venus_nexus_" });

export const httpRequestsTotal = new Counter({
  name: "venus_nexus_http_requests_total",
  help: "Total HTTP requests processed",
  labelNames: ["method", "route", "status"],
  registers: [metricsRegistry],
});

export const httpRequestDuration = new Histogram({
  name: "venus_nexus_http_request_duration_seconds",
  help: "HTTP request latency in seconds",
  labelNames: ["method", "route", "status"],
  buckets: [0.02, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [metricsRegistry],
});

export const dailyCapUsedRatioGauge = new Gauge({
  name: "venus_nexus_daily_withdrawal_cap_ratio",
  help: "Ratio of global daily withdrawal cap currently used (0..1)",
  registers: [metricsRegistry],
});

export const queueDepthGauge = new Gauge({
  name: "venus_nexus_bullmq_queue_waiting",
  help: "Number of waiting jobs per BullMQ queue",
  labelNames: ["queue"],
  registers: [metricsRegistry],
});

export function requestIdMiddleware(req: Request, res: Response, next: NextFunction) {
  const incoming = req.headers["x-request-id"];
  const reqId = typeof incoming === "string" && incoming.trim() ? incoming.trim() : crypto.randomUUID();
  (req as any).requestId = reqId;
  res.setHeader("X-Request-ID", reqId);
  next();
}

export function metricsMiddleware(req: Request, res: Response, next: NextFunction) {
  const start = process.hrtime.bigint();
  res.on("finish", () => {
    const durationSec = Number(process.hrtime.bigint() - start) / 1e9;
    const route = req.route?.path ? `${req.baseUrl}${req.route.path}` : req.path;
    const labels = { method: req.method, route, status: String(res.statusCode) };
    httpRequestsTotal.inc(labels);
    httpRequestDuration.observe(labels, durationSec);
  });
  next();
}

export async function healthCheckHandler(_req: Request, res: Response) {
  const checks: Record<string, { status: "up" | "down"; latencyMs?: number; error?: string }> = {};

  // PostgreSQL
  const pgStart = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.postgres = { status: "up", latencyMs: Date.now() - pgStart };
  } catch (err) {
    checks.postgres = { status: "down", error: err instanceof Error ? err.message : String(err) };
  }

  // Redis
  const redisStart = Date.now();
  try {
    const pong = await redis.ping();
    checks.redis = { status: pong === "PONG" ? "up" : "down", latencyMs: Date.now() - redisStart };
  } catch (err) {
    checks.redis = { status: "down", error: err instanceof Error ? err.message : String(err) };
  }

  // MongoDB
  checks.mongodb = { status: mongoose.connection.readyState === 1 ? "up" : "down" };

  const allUp = Object.values(checks).every((c) => c.status === "up");
  res.status(allUp ? 200 : 503).json({
    success: allUp,
    service: "venus-nexus-api",
    version: process.env.npm_package_version || "2.0.0",
    uptimeSec: Math.round(process.uptime()),
    checks,
    timestamp: new Date().toISOString(),
  });
}

export async function readinessHandler(_req: Request, res: Response) {
  try {
    await Promise.all([prisma.$queryRaw`SELECT 1`, redis.ping()]);
    if (mongoose.connection.readyState !== 1) throw new Error("MongoDB not ready");
    res.status(200).json({ ready: true });
  } catch (err) {
    res.status(503).json({ ready: false, error: err instanceof Error ? err.message : String(err) });
  }
}

export async function metricsHandler(_req: Request, res: Response) {
  try {
    const limit = await prisma.systemLimit.findUnique({ where: { id: 1 } }).catch(() => null);
    if (limit) {
      const ratio = Number(limit.dailyUsedAmount.toString()) / Math.max(1, Number(limit.dailyGlobalWithdrawalCap.toString()));
      dailyCapUsedRatioGauge.set(ratio);
    }

    // Export live BullMQ queue waiting depths for alerting (withdrawal queue spikes, etc.)
    const { commissionQueue, expiryQueue, payoutQueue, notificationQueue } = await import("../workers/queues");
    const queues = [
      ["commissionQueue", commissionQueue],
      ["expiryQueue", expiryQueue],
      ["payoutQueue", payoutQueue],
      ["notificationQueue", notificationQueue],
    ] as const;
    await Promise.allSettled(
      queues.map(async ([name, q]) => {
        const waiting = await q.getWaitingCount();
        queueDepthGauge.set({ queue: name }, waiting);
      })
    );

    res.setHeader("Content-Type", metricsRegistry.contentType);
    res.send(await metricsRegistry.metrics());
  } catch (err) {
    res.status(500).send(String(err));
  }
}
