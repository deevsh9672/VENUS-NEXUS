import type { UserProfile } from "./types";

export function isAdminRole(role?: string | null): boolean {
  return role === "ADMIN" || role === "SUPER_ADMIN";
}

export function isKycVerified(user?: UserProfile | null): boolean {
  return user?.kycStatus === "VERIFIED";
}

export function getDaysRemaining(expiresAt?: string | null): number {
  if (!expiresAt) return 0;
  return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
}
