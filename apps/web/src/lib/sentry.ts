/**
 * Optional Sentry frontend error tracking helper.
 * Safe no-op when NEXT_PUBLIC_SENTRY_DSN is unset.
 */
export function captureClientError(error: unknown, context?: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;
  const globalSentry = (window as any).Sentry;
  if (globalSentry?.captureException) {
    globalSentry.captureException(error, { extra: context });
  }
}
