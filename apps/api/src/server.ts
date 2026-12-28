import { createApp } from "./app";
import { env } from "./config/env";
import { connectDB, disconnectDB } from "./config/db";
import { connectMongo, disconnectMongo } from "./config/mongo";
import { connectRedis, disconnectRedis } from "./config/redis";
import { registerRepeatableJobs } from "./workers/queues";
import { logger } from "./utils/logger";
import { initSentry } from "./config/sentry";

initSentry();

async function bootstrap() {
  await Promise.all([connectDB(), connectMongo(), connectRedis()]);
  await registerRepeatableJobs().catch((err) => {
    logger.warn({ err: String(err) }, "Repeatable cron registration skipped/warned");
  });

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, "VENUS NEXUS API v2 listening");
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, "Shutting down API server...");
    server.close(async () => {
      await Promise.allSettled([disconnectRedis(), disconnectMongo(), disconnectDB()]);
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

bootstrap().catch((err) => {
  logger.error({ err: err instanceof Error ? err.message : String(err) }, "API bootstrap failed");
  process.exit(1);
});
