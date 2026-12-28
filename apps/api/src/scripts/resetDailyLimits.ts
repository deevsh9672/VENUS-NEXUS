import "dotenv/config";
import { connectDB, disconnectDB, prisma } from "../config/db";
import { connectRedis, disconnectRedis, getUtcDateKey, redis, REDIS_KEYS } from "../config/redis";
import { logger } from "../utils/logger";

/**
 * Operational script to reset UTC daily withdrawal counters in both PostgreSQL & Redis.
 * Usage: npm run limits:reset
 */
async function main() {
  await Promise.all([connectDB(), connectRedis()]);
  const now = new Date();
  const dateUTC = getUtcDateKey(now);
  const nextReset = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0, 0)
  );

  await prisma.systemLimit.update({
    where: { id: 1 },
    data: { dailyUsedAmount: "0.00", resetTimeUTC: nextReset },
  });

  await redis.set(REDIS_KEYS.dailyGlobalWithdrawal(dateUTC), "0", "EX", 172800);
  logger.info({ dateUTC, nextReset: nextReset.toISOString() }, "Daily withdrawal limits reset cleanly");

  await Promise.allSettled([disconnectRedis(), disconnectDB()]);
}

main().catch((err) => {
  logger.error({ err: String(err) }, "resetDailyLimits failed");
  process.exit(1);
});
