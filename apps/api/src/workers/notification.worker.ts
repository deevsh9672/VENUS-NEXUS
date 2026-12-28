import { Worker } from "bullmq";
import { prisma } from "../config/db";
import { bullConnection } from "../config/redis";
import { generateInvoicePdf } from "../utils/invoice";
import { sendEmail } from "../services/notification.service";
import { logger } from "../utils/logger";

/**
 * notificationQueue Worker:
 * Handles PDFKit digital invoice generation + AWS SES transactional emails.
 */
export function createNotificationWorker() {
  const worker = new Worker(
    "notificationQueue",
    async (job) => {
      if (job.name === "package-invoice-email") {
        const d = job.data;
        const { invoiceUrl } = await generateInvoicePdf({
          txnId: d.txnId,
          userName: d.userName,
          userEmail: d.userEmail,
          packageName: d.packageName,
          amountUSD: d.amountUSD,
          dailyAds: d.dailyAds,
          validityDays: d.validityDays,
          gatewayRef: d.gatewayRef,
          issuedAt: new Date(),
        });

        await prisma.transaction.update({
          where: { id: d.txnDbId },
          data: { invoiceUrl },
        });

        await sendEmail({
          to: d.userEmail,
          subject: `VENUS NEXUS — ${d.packageName} Package Activated (Invoice ${d.txnId})`,
          html: `<p>Hello ${d.userName},</p><p>Your <strong>${d.packageName}</strong> package ($${d.amountUSD} USD) is now active.</p><p>Download your invoice: <a href="${invoiceUrl}">${invoiceUrl}</a></p>`,
        });
        return { invoiceUrl };
      }

      if (job.name === "package-expiry-warning") {
        await sendEmail({
          to: job.data.email,
          subject: "VENUS NEXUS — Package Expiring in 3 Days",
          html: `<p>Hello ${job.data.name},</p><p>Your active package expires on <strong>${job.data.expiresAt}</strong>. Renew with one click to maintain daily ad access.</p>`,
        });
        return { sent: true };
      }

      if (job.name === "admin-withdrawal-alert") {
        logger.info({ data: job.data }, "Admin notified of new withdrawal request");
        return { alerted: true };
      }
    },
    { connection: bullConnection, concurrency: 4 }
  );

  worker.on("failed", (job, err) => {
    logger.error({ jobId: job?.id, name: job?.name, err: err.message }, "notificationQueue job failed");
  });

  return worker;
}
