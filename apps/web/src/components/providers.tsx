"use client";

import React, { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { apiRequest } from "@/lib/api";
import { useAuthStore } from "@/store/auth.store";
import type { UserProfile } from "@/lib/types";

function SessionBootstrapper({ children }: { children: React.ReactNode }) {
  const setSession = useAuthStore((s) => s.setSession);
  const clearSession = useAuthStore((s) => s.clearSession);

  useEffect(() => {
    let mounted = true;
    apiRequest<UserProfile>("/me", { skipAuthRefresh: false })
      .then((res) => {
        if (mounted && res.data) setSession(res.data);
      })
      .catch(() => {
        if (mounted) clearSession();
      });
    return () => {
      mounted = false;
    };
  }, [setSession, clearSession]);

  return <>{children}</>;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 25_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <SessionBootstrapper>{children}</SessionBootstrapper>
      <Toaster
        position="top-right"
        theme="dark"
        richColors
        toastOptions={{
          style: {
            background: "#12151C",
            border: "1px solid rgba(255,255,255,0.08)",
            color: "#F8FAFC",
          },
        }}
      />
    </QueryClientProvider>
  );
}
