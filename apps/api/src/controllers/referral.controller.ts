import type { Request, Response, NextFunction } from "express";
import * as referralService from "../services/referral.service";

export async function getLink(req: Request, res: Response, next: NextFunction) {
  try {
    res.json({ success: true, data: await referralService.getReferralLink(req.auth!.sub) });
  } catch (err) {
    next(err);
  }
}

export async function getStats(req: Request, res: Response, next: NextFunction) {
  try {
    res.json({ success: true, data: await referralService.getReferralStats(req.auth!.sub) });
  } catch (err) {
    next(err);
  }
}
