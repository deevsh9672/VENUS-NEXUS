const mockTx = {
  referralBonus: { findUnique: jest.fn(), update: jest.fn() },
  $queryRaw: jest.fn(),
  user: { update: jest.fn() },
  transaction: { create: jest.fn() },
  auditLog: { create: jest.fn() },
};

jest.mock("../../src/config/db", () => ({
  prisma: {
    $transaction: jest.fn((fn: any) => fn(mockTx)),
  },
}));

jest.mock("../../src/config/redis", () => ({
  redis: { get: jest.fn(), set: jest.fn(), del: jest.fn().mockResolvedValue(1) },
  REDIS_KEYS: { packagesCache: "cache:packages:active" },
  releaseDailyWithdrawal: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../../src/workers/queues", () => ({
  payoutQueue: { add: jest.fn().mockResolvedValue({}) },
  notificationQueue: { add: jest.fn().mockResolvedValue({}) },
}));

import { Prisma } from "@prisma/client";
import { approveOrRejectReferralBonus } from "../../src/services/admin.service";

describe("Referral Bonus Approval Flow", () => {
  beforeEach(() => jest.clearAllMocks());

  test("credits referrer availableUSD & writes REFERRAL_BONUS txn on admin approval", async () => {
    mockTx.referralBonus.findUnique.mockResolvedValue({
      id: "rb-1",
      referrerId: "22222222-2222-2222-2222-222222222222",
      referredUserId: "33333333-3333-3333-3333-333333333333",
      amountUSD: new Prisma.Decimal("25.00"),
      status: "PENDING",
    });
    mockTx.referralBonus.update.mockResolvedValue({
      id: "rb-1",
      amountUSD: new Prisma.Decimal("25.00"),
      status: "APPROVED",
    });

    const out = await approveOrRejectReferralBonus("admin-1", "rb-1", "APPROVED", "127.0.0.1");
    expect(out.status).toBe("APPROVED");
    expect(mockTx.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          availableUSD: { increment: new Prisma.Decimal("25.00") },
          totalEarnedUSD: { increment: new Prisma.Decimal("25.00") },
        },
      })
    );
    expect(mockTx.transaction.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ type: "REFERRAL_BONUS", status: "COMPLETED" }),
      })
    );
  });
});
