import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import type { UserRole } from "@prisma/client";
import { env } from "../config/env";

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export interface AccessPayload {
  sub: string;
  email: string;
  role: UserRole;
  sid: string;
}

export interface RefreshPayload {
  sub: string;
  familyId: string;
  jti: string;
}

export function signAccessToken(payload: AccessPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions["expiresIn"],
    issuer: "venus-nexus-api",
    audience: "venus-nexus-clients",
  });
}

export function verifyAccessToken(token: string): AccessPayload {
  return jwt.verify(token, env.JWT_SECRET, {
    issuer: "venus-nexus-api",
    audience: "venus-nexus-clients",
  }) as AccessPayload;
}

export function signRefreshToken(payload: RefreshPayload): string {
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: `${env.JWT_REFRESH_EXPIRES_DAYS}d`,
    issuer: "venus-nexus-api",
    audience: "venus-nexus-clients",
  });
}

export function verifyRefreshToken(token: string): RefreshPayload {
  return jwt.verify(token, env.JWT_REFRESH_SECRET, {
    issuer: "venus-nexus-api",
    audience: "venus-nexus-clients",
  }) as RefreshPayload;
}

export const AUTH_COOKIES = {
  access: "vn_access",
  refresh: "vn_refresh",
} as const;

export function cookieOpts(maxAgeMs: number) {
  let cleanDomain: string | undefined;
  if (env.COOKIE_DOMAIN) {
    const d = env.COOKIE_DOMAIN.trim()
      .replace(/^https?:\/\//i, "")
      .replace(/\/.*$/, "")
      .replace(/:\d+$/, "");
    if (d && d !== "localhost" && d !== "127.0.0.1") {
      cleanDomain = d;
    }
  }

  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: (env.COOKIE_SECURE ? "none" : "lax") as "none" | "lax",
    ...(cleanDomain ? { domain: cleanDomain } : {}),
    path: "/",
    maxAge: maxAgeMs,
  };
}
