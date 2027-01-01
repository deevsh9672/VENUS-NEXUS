import { z } from "zod";

// All schemas use .strict() to reject unknown/injected fields at the API boundary.

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Full name must be at least 2 characters").max(80),
    email: z.string().trim().email("Enter a valid email address").toLowerCase(),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128)
      .regex(/[A-Z]/, "Password requires at least 1 uppercase letter (A-Z)")
      .regex(/[0-9]/, "Password requires at least 1 number (0-9)"),
    ref: z.string().trim().max(32).optional().or(z.literal("")),
    deviceFingerprint: z.string().max(128).optional(),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().email().toLowerCase(),
    password: z.string().min(1),
    deviceFingerprint: z.string().max(128).optional(),
  })
  .strict();

export const kycSubmitSchema = z
  .object({
    fullLegalName: z.string().trim().min(2).max(120),
    dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    country: z.string().trim().min(2).max(60).default("US"),
    idType: z.enum(["DRIVERS_LICENSE", "PASSPORT", "STATE_ID"]),
    ssnLast4: z.string().regex(/^\d{4}$/),
    addressLine1: z.string().trim().min(4).max(160),
    city: z.string().trim().min(2).max(80),
    state: z.string().trim().min(2).max(40),
    postalCode: z.string().trim().min(3).max(20),
    documentFrontUrl: z.string().url().optional().or(z.literal("")),
    selfieUrl: z.string().url().optional().or(z.literal("")),
  })
  .strict();

export const purchasePackageSchema = z
  .object({
    mode: z.enum(["checkout", "payment_intent", "renewal"]).default("payment_intent"),
    allowRenewal: z.boolean().default(true),
    successUrl: z.string().url().optional(),
    cancelUrl: z.string().url().optional(),
  })
  .strict();

export const verifyCheckoutSchema = z
  .object({
    txnId: z.string().uuid("Valid transaction ID required"),
  })
  .strict();

export const completeAdSchema = z
  .object({
    deviceFingerprint: z.string().min(6).max(128),
    turnstileToken: z.string().min(1),
    viewDurationSeconds: z.number().int().min(10).max(600),
  })
  .strict();

export const requestWithdrawalSchema = z
  .object({
    amountUSD: z
      .number()
      .finite()
      .multipleOf(0.01, "Max 2 decimal places")
      .min(2000, "Minimum withdrawal is $2,000.00 USD")
      .max(50000, "Maximum daily withdrawal is $50,000.00 USD"),
    method: z.enum(["BANK_ACH", "BANK_WIRE", "CRYPTO", "PAYPAL"]),
    payoutDetails: z.record(z.unknown()).refine((obj) => Object.keys(obj).length > 0, {
      message: "payoutDetails object is required",
    }),
    deviceFingerprint: z.string().min(6).max(128),
    turnstileToken: z.string().min(1),
  })
  .strict();

export const adminCreatePackageSchema = z
  .object({
    name: z.string().trim().min(2).max(60),
    priceUSD: z.number().positive().max(100000),
    dailyAds: z.number().int().min(1).max(1000),
    validityDays: z.number().int().min(1).max(365),
    commissionRate: z.number().min(0.01).max(0.95).default(0.2),
    isActive: z.boolean().default(true),
  })
  .strict();

export const adminUpdatePackageSchema = adminCreatePackageSchema.partial().strict();

export const adminWithdrawalDecisionSchema = z
  .object({
    action: z.enum(["APPROVE", "REJECT"]),
    rejectionReason: z.string().trim().max(300).optional(),
  })
  .strict();

export const adminCommissionSettingSchema = z
  .object({
    commissionRate: z.number().min(0.01).max(0.95),
    applyToAllPackages: z.boolean().default(true),
  })
  .strict();

export const adminReferralBonusSettingSchema = z
  .object({
    referralBonusUSD: z.number().min(0).max(5000),
    requirePolicyCheck: z.boolean().default(true),
  })
  .strict();

export const adminWithdrawalLimitsSchema = z
  .object({
    minWithdrawal: z.number().min(100).max(50000),
    dailyGlobalWithdrawalCap: z.number().min(2000).max(5000000),
  })
  .strict();

export const adminFlagUserSchema = z
  .object({
    isFlagged: z.boolean(),
    fraudScore: z.number().int().min(0).max(100).optional(),
    reason: z.string().trim().min(3).max(300),
  })
  .strict();

export const adminReferralDecisionSchema = z
  .object({
    action: z.enum(["APPROVED", "REJECTED"]),
  })
  .strict();

export const adminKycDecisionSchema = z
  .object({
    kycStatus: z.enum(["VERIFIED", "REJECTED"]),
    note: z.string().trim().max(300).optional(),
  })
  .strict();
