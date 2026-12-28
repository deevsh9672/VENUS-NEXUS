import { z } from "zod";
import { FINANCIAL_LIMITS, WITHDRAWAL_METHODS, WITHDRAWAL_STATUSES } from "./constants";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Full name is required").max(80),
  email: z.string().trim().email("Valid email address required").toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .regex(/[A-Z]/, "Must contain an uppercase letter")
    .regex(/[0-9]/, "Must contain a number"),
  referralCode: z.string().trim().max(32).optional().or(z.literal("")),
  turnstileToken: z.string().optional(),
  deviceFingerprint: z.string().max(128).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Valid email address required").toLowerCase(),
  password: z.string().min(1, "Password is required"),
  deviceFingerprint: z.string().max(128).optional(),
  turnstileToken: z.string().optional(),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  payoutEmail: z.string().trim().email().optional().or(z.literal("")),
  stripeConnectAccountId: z.string().trim().max(80).optional().or(z.literal("")),
});

export const kycSubmitSchema = z.object({
  fullLegalName: z.string().trim().min(2).max(120),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format"),
  country: z.string().trim().min(2).max(60).default("US"),
  idType: z.enum(["drivers_license", "passport", "state_id"]),
  ssnLast4: z.string().regex(/^\d{4}$/, "Last 4 digits required"),
  addressLine1: z.string().trim().min(4).max(160),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(40),
  postalCode: z.string().trim().min(3).max(20),
  documentFrontUrl: z.string().url().optional().or(z.literal("")),
  selfieUrl: z.string().url().optional().or(z.literal("")),
});

export const purchasePackageSchema = z.object({
  mode: z.enum(["checkout", "payment_intent", "renewal"]).default("checkout"),
  successUrl: z.string().url().optional(),
  cancelUrl: z.string().url().optional(),
});

export const completeAdSchema = z.object({
  deviceFingerprint: z.string().min(6, "Device fingerprint required").max(128),
  turnstileToken: z.string().min(1, "Verification challenge token required"),
  viewDurationSeconds: z.number().int().min(FINANCIAL_LIMITS.MIN_AD_VIEW_SECONDS).max(600),
  interactionNonce: z.string().min(6).max(128).optional(),
});

export const requestWithdrawalSchema = z.object({
  amountUSD: z
    .number({ invalid_type_error: "Amount must be a number" })
    .finite()
    .multipleOf(0.01, "Maximum 2 decimal places")
    .min(
      FINANCIAL_LIMITS.MIN_WITHDRAWAL_USD,
      `Minimum withdrawal is $${FINANCIAL_LIMITS.MIN_WITHDRAWAL_USD.toLocaleString()} USD`
    )
    .max(
      FINANCIAL_LIMITS.PER_USER_DAILY_WITHDRAWAL_CAP_USD,
      `Maximum daily withdrawal is $${FINANCIAL_LIMITS.PER_USER_DAILY_WITHDRAWAL_CAP_USD.toLocaleString()} USD`
    ),
  method: z.enum(WITHDRAWAL_METHODS),
  payoutDestination: z.string().trim().min(4, "Payout account/email required").max(160),
  deviceFingerprint: z.string().min(6, "Device fingerprint required").max(128),
  turnstileToken: z.string().min(1, "Verification challenge required"),
});

export const adminPackageCreateSchema = z.object({
  slug: z.string().trim().min(2).max(40).regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(2).max(60),
  priceUSD: z.number().positive().max(100000),
  dailyAds: z.number().int().min(1).max(1000),
  validityDays: z.number().int().min(1).max(365),
  commissionRate: z.number().min(0.01).max(0.95),
  isActive: z.boolean().default(true),
  tierOrder: z.number().int().min(1).max(100).default(1),
  badge: z.string().max(40).optional(),
  description: z.string().max(400).optional(),
  features: z.array(z.string().max(120)).optional(),
});

export const adminPackageUpdateSchema = adminPackageCreateSchema.partial();

export const adminWithdrawalActionSchema = z.object({
  action: z.enum(["approve", "reject", "mark_paid"]),
  rejectionReason: z.string().trim().max(300).optional(),
  payoutTxnId: z.string().trim().max(120).optional(),
  statusOverride: z.enum(WITHDRAWAL_STATUSES).optional(),
});

export const adminCommissionSettingSchema = z.object({
  commissionRate: z.number().min(0.01).max(0.95),
  applyToExistingPackages: z.boolean().default(true),
  dailyGlobalWithdrawalCap: z.number().min(2000).max(5000000).optional(),
  minWithdrawal: z.number().min(100).max(50000).optional(),
  adVerificationRule: z.enum(["strict", "balanced"]).optional(),
});

export const adminReferralBonusSchema = z.object({
  bonusUSD: z.number().min(0).max(5000),
  requirePolicyCheck: z.boolean().default(true),
  autoReleaseAfterDays: z.number().int().min(0).max(90).default(7),
});

export const adminFlagUserSchema = z.object({
  isFlagged: z.boolean(),
  fraudScore: z.number().int().min(0).max(100).optional(),
  reason: z.string().trim().min(3).max(300),
});

export const adminKycDecisionSchema = z.object({
  decision: z.enum(["verified", "rejected"]),
  note: z.string().trim().max(300).optional(),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
