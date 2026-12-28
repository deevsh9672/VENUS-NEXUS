import { Prisma, type WithdrawalMethod } from "@prisma/client";
import { prisma } from "../config/db";
import {
  getUtcDateKey,
  redis,
  REDIS_KEYS,
  releaseDailyWithdrawal,
  reserveDailyWithdrawal,
} from "../config/redis";
import { FraudEventModel } from "../models/mongo";
import { withdrawalRepository } from "../repositories/withdrawal.repository";
import { systemRepository } from "../repositories/system.repository";
import { notificationQueue } from "../workers/queues";
import { AppError, ForbiddenError, NotFoundError } from "../utils/errors";
import { centsToDecimal, centsToString, formatMoney, toCents } from "../utils/money";
import { newUUID } from "../utils/uuid";

export async function getWithdrawalLimits(userId: string) {
  const dateUTC = getUtcDateKey();
  const [limitRow, redisGlobalRaw, redisUserRaw] = await Promise.all([
    systemRepository.getLimit(),
    redis.get(REDIS_KEYS.dailyGlobalWithdrawal(dateUTC)).catch(() => null),
    redis.get(REDIS_KEYS.dailyUserWithdrawal(userId, dateUTC)).catch(() => null),
  ]);

  const capCents = toCents(limitRow?.dailyGlobalWithdrawalCap ?? "50000.00");
  const minCents = toCents(limitRow?.minWithdrawal ?? "2000.00");
  const pgUsedCents = toCents(limitRow?.dailyUsedAmount ?? "0.00");
  const redisUsedCents = redisGlobalRaw ? Number(redisGlobalRaw) : pgUsedCents;
  const globalUsedCents = Math.max(pgUsedCents, redisUsedCents);
  const userUsedCents = redisUserRaw ? Number(redisUserRaw) : 0;

  return {
    minWithdrawalUSD: centsToString(minCents),
    dailyGlobalWithdrawalCapUSD: centsToString(capCents),
    dailyUsedAmountUSD: centsToString(globalUsedCents),
    remainingGlobalCapUSD: centsToString(Math.max(0, capCents - globalUsedCents)),
    userUsedTodayUSD: centsToString(userUsedCents),
    resetTimeUTC: (limitRow?.resetTimeUTC ?? new Date()).toISOString(),
  };
}

/**
 * MOST CRITICAL — ATOMIC WITHDRAWAL ENGINE
 * 1. Zod already validated amount >= 2000, method, payoutDetails
 * 2. Check KYC === VERIFIED and user not flagged
 * 3. Execute Redis Lua script reserveDailyWithdrawal (atomic global + per-user $50,000 cap)
 * 4. Inside PostgreSQL ACID transaction:
 *    - SELECT * FROM "User" WHERE id=$1 FOR UPDATE
 *    - SELECT * FROM "SystemLimit" WHERE id=1 FOR UPDATE
 *    - Re-check availableUSD >= amount (verified eligible earnings ONLY; pending/unverified excluded)
 *    - Re-check SystemLimit.dailyUsedAmount + amount <= dailyGlobalWithdrawalCap
 *    - Decrement availableUSD, increment pendingUSD
 *    - Increment SystemLimit.dailyUsedAmount
 *    - Create Withdrawal (ADMIN_REVIEW) + Transaction (WITHDRAWAL, PENDING)
 *    - Write AuditLog
 * 5. If PG fails -> Redis releaseDailyWithdrawal rollback!
 * 6. Enqueue admin notification.
 */
export async function requestWithdrawal(params: {
  userId: string;
  amountUSD: number;
  method: WithdrawalMethod;
  payoutDetails: Record<string, unknown>;
  deviceFingerprint: string;
  ip: string;
}) {
  const dateUTC = getUtcDateKey();
  const amountCents = toCents(params.amountUSD);
  const amountStr = centsToString(amountCents);
  const amountDec = centsToDecimal(amountCents);

  const [limitRow, user] = await Promise.all([
    systemRepository.getLimit(),
    prisma.user.findUnique({
      where: { id: params.userId },
      select: { id: true, kycStatus: true, isFlagged: true, availableUSD: true, email: true, name: true },
    }),
  ]);

  if (!user) throw new NotFoundError("Account not found");

  const minCents = toCents(limitRow?.minWithdrawal ?? "2000.00");
  const capCents = toCents(limitRow?.dailyGlobalWithdrawalCap ?? "50000.00");

  if (amountCents < minCents) {
    throw new AppError(`Minimum withdrawal is $${centsToString(minCents)} USD`, 400, "BELOW_MINIMUM");
  }

  if (user.kycStatus !== "VERIFIED") {
    await FraudEventModel.create({
      userId: params.userId,
      type: "VELOCITY",
      severity: "MEDIUM",
      details: { reason: "Withdrawal requested with unverified KYC", kycStatus: user.kycStatus, ip: params.ip },
    }).catch(() => {});
    throw new ForbiddenError("KYC must be VERIFIED before requesting withdrawals", "KYC_NOT_VERIFIED");
  }

  if (user.isFlagged) {
    throw new ForbiddenError("Account is flagged for compliance review", "ACCOUNT_FLAGGED");
  }

  // Step 4: Atomic Redis Lua reserve BEFORE PostgreSQL transaction
  const reservation = await reserveDailyWithdrawal({
    userId: params.userId,
    dateUTC,
    amountCents,
    globalCapCents: capCents,
    userCapCents: capCents,
  });

  if (!reservation.ok) {
    await FraudEventModel.create({
      userId: params.userId,
      type: "VELOCITY",
      severity: "MEDIUM",
      details: { reason: reservation.code, attemptedUSD: amountStr, ip: params.ip },
    }).catch(() => {});
    throw new AppError("Daily $50,000 limit reached", 400, reservation.code);
  }

  // Step 5: PostgreSQL ACID Transaction with row-level locks
  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const [lockedUser] = await tx.$queryRaw<
          Array<{
            id: string;
            availableUSD: Prisma.Decimal;
            pendingUSD: Prisma.Decimal;
            kycStatus: string;
            isFlagged: boolean;
          }>
        >(
          Prisma.sql`SELECT "id", "availableUSD", "pendingUSD", "kycStatus", "isFlagged" FROM "User" WHERE "id" = ${params.userId}::uuid FOR UPDATE`
        );

        const [lockedLimit] = await tx.$queryRaw<
          Array<{
            id: number;
            dailyGlobalWithdrawalCap: Prisma.Decimal;
            dailyUsedAmount: Prisma.Decimal;
            resetTimeUTC: Date;
            minWithdrawal: Prisma.Decimal;
          }>
        >(Prisma.sql`SELECT * FROM "SystemLimit" WHERE "id" = 1 FOR UPDATE`);

        if (!lockedUser) throw new NotFoundError("Account not found");
        if (!lockedLimit) throw new AppError("SystemLimit singleton missing", 500, "SYSTEM_LIMIT_MISSING");
        if (lockedUser.kycStatus !== "VERIFIED") {
          throw new ForbiddenError("KYC must be VERIFIED", "KYC_NOT_VERIFIED");
        }
        if (lockedUser.isFlagged) {
          throw new ForbiddenError("Account is flagged", "ACCOUNT_FLAGGED");
        }

        if (toCents(lockedUser.availableUSD) < amountCents) {
          throw new AppError("Insufficient available funds", 400, "INSUFFICIENT_FUNDS");
        }

        // Verify funds come strictly from VERIFIED eligible earnings (completed AD_COMMISSION + approved REFERRAL_BONUS)
        const [verifiedEarned, committedWithdrawals] = await Promise.all([
          tx.transaction.aggregate({
            where: {
              userId: params.userId,
              type: { in: ["AD_COMMISSION", "REFERRAL_BONUS"] },
              status: { in: ["COMPLETED", "APPROVED"] },
            },
            _sum: { amountUSD: true },
          }),
          tx.withdrawal.aggregate({
            where: {
              userId: params.userId,
              status: { in: ["REQUESTED", "KYC_HOLD", "ADMIN_REVIEW", "APPROVED", "PAID"] },
            },
            _sum: { amountUSD: true },
          }),
        ]);

        const eligibleBalanceCents =
          toCents(verifiedEarned._sum.amountUSD ?? 0) - toCents(committedWithdrawals._sum.amountUSD ?? 0);
        if (eligibleBalanceCents < amountCents) {
          throw new ForbiddenError(
            "Requested amount exceeds verified eligible earnings (pending/unverified balances excluded).",
            "INELIGIBLE_BALANCE"
          );
        }

        // Handle UTC day rollover inside PG row lock
        const now = new Date();
        let currentUsedCents = toCents(lockedLimit.dailyUsedAmount);
        let resetTimeUTC = lockedLimit.resetTimeUTC;
        if (now >= lockedLimit.resetTimeUTC) {
          currentUsedCents = 0;
          resetTimeUTC = new Date(
            Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0, 0)
          );
        }

        const pgCapCents = toCents(lockedLimit.dailyGlobalWithdrawalCap);
        if (currentUsedCents + amountCents > pgCapCents) {
          throw new AppError("Daily $50,000 limit reached", 400, "GLOBAL_CAP_EXCEEDED");
        }

        // Atomic balance mutation: availableUSD -> pendingUSD
        const updatedUser = await tx.user.update({
          where: { id: params.userId },
          data: {
            availableUSD: { decrement: amountDec },
            pendingUSD: { increment: amountDec },
          },
          select: { availableUSD: true, pendingUSD: true },
        });

        await tx.systemLimit.update({
          where: { id: 1 },
          data: {
            dailyUsedAmount: centsToDecimal(currentUsedCents + amountCents),
            resetTimeUTC,
          },
        });

        const withdrawalId = newUUID();
        const withdrawal = await tx.withdrawal.create({
          data: {
            withdrawalId,
            userId: params.userId,
            amountUSD: amountDec,
            method: params.method,
            payoutDetails: params.payoutDetails as any,
            status: "ADMIN_REVIEW",
            riskCheckPassed: true,
            requestedDateUTC: dateUTC,
          },
        });

        const txn = await tx.transaction.create({
          data: {
            userId: params.userId,
            type: "WITHDRAWAL",
            amountUSD: amountDec,
            status: "PENDING",
            gatewayRef: withdrawalId,
            metadata: { method: params.method, revenueSource: "VERIFIED_ELIGIBLE_EARNINGS", dateUTC },
          },
        });

        await tx.auditLog.create({
          data: {
            actorId: params.userId,
            action: "WITHDRAWAL_REQUESTED",
            entity: "Withdrawal",
            after: { withdrawalId, amountUSD: amountStr, method: params.method, status: "ADMIN_REVIEW" },
            ip: params.ip,
          },
        });

        return {
          withdrawal: {
            id: withdrawal.id,
            withdrawalId: withdrawal.withdrawalId,
            amountUSD: formatMoney(withdrawal.amountUSD),
            method: withdrawal.method,
            status: withdrawal.status,
            riskCheckPassed: withdrawal.riskCheckPassed,
            createdAt: withdrawal.createdAt.toISOString(),
          },
          transactionId: txn.txnId,
          balances: {
            availableUSD: formatMoney(updatedUser.availableUSD),
            pendingUSD: formatMoney(updatedUser.pendingUSD),
          },
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 10000 }
    );

    await notificationQueue
      .add("admin-withdrawal-alert", {
        withdrawalId: result.withdrawal.withdrawalId,
        amountUSD: amountStr,
        userEmail: user.email,
      })
      .catch(() => {});

    return result;
  } catch (err) {
    // Step 6: CRITICAL — Roll back Redis Lua counter immediately!
    await releaseDailyWithdrawal({ userId: params.userId, dateUTC, amountCents }).catch(() => {});
    throw err;
  }
}

export async function getWithdrawalHistory(userId: string, page = 1, limit = 20) {
  const { items, total } = await withdrawalRepository.list(
    { userId },
    (page - 1) * limit,
    limit,
    false
  );
  return {
    items: items.map((w: any) => ({
      id: w.id,
      withdrawalId: w.withdrawalId,
      amountUSD: formatMoney(w.amountUSD),
      method: w.method,
      status: w.status,
      riskCheckPassed: w.riskCheckPassed,
      payoutTxnId: w.payoutTxnId,
      rejectionReason: w.rejectionReason,
      createdAt: w.createdAt.toISOString(),
      updatedAt: w.updatedAt.toISOString(),
    })),
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}
