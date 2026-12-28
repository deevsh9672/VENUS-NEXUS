import { connectDB, disconnectDB } from "../config/db";
import { connectMongo, disconnectMongo } from "../config/mongo";
import { connectRedis, disconnectRedis } from "../config/redis";
import { registerRepeatableJobs } from "./queues";
import { createCommissionWorker } from "./commission.worker";
import { createExpiryWorker } from "./expiry.worker";
import { createPayoutWorker } from "./payout.worker";
import { createNotificationWorker } from "./notification.worker";
import { logger } from "../utils/logger";

async function startWorkers() {
  await Promise.all([connectDB(), connectMongo(), connectRedis()]);
  await registerRepeatableJobs();

  const workers = [
    createCommissionWorker(),
    createExpiryWorker(),
    createPayoutWorker(),
    createNotificationWorker(),
  ];

  logger.info({ count: workers.length }, "VENUS NEXUS BullMQ workers online");

  const shutdown = async (signal: string) => {
    logger.info({ signal }, "Gracefully shutting down BullMQ workers...");
    await Promise.allSettled(workers.map((w) => w.close()));
    await Promise.allSettled([disconnectRedis(), disconnectMongo(), disconnectDB()]);
    process.exit(0);
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

startWorkers().catch((err) => {
  logger.error({ err: String(err) }, "Worker bootstrap failed");
  process.exit(1);
});
