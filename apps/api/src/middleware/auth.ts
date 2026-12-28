import type { Request, Response, NextFunction } from "express";
import type { UserRole } from "@prisma/client";
import { redis } from "../config/redis";
import { AUTH_COOKIES, sha256, verifyAccessToken, type AccessPayload } from "../utils/auth";
import { ForbiddenError, UnauthorizedError } from "../utils/errors";

declare global {
  namespace Express {
    interface Request {
      auth?: AccessPayload;
      accessTokenRaw?: string;
      clientIp?: string;
    }
  }
}

export function extractClientIp(req: Request): string {
  const cf = req.headers["cf-connecting-ip"];
  if (typeof cf === "string" && cf.trim()) return cf.trim();
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.trim()) return xff.split(",")[0].trim();
  return req.ip || req.socket.remoteAddress || "0.0.0.0";
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  let token = req.cookies?.[AUTH_COOKIES.access] as string | undefined;
  if (!token) {
    const header = req.headers.authorization;
    if (header?.startsWith("Bearer ")) token = header.slice(7).trim();
  }
  if (!token) return next(new UnauthorizedError("Missing access token"));

  try {
    const blacklisted = await redis.get(`jwt:bl:${sha256(token)}`).catch(() => null);
    if (blacklisted) {
      return next(new UnauthorizedError("Session has been revoked", "TOKEN_REVOKED"));
    }
    req.auth = verifyAccessToken(token);
    req.accessTokenRaw = token;
    req.clientIp = extractClientIp(req);
    next();
  } catch {
    next(new UnauthorizedError("Invalid or expired access token", "TOKEN_EXPIRED"));
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) return next(new UnauthorizedError());
    if (!roles.includes(req.auth.role)) {
      return next(new ForbiddenError("Insufficient role permissions"));
    }
    next();
  };
}
