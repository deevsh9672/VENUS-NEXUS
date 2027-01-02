import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { MNC_AD_TASKS } from "../data/mncCampaigns";

const prisma = new PrismaClient();

/**
 * Safely replaces legacy generic demo ad tasks with the 10 MNC Brand Video Campaigns
 * (Amazon, Flipkart, Zomato, Swiggy, Microsoft, Google, Apple, NVIDIA, Stripe, Netflix).
 * Does NOT modify users, balances, packages, or transactions.
 *
 * Usage on VPS:
 *   cd /opt/venus-nexus/apps/api && npx tsx src/scripts/seedMncAds.ts
 */
async function main() {
  const mncTitles = new Set(MNC_AD_TASKS.map((t) => t.title));

  // Deactivate older non-MNC campaigns so they stay intact for audit history
  const deactivated = await prisma.adTask.updateMany({
    where: { title: { notIn: Array.from(mncTitles) }, isActive: true },
    data: { isActive: false },
  });

  let created = 0;
  let updated = 0;

  for (const task of MNC_AD_TASKS) {
    const existing = await prisma.adTask.findFirst({ where: { title: task.title } });
    if (existing) {
      await prisma.adTask.update({
        where: { id: existing.id },
        data: {
          advertiser: task.advertiser,
          category: task.category,
          durationSeconds: task.durationSeconds,
          revenueUSD: task.revenueUSD,
          targetUrl: task.targetUrl,
          isActive: true,
        },
      });
      updated++;
    } else {
      await prisma.adTask.create({
        data: {
          title: task.title,
          advertiser: task.advertiser,
          category: task.category,
          durationSeconds: task.durationSeconds,
          revenueUSD: task.revenueUSD,
          targetUrl: task.targetUrl,
          isActive: true,
        },
      });
      created++;
    }
  }

  console.log(`MNC Video Ads synced: ${created} created, ${updated} updated, ${deactivated.count} legacy deactivated.`);
}

main()
  .catch((err) => {
    console.error("seedMncAds failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
