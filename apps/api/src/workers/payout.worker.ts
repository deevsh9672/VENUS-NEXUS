import { Worker } from "bullmq";
import { Prisma } from "@prisma/client";
import { prisma } from "../config/db";
import { bullConnection } from "../config/redis";
import { executeExternalPayout } from "../services/payout.service";
import { formatMoney } from "../utils/money";
import { logger } from "../utils/logger";

/**
 * payoutQueue Worker:
 * Processes APPROVED withdrawals -> calls Stripe Connect / PayPal Payouts ->
 * On success: atomic PG transaction sets status PAID, records payoutTxnId,
 * decrements pendingUSD, increments totalWithdrawnUSD, marks Transaction COMPLETED.
 */
export function createPayoutWorker() {
  const worker = new Worker<{ withdrawalDbId: string }>(
    "payoutQueue",
    async (job) => {
      const wd = await prisma.withdrawal.findUnique({ where: { id: job.data.withdrawalDbId } });
      if (!wd) throw new Error(`Withdrawal ${job.data.withdrawalDbId} not found`);
      if (wd.status === "PAID") return { skipped: true, reason: "already_paid" };
      if (wd.status !== "APPROVED") {
        throw new Error(`Withdrawal ${wd.withdrawalId} is ${wd.status}, expected APPROVED`);
      }

      const payout = await executeExternalPayout({
        withdrawalId: wd.withdrawalId,
        method: wd.method,
        amountUSD: formatMoney(wd.amountUSD),
        payoutDetails: (wd.payoutDetails as Record<string, unknown>) ?? {},
      });

      if (!payout.ok) {
        logger.warn(
          { withdrawalId: wd.withdrawalId, provider: payout.provider, reason: payout.error },
          "External payout deferred — remains APPROVED for manual treasury settlement"
        );
        return { settled: false, provider: payout.provider, error: payout.error };
      }

      await prisma.$transaction(async (tx) => {
        await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "User" WHERE "id" = ${wd.userId}::uuid FOR UPDATE`);

        await tx.withdrawal.update({
          where: { id: wd.id },
          data: { status: "PAID", payoutTxnId: payout.payoutTxnId },
        });

        await tx.user.update({
          where: { id: wd.userId },
          data: {
            pendingUSD: { decrement: wd.amountUSD },
            totalWithdrawnUSD: { increment: wd.amountUSD },
          },
        });

        await tx.transaction.updateMany({
          where: { gatewayRef: wd.withdrawalId, type: "WITHDRAWAL" },
          data: { status: "COMPLETED" },
        });

        await tx.auditLog.create({
          data: {
            action: "WITHDRAWAL_PAID_WORKER",
            entity: "Withdrawal",
            after: { withdrawalId: wd.withdrawalId, payoutTxnId: payout.payoutTxnId, provider: payout.provider },
          },
        });
      });

      logger.info({ withdrawalId: wd.withdrawalId, payoutTxnId: payout.payoutTxnId }, "Withdrawal PAID");
      return { settled: true, payoutTxnId: payout.payoutTxnId };
    },
    { connection: bullConnection, concurrency: 2 }
  );

  worker.on("failed", (job, err) => {
    logger.error({ jobId: job?.id, err: err.message }, "payoutQueue job failed");
  });

  return worker;
}
