import type { ApiEnvelope, UserProfile } from "./types";
import { useAuthStore } from "@/store/auth.store";

export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api/v1";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
    public readonly details?: unknown
  ) {
    super(message);
  }
}

let refreshInFlight: Promise<boolean> | null = null;

async function refreshSession(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const resp = await fetch(`${API_BASE}/auth/refresh`, {
        method: "POST",
        credentials: "include",
      });
      if (!resp.ok) {
        useAuthStore.getState().clearSession();
        return false;
      }
      const body = (await resp.json()) as ApiEnvelope<{ user: UserProfile; accessToken: string }>;
      if (body.success && body.data?.user) {
        useAuthStore.getState().setSession(body.data.user, body.data.accessToken);
        return true;
      }
      useAuthStore.getState().clearSession();
      return false;
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

export async function apiRequest<T = any>(
  path: string,
  options: RequestInit & { skipAuthRefresh?: boolean } = {}
): Promise<ApiEnvelope<T>> {
  const { skipAuthRefresh, headers, ...rest } = options;
  const token = useAuthStore.getState().accessToken;

  const exec = () =>
    fetch(`${API_BASE}${path}`, {
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(headers ?? {}),
      },
      ...rest,
    });

  let resp = await exec();

  // Single retry via /auth/refresh on 401
  if (resp.status === 401 && !skipAuthRefresh && !path.startsWith("/auth/")) {
    const ok = await refreshSession();
    if (ok) {
      resp = await exec();
    } else if (typeof window !== "undefined") {
      const p = window.location.pathname;
      if (!["/", "/login", "/register"].includes(p)) {
        window.location.href = "/login";
      }
    }
  }

  const ct = resp.headers.get("content-type") || "";
  if (!ct.includes("application/json")) {
    if (!resp.ok) throw new ApiError(`Request failed (${resp.status})`, resp.status, "HTTP_ERROR");
    return { success: true } as ApiEnvelope<T>;
  }

  const body = (await resp.json()) as ApiEnvelope<T>;
  if (!resp.ok || !body.success) {
    let msg = body.error?.message || `Request failed (${resp.status})`;
    const details = body.error?.details;
    if (msg === "Validation failed" && details && typeof details === "object") {
      const firstErrors = Object.entries(details as Record<string, unknown>)
        .flatMap(([k, v]) => (Array.isArray(v) ? v.map((item) => `${k}: ${String(item)}`) : []))
        .filter(Boolean);
      if (firstErrors.length > 0) msg = firstErrors.join(" • ");
    }
    throw new ApiError(msg, resp.status, body.error?.code || "API_ERROR", details);
  }
  return body;
}

export async function downloadFinancialReport(format: "csv" | "pdf") {
  const token = useAuthStore.getState().accessToken;
  const resp = await fetch(`${API_BASE}/admin/reports/financial?format=${format}`, {
    credentials: "include",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!resp.ok) throw new Error(`Export failed (${resp.status})`);
  const blob = await resp.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `venus-nexus-financial-report.${format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
