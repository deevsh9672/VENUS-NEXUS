const mockReserve = jest.fn();
const mockRelease = jest.fn();
const mockTx = {
  $queryRaw: jest.fn(),
  transaction: { aggregate: jest.fn(), create: jest.fn(), updateMany: jest.fn() },
  withdrawal: { aggregate: jest.fn(), create: jest.fn(), update: jest.fn() },
  user: { update: jest.fn() },
  systemLimit: { update: jest.fn() },
  auditLog: { create: jest.fn() },
};

jest.mock("../../src/config/db", () => ({
  prisma: {
    user: { findUnique: jest.fn() },
    withdrawal: { findUnique: jest.fn() },
    systemLimit: { findUnique: jest.fn() },
    $transaction: jest.fn((fn: any) => fn(mockTx)),
  },
}));

jest.mock("../../src/config/redis", () => ({
  getUtcDateKey: () => "2026-12-28",
  REDIS_KEYS: {
    dailyGlobalWithdrawal: (d: string) => `withdrawal:daily:${d}`,
    dailyUserWithdrawal: (u: string, d: string) => `withdrawal:user:${u}:${d}`,
  },
  redis: { get: jest.fn() },
  reserveDailyWithdrawal: (...args: any[]) => mockReserve(...args),
  releaseDailyWithdrawal: (...args: any[]) => mockRelease(...args),
}));

jest.mock("../../src/models/mongo", () => ({
  FraudEventModel: { create: jest.fn().mockResolvedValue({}) },
  ActivityLogModel: { create: jest.fn().mockResolvedValue({}) },
}));

jest.mock("../../src/workers/queues", () => ({
  notificationQueue: { add: jest.fn().mockResolvedValue({}) },
  payoutQueue: { add: jest.fn().mockResolvedValue({}) },
}));

import { Prisma } from "@prisma/client";
import { prisma } from "../../src/config/db";
import { requestWithdrawal } from "../../src/services/withdrawal.service";
import { decideWithdrawal } from "../../src/services/admin.service";

describe("Atomic Withdrawal Engine (Redis Lua + PG FOR UPDATE)", () => {
  const baseInput = {
    userId: "11111111-1111-1111-1111-111111111111",
    amountUSD: 2500,
    method: "PAYPAL" as const,
    payoutDetails: { email: "payout@example.com" },
    deviceFingerprint: "fp-unit-test",
    ip: "127.0.0.1",
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockRelease.mockResolvedValue(undefined);
    (prisma.systemLimit.findUnique as jest.Mock).mockResolvedValue({
      id: 1,
      minWithdrawal: new Prisma.Decimal("2000.00"),
      dailyGlobalWithdrawalCap: new Prisma.Decimal("50000.00"),
      dailyUsedAmount: new Prisma.Decimal("0.00"),
      resetTimeUTC: new Date(Date.now() + 86400000),
    });
  });

  test("rejects withdrawal below $2,000 minimum", async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: baseInput.userId,
      kycStatus: "VERIFIED",
      isFlagged: false,
      availableUSD: new Prisma.Decimal("5000.00"),
    });

    await expect(requestWithdrawal({ ...baseInput, amountUSD: 1999.99 })).rejects.toThrow(/Minimum withdrawal/i);
    expect(mockReserve).not.toHaveBeenCalled();
  });

  test("blocks unverified KYC users and logs fraud event", async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: baseInput.userId,
      kycStatus: "PENDING",
      isFlagged: false,
      availableUSD: new Prisma.Decimal("5000.00"),
    });

    await expect(requestWithdrawal(baseInput)).rejects.toThrow(/KYC must be VERIFIED/i);
    expect(mockReserve).not.toHaveBeenCalled();
  });

  test("rejects when Redis Lua reports $50,000 daily global cap exceeded", async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: baseInput.userId,
      kycStatus: "VERIFIED",
      isFlagged: false,
      availableUSD: new Prisma.Decimal("10000.00"),
    });
    mockReserve.mockResolvedValue({ ok: false, code: "GLOBAL_CAP_EXCEEDED", currentCents: 4900000 });

    await expect(requestWithdrawal(baseInput)).rejects.toThrow(/50,000 limit/i);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  test("rolls back Redis Lua reservation if PostgreSQL transaction fails", async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: baseInput.userId,
      kycStatus: "VERIFIED",
      isFlagged: false,
      availableUSD: new Prisma.Decimal("5000.00"),
    });
    mockReserve.mockResolvedValue({ ok: true, newGlobalCents: 250000, newUserCents: 250000 });
    mockTx.$queryRaw
      .mockResolvedValueOnce([
        {
          id: baseInput.userId,
          availableUSD: new Prisma.Decimal("1000.00"), // Insufficient under row lock
          pendingUSD: new Prisma.Decimal("0.00"),
          kycStatus: "VERIFIED",
          isFlagged: false,
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 1,
          dailyGlobalWithdrawalCap: new Prisma.Decimal("50000.00"),
          dailyUsedAmount: new Prisma.Decimal("0.00"),
          resetTimeUTC: new Date(Date.now() + 86400000),
          minWithdrawal: new Prisma.Decimal("2000.00"),
        },
      ]);

    await expect(requestWithdrawal(baseInput)).rejects.toThrow(/Insufficient available funds/i);
    expect(mockRelease).toHaveBeenCalledWith({
      userId: baseInput.userId,
      dateUTC: "2026-12-28",
      amountCents: 250000,
    });
  });

  test("commits withdrawal atomically when verified earnings cover request", async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: baseInput.userId,
      kycStatus: "VERIFIED",
      isFlagged: false,
      availableUSD: new Prisma.Decimal("5000.00"),
      email: "user@example.com",
    });
    mockReserve.mockResolvedValue({ ok: true, newGlobalCents: 250000, newUserCents: 250000 });
    mockTx.$queryRaw
      .mockResolvedValueOnce([
        {
          id: baseInput.userId,
          availableUSD: new Prisma.Decimal("5000.00"),
          pendingUSD: new Prisma.Decimal("0.00"),
          kycStatus: "VERIFIED",
          isFlagged: false,
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 1,
          dailyGlobalWithdrawalCap: new Prisma.Decimal("50000.00"),
          dailyUsedAmount: new Prisma.Decimal("0.00"),
          resetTimeUTC: new Date(Date.now() + 86400000),
          minWithdrawal: new Prisma.Decimal("2000.00"),
        },
      ]);
    mockTx.transaction.aggregate.mockResolvedValue({ _sum: { amountUSD: new Prisma.Decimal("5000.00") } });
    mockTx.withdrawal.aggregate.mockResolvedValue({ _sum: { amountUSD: new Prisma.Decimal("0.00") } });
    mockTx.user.update.mockResolvedValue({
      availableUSD: new Prisma.Decimal("2500.00"),
      pendingUSD: new Prisma.Decimal("2500.00"),
    });
    mockTx.withdrawal.create.mockResolvedValue({
      id: "wd-db-1",
      withdrawalId: "wd-uuid-1",
      amountUSD: new Prisma.Decimal("2500.00"),
      method: "PAYPAL",
      status: "ADMIN_REVIEW",
      riskCheckPassed: true,
      createdAt: new Date(),
    });
    mockTx.transaction.create.mockResolvedValue({ txnId: "txn-uuid-1" });

    const out = await requestWithdrawal(baseInput);
    expect(out.withdrawal.status).toBe("ADMIN_REVIEW");
    expect(out.balances.availableUSD).toBe("2500.00");
    expect(out.balances.pendingUSD).toBe("2500.00");
    expect(mockRelease).not.toHaveBeenCalled();
  });

  test("rejects when per-user daily cap exceeded via Redis Lua", async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: baseInput.userId,
      kycStatus: "VERIFIED",
      isFlagged: false,
      availableUSD: new Prisma.Decimal("60000.00"),
    });
    mockReserve.mockResolvedValue({ ok: false, code: "USER_CAP_EXCEEDED", currentCents: 4900000 });

    await expect(requestWithdrawal(baseInput)).rejects.toThrow(/50,000 limit/i);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  test("admin reject refunds pendingUSD -> availableUSD and releases Redis counter", async () => {
    (prisma.withdrawal.findUnique as jest.Mock).mockResolvedValue({
      id: "wd-db-reject",
      withdrawalId: "wd-uuid-reject",
      userId: baseInput.userId,
      amountUSD: new Prisma.Decimal("3000.00"),
      method: "PAYPAL",
      status: "ADMIN_REVIEW",
      requestedDateUTC: "2026-12-28",
      user: {
        id: baseInput.userId,
        name: "Test User",
        email: "user@example.com",
        kycStatus: "VERIFIED",
        isFlagged: false,
        fraudScore: 0,
        availableUSD: new Prisma.Decimal("1000.00"),
        pendingUSD: new Prisma.Decimal("3000.00"),
      },
    });
    mockTx.$queryRaw
      .mockResolvedValueOnce([{ id: baseInput.userId }])
      .mockResolvedValueOnce([{ dailyUsedAmount: new Prisma.Decimal("5000.00") }]);
    mockTx.withdrawal.update.mockResolvedValue({
      id: "wd-db-reject",
      withdrawalId: "wd-uuid-reject",
      amountUSD: new Prisma.Decimal("3000.00"),
      status: "REJECTED",
      rejectionReason: "Compliance hold",
    });

    const res = await decideWithdrawal({
      adminId: "admin-1",
      id: "wd-db-reject",
      action: "REJECT",
      rejectionReason: "Compliance hold",
      ip: "127.0.0.1",
    });

    expect(res.status).toBe("REJECTED");
    expect(mockTx.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          pendingUSD: { decrement: new Prisma.Decimal("3000.00") },
          availableUSD: { increment: new Prisma.Decimal("3000.00") },
        },
      })
    );
    expect(mockTx.systemLimit.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 1 },
        data: { dailyUsedAmount: new Prisma.Decimal("2000.00") },
      })
    );
    expect(mockRelease).toHaveBeenCalledWith({
      userId: baseInput.userId,
      dateUTC: "2026-12-28",
      amountCents: 300000,
    });
  });
});
