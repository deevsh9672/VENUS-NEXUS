import fs from "fs";
import path from "path";
import Redis, { type RedisOptions } from "ioredis";
import { env } from "./env";
import { logger } from "../utils/logger";

const redisOptions: RedisOptions = {
  maxRetriesPerRequest: null, // Required for BullMQ connection reuse
  enableReadyCheck: true,
  lazyConnect: true,
  retryStrategy(times) {
    return Math.min(times * 250, 3000);
  },
};

export interface VenusRedisClient extends Redis {
  reserveWithdrawal(
    globalKey: string,
    userKey: string,
    amountCents: number,
    globalCapCents: number,
    userCapCents: number,
    ttlSeconds: number
  ): Promise<[number, number | string, number]>;
  releaseWithdrawal(
    globalKey: string,
    userKey: string,
    amountCents: number
  ): Promise<[number, number, number]>;
}

const reserveLua = fs.readFileSync(
  path.join(__dirname, "..", "redis", "lua", "reserveWithdrawal.lua"),
  "utf8"
);
const releaseLua = fs.readFileSync(
  path.join(__dirname, "..", "redis", "lua", "releaseWithdrawal.lua"),
  "utf8"
);

export const redis = new Redis(env.REDIS_URL, redisOptions) as VenusRedisClient;
export const bullConnection = new Redis(env.REDIS_URL, redisOptions);

redis.defineCommand("reserveWithdrawal", {
  numberOfKeys: 2,
  lua: reserveLua,
});

redis.defineCommand("releaseWithdrawal", {
  numberOfKeys: 2,
  lua: releaseLua,
});

redis.on("error", (err) => logger.error({ err: err.message }, "Redis client error"));
bullConnection.on("error", (err) => logger.error({ err: err.message }, "BullMQ Redis error"));

export async function connectRedis(): Promise<void> {
  if (redis.status === "wait") await redis.connect();
  if (bullConnection.status === "wait") await bullConnection.connect();
  await redis.ping();
  logger.info("Redis connected (atomic Lua locks, cache & BullMQ)");
}

export async function disconnectRedis(): Promise<void> {
  await Promise.allSettled([redis.quit(), bullConnection.quit()]);
  logger.info("Redis disconnected");
}

export const REDIS_KEYS = {
  dailyGlobalWithdrawal: (dateUTC: string) => `withdrawal:daily:${dateUTC}`,
  dailyUserWithdrawal: (userId: string, dateUTC: string) => `withdrawal:user:${userId}:${dateUTC}`,
  packagesCache: "cache:packages:active",
  systemLimitCache: "cache:system:limit",
  session: (sid: string) => `session:${sid}`,
} as const;

export function getUtcDateKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export async function reserveDailyWithdrawal(params: {
  userId: string;
  dateUTC?: string;
  amountCents: number;
  globalCapCents: number;
  userCapCents: number;
}): Promise<
  | { ok: true; newGlobalCents: number; newUserCents: number; dateUTC: string }
  | { ok: false; code: string; currentCents: number; dateUTC: string }
> {
  const dateUTC = params.dateUTC ?? getUtcDateKey();
  const globalKey = REDIS_KEYS.dailyGlobalWithdrawal(dateUTC);
  const userKey = REDIS_KEYS.dailyUserWithdrawal(params.userId, dateUTC);
  const ttlSeconds = 172800; // 48h safety TTL

  const res = await redis.reserveWithdrawal(
    globalKey,
    userKey,
    params.amountCents,
    params.globalCapCents,
    params.userCapCents,
    ttlSeconds
  );

  if (Number(res[0]) === 1) {
    return { ok: true, newGlobalCents: Number(res[1]), newUserCents: Number(res[2]), dateUTC };
  }
  return { ok: false, code: String(res[1]), currentCents: Number(res[2]), dateUTC };
}

export async function releaseDailyWithdrawal(params: {
  userId: string;
  dateUTC: string;
  amountCents: number;
}): Promise<void> {
  const globalKey = REDIS_KEYS.dailyGlobalWithdrawal(params.dateUTC);
  const userKey = REDIS_KEYS.dailyUserWithdrawal(params.userId, params.dateUTC);
  await redis.releaseWithdrawal(globalKey, userKey, params.amountCents);
}
