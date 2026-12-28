import crypto from "crypto";

export function newUUID(): string {
  return crypto.randomUUID();
}

export function generateReferralCode(name: string): string {
  const prefix = name
    .replace(/[^A-Za-z]/g, "")
    .toUpperCase()
    .slice(0, 4)
    .padEnd(4, "V");
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `${prefix}${rand}`;
}

export function generateWithdrawalRef(): string {
  const day = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `WD-${day}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}
