import { env } from "../config/env";
import { isPayPalLiveConfigured, isStripeLiveConfigured, stripe } from "../config/stripe";
import { toCents } from "../utils/money";

export interface PayoutResult {
  ok: boolean;
  payoutTxnId?: string;
  provider: string;
  error?: string;
}

async function getPayPalToken(): Promise<string> {
  const base = env.PAYPAL_MODE === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
  const auth = Buffer.from(`${env.PAYPAL_CLIENT_ID}:${env.PAYPAL_SECRET}`).toString("base64");
  const resp = await fetch(`${base}/v1/oauth2/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
  });
  if (!resp.ok) throw new Error(`PayPal token error (${resp.status})`);
  const json = (await resp.json()) as { access_token: string };
  return json.access_token;
}

export async function executeExternalPayout(params: {
  withdrawalId: string;
  method: "BANK_ACH" | "BANK_WIRE" | "CRYPTO" | "PAYPAL";
  amountUSD: string;
  payoutDetails: Record<string, unknown>;
}): Promise<PayoutResult> {
  if (params.method === "PAYPAL") {
    if (!isPayPalLiveConfigured()) {
      return { ok: false, provider: "paypal", error: "PayPal Payouts credentials not configured" };
    }
    try {
      const token = await getPayPalToken();
      const base = env.PAYPAL_MODE === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
      const resp = await fetch(`${base}/v1/payments/payouts`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          sender_batch_header: {
            sender_batch_id: params.withdrawalId,
            email_subject: "VENUS NEXUS USD Payout",
          },
          items: [
            {
              recipient_type: "EMAIL",
              amount: { value: params.amountUSD, currency: "USD" },
              sender_item_id: params.withdrawalId,
              receiver: String(params.payoutDetails.email || ""),
            },
          ],
        }),
      });
      const data = (await resp.json()) as { batch_header?: { payout_batch_id?: string }; message?: string };
      if (!resp.ok || !data.batch_header?.payout_batch_id) {
        return { ok: false, provider: "paypal", error: data.message || `HTTP ${resp.status}` };
      }
      return { ok: true, provider: "paypal", payoutTxnId: data.batch_header.payout_batch_id };
    } catch (err) {
      return { ok: false, provider: "paypal", error: err instanceof Error ? err.message : String(err) };
    }
  }

  // BANK_ACH / BANK_WIRE / CRYPTO via Stripe Connect transfer or settlement gateway
  if (params.method === "BANK_ACH" || params.method === "BANK_WIRE") {
    if (!isStripeLiveConfigured()) {
      return { ok: false, provider: "stripe", error: "Stripe Connect credentials not configured" };
    }
    const destination = String(params.payoutDetails.stripeAccountId || "");
    if (!destination) {
      return { ok: false, provider: "stripe", error: "Missing stripeAccountId in payoutDetails" };
    }
    try {
      const transfer = await stripe.transfers.create({
        amount: toCents(params.amountUSD),
        currency: "usd",
        destination,
        transfer_group: params.withdrawalId,
        metadata: { withdrawalId: params.withdrawalId, method: params.method },
      });
      return { ok: true, provider: "stripe", payoutTxnId: transfer.id };
    } catch (err) {
      return { ok: false, provider: "stripe", error: err instanceof Error ? err.message : String(err) };
    }
  }

  // Crypto payout settlement reference requires external custody key
  return {
    ok: false,
    provider: "crypto",
    error: "Automated crypto custody provider not attached — requires treasury sign-off.",
  };
}
