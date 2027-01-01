import { env } from "../config/env";
import { isStripeLiveConfigured, stripe } from "../config/stripe";
import { packageRepository } from "../repositories/package.repository";
import { userRepository } from "../repositories/user.repository";
import { transactionRepository } from "../repositories/transaction.repository";
import { AppError, ConflictError, NotFoundError } from "../utils/errors";
import { formatMoney, toCents } from "../utils/money";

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

    const { prisma } = await import("../config/db");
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

  const { prisma } = await import("../config/db");
  await prisma.transaction.update({ where: { id: txn.id }, data: { gatewayRef: intent.id } });

  return {
    txnId: txn.txnId,
    mode: params.mode,
    clientSecret: intent.client_secret,
    paymentIntentId: intent.id,
    amountUSD: amountStr,
  };
}
