import type { Request, Response, NextFunction } from "express";
import { extractClientIp } from "../middleware/auth";
import * as adsService from "../services/ads.service";

export async function getToday(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await adsService.getTodayAds(req.auth!.sub);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function complete(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await adsService.completeAd({
      userId: req.auth!.sub,
      adId: String(req.params.id),
      deviceFingerprint: req.body.deviceFingerprint,
      turnstileToken: req.body.turnstileToken,
      viewDurationSeconds: req.body.viewDurationSeconds,
      ip: extractClientIp(req),
    });
    res.status(202).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
