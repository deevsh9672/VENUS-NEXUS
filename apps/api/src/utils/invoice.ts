import fs from "fs";
import path from "path";
import PDFDocument from "pdfkit";
import { env } from "../config/env";

export interface InvoiceInput {
  txnId: string;
  userName: string;
  userEmail: string;
  packageName: string;
  amountUSD: string;
  dailyAds: number;
  validityDays: number;
  gatewayRef: string;
  issuedAt: Date;
}

const INVOICES_DIR = path.resolve(process.cwd(), "uploads", "invoices");

export async function generateInvoicePdf(input: InvoiceInput): Promise<{ filePath: string; invoiceUrl: string }> {
  fs.mkdirSync(INVOICES_DIR, { recursive: true });
  const fileName = `invoice-${input.txnId}.pdf`;
  const filePath = path.join(INVOICES_DIR, fileName);

  await new Promise<void>((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50 });
    const out = fs.createWriteStream(filePath);
    doc.pipe(out);

    doc.rect(0, 0, 595.28, 108).fill("#0A0B0E");
    doc.fillColor("#F5B041").fontSize(24).font("Helvetica-Bold").text("VENUS NEXUS", 50, 34);
    doc.fillColor("#9CA3AF").fontSize(10).font("Helvetica").text("Institutional Ad-Revenue Sharing Ledger", 50, 64);
    doc.fillColor("#FFFFFF").fontSize(16).font("Helvetica-Bold").text("DIGITAL INVOICE", 370, 38, { align: "right" });
    doc.fillColor("#10B981").fontSize(10).text("PAID & SETTLED", 370, 60, { align: "right" });

    doc.fillColor("#111827").fontSize(10).font("Helvetica-Bold").text("BILLED TO", 50, 138);
    doc.font("Helvetica").text(input.userName, 50, 154);
    doc.fillColor("#4B5563").text(input.userEmail, 50, 169);

    doc.fillColor("#111827").font("Helvetica-Bold").text("TRANSACTION", 330, 138);
    doc.font("Helvetica").text(`TXN ID: ${input.txnId}`, 330, 154);
    doc.text(`Gateway Ref: ${input.gatewayRef}`, 330, 169);
    doc.text(`Issued (UTC): ${input.issuedAt.toISOString().slice(0, 19).replace("T", " ")}`, 330, 184);

    doc.moveTo(50, 224).lineTo(545, 224).strokeColor("#E5E7EB").stroke();
    doc.fillColor("#111827").font("Helvetica-Bold").text("DESCRIPTION", 50, 238);
    doc.text("VALIDITY", 290, 238);
    doc.text("DAILY ADS", 370, 238);
    doc.text("AMOUNT (USD)", 450, 238, { align: "right" });
    doc.moveTo(50, 258).lineTo(545, 258).strokeColor("#E5E7EB").stroke();

    doc.font("Helvetica").fillColor("#1F2937").fontSize(11);
    doc.text(`${input.packageName} Tier Activation`, 50, 276);
    doc.text(`${input.validityDays} days`, 290, 276);
    doc.text(`${input.dailyAds} / day`, 370, 276);
    doc.font("Helvetica-Bold").text(`$${input.amountUSD}`, 450, 276, { align: "right" });

    doc.moveTo(50, 314).lineTo(545, 314).strokeColor("#E5E7EB").stroke();
    doc.fontSize(14).fillColor("#0A0B0E").text("TOTAL PAID", 320, 336);
    doc.fillColor("#10B981").text(`$${input.amountUSD} USD`, 430, 336, { align: "right" });

    doc.fillColor("#6B7280").fontSize(8).font("Helvetica").text(
      "Auto-generated from VENUS NEXUS PostgreSQL Ledger upon confirmed payment webhook. " +
        "Commissions apply exclusively to verified eligible advertising revenue in USD.",
      50,
      745,
      { width: 495, align: "center" }
    );

    doc.end();
    out.on("finish", resolve);
    out.on("error", reject);
  });

  return { filePath, invoiceUrl: `${env.API_PUBLIC_URL}/uploads/invoices/${fileName}` };
}
