import type { Prisma } from "@prisma/client";
import { prisma } from "../config/db";

export const transactionRepository = {
  create(data: Prisma.TransactionCreateInput) {
    return prisma.transaction.create({ data });
  },
  findByTxnId(txnId: string) {
    return prisma.transaction.findUnique({ where: { txnId } });
  },
  findByGatewayRef(gatewayRef: string) {
    return prisma.transaction.findFirst({ where: { gatewayRef } });
  },
  async list(where: Prisma.TransactionWhereInput, skip: number, take: number) {
    const [items, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take,
      }),
      prisma.transaction.count({ where }),
    ]);
    return { items, total };
  },
};
