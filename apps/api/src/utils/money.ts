import { Prisma } from "@prisma/client";

export type MoneyInput = number | string | Prisma.Decimal;

/**
 * Exact integer-cent arithmetic helpers wrapping Prisma.Decimal(18,2).
 * Prevents IEEE-754 floating-point drift across ALL balance & commission math.
 */
export function toCents(value: MoneyInput): number {
  if (value instanceof Prisma.Decimal) {
    return value.mul(100).toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP).toNumber();
  }
  const num = Number(value);
  if (!Number.isFinite(num)) {
    throw new Error(`Invalid monetary input: ${String(value)}`);
  }
  return Math.round(num * 100);
}

export function centsToString(cents: number): string {
  if (!Number.isFinite(cents)) throw new Error(`Invalid cent amount: ${String(cents)}`);
  return new Prisma.Decimal(cents).div(100).toFixed(2);
}

export function centsToDecimal(cents: number): Prisma.Decimal {
  return new Prisma.Decimal(centsToString(cents));
}

export function formatMoney(value: MoneyInput): string {
  return centsToString(toCents(value));
}

export function computeCommissionCents(revenueUSD: MoneyInput, rate: MoneyInput): number {
  const revDec = new Prisma.Decimal(revenueUSD instanceof Prisma.Decimal ? revenueUSD.toString() : String(revenueUSD));
  const rateDec = new Prisma.Decimal(rate instanceof Prisma.Decimal ? rate.toString() : String(rate));
  // Round down to nearest cent to never over-credit beyond eligible revenue share
  return revDec.mul(rateDec).mul(100).floor().toNumber();
}

export function isDecimalPositive(value: MoneyInput): boolean {
  return toCents(value) > 0;
}
