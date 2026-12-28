import type { Request, Response, NextFunction } from "express";
import type { TransactionStatus, TransactionType } from "@prisma/client";
import * as earningsService from "../services/earnings.service";

export async function getDaily(req: Request, res: Response, next: NextFunction) {
  try {
    const days = Math.min(90, Math.max(7, Number(req.query.days) || 30));
    const data = await earningsService.getDailyEarnings(req.auth!.sub, days);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getHistory(req: Request, res: Response, next: NextFunction) {
  try {
    const out = await earningsService.getEarningsHistory({
      userId: req.auth!.sub,
      page: Math.max(1, Number(req.query.page) || 1),
      limit: Math.min(100, Math.max(1, Number(req.query.limit) || 20)),
      type: req.query.type ? (String(req.query.type) as TransactionType) : undefined,
      status: req.query.status ? (String(req.query.status) as TransactionStatus) : undefined,
    });
    res.json({ success: true, data: out.items, meta: out.meta });
  } catch (err) {
    next(err);
  }
}
