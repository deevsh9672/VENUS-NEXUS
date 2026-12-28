import mongoose from "mongoose";
import { env } from "./env";
import { logger } from "../utils/logger";

let isConnected = false;

/**
 * Connects to self-hosted MongoDB on KVM2 VPS with exponential retry.
 * Deployment requirement: bind_ip=127.0.0.1 and --wiredTigerCacheSizeGB 0.25.
 * Stores ONLY flexible logs: AdTaskEvent, FraudEvent, WebhookPayload, ActivityLog.
 */
export async function connectMongo(maxRetries = 5): Promise<void> {
  if (isConnected && mongoose.connection.readyState === 1) return;

  mongoose.set("strictQuery", true);

  let attempt = 0;
  while (attempt < maxRetries) {
    attempt++;
    try {
      await mongoose.connect(env.MONGODB_URI, {
        maxPoolSize: 15,
        minPoolSize: 2,
        serverSelectionTimeoutMS: 6000,
        socketTimeoutMS: 45000,
        autoIndex: env.NODE_ENV !== "production",
      });
      isConnected = true;
      logger.info({ attempt }, "MongoDB connected (logs, webhooks & fraud telemetry)");
      break;
    } catch (err) {
      logger.error({ attempt, maxRetries, err }, "MongoDB connection attempt failed");
      if (attempt >= maxRetries) throw err;
      await new Promise((r) => setTimeout(r, Math.min(attempt * 1500, 6000)));
    }
  }

  mongoose.connection.on("error", (err) => {
    logger.error({ err: err.message }, "MongoDB runtime error");
  });

  mongoose.connection.on("disconnected", () => {
    isConnected = false;
    logger.warn("MongoDB disconnected");
  });
}

export async function disconnectMongo(): Promise<void> {
  if (!isConnected) return;
  await mongoose.disconnect();
  isConnected = false;
  logger.info("MongoDB disconnected");
}
