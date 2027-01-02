import { env } from "../config/env";
import { isStripeLiveConfigured, stripe } from "../config/stripe";
import { packageRepository } from "../repositories/package.repository";
import { userRepository, serializeUser } from "../repositories/user.repository";
import { transactionRepository } from "../repositories/transaction.repository";
import { confirmPackagePayment } from "./webhook.service";
import { AppError, ConflictError, NotFoundError } from "../utils/errors";
import { formatMoney, toCents } from "../utils/money";
import { logger } from "../utils/logger";
import { prisma } from "../config/db";

export function listActivePackages() {
  return packageRepository.findActiveCached();
}

export async function purchasePackage(params: {
  userId: string;
  packageId: string;
  mode: "checkout" | "payment_intent" | "renewal";
  allowRenewal: boolean;
  successUrl?: string;
  cancelUrl?: string;
}) {
  const [user, pkg] = await Promise.all([
    userRepository.findById(params.userId),
    packageRepository.findById(params.packageId),
  ]);

  if (!user) throw new NotFoundError("User not found");
  if (!pkg || !pkg.isActive) throw new NotFoundError("Package not found or inactive");

  const hasActivePkg =
    user.packageStatus === "ACTIVE" && user.packageExpiresAt && user.packageExpiresAt > new Date();
  if (hasActivePkg && !params.allowRenewal && params.mode !== "renewal") {
    throw new ConflictError("You already have an active package.", "ACTIVE_PACKAGE_EXISTS");
  }

  const amountCents = toCents(pkg.priceUSD);
  const amountStr = formatMoney(pkg.priceUSD);

  // Create PENDING transaction in PostgreSQL — activates ONLY on confirmed webhook
  const txn = await transactionRepository.create({
    user: { connect: { id: user.id } },
    type: "PACKAGE_PURCHASE",
    amountUSD: amountStr,
    status: "PENDING",
    metadata: {
      packageId: pkg.id,
      packageName: pkg.name,
      dailyAds: pkg.dailyAds,
      validityDays: pkg.validityDays,
      mode: params.mode,
    },
  });

  if (!isStripeLiveConfigured()) {
    throw new AppError(
      "Stripe secret key not configured. Set STRIPE_SECRET_KEY in .env for checkout/PaymentIntent.",
      503,
      "STRIPE_NOT_CONFIGURED",
      { txnId: txn.txnId, amountUSD: amountStr, status: "PENDING" }
    );
  }

  const webBaseUrl = env.WEB_URL.replace(/\/+$/, "");

  if (params.mode === "checkout" || params.mode === "renewal") {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      customer_email: user.email,
      line_items: [
        {
          price_data: {
            currency: "usd",
            unit_amount: amountCents,
            product_data: {
              name: `VENUS NEXUS — ${pkg.name} Package`,
              description: `${pkg.dailyAds} daily verified ads • ${pkg.validityDays} days validity`,
            },
          },
          quantity: 1,
        },
      ],
      metadata: { txnId: txn.txnId, userId: user.id, packageId: pkg.id },
      success_url: params.successUrl || `${webBaseUrl}/dashboard?checkout=success&txn=${txn.txnId}`,
      cancel_url: params.cancelUrl || `${webBaseUrl}/packages?checkout=cancelled`,
    });

    await prisma.transaction.update({ where: { id: txn.id }, data: { gatewayRef: session.id } });

    return { txnId: txn.txnId, mode: "checkout", checkoutUrl: session.url, sessionId: session.id, amountUSD: amountStr };
  }

  const intent = await stripe.paymentIntents.create({
    amount: amountCents,
    currency: "usd",
    receipt_email: user.email,
    metadata: { txnId: txn.txnId, userId: user.id, packageId: pkg.id },
    description: `VENUS NEXUS ${pkg.name} Package (${pkg.validityDays}d)`,
  });

  await prisma.transaction.update({ where: { id: txn.id }, data: { gatewayRef: intent.id } });

  return {
    txnId: txn.txnId,
    mode: params.mode,
    clientSecret: intent.client_secret,
    paymentIntentId: intent.id,
    amountUSD: amountStr,
  };
}

/**
 * Server-side Stripe Checkout/PaymentIntent reconciliation.
 * Verifies payment status DIRECTLY with Stripe's servers using our secret key —
 * never trusts client redirects. Reuses the exact idempotent confirmPackagePayment()
 * ACID transaction used by the Stripe webhook.
 */
export async function verifyCheckoutTransaction(userId: string, txnId: string) {
  const txn = await prisma.transaction.findUnique({ where: { txnId } });
  if (!txn || txn.userId !== userId || txn.type !== "PACKAGE_PURCHASE") {
    throw new NotFoundError("Package purchase transaction not found");
  }

  if (txn.status === "COMPLETED") {
    const user = await userRepository.findById(userId);
    return { activated: true, alreadyCompleted: true, paymentStatus: "paid", user: user ? serializeUser(user) : null };
  }

  if (!txn.gatewayRef || !isStripeLiveConfigured()) {
    return {
      activated: false,
      alreadyCompleted: false,
      paymentStatus: "unverified",
      reason: !txn.gatewayRef ? "No Stripe session attached" : "Stripe key not configured",
    };
  }

  const meta = (txn.metadata as Record<string, unknown> | null) ?? {};

  if (txn.gatewayRef.startsWith("cs_")) {
    const session = await stripe.checkout.sessions.retrieve(txn.gatewayRef);
    if (session.payment_status === "paid" || session.status === "complete") {
      await confirmPackagePayment({
        gatewayRef: session.id,
        txnId: txn.txnId,
        userId: txn.userId,
        packageId: session.metadata?.packageId || String(meta.packageId || ""),
        eventId: `sync-${session.id}`,
      });
      const user = await userRepository.findById(userId);
      return { activated: true, alreadyCompleted: false, paymentStatus: "paid", user: user ? serializeUser(user) : null };
    }
    if (session.status === "expired") {
      await prisma.transaction.update({
        where: { id: txn.id },
        data: { status: "REJECTED", metadata: { ...meta, stripeStatus: "expired", checkedAt: new Date().toISOString() } },
      });
      return { activated: false, alreadyCompleted: false, paymentStatus: "expired" };
    }
    return { activated: false, alreadyCompleted: false, paymentStatus: session.payment_status || session.status };
  }

  if (txn.gatewayRef.startsWith("pi_")) {
    const intent = await stripe.paymentIntents.retrieve(txn.gatewayRef);
    if (intent.status === "succeeded") {
      await confirmPackagePayment({
        gatewayRef: intent.id,
        txnId: txn.txnId,
        userId: txn.userId,
        packageId: intent.metadata?.packageId || String(meta.packageId || ""),
        eventId: `sync-${intent.id}`,
      });
      const user = await userRepository.findById(userId);
      return { activated: true, alreadyCompleted: false, paymentStatus: "paid", user: user ? serializeUser(user) : null };
    }
    if (intent.status === "canceled") {
      await prisma.transaction.update({
        where: { id: txn.id },
        data: { status: "REJECTED", metadata: { ...meta, stripeStatus: "canceled", checkedAt: new Date().toISOString() } },
      });
    }
    return { activated: false, alreadyCompleted: false, paymentStatus: intent.status };
  }

  return { activated: false, alreadyCompleted: false, paymentStatus: "unknown_gateway_ref" };
}

export async function verifyPendingPurchasesForUser(userId: string) {
  if (!isStripeLiveConfigured()) {
    return { checked: 0, activatedCount: 0, expiredCount: 0, errors: [], user: null };
  }

  const pendings = await prisma.transaction.findMany({
    where: {
      userId,
      type: "PACKAGE_PURCHASE",
      status: "PENDING",
      gatewayRef: { not: null },
    },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  let activatedCount = 0;
  let expiredCount = 0;
  const errors: Array<{ txnId: string; gatewayRef: string | null; reason: string }> = [];

  for (const t of pendings) {
    try {
      const res = await verifyCheckoutTransaction(userId, t.txnId);
      if (res.activated) activatedCount++;
      if (res.paymentStatus === "expired" || res.paymentStatus === "canceled") expiredCount++;
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      logger.warn({ userId, txnId: t.txnId, gatewayRef: t.gatewayRef, reason }, "verifyPending failed");
      errors.push({ txnId: t.txnId, gatewayRef: t.gatewayRef, reason });
    }
  }

  const user = await userRepository.findById(userId);
  return {
    checked: pendings.length,
    activatedCount,
    expiredCount,
    errors,
    user: user ? serializeUser(user) : null,
  };
}
