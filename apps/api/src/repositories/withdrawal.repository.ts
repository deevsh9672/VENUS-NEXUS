import type { Prisma } from "@prisma/client";
import { prisma } from "../config/db";

export const withdrawalRepository = {
  findById(id: string) {
    return prisma.withdrawal.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            kycStatus: true,
            isFlagged: true,
            fraudScore: true,
            availableUSD: true,
            pendingUSD: true,
          },
        },
      },
    });
  },
  findByWithdrawalId(withdrawalId: string) {
    return prisma.withdrawal.findUnique({ where: { withdrawalId } });
  },
  async list(where: Prisma.WithdrawalWhereInput, skip: number, take: number, includeUser = false) {
    const [items, total] = await Promise.all([
      prisma.withdrawal.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take,
        ...(includeUser
          ? {
              include: {
                user: {
                  select: {
                    id: true,
                    name: true,
                    email: true,
                    kycStatus: true,
                    isFlagged: true,
                    fraudScore: true,
                  },
                },
              },
            }
          : {}),
      }),
      prisma.withdrawal.count({ where }),
    ]);
    return { items, total };
  },
};
