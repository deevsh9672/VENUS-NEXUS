import type { Prisma } from "@prisma/client";
import { prisma } from "../config/db";
import { formatMoney } from "../utils/money";

export function serializeUser(user: any) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    kycStatus: user.kycStatus,
    referralCode: user.referralCode,
    referredBy: user.referredBy,
    activePackageId: user.activePackageId,
    activePackage: user.activePackage
      ? {
          id: user.activePackage.id,
          name: user.activePackage.name,
          priceUSD: formatMoney(user.activePackage.priceUSD),
          dailyAds: user.activePackage.dailyAds,
          validityDays: user.activePackage.validityDays,
          commissionRate: Number(user.activePackage.commissionRate.toString()).toFixed(4),
          isActive: user.activePackage.isActive,
        }
      : null,
    packageStartAt: user.packageStartAt ? user.packageStartAt.toISOString() : null,
    packageExpiresAt: user.packageExpiresAt ? user.packageExpiresAt.toISOString() : null,
    packageStatus: user.packageStatus,
    availableUSD: formatMoney(user.availableUSD),
    pendingUSD: formatMoney(user.pendingUSD),
    totalEarnedUSD: formatMoney(user.totalEarnedUSD),
    totalWithdrawnUSD: formatMoney(user.totalWithdrawnUSD),
    lastIP: user.lastIP,
    isFlagged: user.isFlagged,
    fraudScore: user.fraudScore,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

export const userRepository = {
  findById(id: string) {
    return prisma.user.findUnique({ where: { id }, include: { activePackage: true } });
  },
  findByEmail(email: string) {
    return prisma.user.findUnique({ where: { email }, include: { activePackage: true } });
  },
  findByReferralCode(referralCode: string) {
    return prisma.user.findUnique({ where: { referralCode } });
  },
  create(data: Prisma.UserCreateInput) {
    return prisma.user.create({ data, include: { activePackage: true } });
  },
  update(id: string, data: Prisma.UserUpdateInput) {
    return prisma.user.update({ where: { id }, data, include: { activePackage: true } });
  },
  countByDevice(fingerprint: string, excludeUserId?: string) {
    return prisma.user.count({
      where: {
        lastDevice: fingerprint,
        role: "USER",
        ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
      },
    });
  },
  async list(where: Prisma.UserWhereInput, skip: number, take: number) {
    const [items, total] = await Promise.all([
      prisma.user.findMany({
        where,
        include: { activePackage: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        skip,
        take,
      }),
      prisma.user.count({ where }),
    ]);
    return { items, total };
  },
};
