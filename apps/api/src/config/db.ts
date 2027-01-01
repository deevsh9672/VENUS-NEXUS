import { PrismaClient } from "@prisma/client";
import { env } from "./env";
import { logger } from "../utils/logger";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * Normalizes PostgreSQL connection strings for Neon -pooler endpoints:
 * - Removes `channel_binding=require` (known TLS issue with Prisma query engine)
 * - Adds `pgbouncer=true` for `-pooler` hosts to disable prepared statement collisions
 * - Sets generous connect_timeout / pool_timeout for serverless cold starts
 */
export function normalizeDatabaseUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.searchParams.has("channel_binding")) {
      parsed.searchParams.delete("channel_binding");
    }
    if (parsed.hostname.includes("-pooler") && !parsed.searchParams.has("pgbouncer")) {
      parsed.searchParams.set("pgbouncer", "true");
    }
    if (!parsed.searchParams.has("connect_timeout")) {
      parsed.searchParams.set("connect_timeout", "15");
    }
    if (!parsed.searchParams.has("pool_timeout")) {
      parsed.searchParams.set("pool_timeout", "20");
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

/**
 * PostgreSQL Source-of-Truth Prisma client.
 * Compatible with Neon Free pooled endpoint (-pooler + pgbouncer=true).
 */
export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasourceUrl: normalizeDatabaseUrl(env.DATABASE_URL),
    log: env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export async function connectDB(): Promise<void> {
  await prisma.$connect();
  await prisma.$queryRaw`SELECT 1`;
  logger.info("PostgreSQL connected (ACID financial ledger)");
}

export async function disconnectDB(): Promise<void> {
  await prisma.$disconnect();
  logger.info("PostgreSQL disconnected");
}
