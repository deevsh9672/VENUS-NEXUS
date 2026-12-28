export type UserRole = "USER" | "ADMIN" | "SUPER_ADMIN";
export type KycStatus = "PENDING" | "SUBMITTED" | "VERIFIED" | "REJECTED";
export type PackageStatus = "NONE" | "ACTIVE" | "EXPIRED";
export type TransactionType =
  | "PACKAGE_PURCHASE"
  | "AD_COMMISSION"
  | "REFERRAL_BONUS"
  | "WITHDRAWAL"
  | "REFUND";
export type TransactionStatus = "PENDING" | "APPROVED" | "REJECTED" | "PROCESSING" | "COMPLETED";
export type WithdrawalMethod = "BANK_ACH" | "BANK_WIRE" | "CRYPTO" | "PAYPAL";
export type WithdrawalStatus =
  | "REQUESTED"
  | "KYC_HOLD"
  | "ADMIN_REVIEW"
  | "APPROVED"
  | "PAID"
  | "REJECTED";

export interface ApiEnvelope<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: { code: string; message: string; details?: unknown };
  meta?: { page: number; limit: number; total: number; totalPages: number };
}

export interface PackageItem {
  id: string;
  name: string;
  priceUSD: string;
  dailyAds: number;
  validityDays: number;
  commissionRate: string;
  isActive: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  kycStatus: KycStatus;
  referralCode: string;
  referredBy: string | null;
  activePackageId: string | null;
  activePackage: PackageItem | null;
  packageStartAt: string | null;
  packageExpiresAt: string | null;
  packageStatus: PackageStatus;
  availableUSD: string;
  pendingUSD: string;
  totalEarnedUSD: string;
  totalWithdrawnUSD: string;
  lastIP?: string | null;
  isFlagged: boolean;
  fraudScore: number;
  createdAt: string;
}

export interface DailyEarningsResponse {
  availableUSD: string;
  pendingUSD: string;
  totalEarnedUSD: string;
  totalWithdrawnUSD: string;
  series: Array<{ date: string; adsCompleted: number; adsLimit: number; earnedUSD: number }>;
}

export interface TransactionItem {
  id: string;
  txnId: string;
  type: TransactionType;
  amountUSD: string;
  status: TransactionStatus;
  gatewayRef: string | null;
  invoiceUrl: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
}

export interface AdminUserItem {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  kycStatus: KycStatus;
  packageName: string | null;
  packageStatus: PackageStatus;
  availableUSD: string;
  pendingUSD: string;
  totalEarnedUSD: string;
  totalWithdrawnUSD: string;
  isFlagged: boolean;
  fraudScore: number;
  lastIP: string | null;
  createdAt: string;
}
