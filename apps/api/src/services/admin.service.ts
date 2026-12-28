import { Prisma, type KycStatus, type WithdrawalStatus } from "@prisma/client";
import PDFDocument from "pdfkit";
import { prisma } from "../config/db";
import { releaseDailyWithdrawal } from "../config/redis";
import { ActivityLogModel, FraudEventModel } from "../models/mongo";
import { packageRepository, serializePackage } from "../repositories/package.repository";
import { withdrawalRepository } from "../repositories/withdrawal.repository";
import { userRepository } from "../repositories/user.repository";
import { systemRepository } from "../repositories/system.repository";
import { payoutQueue } from "../workers/queues";
import { AppError, NotFoundError } from "../utils/errors";
import { centsToDecimal, centsToString, formatMoney, toCents } from "../utils/money";

export async function listPackages() {
  const rows = await packageRepository.findAll();
  return rows.map(serializePackage);
}

export async function createPackage(actorId: string, data: any, ip?: string) {
  const pkg = await packageRepository.create({
    name: data.name,
    priceUSD: formatMoney(data.priceUSD),
    dailyAds: data.dailyAds,
    validityDays: data.validityDays,
    commissionRate: Number(data.commissionRate ?? 0.2).toFixed(4),
    isActive: data.isActive ?? true,
  });
  await packageRepository.invalidateCache();
  await systemRepository.writeAuditLog({ actorId, action: "PACKAGE_CREATED", entity: "Package", after: serializePackage(pkg), ip });
  return serializePackage(pkg);
}

export async function updatePackage(actorId: string, id: string, data: any, ip?: string) {
  const before = await packageRepository.findById(id);
  if (!before) throw new NotFoundError("Package not found");
  const updated = await packageRepository.update(id, {
    ...(data.name !== undefined ? { name: data.name } : {}),
    ...(data.priceUSD !== undefined ? { priceUSD: formatMoney(data.priceUSD) } : {}),
    ...(data.dailyAds !== undefined ? { dailyAds: data.dailyAds } : {}),
    ...(data.validityDays !== undefined ? { validityDays: data.validityDays } : {}),
    ...(data.commissionRate !== undefined ? { commissionRate: Number(data.commissionRate).toFixed(4) } : {}),
    ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
  });
  await packageRepository.invalidateCache();
  await systemRepository.writeAuditLog({
    actorId,
    action: "PACKAGE_UPDATED",
    entity: "Package",
    before: serializePackage(before),
    after: serializePackage(updated),
    ip,
  });
  return serializePackage(updated);
}

export async function deletePackage(actorId: string, id: string, ip?: string) {
  const before = await packageRepository.findById(id);
  if (!before) throw new NotFoundError("Package not found");
  const updated = await packageRepository.update(id, { isActive: false });
  await packageRepository.invalidateCache();
  await systemRepository.writeAuditLog({ actorId, action: "PACKAGE_DEACTIVATED", entity: "Package", before: serializePackage(before), ip });
  return serializePackage(updated);
}

export async function updateCommissionSetting(
  actorId: string,
  input: { commissionRate: number; applyToAllPackages: boolean },
  ip?: string
) {
  const rateStr = input.commissionRate.toFixed(4);
  const setting = await prisma.systemSetting.upsert({
    where: { id: 1 },
    update: { commissionRate: rateStr },
    create: { id: 1, commissionRate: rateStr },
  });
  if (input.applyToAllPackages) {
    await prisma.package.updateMany({ data: { commissionRate: rateStr } });
    await packageRepository.invalidateCache();
  }
  await systemRepository.writeAuditLog({ actorId, action: "COMMISSION_UPDATED", entity: "SystemSetting", after: input, ip });
  return { commissionRate: Number(setting.commissionRate.toString()) };
}

export async function updateReferralBonusSetting(
  actorId: string,
  input: { referralBonusUSD: number; requirePolicyCheck: boolean },
  ip?: string
) {
  const bonusStr = formatMoney(input.referralBonusUSD);
  const setting = await prisma.systemSetting.upsert({
    where: { id: 1 },
    update: { referralBonusUSD: bonusStr, requirePolicyCheck: input.requirePolicyCheck },
    create: { id: 1, referralBonusUSD: bonusStr, requirePolicyCheck: input.requirePolicyCheck },
  });
  await systemRepository.writeAuditLog({ actorId, action: "REFERRAL_BONUS_SETTING_UPDATED", entity: "SystemSetting", after: input, ip });
  return { referralBonusUSD: formatMoney(setting.referralBonusUSD), requirePolicyCheck: setting.requirePolicyCheck };
}

export async function updateWithdrawalLimits(
  actorId: string,
  input: { minWithdrawal: number; dailyGlobalWithdrawalCap: number },
  ip?: string
) {
  const updated = await prisma.systemLimit.update({
    where: { id: 1 },
    data: {
      minWithdrawal: formatMoney(input.minWithdrawal),
      dailyGlobalWithdrawalCap: formatMoney(input.dailyGlobalWithdrawalCap),
    },
  });
  await systemRepository.writeAuditLog({ actorId, action: "WITHDRAWAL_LIMITS_UPDATED", entity: "SystemLimit", after: input, ip });
  return {
    minWithdrawalUSD: formatMoney(updated.minWithdrawal),
    dailyGlobalWithdrawalCapUSD: formatMoney(updated.dailyGlobalWithdrawalCap),
  };
}

export async function approveOrRejectReferralBonus(
  adminId: string,
  bonusId: string,
  action: "APPROVED" | "REJECTED",
  ip?: string
) {
  return prisma.$transaction(async (tx) => {
    const bonus = await tx.referralBonus.findUnique({ where: { id: bonusId } });
    if (!bonus) throw new NotFoundError("ReferralBonus not found");
    if (bonus.status !== "PENDING") {
      throw new AppError(`Bonus already ${bonus.status}`, 409, "INVALID_STATUS");
    }

    const updated = await tx.referralBonus.update({
      where: { id: bonus.id },
      data: { status: action, approvedBy: adminId },
    });

    if (action === "APPROVED") {
      // Lock referrer row before crediting
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "User" WHERE "id" = ${bonus.referrerId}::uuid FOR UPDATE`);
      await tx.user.update({
        where: { id: bonus.referrerId },
        data: {
          availableUSD: { increment: bonus.amountUSD },
          totalEarnedUSD: { increment: bonus.amountUSD },
        },
      });
      await tx.transaction.create({
        data: {
          userId: bonus.referrerId,
          type: "REFERRAL_BONUS",
          amountUSD: bonus.amountUSD,
          status: "COMPLETED",
          gatewayRef: `ref-bonus-${bonus.id}`,
          metadata: { referredUserId: bonus.referredUserId, approvedBy: adminId },
        },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: `REFERRAL_BONUS_${action}`,
        entity: "ReferralBonus",
        after: { bonusId: bonus.id, amountUSD: formatMoney(bonus.amountUSD), status: action },
        ip,
      },
    });

    return { ...updated, amountUSD: formatMoney(updated.amountUSD) };
  });
}

export async function listWithdrawals(status?: WithdrawalStatus, page = 1, limit = 30) {
  const where: Prisma.WithdrawalWhereInput = status ? { status } : {};
  const { items, total } = await withdrawalRepository.list(where, (page - 1) * limit, limit, true);
  return {
    items: items.map((w: any) => ({
      id: w.id,
      withdrawalId: w.withdrawalId,
      amountUSD: formatMoney(w.amountUSD),
      method: w.method,
      payoutDetails: w.payoutDetails,
      status: w.status,
      riskCheckPassed: w.riskCheckPassed,
      payoutTxnId: w.payoutTxnId,
      rejectionReason: w.rejectionReason,
      createdAt: w.createdAt.toISOString(),
      user: w.user,
    })),
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function decideWithdrawal(params: {
  adminId: string;
  id: string;
  action: "APPROVE" | "REJECT";
  rejectionReason?: string;
  ip?: string;
}) {
  const existing = await withdrawalRepository.findById(params.id);
  if (!existing) throw new NotFoundError("Withdrawal not found");

  if (existing.status === "PAID" || existing.status === "REJECTED") {
    throw new AppError(`Withdrawal already finalized (${existing.status})`, 409, "FINALIZED");
  }

  if (params.action === "APPROVE") {
    const updated = await prisma.$transaction(async (tx) => {
      const wd = await tx.withdrawal.update({
        where: { id: existing.id },
        data: { status: "APPROVED", adminApprovedBy: params.adminId },
      });
      await tx.transaction.updateMany({
        where: { gatewayRef: existing.withdrawalId, type: "WITHDRAWAL" },
        data: { status: "PROCESSING" },
      });
      await tx.auditLog.create({
        data: {
          actorId: params.adminId,
          action: "WITHDRAWAL_APPROVED",
          entity: "Withdrawal",
          before: { status: existing.status },
          after: { status: "APPROVED", withdrawalId: existing.withdrawalId },
          ip: params.ip,
        },
      });
      return wd;
    });

    await ActivityLogModel.create({
      userId: params.adminId,
      action: "WITHDRAWAL_APPROVED",
      path: `/admin/withdrawals/${existing.id}`,
      deviceInfo: { ip: params.ip, withdrawalId: existing.withdrawalId },
    }).catch(() => {});

    // Dispatch payout execution to BullMQ payoutQueue
    await payoutQueue.add("process-withdrawal-payout", { withdrawalDbId: existing.id });

    return { ...updated, amountUSD: formatMoney(updated.amountUSD), queuedForPayout: true };
  }

  // REJECT: Refund pendingUSD -> availableUSD, decrement SystemLimit, release Redis daily cap
  const amountCents = toCents(existing.amountUSD);
  const rejected = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "User" WHERE "id" = ${existing.userId}::uuid FOR UPDATE`);
    const [lockedLimit] = await tx.$queryRaw<Array<{ dailyUsedAmount: Prisma.Decimal }>>(
      Prisma.sql`SELECT "dailyUsedAmount" FROM "SystemLimit" WHERE "id" = 1 FOR UPDATE`
    );

    const wd = await tx.withdrawal.update({
      where: { id: existing.id },
      data: {
        status: "REJECTED",
        adminApprovedBy: params.adminId,
        rejectionReason: params.rejectionReason || "Rejected by admin compliance review",
      },
    });

    await tx.user.update({
      where: { id: existing.userId },
      data: {
        pendingUSD: { decrement: existing.amountUSD },
        availableUSD: { increment: existing.amountUSD },
      },
    });

    if (lockedLimit) {
      const nextUsed = Math.max(0, toCents(lockedLimit.dailyUsedAmount) - amountCents);
      await tx.systemLimit.update({ where: { id: 1 }, data: { dailyUsedAmount: centsToDecimal(nextUsed) } });
    }

    await tx.transaction.updateMany({
      where: { gatewayRef: existing.withdrawalId, type: "WITHDRAWAL" },
      data: { status: "REJECTED" },
    });

    await tx.auditLog.create({
      data: {
        actorId: params.adminId,
        action: "WITHDRAWAL_REJECTED",
        entity: "Withdrawal",
        before: { status: existing.status },
        after: { status: "REJECTED", reason: wd.rejectionReason },
        ip: params.ip,
      },
    });

    return wd;
  });

  await releaseDailyWithdrawal({
    userId: existing.userId,
    dateUTC: existing.requestedDateUTC,
    amountCents,
  }).catch(() => {});

  await ActivityLogModel.create({
    userId: params.adminId,
    action: "WITHDRAWAL_REJECTED",
    path: `/admin/withdrawals/${existing.id}`,
    deviceInfo: { ip: params.ip, withdrawalId: existing.withdrawalId },
  }).catch(() => {});

  return { ...rejected, amountUSD: formatMoney(rejected.amountUSD) };
}

export async function listUsers(params: {
  search?: string;
  kycStatus?: KycStatus;
  isFlagged?: boolean;
  page: number;
  limit: number;
}) {
  const where: Prisma.UserWhereInput = {
    ...(params.kycStatus ? { kycStatus: params.kycStatus } : {}),
    ...(params.isFlagged !== undefined ? { isFlagged: params.isFlagged } : {}),
    ...(params.search
      ? {
          OR: [
            { email: { contains: params.search, mode: "insensitive" } },
            { name: { contains: params.search, mode: "insensitive" } },
            { referralCode: { contains: params.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const { items, total } = await userRepository.list(where, (params.page - 1) * params.limit, params.limit);
  return {
    items: items.map((u: any) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      kycStatus: u.kycStatus,
      packageName: u.activePackage?.name ?? null,
      packageStatus: u.packageStatus,
      availableUSD: formatMoney(u.availableUSD),
      pendingUSD: formatMoney(u.pendingUSD),
      totalEarnedUSD: formatMoney(u.totalEarnedUSD),
      totalWithdrawnUSD: formatMoney(u.totalWithdrawnUSD),
      isFlagged: u.isFlagged,
      fraudScore: u.fraudScore,
      lastIP: u.lastIP,
      createdAt: u.createdAt.toISOString(),
    })),
    meta: { page: params.page, limit: params.limit, total, totalPages: Math.max(1, Math.ceil(total / params.limit)) },
  };
}

export async function flagUser(
  actorId: string,
  targetId: string,
  input: { isFlagged: boolean; fraudScore?: number; reason: string },
  ip?: string
) {
  const updated = await userRepository.update(targetId, {
    isFlagged: input.isFlagged,
    ...(input.fraudScore !== undefined ? { fraudScore: input.fraudScore } : {}),
  });

  await FraudEventModel.create({
    userId: targetId,
    type: "VELOCITY",
    severity: input.isFlagged ? "HIGH" : "LOW",
    details: { adminAction: true, actorId, reason: input.reason, isFlagged: input.isFlagged },
  }).catch(() => {});

  await systemRepository.writeAuditLog({
    actorId,
    action: input.isFlagged ? "USER_FLAGGED" : "USER_UNFLAGGED",
    entity: "User",
    after: input,
    ip,
  });

  return { id: updated.id, email: updated.email, isFlagged: updated.isFlagged, fraudScore: updated.fraudScore };
}

export async function decideKyc(actorId: string, targetId: string, kycStatus: "VERIFIED" | "REJECTED", note?: string, ip?: string) {
  const updated = await userRepository.update(targetId, { kycStatus });
  await systemRepository.writeAuditLog({
    actorId,
    action: `KYC_${kycStatus}`,
    entity: "User",
    after: { kycStatus, note },
    ip,
  });
  return { id: updated.id, email: updated.email, kycStatus: updated.kycStatus };
}

export async function getFinancialReport(format: "json" | "csv" | "pdf" = "json") {
  const [txns, pendingWdAgg, limitRow] = await Promise.all([
    prisma.transaction.findMany({
      include: { user: { select: { email: true } } },
      orderBy: { createdAt: "desc" },
      take: 500,
    }),
    prisma.withdrawal.aggregate({
      where: { status: { in: ["REQUESTED", "KYC_HOLD", "ADMIN_REVIEW", "APPROVED"] } },
      _sum: { amountUSD: true },
      _count: true,
    }),
    systemRepository.getLimit(),
  ]);

  const totals: Record<string, number> = {};
  for (const t of txns) {
    if (t.status === "COMPLETED") {
      totals[t.type] = (totals[t.type] ?? 0) + toCents(t.amountUSD);
    }
  }

  const summary = {
    grossPackageRevenueUSD: centsToString(totals.PACKAGE_PURCHASE ?? 0),
    commissionsPaidUSD: centsToString(totals.AD_COMMISSION ?? 0),
    referralBonusesPaidUSD: centsToString(totals.REFERRAL_BONUS ?? 0),
    withdrawalsPaidUSD: centsToString(totals.WITHDRAWAL ?? 0),
    pendingPayoutsUSD: formatMoney(pendingWdAgg._sum.amountUSD ?? 0),
    pendingPayoutsCount: pendingWdAgg._count,
    dailyUsedWithdrawalUSD: formatMoney(limitRow?.dailyUsedAmount ?? 0),
    dailyGlobalCapUSD: formatMoney(limitRow?.dailyGlobalWithdrawalCap ?? 50000),
    generatedAt: new Date().toISOString(),
  };

  if (format === "csv") {
    const header = "txnId,createdAt,email,type,status,amountUSD,gatewayRef\n";
    const lines = txns
      .map(
        (t) =>
          `"${t.txnId}","${t.createdAt.toISOString()}","${t.user.email}","${t.type}","${t.status}","${formatMoney(t.amountUSD)}","${t.gatewayRef ?? ""}"`
      )
      .join("\n");
    return { contentType: "text/csv", filename: `venus-nexus-financial-${Date.now()}.csv`, data: header + lines };
  }

  if (format === "pdf") {
    const buffer = await new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ size: "A4", margin: 40 });
      const chunks: Buffer[] = [];
      doc.on("data", (c) => chunks.push(c));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      doc.rect(0, 0, 595.28, 86).fill("#0A0B0E");
      doc.fillColor("#F5B041").fontSize(18).font("Helvetica-Bold").text("VENUS NEXUS — FINANCIAL REPORT", 40, 28);
      doc.fillColor("#9CA3AF").fontSize(9).font("Helvetica").text(`Generated UTC: ${summary.generatedAt}`, 40, 52);

      doc.fillColor("#111827").fontSize(11).font("Helvetica-Bold").text("Summary Totals", 40, 110);
      doc.font("Helvetica").fontSize(10);
      doc.text(`Gross Package Revenue: $${summary.grossPackageRevenueUSD} USD`, 40, 130);
      doc.text(`Ad Commissions Paid: $${summary.commissionsPaidUSD} USD`, 40, 146);
      doc.text(`Referral Bonuses Paid: $${summary.referralBonusesPaidUSD} USD`, 40, 162);
      doc.text(`Withdrawals Paid: $${summary.withdrawalsPaidUSD} USD`, 40, 178);
      doc.text(`Pending Payouts: $${summary.pendingPayoutsUSD} USD (${summary.pendingPayoutsCount})`, 40, 194);
      doc.text(`Daily Withdrawal Used: $${summary.dailyUsedWithdrawalUSD} / $${summary.dailyGlobalCapUSD}`, 40, 210);

      let y = 246;
      doc.font("Helvetica-Bold").fontSize(9).text("Recent Completed/Pending Ledger Entries", 40, y - 16);
      doc.font("Helvetica").fontSize(8);
      for (const t of txns.slice(0, 28)) {
        doc.text(
          `${t.createdAt.toISOString().slice(0, 10)} | ${t.user.email} | ${t.type} | ${t.status} | $${formatMoney(t.amountUSD)}`,
          40,
          y
        );
        y += 15;
        if (y > 780) break;
      }
      doc.end();
    });
    return { contentType: "application/pdf", filename: `venus-nexus-financial-${Date.now()}.pdf`, data: buffer };
  }

  return {
    summary,
    recentTransactions: txns.slice(0, 50).map((t) => ({
      txnId: t.txnId,
      email: t.user.email,
      type: t.type,
      status: t.status,
      amountUSD: formatMoney(t.amountUSD),
      createdAt: t.createdAt.toISOString(),
    })),
  };
}
