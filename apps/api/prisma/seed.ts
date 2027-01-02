import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { MNC_AD_TASKS } from "../src/data/mncCampaigns";

const prisma = new PrismaClient();

const PACKAGES = [
  { name: "Basic", priceUSD: "199.00", dailyAds: 25, validityDays: 28, commissionRate: "0.2000" },
  { name: "Silver", priceUSD: "500.00", dailyAds: 40, validityDays: 28, commissionRate: "0.2000" },
  { name: "Gold", priceUSD: "1000.00", dailyAds: 60, validityDays: 30, commissionRate: "0.2000" },
  { name: "Platinum", priceUSD: "2500.00", dailyAds: 100, validityDays: 30, commissionRate: "0.2000" },
  { name: "Premium", priceUSD: "5000.00", dailyAds: 150, validityDays: 30, commissionRate: "0.2000" },
] as const;

const AD_TASKS = MNC_AD_TASKS.map((t) => ({
  title: t.title,
  advertiser: t.advertiser,
  category: t.category,
  durationSeconds: t.durationSeconds,
  revenueUSD: t.revenueUSD,
  targetUrl: t.targetUrl,
}));

function nextUtcMidnight(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0, 0));
}

async function main() {
  console.log("Seeding VENUS NEXUS Phase 2 PostgreSQL database...");

  // 1. Seed 5 exact packages
  for (const pkg of PACKAGES) {
    await prisma.package.upsert({
      where: { name: pkg.name },
      update: {
        priceUSD: pkg.priceUSD,
        dailyAds: pkg.dailyAds,
        validityDays: pkg.validityDays,
        commissionRate: pkg.commissionRate,
        isActive: true,
      },
      create: { ...pkg, isActive: true },
    });
  }
  console.log(`Seeded ${PACKAGES.length} packages.`);

  // 2. Seed SystemLimit singleton (id = 1)
  await prisma.systemLimit.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      dailyGlobalWithdrawalCap: "50000.00",
      dailyUsedAmount: "0.00",
      minWithdrawal: "2000.00",
      resetTimeUTC: nextUtcMidnight(),
    },
  });

  // 3. Seed SystemSetting singleton (id = 1)
  await prisma.systemSetting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      commissionRate: "0.2000",
      referralBonusUSD: "25.00",
      requirePolicyCheck: true,
    },
  });

  // 4. Seed SUPER_ADMIN
  const email = (process.env.SEED_ADMIN_EMAIL || "admin@venusnexus.com").toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD || "ChangeMe!Venus2026";
  const name = process.env.SEED_ADMIN_NAME || "Venus Super Admin";
  const passwordHash = await bcrypt.hash(password, 12);

  await prisma.user.upsert({
    where: { email },
    update: { role: "SUPER_ADMIN", kycStatus: "VERIFIED" },
    create: {
      name,
      email,
      passwordHash,
      role: "SUPER_ADMIN",
      kycStatus: "VERIFIED",
      referralCode: "VENUSADMIN",
      packageStatus: "NONE",
    },
  });
  console.log(`Seeded SUPER_ADMIN: ${email}`);

  // 5. Seed US Ad Tasks
  const existingTasks = await prisma.adTask.count();
  if (existingTasks === 0) {
    await prisma.adTask.createMany({ data: AD_TASKS });
    console.log(`Seeded ${AD_TASKS.length} ad campaign tasks.`);
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
    console.log("Seed finished cleanly.");
  })
  .catch(async (err) => {
    console.error("Seed error:", err);
    await prisma.$disconnect();
    process.exit(1);
  });
