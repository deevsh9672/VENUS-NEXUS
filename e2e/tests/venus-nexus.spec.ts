import { test, expect } from "@playwright/test";

test.describe("VENUS NEXUS E2E Journeys", () => {
  test("Landing page renders all 5 packages & withdrawal limits", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText(/VENUS/i).first()).toBeVisible();
    await expect(page.getByText("$199")).toBeVisible();
    await expect(page.getByText("$500")).toBeVisible();
    await expect(page.getByText("$1,000")).toBeVisible();
    await expect(page.getByText("$2,500")).toBeVisible();
    await expect(page.getByText("$5,000")).toBeVisible();
  });

  test("Referral query parameter auto-fills registration form", async ({ page }) => {
    await page.goto("/register?ref=VENUSADMIN");
    const input = page.locator("#ref");
    await expect(input).toHaveValue("VENUSADMIN");
  });

  test("Protected routes redirect unauthenticated users to /login", async ({ page }) => {
    await page.goto("/withdraw");
    await expect(page).toHaveURL(/\/login/);
  });

  test("Admin login navigates to /admin console", async ({ page }) => {
    test.skip(!process.env.E2E_RUN_AUTH, "Set E2E_RUN_AUTH=true with running stack");
    await page.goto("/login");
    await page.fill("#email", process.env.SEED_ADMIN_EMAIL || "admin@venusnexus.com");
    await page.fill("#password", process.env.SEED_ADMIN_PASSWORD || "ChangeMe!Venus2026");
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/admin/);
  });
});
