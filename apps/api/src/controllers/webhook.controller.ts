import type { Request, Response, NextFunction } from "express";
import * as webhookService from "../services/webhook.service";

export async function stripe(req: Request, res: Response, next: NextFunction) {
  try {
    const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body));
    const data = await webhookService.handleStripeWebhook(raw, req.headers["stripe-signature"] as string | undefined);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

export async function paypal(req: Request, res: Response, next: NextFunction) {
  try {
    const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body));
    const data = await webhookService.handlePayPalWebhook(raw);
    res.json(data);
  } catch (err) {
    next(err);
  }
}
