import { Worker } from "bullmq";
import { bullConnection } from "../config/redis";
import { AdTaskEventModel } from "../models/mongo";
import { creditAdCommissionAtomic } from "../services/ads.service";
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
 * Reuses creditAdCommissionAtomic() for any asynchronously queued/retried commission jobs.
 */
export function createCommissionWorker() {
  const worker = new Worker<CommissionJobData>(
    "commissionQueue",
    async (job) => {
      const result = await creditAdCommissionAtomic(job.data);
      logger.info({ jobId: job.id, userId: job.data.userId, txnId: result.txnId }, "Commission credited via worker");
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
