import { Queue } from "bullmq";
import { bullConnection } from "../config/redis";

const defaults = {
  attempts: 3,
  backoff: { type: "exponential" as const, delay: 3000 },
  removeOnComplete: 500,
  removeOnFail: 1000,
};

export const commissionQueue = new Queue("commissionQueue", {
  connection: bullConnection,
  defaultJobOptions: defaults,
});

export const expiryQueue = new Queue("expiryQueue", {
  connection: bullConnection,
  defaultJobOptions: defaults,
});

export const payoutQueue = new Queue("payoutQueue", {
  connection: bullConnection,
  defaultJobOptions: defaults,
});

export const notificationQueue = new Queue("notificationQueue", {
  connection: bullConnection,
  defaultJobOptions: defaults,
});

export async function registerRepeatableJobs(): Promise<void> {
  // Repeatable cron: daily at 00:00 UTC
  await expiryQueue.add(
    "daily-utc-expiry-and-reset",
    {},
    {
      repeat: { pattern: "0 0 * * *", tz: "UTC" },
      jobId: "daily-utc-expiry-and-reset",
    }
  );
}
