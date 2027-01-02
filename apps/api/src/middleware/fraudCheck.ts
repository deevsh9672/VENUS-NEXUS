import type { Request, Response, NextFunction } from "express";
import { env } from "../config/env";
import { prisma } from "../config/db";
import { redis } from "../config/redis";
import { FraudEventModel } from "../models/mongo";
import { ForbiddenError } from "../utils/errors";
import { logger } from "../utils/logger";
import { extractClientIp } from "./auth";

export async function verifyTurnstile(token: string, ip: string): Promise<boolean> {
  if (!token) return false;
  if (env.NODE_ENV !== "production" && env.TURNSTILE_BYPASS_DEV) {
    return token.length >= 4;
  }
  if (!env.TURNSTILE_SECRET) return false;

  try {
    const form = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token, remoteip: ip });
    const resp = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: form,
    });
    const json = (await resp.json()) as { success?: boolean };
    return Boolean(json.success);
  } catch (err) {
    logger.error({ err: String(err) }, "Turnstile check failed");
    return false;
  }
}

/**
 * Anti-Fraud Middleware (FingerprintJS + IP drift + Cloudflare Turnstile + Velocity)
 * Writes structured FraudEvent logs to MongoDB and flags abusive accounts in PostgreSQL.
 */
export function fraudCheck(context: "AD_COMPLETION" | "WITHDRAWAL") {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const userId = req.auth?.sub;
      if (!userId) return next(new ForbiddenError("User context missing"));

      const ip = extractClientIp(req);
      const fingerprint = String(req.body?.deviceFingerprint || req.headers["x-device-fingerprint"] || "").trim();
      const turnstileToken = String(req.body?.turnstileToken || req.headers["x-turnstile-token"] || "").trim();

      // 1. Server-side Cloudflare Turnstile verification
      const validTurnstile = await verifyTurnstile(turnstileToken, ip);
      if (!validTurnstile) {
        await FraudEventModel.create({
          userId,
          type: "VELOCITY",
          severity: "HIGH",
          details: { context, reason: "TURNSTILE_FAILED", ip, deviceFingerprint: fingerprint },
        }).catch(() => {});
        return next(new ForbiddenError("Bot verification challenge failed", "TURNSTILE_FAILED"));
      }

      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, isFlagged: true, fraudScore: true, lastIP: true, lastDevice: true },
      });
      if (!user) return next(new ForbiddenError("Account not found"));

      if (user.isFlagged) {
        return next(new ForbiddenError("Account is flagged for compliance review", "ACCOUNT_FLAGGED"));
      }

      // 2. Redis Velocity Check
      const velKey = `fraud:vel:${context}:${userId}`;
      const vel = await redis.incr(velKey);
      if (vel === 1) await redis.expire(velKey, 60);
      const limit = context === "AD_COMPLETION" ? 10 : 3;
      if (vel > limit) {
        await FraudEventModel.create({
          userId,
          type: "VELOCITY",
          severity: "HIGH",
          details: { context, countPerMinute: vel, limit, ip },
        }).catch(() => {});
        await prisma.user.update({
          where: { id: userId },
          data: { fraudScore: Math.min(100, user.fraudScore + 20) },
        });
        return next(new ForbiddenError("Velocity limit exceeded", "VELOCITY_EXCEEDED"));
      }

      let scoreDelta = 0;

      // 3. Shared Device / Multi-Account detection (exclude ADMIN/SUPER_ADMIN & deduplicate score per device per 24h)
      if (fingerprint) {
        const sharedCount = await prisma.user.count({
          where: { lastDevice: fingerprint, id: { not: userId }, role: "USER" },
        });
        if (sharedCount > 0) {
          const alreadyScored = await FraudEventModel.exists({
            userId,
            type: "DEVICE_SHARED",
            "details.deviceFingerprint": fingerprint,
            createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
          }).catch(() => null);
          if (!alreadyScored) {
            scoreDelta += context === "WITHDRAWAL" ? 40 : 20;
            await FraudEventModel.create({
              userId,
              type: "DEVICE_SHARED",
              severity: "CRITICAL",
              details: { context, sharedWithAccounts: sharedCount, deviceFingerprint: fingerprint, ip },
            }).catch(() => {});
            await FraudEventModel.create({
              userId,
              type: "MULTI_ACCOUNT",
              severity: "HIGH",
              details: { context, detectedAccounts: sharedCount + 1, deviceFingerprint: fingerprint },
            }).catch(() => {});
          }
        }
      }

      // 4. IP Mismatch telemetry
      if (user.lastIP && user.lastIP !== ip) {
        scoreDelta += 5;
        await FraudEventModel.create({
          userId,
          type: "IP_MISMATCH",
          severity: "LOW",
          details: { context, previousIP: user.lastIP, currentIP: ip },
        }).catch(() => {});
      }

      const nextScore = Math.min(100, user.fraudScore + scoreDelta);
      const flagAccount = nextScore >= 75;

      await prisma.user.update({
        where: { id: userId },
        data: {
          lastIP: ip,
          ...(fingerprint ? { lastDevice: fingerprint } : {}),
          ...(scoreDelta > 0 ? { fraudScore: nextScore } : {}),
          ...(flagAccount ? { isFlagged: true } : {}),
        },
      });

      if (flagAccount && context === "WITHDRAWAL") {
        return next(new ForbiddenError("Withdrawal blocked pending anti-fraud review", "RISK_BLOCK"));
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
