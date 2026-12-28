import type { Request, Response, NextFunction } from "express";
import { extractClientIp } from "../middleware/auth";
import * as withdrawalService from "../services/withdrawal.service";

export async function getLimits(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await withdrawalService.getWithdrawalLimits(req.auth!.sub);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function request(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await withdrawalService.requestWithdrawal({
      userId: req.auth!.sub,
      amountUSD: req.body.amountUSD,
      method: req.body.method,
      payoutDetails: req.body.payoutDetails,
      deviceFingerprint: req.body.deviceFingerprint,
      ip: extractClientIp(req),
    });
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function history(req: Request, res: Response, next: NextFunction) {
  try {
    const out = await withdrawalService.getWithdrawalHistory(
      req.auth!.sub,
      Math.max(1, Number(req.query.page) || 1),
      Math.min(100, Math.max(1, Number(req.query.limit) || 20))
    );
    res.json({ success: true, data: out.items, meta: out.meta });
  } catch (err) {
    next(err);
  }
}
