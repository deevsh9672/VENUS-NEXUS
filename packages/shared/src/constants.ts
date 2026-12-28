export const PLATFORM_NAME = "VENUS NEXUS";
export const CURRENCY = "USD";

export const FINANCIAL_LIMITS = {
  MIN_WITHDRAWAL_USD: 2000,
  DAILY_GLOBAL_WITHDRAWAL_CAP_USD: 50000,
  PER_USER_DAILY_WITHDRAWAL_CAP_USD: 50000,
  DEFAULT_COMMISSION_RATE: 0.2,
  DEFAULT_REFERRAL_BONUS_USD: 25,
  EXPIRY_WARNING_DAYS: 3,
  MIN_AD_VIEW_SECONDS: 15,
} as const;

export const SEED_PACKAGES = [
  {
    slug: "basic",
    name: "Basic",
    priceUSD: 199,
    dailyAds: 25,
    validityDays: 28,
    commissionRate: 0.2,
    tierOrder: 1,
    badge: "Starter",
    description: "Entry tier for verified US publishers launching daily ad-revenue participation.",
    features: [
      "25 verified daily ad campaigns",
      "28-day active validity cycle",
      "20% eligible revenue commission",
      "Real-time ledger & PDF invoices",
    ],
  },
  {
    slug: "silver",
    name: "Silver",
    priceUSD: 500,
    dailyAds: 40,
    validityDays: 28,
    commissionRate: 0.2,
    tierOrder: 2,
    badge: "Growth",
    description: "Expanded campaign throughput with priority verification queue access.",
    features: [
      "40 verified daily ad campaigns",
      "28-day active validity cycle",
      "20% eligible revenue commission",
      "Priority task allocation & analytics",
    ],
  },
  {
    slug: "gold",
    name: "Gold",
    priceUSD: 1000,
    dailyAds: 60,
    validityDays: 30,
    commissionRate: 0.2,
    tierOrder: 3,
    badge: "Most Popular",
    description: "Balanced institutional tier built for consistent 30-day revenue cycles.",
    features: [
      "60 verified daily ad campaigns",
      "30-day active validity cycle",
      "20% eligible revenue commission",
      "One-click renewal & expiry alerts",
    ],
  },
  {
    slug: "platinum",
    name: "Platinum",
    priceUSD: 2500,
    dailyAds: 100,
    validityDays: 30,
    commissionRate: 0.2,
    tierOrder: 4,
    badge: "Pro",
    description: "High-capacity allocation with faster payout review SLA and dedicated telemetry.",
    features: [
      "100 verified daily ad campaigns",
      "30-day active validity cycle",
      "20% eligible revenue commission",
      "Dedicated compliance fast-track",
    ],
  },
  {
    slug: "premium",
    name: "Premium",
    priceUSD: 5000,
    dailyAds: 150,
    validityDays: 30,
    commissionRate: 0.2,
    tierOrder: 5,
    badge: "Apex Vault",
    description: "Maximum daily inventory allocation with full enterprise reporting suite.",
    features: [
      "150 verified daily ad campaigns",
      "30-day active validity cycle",
      "20% eligible revenue commission",
      "CSV/PDF tax-ready exports & VIP desk",
    ],
  },
] as const;

export const ROLES = ["user", "admin", "super_admin"] as const;
export type UserRole = (typeof ROLES)[number];

export const KYC_STATUSES = ["unverified", "pending", "verified", "rejected"] as const;
export type KycStatus = (typeof KYC_STATUSES)[number];

export const PACKAGE_STATUSES = ["none", "active", "expiring_soon", "expired"] as const;
export type PackageStatus = (typeof PACKAGE_STATUSES)[number];

export const TRANSACTION_TYPES = [
  "package_purchase",
  "ad_commission",
  "referral_bonus",
  "withdrawal",
  "refund",
] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const TRANSACTION_STATUSES = ["pending", "completed", "failed", "reversed"] as const;
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];

export const WITHDRAWAL_METHODS = ["stripe_connect", "paypal_payouts"] as const;
export type WithdrawalMethod = (typeof WITHDRAWAL_METHODS)[number];

export const WITHDRAWAL_STATUSES = [
  "requested",
  "kyc_hold",
  "admin_review",
  "approved",
  "paid",
  "rejected",
] as const;
export type WithdrawalStatus = (typeof WITHDRAWAL_STATUSES)[number];

export const FRAUD_EVENT_TYPES = [
  "ip_mismatch",
  "multi_account",
  "velocity",
  "device_shared",
  "turnstile_failed",
  "withdrawal_anomaly",
] as const;
export type FraudEventType = (typeof FRAUD_EVENT_TYPES)[number];

export const FRAUD_SEVERITIES = ["low", "medium", "high", "critical"] as const;
export type FraudSeverity = (typeof FRAUD_SEVERITIES)[number];

export const REDIS_KEYS = {
  dailyGlobalWithdrawal: (dateUTC: string) => `withdrawal:daily:${dateUTC}`,
  dailyUserWithdrawal: (userId: string, dateUTC: string) => `withdrawal:user:${userId}:${dateUTC}`,
  session: (sessionId: string) => `session:${sessionId}`,
  packagesCache: "cache:packages:active",
  systemLimitCache: "cache:system:limit",
} as const;
