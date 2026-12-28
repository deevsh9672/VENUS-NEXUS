import { Prisma } from "@prisma/client";
import { computeCommissionCents, centsToString, formatMoney, toCents } from "../../src/utils/money";

describe("Financial Commission & Decimal Math Engine", () => {
  test("computes exact 20% commission on verified eligible ad revenue", () => {
    expect(computeCommissionCents("10.00", "0.2000")).toBe(200);
    expect(centsToString(computeCommissionCents("6.50", "0.2000"))).toBe("1.30");
    expect(centsToString(computeCommissionCents("7.20", "0.2000"))).toBe("1.44");
  });

  test("rounds DOWN fractional cents to prevent over-crediting beyond revenue share", () => {
    // 0.3333 * 1.00 * 100 = 33.33 -> 33 cents
    expect(computeCommissionCents("1.00", "0.3333")).toBe(33);
    // 10.01 * 0.20 = 2.002 -> 200 cents ($2.00)
    expect(centsToString(computeCommissionCents("10.01", "0.2000"))).toBe("2.00");
  });

  test("eliminates IEEE-754 floating-point drift on Prisma Decimal", () => {
    const rev = new Prisma.Decimal("0.30");
    expect(toCents(rev)).toBe(30);
    expect(formatMoney(new Prisma.Decimal("1999.999"))).toBe("2000.00");
  });
});
