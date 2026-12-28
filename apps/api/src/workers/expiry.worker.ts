import { Worker } from "bullmq";
import { prisma } from "../config/db";
import { bullConnection, getUtcDateKey, redis, REDIS_KEYS } from "../config/redis";
import { notificationQueue } from "./queues";
import { logger } from "../utils/logger";

/**
 * expiryQueue Worker (00:00 UTC daily cron):
 * - Expires packages whose packageExpiresAt <= now
 * - Sends 3-day expiry reminder notifications
 * - Resets SystemLimit.dailyUsedAmount + Redis withdrawal:daily:{dateUTC}
 * - Prepares fresh AdProgress rows for active users on new UTC day
 */
export function createExpiryWorker() {
  const worker = new Worker(
    "expiryQueue",
    async (job) => {
      const now = new Date();
      const threeDaysAhead = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
      const nextResetUTC = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0, 0)
      );
      const todayKey = getUtcDateKey(now);

      // 1. Reset daily global withdrawal counters (PG + Redis)
      await prisma.systemLimit.updateMany({
        where: { id: 1 },
        data: { dailyUsedAmount: "0.00", resetTimeUTC: nextResetUTC },
      });
      await redis.set(REDIS_KEYS.dailyGlobalWithdrawal(todayKey), "0", "EX", 172800).catch(() => {});

      // 2. Expire overdue packages
      const expired = await prisma.user.updateMany({
        where: { packageStatus: "ACTIVE", packageExpiresAt: { lte: now } },
        data: { packageStatus: "EXPIRED" },
      });

      // 3. Notify users expiring within 3 days
      const expiringSoon = await prisma.user.findMany({
        where: {
          packageStatus: "ACTIVE",
          packageExpiresAt: { gt: now, lte: threeDaysAhead },
        },
        select: { id: true, email: true, name: true, packageExpiresAt: true },
        take: 1000,
      });

      for (const u of expiringSoon) {
        await notificationQueue
          .add("package-expiry-warning", {
            userId: u.id,
            email: u.email,
            name: u.name,
            expiresAt: u.packageExpiresAt?.toISOString(),
          })
          .catch(() => {});
      }

      // 4. Reset/initialize today's AdProgress for active package holders
      const activeUsers = await prisma.user.findMany({
        where: { packageStatus: "ACTIVE", activePackageId: { not: null } },
        select: { id: true, activePackage: { select: { dailyAds: true } } },
      });

      if (activeUsers.length > 0) {
        await prisma.adProgress.createMany({
          data: activeUsers.map((u) => ({
            userId: u.id,
            date: todayKey,
            adsCompleted: 0,
            adsLimit: u.activePackage?.dailyAds ?? 25,
            earnedToday: "0.00",
          })),
          skipDuplicates: true,
        });
      }

      logger.info(
        {
          jobId: job.id,
          expiredCount: expired.count,
          warningsQueued: expiringSoon.length,
          adProgressInitialized: activeUsers.length,
          dateUTC: todayKey,
        },
        "Daily 00:00 UTC rollover completed"
      );
    },
    { connection: bullConnection, concurrency: 1 }
  );

  worker.on("failed", (job, err) => {
    logger.error({ jobId: job?.id, err: err.message }, "expiryQueue job failed");
  });

  return worker;
}
