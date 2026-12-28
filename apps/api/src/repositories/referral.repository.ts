import { prisma } from "../config/db";

export const referralRepository = {
  listReferredUsers(referralCode: string) {
    return prisma.user.findMany({
      where: { referredBy: referralCode },
      select: {
        id: true,
        name: true,
        email: true,
        packageStatus: true,
        createdAt: true,
        activePackage: { select: { name: true, priceUSD: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  },
  listBonusesByReferrer(referrerId: string) {
    return prisma.referralBonus.findMany({
      where: { referrerId },
      orderBy: { createdAt: "desc" },
    });
  },
  findBonusById(id: string) {
    return prisma.referralBonus.findUnique({ where: { id } });
  },
};
