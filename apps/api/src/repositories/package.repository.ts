import type { Prisma } from "@prisma/client";
import { prisma } from "../config/db";
import { redis, REDIS_KEYS } from "../config/redis";
import { formatMoney } from "../utils/money";

export function serializePackage(pkg: any) {
  return {
    id: pkg.id,
    name: pkg.name,
    priceUSD: formatMoney(pkg.priceUSD),
    dailyAds: pkg.dailyAds,
    validityDays: pkg.validityDays,
    commissionRate: Number(pkg.commissionRate.toString()).toFixed(4),
    isActive: pkg.isActive,
    createdAt: pkg.createdAt?.toISOString?.() ?? null,
    updatedAt: pkg.updatedAt?.toISOString?.() ?? null,
  };
}

export const packageRepository = {
  async findActiveCached() {
    try {
      const cached = await redis.get(REDIS_KEYS.packagesCache);
      if (cached) return JSON.parse(cached);
    } catch {
      // Cache miss fallback
    }
    const rows = await prisma.package.findMany({
      where: { isActive: true },
      orderBy: { priceUSD: "asc" },
    });
    const serialized = rows.map(serializePackage);
    await redis.set(REDIS_KEYS.packagesCache, JSON.stringify(serialized), "EX", 300).catch(() => {});
    return serialized;
  },
  findAll() {
    return prisma.package.findMany({ orderBy: { priceUSD: "asc" } });
  },
  findById(id: string) {
    return prisma.package.findUnique({ where: { id } });
  },
  create(data: Prisma.PackageCreateInput) {
    return prisma.package.create({ data });
  },
  update(id: string, data: Prisma.PackageUpdateInput) {
    return prisma.package.update({ where: { id }, data });
  },
  invalidateCache() {
    return redis.del(REDIS_KEYS.packagesCache).catch(() => {});
  },
};
