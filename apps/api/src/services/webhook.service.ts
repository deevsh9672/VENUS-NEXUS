import type Stripe from "stripe";
import { prisma } from "../config/db";
import { env } from "../config/env";
import { stripe } from "../config/stripe";
import { WebhookPayloadModel } from "../models/mongo";
import { notificationQueue } from "../workers/queues";
import { AppError } from "../utils/errors";
import { formatMoney } from "../utils/money";
import { logger } from "../utils/logger";

export async function handleStripeWebhook(rawBody: Buffer, signature: string | undefined) {
  const rawText = rawBody.toString("utf8");
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(rawText);
  } catch {
    parsed = { unparseable: true };
  }

  const rawEventId = String(parsed.id || `stripe-${Date.now()}`);

  // 1. Idempotent save to MongoDB WebhookPayload FIRST
  const doc = await WebhookPayloadModel.findOneAndUpdate(
    { eventId: rawEventId },
    { $setOnInsert: { provider: "stripe", eventId: rawEventId, payload: parsed, processed: false } },
    { upsert: true, new: true }
  );

  // 2. Verify Stripe HMAC signature
  let event: Stripe.Event;
  try {
    if (!signature) throw new Error("Missing stripe-signature header");
    event = stripe.webhooks.constructEvent(rawBody, signature, env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await WebhookPayloadModel.updateOne({ _id: doc._id }, { $set: { processingError: msg } });
    throw new AppError(`Invalid Stripe signature: ${msg}`, 400, "INVALID_SIGNATURE");
  }

  if (doc.processed) {
    return { received: true, duplicate: true, eventId: event.id };
  }

  try {
    if (event.type === "checkout.session.completed") {
      const s = event.data.object as Stripe.Checkout.Session;
      await confirmPackagePayment({
        gatewayRef: s.id,
        txnId: s.metadata?.txnId,
        userId: s.metadata?.userId,
        packageId: s.metadata?.packageId,
        eventId: event.id,
      });
    } else if (event.type === "payment_intent.succeeded") {
      const pi = event.data.object as Stripe.PaymentIntent;
      await confirmPackagePayment({
        gatewayRef: pi.id,
        txnId: pi.metadata?.txnId,
        userId: pi.metadata?.userId,
        packageId: pi.metadata?.packageId,
        eventId: event.id,
      });
    } else if (event.type === "payment_intent.payment_failed") {
      const pi = event.data.object as Stripe.PaymentIntent;
      await rejectPackagePayment(pi.id, pi.metadata?.txnId, event.id);
    } else if (event.type === "checkout.session.expired") {
      const s = event.data.object as Stripe.Checkout.Session;
      await rejectPackagePayment(s.id, s.metadata?.txnId, event.id);
    }

    await WebhookPayloadModel.updateOne({ _id: doc._id }, { $set: { processed: true, processingError: null } });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await WebhookPayloadModel.updateOne({ _id: doc._id }, { $set: { processingError: msg } });
    logger.error({ eventId: event.id, err: msg }, "Stripe webhook processing failed");
    throw err;
  }

  return { received: true, eventId: event.id, type: event.type };
}

export async function confirmPackagePayment(params: {
  gatewayRef: string;
  txnId?: string;
  userId?: string;
  packageId?: string;
  eventId: string;
}) {
  const invoiceJobData = await prisma.$transaction(async (tx) => {
    const txn = params.txnId
      ? await tx.transaction.findUnique({ where: { txnId: params.txnId } })
      : await tx.transaction.findFirst({ where: { gatewayRef: params.gatewayRef } });

    if (!txn) throw new AppError(`Transaction not found for ref ${params.gatewayRef}`, 404, "TXN_NOT_FOUND");
    if (txn.status === "COMPLETED") return null; // Idempotent

    const meta = (txn.metadata as Record<string, unknown> | null) ?? {};
    const targetUserId = params.userId || txn.userId;
    const targetPkgId = params.packageId || String(meta.packageId || "");

    const [user, pkg, setting] = await Promise.all([
      tx.user.findUnique({ where: { id: targetUserId } }),
      tx.package.findUnique({ where: { id: targetPkgId } }),
      tx.systemSetting.findUnique({ where: { id: 1 } }),
    ]);

    if (!user || !pkg) throw new AppError("User or Package missing", 404, "ENTITY_MISSING");

    const now = new Date();
    const expiresAt = new Date(now.getTime() + pkg.validityDays * 24 * 60 * 60 * 1000);

    await tx.transaction.update({
      where: { id: txn.id },
      data: {
        status: "COMPLETED",
        gatewayRef: params.gatewayRef,
        metadata: { ...meta, stripeEventId: params.eventId, activatedAt: now.toISOString() },
      },
    });

    await tx.user.update({
      where: { id: user.id },
      data: {
        activePackageId: pkg.id,
        packageStartAt: now,
        packageExpiresAt: expiresAt,
        packageStatus: "ACTIVE",
      },
    });

    // If user was referred, create PENDING ReferralBonus (admin approval required before crediting)
    if (user.referredBy) {
      const referrer = await tx.user.findUnique({ where: { referralCode: user.referredBy } });
      const existing = await tx.referralBonus.findUnique({ where: { referredUserId: user.id } });
      if (referrer && referrer.id !== user.id && !existing) {
        const bonusStr = formatMoney(setting?.referralBonusUSD ?? "25.00");
        await tx.referralBonus.create({
          data: {
            referrerId: referrer.id,
            referredUserId: user.id,
            amountUSD: bonusStr,
            status: "PENDING",
          },
        });
      }
    }

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: "PACKAGE_ACTIVATED_STRIPE_WEBHOOK",
        entity: "User",
        after: { packageId: pkg.id, packageName: pkg.name, expiresAt: expiresAt.toISOString(), txnId: txn.txnId },
      },
    });

    return {
      type: "package-invoice-email",
      txnDbId: txn.id,
      txnId: txn.txnId,
      userName: user.name,
      userEmail: user.email,
      packageName: pkg.name,
      amountUSD: formatMoney(txn.amountUSD),
      dailyAds: pkg.dailyAds,
      validityDays: pkg.validityDays,
      gatewayRef: params.gatewayRef,
    };
  });

  if (invoiceJobData) {
    await notificationQueue.add("package-invoice-email", invoiceJobData).catch(() => {});
  }
}

async function rejectPackagePayment(gatewayRef: string, txnId: string | undefined, eventId: string) {
  const txn = txnId
    ? await prisma.transaction.findUnique({ where: { txnId } })
    : await prisma.transaction.findFirst({ where: { gatewayRef } });
  if (!txn || txn.status === "COMPLETED") return;

  await prisma.transaction.update({
    where: { id: txn.id },
    data: {
      status: "REJECTED",
      metadata: { ...((txn.metadata as Record<string, unknown>) ?? {}), failedEventId: eventId },
    },
  });
}

export async function handlePayPalWebhook(rawBody: Buffer) {
  const rawText = rawBody.toString("utf8");
  const payload = JSON.parse(rawText || "{}") as Record<string, unknown>;
  const eventId = String(payload.id || `pp-${Date.now()}`);
  const eventType = String(payload.event_type || "UNKNOWN");

  const doc = await WebhookPayloadModel.findOneAndUpdate(
    { eventId },
    { $setOnInsert: { provider: "paypal", eventId, payload, processed: false } },
    { upsert: true, new: true }
  );

  if (doc.processed) return { received: true, duplicate: true, eventId };

  const resource = payload.resource as Record<string, any> | undefined;
  const withdrawalId = String(resource?.payout_item?.sender_item_id || "");

  if (withdrawalId && eventType === "PAYMENT.PAYOUTS-ITEM.SUCCEEDED") {
    const wd = await prisma.withdrawal.findUnique({ where: { withdrawalId } });
    if (wd && wd.status !== "PAID") {
      await prisma.$transaction(async (tx) => {
        await tx.withdrawal.update({
          where: { id: wd.id },
          data: { status: "PAID", payoutTxnId: String(resource?.payout_item_id || eventId) },
        });
        await tx.user.update({
          where: { id: wd.userId },
          data: {
            pendingUSD: { decrement: wd.amountUSD },
            totalWithdrawnUSD: { increment: wd.amountUSD },
          },
        });
        await tx.transaction.updateMany({
          where: { gatewayRef: wd.withdrawalId, type: "WITHDRAWAL" },
          data: { status: "COMPLETED" },
        });
      });
    }
  }

  await WebhookPayloadModel.updateOne({ _id: doc._id }, { $set: { processed: true } });
  return { received: true, eventId, eventType };
}
