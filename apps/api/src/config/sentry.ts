import { logger } from "../utils/logger";

/**
 * Optional Sentry backend error tracking hook.
 * Safe no-op when SENTRY_DSN is unset or @sentry/node is not installed.
 * Enable in prod: npm i @sentry/node -w @venus-nexus/api and set SENTRY_DSN + SENTRY_RELEASE.
 */
export function initSentry(): void {
  const dsn = process.env.SENTRY_DSN?.trim();
  if (!dsn) return;

  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Sentry = require("@sentry/node");
    Sentry.init({
      dsn,
      environment: process.env.NODE_ENV || "production",
      release: process.env.SENTRY_RELEASE || "venus-nexus-api@2.0.0",
      tracesSampleRate: 0.1,
    });
    logger.info("Sentry error tracking initialized");
  } catch {
    logger.warn("SENTRY_DSN set but @sentry/node package is not installed");
  }
}
