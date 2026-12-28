import { isStripeLiveConfigured, stripe } from "../config/stripe";
import { env } from "../config/env";
import { userRepository } from "../repositories/user.repository";
import { systemRepository } from "../repositories/system.repository";
import { ConflictError, NotFoundError } from "../utils/errors";

/**
 * KYC Submission & Stripe Identity Verification Stub.
 * Stores metadata in PostgreSQL (kycStatus = SUBMITTED) and records document URLs (Cloudinary/S3).
 */
export async function submitKyc(userId: string, input: Record<string, unknown>, ip?: string) {
  const user = await userRepository.findById(userId);
  if (!user) throw new NotFoundError("User not found");
  if (user.kycStatus === "VERIFIED") {
    throw new ConflictError("KYC is already verified", "KYC_ALREADY_VERIFIED");
  }

  let stripeSessionId: string | null = null;
  let verificationUrl: string | null = null;

  if (isStripeLiveConfigured()) {
    try {
      const session = await stripe.identity.verificationSessions.create({
        type: "document",
        metadata: { userId },
        options: { document: { require_live_capture: true, require_matching_selfie: true } },
        return_url: env.STRIPE_IDENTITY_RETURN_URL,
      });
      stripeSessionId = session.id;
      verificationUrl = session.url;
    } catch {
      stripeSessionId = null;
    }
  }

  const metadata = {
    ...input,
    provider: stripeSessionId ? "stripe_identity" : "manual_compliance",
    stripeSessionId,
    submittedAt: new Date().toISOString(),
  };

  await userRepository.update(userId, {
    kycStatus: "SUBMITTED",
    kycMetadata: metadata as any,
  });

  await systemRepository.writeAuditLog({
    actorId: userId,
    action: "KYC_SUBMITTED",
    entity: "User",
    before: { kycStatus: user.kycStatus },
    after: { kycStatus: "SUBMITTED", provider: metadata.provider },
    ip,
  });

  return {
    kycStatus: "SUBMITTED",
    provider: metadata.provider,
    stripeSessionId,
    verificationUrl,
  };
}
