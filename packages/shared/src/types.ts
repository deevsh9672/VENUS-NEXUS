import type {
  KycStatus,
  PackageStatus,
  TransactionStatus,
  TransactionType,
  UserRole,
  WithdrawalMethod,
  WithdrawalStatus,
} from "./constants";

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  };
}

export interface UserProfileDTO {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  kycStatus: KycStatus;
  referralCode: string;
  referredBy: string | null;
  activePackageId: string | null;
  activePackage: PackageDTO | null;
  packageStartAt: string | null;
  packageExpiresAt: string | null;
  packageStatus: PackageStatus;
  availableUSD: string;
  pendingUSD: string;
  totalEarnedUSD: string;
  totalWithdrawnUSD: string;
  isFlagged: boolean;
  fraudScore: number;
  createdAt: string;
}

export interface PackageDTO {
  id: string;
  slug: string;
  name: string;
  priceUSD: string;
  dailyAds: number;
  validityDays: number;
  commissionRate: string;
  isActive: boolean;
  tierOrder: number;
  badge?: string | null;
  description?: string | null;
  features?: string[];
}

export interface TransactionDTO {
  id: string;
  txnId: string;
  userId: string;
  type: TransactionType;
  amountUSD: string;
  status: TransactionStatus;
  gatewayRef: string | null;
  invoiceUrl: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface WithdrawalDTO {
  id: string;
  withdrawalId: string;
  userId: string;
  amountUSD: string;
  method: WithdrawalMethod;
  payoutDestination: string;
  status: WithdrawalStatus;
  riskCheckPassed: boolean;
  adminApprovedBy: string | null;
  payoutTxnId: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DailyAdTaskDTO {
  id: string;
  title: string;
  advertiser: string;
  category: string;
  durationSeconds: number;
  revenueUSD: string;
  estimatedCommissionUSD: string;
  targetUrl: string;
  completedToday: boolean;
}

export interface DailyEarningsDTO {
  date: string;
  adsCompleted: number;
  adsLimit: number;
  earnedTodayUSD: string;
  availableUSD: string;
  pendingUSD: string;
  totalEarnedUSD: string;
  totalWithdrawnUSD: string;
  commissionRate: number;
  series: Array<{
    date: string;
    earnedUSD: number;
    adsCompleted: number;
  }>;
}

export interface SystemLimitDTO {
  dailyGlobalWithdrawalCap: string;
  dailyUsedAmount: string;
  remainingGlobalCapUSD: string;
  minWithdrawal: string;
  perUserDailyCap: string;
  userUsedTodayUSD: string;
  remainingUserCapUSD: string;
  resetTimeUTC: string;
}
