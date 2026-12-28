const mockConstructEvent = jest.fn();
const mockFindOneAndUpdate = jest.fn();
const mockUpdateOne = jest.fn();
const mockQueueAdd = jest.fn().mockResolvedValue({});

const mockTx = {
  transaction: { findUnique: jest.fn(), findFirst: jest.fn(), update: jest.fn() },
  user: { findUnique: jest.fn(), update: jest.fn() },
  package: { findUnique: jest.fn() },
  systemSetting: { findUnique: jest.fn() },
  referralBonus: { findUnique: jest.fn(), create: jest.fn() },
  auditLog: { create: jest.fn() },
};

jest.mock("../../src/config/stripe", () => ({
  stripe: {
    webhooks: { constructEvent: (...args: any[]) => mockConstructEvent(...args) },
  },
}));

jest.mock("../../src/models/mongo", () => ({
  WebhookPayloadModel: {
    findOneAndUpdate: (...args: any[]) => mockFindOneAndUpdate(...args),
    updateOne: (...args: any[]) => mockUpdateOne(...args),
  },
}));

jest.mock("../../src/config/db", () => ({
  prisma: {
    transaction: { findUnique: jest.fn(), findFirst: jest.fn(), update: jest.fn() },
    $transaction: jest.fn((fn: any) => fn(mockTx)),
  },
}));

jest.mock("../../src/workers/queues", () => ({
  notificationQueue: { add: (...args: any[]) => mockQueueAdd(...args) },
}));

import { Prisma } from "@prisma/client";
import { prisma } from "../../src/config/db";
import { handleStripeWebhook } from "../../src/services/webhook.service";

describe("Stripe Webhook & Package Activation Service", () => {
  beforeEach(() => jest.clearAllMocks());

  test("idempotency: skips duplicate eventId already marked processed in MongoDB", async () => {
    mockFindOneAndUpdate.mockResolvedValue({ _id: "mongo-1", processed: true });
    mockConstructEvent.mockReturnValue({
      id: "evt_dup_1",
      type: "payment_intent.succeeded",
      data: { object: { id: "pi_1", metadata: {} } },
    });

    const out = await handleStripeWebhook(
      Buffer.from(JSON.stringify({ id: "evt_dup_1", type: "payment_intent.succeeded" })),
      "t=1,v1=sig"
    );

    expect(out).toEqual({ received: true, duplicate: true, eventId: "evt_dup_1" });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  test("activates Basic package with exact 28-day expiry and creates PENDING ReferralBonus", async () => {
    const startMs = Date.now();
    mockFindOneAndUpdate.mockResolvedValue({ _id: "mongo-2", processed: false });
    mockConstructEvent.mockReturnValue({
      id: "evt_basic_28",
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_test_1",
          metadata: { txnId: "txn-1", userId: "user-1", packageId: "pkg-basic" },
        },
      },
    });
    mockTx.transaction.findUnique.mockResolvedValue({
      id: "db-txn-1",
      txnId: "txn-1",
      userId: "user-1",
      status: "PENDING",
      amountUSD: new Prisma.Decimal("199.00"),
      metadata: { packageId: "pkg-basic" },
    });
    mockTx.user.findUnique
      .mockResolvedValueOnce({
        id: "user-1",
        name: "Jane Doe",
        email: "jane@example.com",
        referredBy: "REF123",
      })
      .mockResolvedValueOnce({ id: "referrer-1", referralCode: "REF123" });
    mockTx.package.findUnique.mockResolvedValue({
      id: "pkg-basic",
      name: "Basic",
      dailyAds: 25,
      validityDays: 28,
    });
    mockTx.systemSetting.findUnique.mockResolvedValue({ referralBonusUSD: new Prisma.Decimal("25.00") });
    mockTx.referralBonus.findUnique.mockResolvedValue(null);

    await handleStripeWebhook(
      Buffer.from(JSON.stringify({ id: "evt_basic_28", type: "checkout.session.completed" })),
      "t=1,v1=sig"
    );

    const userUpdateArg = mockTx.user.update.mock.calls[0][0].data;
    const diffDays = Math.round((userUpdateArg.packageExpiresAt.getTime() - startMs) / (1000 * 60 * 60 * 24));
    expect(userUpdateArg.packageStatus).toBe("ACTIVE");
    expect(diffDays).toBe(28);
    expect(mockTx.referralBonus.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ referrerId: "referrer-1", status: "PENDING" }),
      })
    );
    expect(mockQueueAdd).toHaveBeenCalledWith("package-invoice-email", expect.any(Object));
  });

  test("activates Gold package with exact 30-day expiry", async () => {
    const startMs = Date.now();
    mockFindOneAndUpdate.mockResolvedValue({ _id: "mongo-3", processed: false });
    mockConstructEvent.mockReturnValue({
      id: "evt_gold_30",
      type: "payment_intent.succeeded",
      data: {
        object: {
          id: "pi_gold_1",
          metadata: { txnId: "txn-2", userId: "user-2", packageId: "pkg-gold" },
        },
      },
    });
    mockTx.transaction.findUnique.mockResolvedValue({
      id: "db-txn-2",
      txnId: "txn-2",
      userId: "user-2",
      status: "PENDING",
      amountUSD: new Prisma.Decimal("1000.00"),
      metadata: { packageId: "pkg-gold" },
    });
    mockTx.user.findUnique.mockResolvedValue({
      id: "user-2",
      name: "Bob Smith",
      email: "bob@example.com",
      referredBy: null,
    });
    mockTx.package.findUnique.mockResolvedValue({
      id: "pkg-gold",
      name: "Gold",
      dailyAds: 60,
      validityDays: 30,
    });
    mockTx.systemSetting.findUnique.mockResolvedValue({ referralBonusUSD: new Prisma.Decimal("25.00") });

    await handleStripeWebhook(
      Buffer.from(JSON.stringify({ id: "evt_gold_30", type: "payment_intent.succeeded" })),
      "t=1,v1=sig"
    );

    const userUpdateArg = mockTx.user.update.mock.calls[0][0].data;
    const diffDays = Math.round((userUpdateArg.packageExpiresAt.getTime() - startMs) / (1000 * 60 * 60 * 24));
    expect(diffDays).toBe(30);
    expect(mockTx.referralBonus.create).not.toHaveBeenCalled();
  });

  test("marks Transaction REJECTED on payment_intent.payment_failed", async () => {
    mockFindOneAndUpdate.mockResolvedValue({ _id: "mongo-4", processed: false });
    mockConstructEvent.mockReturnValue({
      id: "evt_fail_1",
      type: "payment_intent.payment_failed",
      data: { object: { id: "pi_fail_1", metadata: { txnId: "txn-fail" } } },
    });
    (prisma.transaction.findUnique as jest.Mock).mockResolvedValue({
      id: "db-txn-fail",
      status: "PENDING",
      metadata: {},
    });

    await handleStripeWebhook(
      Buffer.from(JSON.stringify({ id: "evt_fail_1", type: "payment_intent.payment_failed" })),
      "t=1,v1=sig"
    );

    expect(prisma.transaction.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "db-txn-fail" },
        data: expect.objectContaining({ status: "REJECTED" }),
      })
    );
  });
});
