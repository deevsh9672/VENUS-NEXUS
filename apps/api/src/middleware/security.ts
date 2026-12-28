import type { Request, Response, NextFunction } from "express";

/**
 * Strips MongoDB operator injection keys ($gt, $ne, dotted paths) from req.body,
 * req.query, and req.params without pulling extra unmaintained runtime packages.
 */
function sanitizeObject(obj: unknown): void {
  if (!obj || typeof obj !== "object") return;
  if (Array.isArray(obj)) {
    obj.forEach(sanitizeObject);
    return;
  }
  const record = obj as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (key.startsWith("$") || key.includes(".")) {
      delete record[key];
      continue;
    }
    sanitizeObject(record[key]);
  }
}

export function mongoSanitize(req: Request, _res: Response, next: NextFunction) {
  sanitizeObject(req.body);
  sanitizeObject(req.query);
  sanitizeObject(req.params);
  next();
}

/**
 * Optional IP allowlist for /admin/* routes.
 * Set ADMIN_IP_ALLOWLIST="1.2.3.4,5.6.7.8" in production to restrict admin console access.
 */
export function optionalAdminIpAllowlist(req: Request, res: Response, next: NextFunction) {
  const raw = process.env.ADMIN_IP_ALLOWLIST?.trim();
  if (!raw) return next();

  const allowed = raw.split(",").map((s) => s.trim()).filter(Boolean);
  const ip =
    (req.headers["cf-connecting-ip"] as string) ||
    (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
    req.ip ||
    "";

  if (!allowed.includes(ip)) {
    return res.status(403).json({
      success: false,
      error: { code: "IP_NOT_ALLOWED", message: "Admin access restricted to allowlisted IPs." },
    });
  }
  next();
}
