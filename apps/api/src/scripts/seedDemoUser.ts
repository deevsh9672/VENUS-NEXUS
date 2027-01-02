import crypto from "crypto";
import bcrypt from "bcryptjs";
import { connectDB, disconnectDB, prisma } from "../config/db";
import { getUtcDateKey } from "../config/redis";

/**
 * QA Demo Account Provisioning Script (Explicit opt-in required).
 * Creates/updates a verified QA user with KYC VERIFIED + Basic package ACTIVE (28 days)
 * so you can verify /dashboard, /ads, and /earnings immediately on staging/QA.
 *
 * Usage on VPS:
 *   cd /opt/venus-nexus/apps/api && npx tsx src/scripts/seedDemoUser.ts --confirm-demo
 */
async function main() {
  if (!process.argv.includes("--confirm-demo")) {
    console.error("Refusing to run without --confirm-demo flag.");
    process.exit(1);
  }

  await connectDB();

  const email = (process.env.DEMO_USER_EMAIL || "demo.qa@venusnexus.com").toLowerCase();
  const password = process.env.DEMO_USER_PASSWORD || `VenusQA!${crypto.randomBytes(4).toString("hex")}`;
  const pkgName = process.env.DEMO_PACKAGE_NAME || "Basic";

  const pkg = await prisma.package.findUnique({ where: { name: pkgName } });
  if (!pkg) throw new Error(`Package '${pkgName}' not found. Run prisma seed first.`);

  const now = new Date();
  const expiresAt = new Date(now.getTime() + pkg.validityDays * 24 * 60 * 60 * 1000);
  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.upsert({
    where: { email },
    update: {
      passwordHash,
      kycStatus: "VERIFIED",
      activePackageId: pkg.id,
      packageStartAt: now,
      packageExpiresAt: expiresAt,
      packageStatus: "ACTIVE",
      isFlagged: false,
      fraudScore: 0,
    },
    create: {
      name: "Venus QA Member",
      email,
      passwordHash,
      role: "USER",
      kycStatus: "VERIFIED",
      referralCode: `QA${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
      activePackageId: pkg.id,
      packageStartAt: now,
      packageExpiresAt: expiresAt,
      packageStatus: "ACTIVE",
      kycMetadata: { provider: "qa_demo_script", verifiedAt: now.toISOString() },
    },
  });

  await prisma.transaction.create({
    data: {
      userId: user.id,
      type: "PACKAGE_PURCHASE",
      amountUSD: pkg.priceUSD,
      status: "COMPLETED",
      gatewayRef: `qa-demo-${Date.now()}`,
      metadata: { packageId: pkg.id, packageName: pkg.name, source: "qa_demo_script" },
    },
  });

  const dateUTC = getUtcDateKey(now);
  await prisma.adProgress.upsert({
    where: { userId_date: { userId: user.id, date: dateUTC } },
    update: { adsLimit: pkg.dailyAds },
    create: { userId: user.id, date: dateUTC, adsCompleted: 0, adsLimit: pkg.dailyAds, earnedToday: "0.00" },
  });

  console.log("=================================================");
  console.log("QA Demo Account Ready:");
  console.log(`  Email:    ${email}`);
  console.log(`  Password: ${password}`);
  console.log(`  KYC:      VERIFIED`);
  console.log(`  Package:  ${pkg.name} (ACTIVE until ${expiresAt.toISOString().slice(0, 10)})`);
  console.log(`  DailyAds: ${pkg.dailyAds}`);
  console.log("=================================================");

  await disconnectDB();
}

main().catch(async (err) => {
  console.error("seedDemoUser failed:", err);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
