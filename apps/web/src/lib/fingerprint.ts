let cachedFingerprint: string | null = null;

export async function getDeviceFingerprint(): Promise<string> {
  if (cachedFingerprint) return cachedFingerprint;
  if (typeof window === "undefined") return "ssr-device";

  try {
    const FingerprintJS = await import("@fingerprintjs/fingerprintjs");
    const fp = await FingerprintJS.load();
    const result = await fp.get();
    cachedFingerprint = result.visitorId;
    return result.visitorId;
  } catch {
    // Deterministic lightweight fallback if ad-blocker stops FP script
    const raw = [navigator.userAgent, screen.width, screen.height, Intl.DateTimeFormat().resolvedOptions().timeZone].join("|");
    let hash = 0;
    for (let i = 0; i < raw.length; i++) {
      hash = (hash << 5) - hash + raw.charCodeAt(i);
      hash |= 0;
    }
    cachedFingerprint = `vnfp-${Math.abs(hash).toString(16)}`;
    return cachedFingerprint;
  }
}

export function getDevTurnstileToken(): string {
  // In production, replace with Cloudflare Turnstile widget response token
  return process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
    ? `turnstile-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    : `dev-turnstile-${Date.now()}`;
}
