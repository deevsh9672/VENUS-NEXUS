"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth.store";
import { isAdminRole } from "@/lib/auth";
import { Skeleton } from "@/components/ui/skeleton";

export function AuthGuard({
  children,
  requireAdmin = false,
}: {
  children: React.ReactNode;
  requireAdmin?: boolean;
}) {
  const router = useRouter();
  const { user, hydrated } = useAuthStore();

  useEffect(() => {
    if (!hydrated) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (requireAdmin && !isAdminRole(user.role)) {
      router.replace("/dashboard");
    }
  }, [user, hydrated, requireAdmin, router]);

  if (!hydrated || !user || (requireAdmin && !isAdminRole(user.role))) {
    return (
      <div className="min-h-screen bg-obsidian p-6">
        <div className="mx-auto max-w-6xl space-y-6">
          <Skeleton className="h-12 w-60" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
          <Skeleton className="h-80 w-full" />
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
