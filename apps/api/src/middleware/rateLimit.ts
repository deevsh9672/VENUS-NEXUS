import type { Request, Response, NextFunction } from "express";
import { redis } from "../config/redis";
import { TooManyRequestsError } from "../utils/errors";
import { extractClientIp } from "./auth";

export function rateLimit(opts: { keyPrefix: string; windowSeconds: number; maxRequests: number }) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = req.auth?.sub || extractClientIp(req);
      const key = `rl:${opts.keyPrefix}:${id}`;
      const count = await redis.incr(key);
      if (count === 1) await redis.expire(key, opts.windowSeconds);
      res.setHeader("X-RateLimit-Limit", String(opts.maxRequests));
      res.setHeader("X-RateLimit-Remaining", String(Math.max(0, opts.maxRequests - count)));
      if (count > opts.maxRequests) {
        return next(new TooManyRequestsError("Too many requests"));
      }
      next();
    } catch {
      next();
    }
  };
}
