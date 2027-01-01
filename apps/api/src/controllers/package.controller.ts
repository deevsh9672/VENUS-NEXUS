import type { Request, Response, NextFunction } from "express";
import * as pkgService from "../services/package.service";

export async function listPackages(_req: Request, res: Response, next: NextFunction) {
  try {
    const data = await pkgService.listActivePackages();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function purchasePackage(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await pkgService.purchasePackage({
      userId: req.auth!.sub,
      packageId: String(req.params.id),
      mode: req.body.mode,
      allowRenewal: req.body.allowRenewal,
      successUrl: req.body.successUrl,
      cancelUrl: req.body.cancelUrl,
    });
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function verifyCheckout(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await pkgService.verifyCheckoutTransaction(req.auth!.sub, String(req.body.txnId));
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function verifyPending(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await pkgService.verifyPendingPurchasesForUser(req.auth!.sub);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
