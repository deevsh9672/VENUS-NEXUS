import type { Request, Response, NextFunction } from "express";
import { extractClientIp } from "../middleware/auth";
import * as authService from "../services/auth.service";
import * as kycService from "../services/kyc.service";

export async function getMe(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await authService.getProfile(req.auth!.sub);
    res.json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
}

export async function submitKyc(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await kycService.submitKyc(req.auth!.sub, req.body, extractClientIp(req));
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}
