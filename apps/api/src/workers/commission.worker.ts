import { Worker } from "bullmq";
import { Prisma } from "@prisma/client";
import { prisma } from "../config/db";
import { bullConnection } from "../config/redis";
import { AdTaskEventModel } from "../models/mongo";
import { centsToDecimal, centsToString, computeCommissionCents } from "../utils/money";
import { logger } from "../utils/logger";

export interface CommissionJobData {
  userId: string;
  adId: string;
  adEventId: string;
  verifiedRevenueUSD: string;
  revenueSource: string;
  advertiser: string;
  dateUTC: string;
}

/**
 * commissionQueue Worker:
 * Executes atomic PostgreSQL transaction with SELECT ... FOR UPDATE on User row,
 * calculates 20% (or package.commissionRate) of verified eligible revenue,
 * increments availableUSD + totalEarnedUSD, writes Transaction(AD_COMMISSION),
 * and updates AdProgress (adsCompleted+1, earnedToday).
 */
export function createCommissionWorker() {
  const worker = new Worker<CommissionJobData>(
    "commissionQueue",
    async (job) => {
      const data = job.data;

      const result = await prisma.$transaction(async (tx) => {
        const [lockedUser] = await tx.$queryRaw<
          Array<{
            id: string;
            activePackageId: string | null;
            packageStatus: string;
            packageExpiresAt: Date | null;
            isFlagged: boolean;
          }>
        >(
          Prisma.sql`SELECT "id", "activePackageId", "packageStatus", "packageExpiresAt", "isFlagged" FROM "User" WHERE "id" = ${data.userId}::uuid FOR UPDATE`
        );

        if (!lockedUser || lockedUser.isFlagged) {
          throw new Error("User unavailable or flagged");
        }
        if (
          !lockedUser.activePackageId ||
          lockedUser.packageStatus !== "ACTIVE" ||
          !lockedUser.packageExpiresAt ||
          lockedUser.packageExpiresAt <= new Date()
        ) {
          throw new Error("User does not have an active package");
        }

        const [pkg, setting] = await Promise.all([
          tx.package.findUnique({ where: { id: lockedUser.activePackageId } }),
          tx.systemSetting.findUnique({ where: { id: 1 } }),
        ]);
        if (!pkg) throw new Error("Package missing");

        const commissionRate = Number(pkg.commissionRate?.toString() ?? setting?.commissionRate?.toString() ?? 0.2);
        const commissionCents = computeCommissionCents(data.verifiedRevenueUSD, commissionRate);
        if (commissionCents <= 0) throw new Error("Calculated commission is zero");

        const commissionDec = centsToDecimal(commissionCents);
        const commissionStr = centsToString(commissionCents);

        const progress = await tx.adProgress.upsert({
          where: { userId_date: { userId: data.userId, date: data.dateUTC } },
          update: {},
          create: { userId: data.userId, date: data.dateUTC, adsCompleted: 0, adsLimit: pkg.dailyAds, earnedToday: "0.00" },
        });

        if (progress.adsCompleted >= pkg.dailyAds) {
          throw new Error("Daily ad limit already reached");
        }

        await tx.adProgress.update({
          where: { id: progress.id },
          data: {
            adsCompleted: { increment: 1 },
            adsLimit: pkg.dailyAds,
            earnedToday: { increment: commissionDec },
          },
        });

        await tx.user.update({
          where: { id: data.userId },
          data: {
            availableUSD: { increment: commissionDec },
            totalEarnedUSD: { increment: commissionDec },
          },
        });

        const txn = await tx.transaction.create({
          data: {
            userId: data.userId,
            type: "AD_COMMISSION",
            amountUSD: commissionDec,
            status: "COMPLETED",
            gatewayRef: data.adEventId,
            metadata: {
              adId: data.adId,
              advertiser: data.advertiser,
              verifiedRevenueUSD: data.verifiedRevenueUSD,
              commissionRate,
              revenueSource: data.revenueSource,
              dateUTC: data.dateUTC,
            },
          },
        });

        return { txnId: txn.txnId, commissionUSD: commissionStr, commissionRate };
      });

      await AdTaskEventModel.updateOne(
        { _id: data.adEventId },
        { $set: { "metadata.creditedCommissionUSD": result.commissionUSD, "metadata.txnId": result.txnId } }
      ).catch(() => {});

      logger.info({ jobId: job.id, userId: data.userId, ...result }, "Commission credited");
      return result;
    },
    { connection: bullConnection, concurrency: 5 }
  );

  worker.on("failed", async (job, err) => {
    logger.error({ jobId: job?.id, err: err.message }, "commissionQueue job failed");
    if (job?.data?.adEventId) {
      await AdTaskEventModel.updateOne(
        { _id: job.data.adEventId },
        { $set: { eventType: "REJECTED", "metadata.error": err.message } }
      ).catch(() => {});
    }
  });

  return worker;
}
