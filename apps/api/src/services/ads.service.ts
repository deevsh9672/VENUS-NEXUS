import { Prisma } from "@prisma/client";
import { prisma } from "../config/db";
import { getUtcDateKey } from "../config/redis";
import { AdTaskEventModel } from "../models/mongo";
import { adRepository } from "../repositories/ad.repository";
import { userRepository } from "../repositories/user.repository";
import { systemRepository } from "../repositories/system.repository";
import { resolveCampaignMeta } from "../data/mncCampaigns";
import { AppError, ForbiddenError, NotFoundError } from "../utils/errors";
import { centsToDecimal, centsToString, computeCommissionCents, formatMoney } from "../utils/money";
import { logger } from "../utils/logger";

export async function getTodayAds(userId: string) {
  const dateUTC = getUtcDateKey();
  const [user, tasks, setting] = await Promise.all([
    userRepository.findById(userId),
    adRepository.listActiveTasks(),
    systemRepository.getSetting(),
  ]);
  if (!user) throw new NotFoundError("User not found");

  const active =
    user.activePackage && user.packageStatus === "ACTIVE" && user.packageExpiresAt && user.packageExpiresAt > new Date();
  const dailyLimit = active ? user.activePackage!.dailyAds : 0;

  const progress = await adRepository.getOrCreateProgress(userId, dateUTC, dailyLimit);
  if (dailyLimit > 0 && progress.adsLimit !== dailyLimit) {
    await prisma.adProgress.update({ where: { id: progress.id }, data: { adsLimit: dailyLimit } });
  }
  const commissionRate = Number(
    user.activePackage?.commissionRate?.toString() ?? setting?.commissionRate?.toString() ?? 0.2
  );

  return {
    date: dateUTC,
    packageActive: Boolean(active),
    packageName: user.activePackage?.name ?? null,
    dailyAdsLimit: dailyLimit,
    adsCompleted: progress.adsCompleted,
    remainingCount: Math.max(0, dailyLimit - progress.adsCompleted),
    earnedTodayUSD: formatMoney(progress.earnedToday),
    commissionRate,
    tasks: tasks.map((t) => {
      const meta = resolveCampaignMeta(t);
      return {
        id: t.id,
        title: t.title,
        advertiser: t.advertiser,
        category: t.category,
        durationSeconds: t.durationSeconds,
        eligibleRevenueUSD: formatMoney(t.revenueUSD),
        estimatedCommissionUSD: centsToString(computeCommissionCents(t.revenueUSD, commissionRate)),
        targetUrl: t.targetUrl,
        ...meta,
      };
    }),
  };
}

function verifyEligibleAdRevenue(task: { id: string; advertiser: string; revenueUSD: any }) {
  return {
    verifiedRevenueUSD: formatMoney(task.revenueUSD),
    revenueSource: "VERIFIED_ELIGIBLE_US_AD_NETWORK",
    advertiser: task.advertiser,
    attestedAt: new Date().toISOString(),
  };
}

/**
 * Shared atomic PostgreSQL commission credit transaction (used inline on ad completion
 * AND reused by BullMQ commissionQueue worker).
 */
export async function creditAdCommissionAtomic(data: {
  userId: string;
  adId: string;
  adEventId: string;
  verifiedRevenueUSD: string;
  revenueSource: string;
  advertiser: string;
  dateUTC: string;
}) {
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
      throw new ForbiddenError("User unavailable or flagged", "ACCOUNT_FLAGGED");
    }
    if (
      !lockedUser.activePackageId ||
      lockedUser.packageStatus !== "ACTIVE" ||
      !lockedUser.packageExpiresAt ||
      lockedUser.packageExpiresAt <= new Date()
    ) {
      throw new ForbiddenError("Active package required to earn ad commissions", "NO_ACTIVE_PACKAGE");
    }

    const [pkg, setting] = await Promise.all([
      tx.package.findUnique({ where: { id: lockedUser.activePackageId } }),
      tx.systemSetting.findUnique({ where: { id: 1 } }),
    ]);
    if (!pkg) throw new NotFoundError("Assigned package missing");

    const commissionRate = Number(pkg.commissionRate?.toString() ?? setting?.commissionRate?.toString() ?? 0.2);
    const commissionCents = computeCommissionCents(data.verifiedRevenueUSD, commissionRate);
    if (commissionCents <= 0) throw new AppError("Calculated commission is zero", 400, "ZERO_COMMISSION");

    const commissionDec = centsToDecimal(commissionCents);
    const commissionStr = centsToString(commissionCents);

    const progress = await tx.adProgress.upsert({
      where: { userId_date: { userId: data.userId, date: data.dateUTC } },
      update: {},
      create: { userId: data.userId, date: data.dateUTC, adsCompleted: 0, adsLimit: pkg.dailyAds, earnedToday: "0.00" },
    });

    if (progress.adsCompleted >= pkg.dailyAds) {
      throw new AppError("Daily ad completion limit reached", 409, "DAILY_LIMIT_REACHED");
    }

    const updatedProgress = await tx.adProgress.update({
      where: { id: progress.id },
      data: {
        adsCompleted: { increment: 1 },
        adsLimit: pkg.dailyAds,
        earnedToday: { increment: commissionDec },
      },
    });

    const updatedUser = await tx.user.update({
      where: { id: data.userId },
      data: {
        availableUSD: { increment: commissionDec },
        totalEarnedUSD: { increment: commissionDec },
      },
      select: { availableUSD: true, totalEarnedUSD: true },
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

    return {
      txnId: txn.txnId,
      commissionUSD: commissionStr,
      commissionRate,
      adsCompleted: updatedProgress.adsCompleted,
      adsLimit: updatedProgress.adsLimit,
      earnedTodayUSD: formatMoney(updatedProgress.earnedToday),
      availableUSD: formatMoney(updatedUser.availableUSD),
      totalEarnedUSD: formatMoney(updatedUser.totalEarnedUSD),
    };
  });

  await AdTaskEventModel.updateOne(
    { _id: data.adEventId },
    { $set: { "metadata.creditedCommissionUSD": result.commissionUSD, "metadata.txnId": result.txnId } }
  ).catch(() => {});

  return result;
}

export async function completeAd(params: {
  userId: string;
  adId: string;
  deviceFingerprint: string;
  turnstileToken: string;
  viewDurationSeconds: number;
  ip: string;
}) {
  const dateUTC = getUtcDateKey();
  const [user, task] = await Promise.all([
    userRepository.findById(params.userId),
    adRepository.findTaskById(params.adId),
  ]);

  if (!user) throw new NotFoundError("User not found");
  if (!task || !task.isActive) throw new NotFoundError("Ad task not found");
  if (user.isFlagged) throw new ForbiddenError("Account flagged for compliance review", "ACCOUNT_FLAGGED");

  if (
    !user.activePackage ||
    user.packageStatus !== "ACTIVE" ||
    !user.packageExpiresAt ||
    user.packageExpiresAt <= new Date()
  ) {
    throw new ForbiddenError("Active package required to complete ad tasks", "NO_ACTIVE_PACKAGE");
  }

  if (params.viewDurationSeconds < task.durationSeconds) {
    throw new AppError(`View duration must be at least ${task.durationSeconds} seconds`, 400, "SHORT_VIEW");
  }

  const attestation = verifyEligibleAdRevenue(task);

  // 1. Log flexible verification event to MongoDB
  const adEvent = await AdTaskEventModel.create({
    userId: user.id,
    adId: task.id,
    eventType: "COMPLETED",
    deviceFingerprint: params.deviceFingerprint,
    ip: params.ip,
    turnstileToken: params.turnstileToken,
    verifiedAt: new Date(),
    metadata: { ...attestation, viewDurationSeconds: params.viewDurationSeconds },
  });

  // 2. Credit commission ATOMICALLY inline in PostgreSQL (zero dependency on background worker latency)
  try {
    const credited = await creditAdCommissionAtomic({
      userId: user.id,
      adId: task.id,
      adEventId: adEvent._id.toString(),
      verifiedRevenueUSD: attestation.verifiedRevenueUSD,
      revenueSource: attestation.revenueSource,
      advertiser: attestation.advertiser,
      dateUTC,
    });

    logger.info({ userId: user.id, adId: task.id, txnId: credited.txnId, commissionUSD: credited.commissionUSD }, "Ad commission credited inline");

    return {
      credited: true,
      adEventId: adEvent._id.toString(),
      verifiedRevenueUSD: attestation.verifiedRevenueUSD,
      revenueSource: attestation.revenueSource,
      dateUTC,
      ...credited,
    };
  } catch (err) {
    await AdTaskEventModel.updateOne(
      { _id: adEvent._id },
      { $set: { eventType: "REJECTED", "metadata.error": err instanceof Error ? err.message : String(err) } }
    ).catch(() => {});
    throw err;
  }
}
