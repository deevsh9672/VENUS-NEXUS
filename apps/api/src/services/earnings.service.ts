import type { Prisma, TransactionStatus, TransactionType } from "@prisma/client";
import { getUtcDateKey } from "../config/redis";
import { adRepository } from "../repositories/ad.repository";
import { transactionRepository } from "../repositories/transaction.repository";
import { userRepository } from "../repositories/user.repository";
import { NotFoundError } from "../utils/errors";
import { formatMoney } from "../utils/money";

export async function getDailyEarnings(userId: string, days = 30) {
  const [user, rows] = await Promise.all([
    userRepository.findById(userId),
    adRepository.listRecentProgress(userId, days),
  ]);
  if (!user) throw new NotFoundError("User not found");

  const byDate = new Map(rows.map((r) => [r.date, r]));
  const series = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - i);
    const key = getUtcDateKey(d);
    const row = byDate.get(key);
    series.push({
      date: key,
      adsCompleted: row?.adsCompleted ?? 0,
      adsLimit: row?.adsLimit ?? user.activePackage?.dailyAds ?? 0,
      earnedUSD: row ? Number(row.earnedToday.toString()) : 0,
    });
  }

  return {
    availableUSD: formatMoney(user.availableUSD),
    pendingUSD: formatMoney(user.pendingUSD),
    totalEarnedUSD: formatMoney(user.totalEarnedUSD),
    totalWithdrawnUSD: formatMoney(user.totalWithdrawnUSD),
    series,
  };
}

export async function getEarningsHistory(params: {
  userId: string;
  page: number;
  limit: number;
  type?: TransactionType;
  status?: TransactionStatus;
}) {
  const where: Prisma.TransactionWhereInput = {
    userId: params.userId,
    ...(params.type ? { type: params.type } : {}),
    ...(params.status ? { status: params.status } : {}),
  };

  const { items, total } = await transactionRepository.list(where, (params.page - 1) * params.limit, params.limit);
  return {
    items: items.map((t) => ({
      id: t.id,
      txnId: t.txnId,
      type: t.type,
      amountUSD: formatMoney(t.amountUSD),
      status: t.status,
      gatewayRef: t.gatewayRef,
      invoiceUrl: t.invoiceUrl,
      metadata: t.metadata,
      createdAt: t.createdAt.toISOString(),
    })),
    meta: { page: params.page, limit: params.limit, total, totalPages: Math.max(1, Math.ceil(total / params.limit)) },
  };
}
