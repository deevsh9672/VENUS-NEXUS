import { env } from "../config/env";
import { userRepository } from "../repositories/user.repository";
import { referralRepository } from "../repositories/referral.repository";
import { systemRepository } from "../repositories/system.repository";
import { NotFoundError } from "../utils/errors";
import { centsToString, formatMoney, toCents } from "../utils/money";

export async function getReferralLink(userId: string) {
  const user = await userRepository.findById(userId);
  if (!user) throw new NotFoundError("User not found");
  return {
    referralCode: user.referralCode,
    shareUrl: `${env.WEB_URL}/register?ref=${user.referralCode}`,
  };
}

export async function getReferralStats(userId: string) {
  const user = await userRepository.findById(userId);
  if (!user) throw new NotFoundError("User not found");

  const [referred, bonuses, setting] = await Promise.all([
    referralRepository.listReferredUsers(user.referralCode),
    referralRepository.listBonusesByReferrer(userId),
    systemRepository.getSetting(),
  ]);

  let pendingCents = 0;
  let approvedCents = 0;
  for (const b of bonuses) {
    if (b.status === "PENDING") pendingCents += toCents(b.amountUSD);
    if (b.status === "APPROVED") approvedCents += toCents(b.amountUSD);
  }

  return {
    referralCode: user.referralCode,
    shareUrl: `${env.WEB_URL}/register?ref=${user.referralCode}`,
    configuredBonusUSD: formatMoney(setting?.referralBonusUSD ?? "25.00"),
    totalReferred: referred.length,
    pendingBonusesUSD: centsToString(pendingCents),
    approvedBonusesUSD: centsToString(approvedCents),
    bonuses: bonuses.map((b) => ({
      id: b.id,
      amountUSD: formatMoney(b.amountUSD),
      status: b.status,
      createdAt: b.createdAt.toISOString(),
    })),
    referredUsers: referred.map((u) => ({
      id: u.id,
      name: u.name,
      emailMasked: u.email.replace(/(.{2}).*(@.*)/, "$1***$2"),
      packageName: u.activePackage?.name ?? null,
      packageStatus: u.packageStatus,
      joinedAt: u.createdAt.toISOString(),
    })),
  };
}
