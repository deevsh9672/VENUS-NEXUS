import Stripe from "stripe";
import { env } from "./env";

export const stripe = new Stripe(env.STRIPE_SECRET_KEY, {
  apiVersion: "2024-11-20.acacia" as Stripe.LatestApiVersion,
  typescript: true,
});

export function isStripeLiveConfigured(): boolean {
  return Boolean(
    env.STRIPE_SECRET_KEY &&
      (env.STRIPE_SECRET_KEY.startsWith("sk_") || env.STRIPE_SECRET_KEY.startsWith("rk_")) &&
      !env.STRIPE_SECRET_KEY.includes("stub") &&
      !env.STRIPE_SECRET_KEY.includes("replace_me")
  );
}

export function isPayPalLiveConfigured(): boolean {
  return Boolean(
    env.PAYPAL_CLIENT_ID &&
      env.PAYPAL_SECRET &&
      !env.PAYPAL_CLIENT_ID.includes("replace_me")
  );
}
