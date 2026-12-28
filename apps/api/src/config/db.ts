import { PrismaClient } from "@prisma/client";
import { env } from "./env";
import { logger } from "../utils/logger";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * PostgreSQL Source-of-Truth Prisma client.
 * Compatible with Neon Free pooled endpoint (-pooler + pgbouncer=true).
 */
export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasourceUrl: env.DATABASE_URL,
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
