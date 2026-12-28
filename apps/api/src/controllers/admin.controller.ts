import type { Request, Response, NextFunction } from "express";
import type { KycStatus, WithdrawalStatus } from "@prisma/client";
import { extractClientIp } from "../middleware/auth";
import * as adminService from "../services/admin.service";

export async function listPackages(_req: Request, res: Response, next: NextFunction) {
  try {
    res.json({ success: true, data: await adminService.listPackages() });
  } catch (err) {
    next(err);
  }
}

export async function createPackage(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await adminService.createPackage(req.auth!.sub, req.body, extractClientIp(req));
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function updatePackage(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await adminService.updatePackage(req.auth!.sub, String(req.params.id), req.body, extractClientIp(req));
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function deletePackage(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await adminService.deletePackage(req.auth!.sub, String(req.params.id), extractClientIp(req));
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function updateCommission(req: Request, res: Response, next: NextFunction) {
  try {
    res.json({ success: true, data: await adminService.updateCommissionSetting(req.auth!.sub, req.body, extractClientIp(req)) });
  } catch (err) {
    next(err);
  }
}

export async function updateReferralBonus(req: Request, res: Response, next: NextFunction) {
  try {
    res.json({ success: true, data: await adminService.updateReferralBonusSetting(req.auth!.sub, req.body, extractClientIp(req)) });
  } catch (err) {
    next(err);
  }
}

export async function updateWithdrawalLimits(req: Request, res: Response, next: NextFunction) {
  try {
    res.json({ success: true, data: await adminService.updateWithdrawalLimits(req.auth!.sub, req.body, extractClientIp(req)) });
  } catch (err) {
    next(err);
  }
}

export async function decideReferralBonus(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await adminService.approveOrRejectReferralBonus(
      req.auth!.sub,
      String(req.params.id),
      req.body.action,
      extractClientIp(req)
    );
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function listWithdrawals(req: Request, res: Response, next: NextFunction) {
  try {
    const out = await adminService.listWithdrawals(
      req.query.status ? (String(req.query.status) as WithdrawalStatus) : undefined,
      Math.max(1, Number(req.query.page) || 1),
      Math.min(100, Math.max(1, Number(req.query.limit) || 30))
    );
    res.json({ success: true, data: out.items, meta: out.meta });
  } catch (err) {
    next(err);
  }
}

export async function decideWithdrawal(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await adminService.decideWithdrawal({
      adminId: req.auth!.sub,
      id: String(req.params.id),
      action: req.body.action,
      rejectionReason: req.body.rejectionReason,
      ip: extractClientIp(req),
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function listUsers(req: Request, res: Response, next: NextFunction) {
  try {
    const out = await adminService.listUsers({
      search: req.query.search ? String(req.query.search) : undefined,
      kycStatus: req.query.kycStatus ? (String(req.query.kycStatus) as KycStatus) : undefined,
      isFlagged: req.query.isFlagged !== undefined ? req.query.isFlagged === "true" : undefined,
      page: Math.max(1, Number(req.query.page) || 1),
      limit: Math.min(100, Math.max(1, Number(req.query.limit) || 25)),
    });
    res.json({ success: true, data: out.items, meta: out.meta });
  } catch (err) {
    next(err);
  }
}

export async function flagUser(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await adminService.flagUser(req.auth!.sub, String(req.params.id), req.body, extractClientIp(req));
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function decideKyc(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await adminService.decideKyc(
      req.auth!.sub,
      String(req.params.id),
      req.body.kycStatus,
      req.body.note,
      extractClientIp(req)
    );
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function financialReport(req: Request, res: Response, next: NextFunction) {
  try {
    const format = (req.query.format === "csv" || req.query.format === "pdf" ? req.query.format : "json") as
      | "json"
      | "csv"
      | "pdf";
    const report = await adminService.getFinancialReport(format);
    if (format === "csv" || format === "pdf") {
      const r = report as { contentType: string; filename: string; data: string | Buffer };
      res.setHeader("Content-Type", r.contentType);
      res.setHeader("Content-Disposition", `attachment; filename="${r.filename}"`);
      return res.send(r.data);
    }
    res.json({ success: true, data: report });
  } catch (err) {
    next(err);
  }
}
