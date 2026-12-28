-- VENUS NEXUS Phase 2 — Initial PostgreSQL Schema with Hard Financial CHECK Constraints

CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN', 'SUPER_ADMIN');
CREATE TYPE "KycStatus" AS ENUM ('PENDING', 'SUBMITTED', 'VERIFIED', 'REJECTED');
CREATE TYPE "PackageStatus" AS ENUM ('NONE', 'ACTIVE', 'EXPIRED');
CREATE TYPE "TransactionType" AS ENUM ('PACKAGE_PURCHASE', 'AD_COMMISSION', 'REFERRAL_BONUS', 'WITHDRAWAL', 'REFUND');
CREATE TYPE "TransactionStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'PROCESSING', 'COMPLETED');
CREATE TYPE "WithdrawalMethod" AS ENUM ('BANK_ACH', 'BANK_WIRE', 'CRYPTO', 'PAYPAL');
CREATE TYPE "WithdrawalStatus" AS ENUM ('REQUESTED', 'KYC_HOLD', 'ADMIN_REVIEW', 'APPROVED', 'PAID', 'REJECTED');
CREATE TYPE "ReferralBonusStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

CREATE TABLE "Package" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "priceUSD" DECIMAL(18,2) NOT NULL CHECK ("priceUSD" > 0),
    "dailyAds" INTEGER NOT NULL CHECK ("dailyAds" > 0),
    "validityDays" INTEGER NOT NULL CHECK ("validityDays" > 0),
    "commissionRate" DECIMAL(5,4) NOT NULL DEFAULT 0.2000 CHECK ("commissionRate" > 0 AND "commissionRate" < 1),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Package_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Package_name_key" ON "Package"("name");
CREATE INDEX "Package_isActive_idx" ON "Package"("isActive");

CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "kycStatus" "KycStatus" NOT NULL DEFAULT 'PENDING',
    "kycMetadata" JSONB,
    "referralCode" TEXT NOT NULL,
    "referredBy" TEXT,
    "activePackageId" UUID,
    "packageStartAt" TIMESTAMP(3),
    "packageExpiresAt" TIMESTAMP(3),
    "packageStatus" "PackageStatus" NOT NULL DEFAULT 'NONE',
    "availableUSD" DECIMAL(18,2) NOT NULL DEFAULT 0.00 CHECK ("availableUSD" >= 0),
    "pendingUSD" DECIMAL(18,2) NOT NULL DEFAULT 0.00 CHECK ("pendingUSD" >= 0),
    "totalEarnedUSD" DECIMAL(18,2) NOT NULL DEFAULT 0.00 CHECK ("totalEarnedUSD" >= 0),
    "totalWithdrawnUSD" DECIMAL(18,2) NOT NULL DEFAULT 0.00 CHECK ("totalWithdrawnUSD" >= 0),
    "lastIP" TEXT,
    "lastDevice" TEXT,
    "isFlagged" BOOLEAN NOT NULL DEFAULT false,
    "fraudScore" INTEGER NOT NULL DEFAULT 0 CHECK ("fraudScore" >= 0 AND "fraudScore" <= 100),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "User_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "User_activePackageId_fkey" FOREIGN KEY ("activePackageId") REFERENCES "Package"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "User_referralCode_key" ON "User"("referralCode");
CREATE INDEX "User_referredBy_idx" ON "User"("referredBy");
CREATE INDEX "User_packageStatus_packageExpiresAt_idx" ON "User"("packageStatus", "packageExpiresAt");
CREATE INDEX "User_kycStatus_idx" ON "User"("kycStatus");
CREATE INDEX "User_isFlagged_idx" ON "User"("isFlagged");
CREATE INDEX "User_lastDevice_idx" ON "User"("lastDevice");

CREATE TABLE "RefreshToken" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "ip" TEXT,
    "userAgent" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RefreshToken_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "RefreshToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "RefreshToken_tokenHash_key" ON "RefreshToken"("tokenHash");
CREATE INDEX "RefreshToken_userId_createdAt_idx" ON "RefreshToken"("userId", "createdAt");
CREATE INDEX "RefreshToken_familyId_idx" ON "RefreshToken"("familyId");

CREATE TABLE "Transaction" (
    "id" UUID NOT NULL,
    "txnId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "type" "TransactionType" NOT NULL,
    "amountUSD" DECIMAL(18,2) NOT NULL CHECK ("amountUSD" > 0),
    "status" "TransactionStatus" NOT NULL DEFAULT 'PENDING',
    "gatewayRef" TEXT,
    "invoiceUrl" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Transaction_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Transaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "Transaction_txnId_key" ON "Transaction"("txnId");
CREATE INDEX "Transaction_userId_createdAt_idx" ON "Transaction"("userId", "createdAt");
CREATE INDEX "Transaction_status_idx" ON "Transaction"("status");
CREATE INDEX "Transaction_type_idx" ON "Transaction"("type");
CREATE INDEX "Transaction_gatewayRef_idx" ON "Transaction"("gatewayRef");

CREATE TABLE "Withdrawal" (
    "id" UUID NOT NULL,
    "withdrawalId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "amountUSD" DECIMAL(18,2) NOT NULL CHECK ("amountUSD" >= 2000.00),
    "method" "WithdrawalMethod" NOT NULL,
    "payoutDetails" JSONB,
    "status" "WithdrawalStatus" NOT NULL DEFAULT 'REQUESTED',
    "riskCheckPassed" BOOLEAN NOT NULL DEFAULT false,
    "adminApprovedBy" UUID,
    "payoutTxnId" TEXT,
    "rejectionReason" TEXT,
    "requestedDateUTC" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Withdrawal_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Withdrawal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "Withdrawal_withdrawalId_key" ON "Withdrawal"("withdrawalId");
CREATE INDEX "Withdrawal_userId_createdAt_idx" ON "Withdrawal"("userId", "createdAt");
CREATE INDEX "Withdrawal_status_idx" ON "Withdrawal"("status");
CREATE INDEX "Withdrawal_requestedDateUTC_idx" ON "Withdrawal"("requestedDateUTC");

CREATE TABLE "AdTask" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "advertiser" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "durationSeconds" INTEGER NOT NULL DEFAULT 15,
    "revenueUSD" DECIMAL(18,2) NOT NULL CHECK ("revenueUSD" > 0),
    "targetUrl" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AdTask_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AdTask_isActive_idx" ON "AdTask"("isActive");

CREATE TABLE "AdProgress" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "date" TEXT NOT NULL,
    "adsCompleted" INTEGER NOT NULL DEFAULT 0 CHECK ("adsCompleted" >= 0),
    "adsLimit" INTEGER NOT NULL CHECK ("adsLimit" >= 0),
    "earnedToday" DECIMAL(18,2) NOT NULL DEFAULT 0.00 CHECK ("earnedToday" >= 0),
    CONSTRAINT "AdProgress_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AdProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "AdProgress_userId_date_key" ON "AdProgress"("userId", "date");
CREATE INDEX "AdProgress_date_idx" ON "AdProgress"("date");

CREATE TABLE "SystemLimit" (
    "id" INTEGER NOT NULL DEFAULT 1 CHECK ("id" = 1),
    "dailyGlobalWithdrawalCap" DECIMAL(18,2) NOT NULL DEFAULT 50000.00 CHECK ("dailyGlobalWithdrawalCap" > 0),
    "dailyUsedAmount" DECIMAL(18,2) NOT NULL DEFAULT 0.00 CHECK ("dailyUsedAmount" >= 0),
    "resetTimeUTC" TIMESTAMP(3) NOT NULL,
    "minWithdrawal" DECIMAL(18,2) NOT NULL DEFAULT 2000.00 CHECK ("minWithdrawal" > 0),
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SystemLimit_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SystemSetting" (
    "id" INTEGER NOT NULL DEFAULT 1 CHECK ("id" = 1),
    "commissionRate" DECIMAL(5,4) NOT NULL DEFAULT 0.2000 CHECK ("commissionRate" > 0 AND "commissionRate" < 1),
    "referralBonusUSD" DECIMAL(18,2) NOT NULL DEFAULT 25.00 CHECK ("referralBonusUSD" >= 0),
    "requirePolicyCheck" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SystemSetting_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AuditLog" (
    "id" UUID NOT NULL,
    "actorId" UUID,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "ip" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId", "createdAt");
CREATE INDEX "AuditLog_entity_createdAt_idx" ON "AuditLog"("entity", "createdAt");

CREATE TABLE "ReferralBonus" (
    "id" UUID NOT NULL,
    "referrerId" UUID NOT NULL,
    "referredUserId" UUID NOT NULL,
    "amountUSD" DECIMAL(18,2) NOT NULL CHECK ("amountUSD" >= 0),
    "status" "ReferralBonusStatus" NOT NULL DEFAULT 'PENDING',
    "approvedBy" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ReferralBonus_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ReferralBonus_referrerId_fkey" FOREIGN KEY ("referrerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ReferralBonus_referredUserId_fkey" FOREIGN KEY ("referredUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ReferralBonus_referredUserId_key" ON "ReferralBonus"("referredUserId");
CREATE INDEX "ReferralBonus_referrerId_status_idx" ON "ReferralBonus"("referrerId", "status");
CREATE INDEX "ReferralBonus_status_idx" ON "ReferralBonus"("status");
