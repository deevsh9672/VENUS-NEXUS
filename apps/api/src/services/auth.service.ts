import { prisma } from "../config/db";
import { env } from "../config/env";
import { redis, REDIS_KEYS } from "../config/redis";
import { FraudEventModel } from "../models/mongo";
import { userRepository, serializeUser } from "../repositories/user.repository";
import {
  hashPassword,
  sha256,
  signAccessToken,
  signRefreshToken,
  verifyPassword,
  verifyRefreshToken,
} from "../utils/auth";
import { generateReferralCode, newUUID } from "../utils/uuid";
import { ConflictError, UnauthorizedError } from "../utils/errors";

async function issueTokens(params: {
  userId: string;
  email: string;
  role: "USER" | "ADMIN" | "SUPER_ADMIN";
  familyId?: string;
  ip: string;
  userAgent?: string;
}) {
  const familyId = params.familyId || newUUID();
  const sid = newUUID();
  const accessToken = signAccessToken({ sub: params.userId, email: params.email, role: params.role, sid });
  const refreshToken = signRefreshToken({ sub: params.userId, familyId, jti: newUUID() });

  await prisma.refreshToken.create({
    data: {
      userId: params.userId,
      tokenHash: sha256(refreshToken),
      familyId,
      ip: params.ip,
      userAgent: params.userAgent,
      expiresAt: new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000),
    },
  });

  await redis
    .set(REDIS_KEYS.session(sid), JSON.stringify({ userId: params.userId, role: params.role, familyId }), "EX", 86400)
    .catch(() => {});

  return { accessToken, refreshToken, sid };
}

export async function register(input: {
  name: string;
  email: string;
  password: string;
  ref?: string;
  deviceFingerprint?: string;
  ip: string;
  userAgent?: string;
}) {
  const existing = await userRepository.findByEmail(input.email);
  if (existing) throw new ConflictError("Email is already registered", "EMAIL_EXISTS");

  let referredBy: string | null = null;
  if (input.ref?.trim()) {
    const referrer = await userRepository.findByReferralCode(input.ref.trim().toUpperCase());
    if (referrer) referredBy = referrer.referralCode;
  }

  let referralCode = generateReferralCode(input.name);
  for (let i = 0; i < 6; i++) {
    const exists = await userRepository.findByReferralCode(referralCode);
    if (!exists) break;
    referralCode = generateReferralCode(input.name);
  }

  let fraudScore = 0;
  let isFlagged = false;
  if (input.deviceFingerprint) {
    const shared = await userRepository.countByDevice(input.deviceFingerprint);
    if (shared >= 2) {
      fraudScore = 65;
      isFlagged = true;
    }
  }

  const created = await userRepository.create({
    name: input.name,
    email: input.email,
    passwordHash: await hashPassword(input.password),
    role: "USER",
    kycStatus: "PENDING",
    referralCode,
    referredBy,
    lastIP: input.ip,
    lastDevice: input.deviceFingerprint || null,
    fraudScore,
    isFlagged,
  });

  if (isFlagged && input.deviceFingerprint) {
    await FraudEventModel.create({
      userId: created.id,
      type: "MULTI_ACCOUNT",
      severity: "HIGH",
      details: { stage: "register", deviceFingerprint: input.deviceFingerprint, ip: input.ip },
    }).catch(() => {});
  }

  const tokens = await issueTokens({
    userId: created.id,
    email: created.email,
    role: created.role,
    ip: input.ip,
    userAgent: input.userAgent,
  });

  return { user: serializeUser(created), ...tokens };
}

export async function login(input: {
  email: string;
  password: string;
  deviceFingerprint?: string;
  ip: string;
  userAgent?: string;
}) {
  const user = await userRepository.findByEmail(input.email);
  if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
    throw new UnauthorizedError("Invalid email or password", "INVALID_CREDENTIALS");
  }

  const updated = await userRepository.update(user.id, {
    lastIP: input.ip,
    ...(input.deviceFingerprint ? { lastDevice: input.deviceFingerprint } : {}),
  });

  const tokens = await issueTokens({
    userId: user.id,
    email: user.email,
    role: user.role,
    ip: input.ip,
    userAgent: input.userAgent,
  });

  return { user: serializeUser(updated), ...tokens };
}

export async function refresh(params: { rawRefreshToken: string; ip: string; userAgent?: string }) {
  if (!params.rawRefreshToken) throw new UnauthorizedError("Missing refresh token");

  let payload;
  try {
    payload = verifyRefreshToken(params.rawRefreshToken);
  } catch {
    throw new UnauthorizedError("Invalid or expired refresh token");
  }

  const tokenHash = sha256(params.rawRefreshToken);
  const stored = await prisma.refreshToken.findUnique({ where: { tokenHash } });
  if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
    if (stored) {
      await prisma.refreshToken.updateMany({
        where: { familyId: stored.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    throw new UnauthorizedError("Refresh token revoked or expired", "REFRESH_REUSED");
  }

  await prisma.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date() } });

  const user = await userRepository.findById(payload.sub);
  if (!user) throw new UnauthorizedError("Account not found");

  const tokens = await issueTokens({
    userId: user.id,
    email: user.email,
    role: user.role,
    familyId: stored.familyId,
    ip: params.ip,
    userAgent: params.userAgent,
  });

  return { user: serializeUser(user), ...tokens };
}

export async function logout(rawRefreshToken?: string, sid?: string, rawAccessToken?: string) {
  if (rawRefreshToken) {
    await prisma.refreshToken.updateMany({
      where: { tokenHash: sha256(rawRefreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  if (rawAccessToken) {
    // Blacklist remaining lifetime of 15m access JWT in Redis
    await redis.set(`jwt:bl:${sha256(rawAccessToken)}`, "1", "EX", 15 * 60).catch(() => {});
  }
  if (sid) await redis.del(REDIS_KEYS.session(sid)).catch(() => {});
}

export async function getProfile(userId: string) {
  const user = await userRepository.findById(userId);
  if (!user) throw new UnauthorizedError("Account not found");
  return serializeUser(user);
}
