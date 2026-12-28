import type { Request, Response, NextFunction } from "express";
import { env } from "../config/env";
import { AUTH_COOKIES, cookieOpts } from "../utils/auth";
import { extractClientIp } from "../middleware/auth";
import * as authService from "../services/auth.service";

function setCookies(res: Response, accessToken: string, refreshToken: string) {
  res.cookie(AUTH_COOKIES.access, accessToken, cookieOpts(15 * 60 * 1000));
  res.cookie(
    AUTH_COOKIES.refresh,
    refreshToken,
    cookieOpts(env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000)
  );
}

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const out = await authService.register({
      ...req.body,
      ip: extractClientIp(req),
      userAgent: req.headers["user-agent"],
    });
    setCookies(res, out.accessToken, out.refreshToken);
    res.status(201).json({ success: true, data: { user: out.user, accessToken: out.accessToken } });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const out = await authService.login({
      ...req.body,
      ip: extractClientIp(req),
      userAgent: req.headers["user-agent"],
    });
    setCookies(res, out.accessToken, out.refreshToken);
    res.json({ success: true, data: { user: out.user, accessToken: out.accessToken } });
  } catch (err) {
    next(err);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction) {
  try {
    const raw = req.cookies?.[AUTH_COOKIES.refresh] || req.body?.refreshToken || "";
    const out = await authService.refresh({
      rawRefreshToken: String(raw),
      ip: extractClientIp(req),
      userAgent: req.headers["user-agent"],
    });
    setCookies(res, out.accessToken, out.refreshToken);
    res.json({ success: true, data: { user: out.user, accessToken: out.accessToken } });
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction) {
  try {
    const rawAccess =
      req.accessTokenRaw ||
      (req.cookies?.[AUTH_COOKIES.access] as string | undefined) ||
      (req.headers.authorization?.startsWith("Bearer ") ? req.headers.authorization.slice(7).trim() : undefined);
    await authService.logout(req.cookies?.[AUTH_COOKIES.refresh], req.auth?.sid, rawAccess);
    res.clearCookie(AUTH_COOKIES.access, { path: "/" });
    res.clearCookie(AUTH_COOKIES.refresh, { path: "/" });
    res.json({ success: true, message: "Logged out" });
  } catch (err) {
    next(err);
  }
}
