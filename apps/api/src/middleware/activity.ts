import type { Request, Response, NextFunction } from "express";
import { ActivityLogModel } from "../models/mongo";
import { extractClientIp } from "./auth";

export function activityLogger(req: Request, res: Response, next: NextFunction) {
  res.on("finish", () => {
    if (req.path === "/health" || req.path.startsWith("/uploads")) return;
    ActivityLogModel.create({
      userId: req.auth?.sub ?? null,
      action: `${req.method} ${res.statusCode}`,
      path: req.originalUrl,
      deviceInfo: {
        ip: extractClientIp(req),
        userAgent: req.headers["user-agent"] ?? "",
        fingerprint: req.headers["x-device-fingerprint"] ?? "",
      },
    }).catch(() => {});
  });
  next();
}
