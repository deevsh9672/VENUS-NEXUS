"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, CreditCard, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { usePackages } from "@/hooks/usePackages";
import { apiRequest } from "@/lib/api";
import { useAuthStore } from "@/store/auth.store";
import type { PackageItem } from "@/lib/types";
import { formatUSD } from "@/lib/utils";
import { AuthGuard } from "@/components/layout/auth-guard";
import { AppShell } from "@/components/layout/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Skeleton } from "@/components/ui/skeleton";

function PackagesContent() {
  const user = useAuthStore((s) => s.user);
  const { data: packages, isLoading } = usePackages();
  const search = useSearchParams();
  const [selected, setSelected] = useState<PackageItem | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (search.get("success") === "true" || search.get("checkout") === "success") {
      toast.success("Payment received! Package activates automatically upon Stripe webhook confirmation.");
    } else if (search.get("checkout") === "cancelled") {
      toast.info("Checkout cancelled. No charge was made.");
    }
  }, [search]);

  async function confirmPurchase() {
    if (!selected) return;
    setBusy(true);
    try {
      const mode = user?.activePackageId === selected.id ? "renewal" : "checkout";
      const res = await apiRequest<{ checkoutUrl?: string; txnId: string }>(
        `/packages/${selected.id}/purchase`,
        { method: "POST", body: JSON.stringify({ mode, allowRenewal: true }) }
      );
      if (res.data?.checkoutUrl) {
        window.location.href = res.data.checkoutUrl;
      } else {
        toast.error("Stripe checkout URL was not returned. Check STRIPE_SECRET_KEY mode in server .env.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Purchase failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthGuard>
      <AppShell>
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-white">Allocation Packages</h1>
            <p className="text-sm text-muted">Auto-activated exclusively after confirmed Stripe payment webhook.</p>
          </div>

          {isLoading ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-72" />)}
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {(packages ?? []).map((pkg) => {
                const isActive = user?.activePackageId === pkg.id && user?.packageStatus === "ACTIVE";
                const isPopular = pkg.name.toLowerCase() === "gold";
                return (
                  <Card key={pkg.id} className={`flex flex-col justify-between ${isPopular ? "active-glow" : ""}`}>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <CardTitle>{pkg.name}</CardTitle>
                        <Badge variant={isActive ? "emerald" : isPopular ? "gold" : "muted"}>
                          {isActive ? "Active Tier" : isPopular ? "Popular" : `${pkg.validityDays} Days`}
                        </Badge>
                      </div>
                      <CardDescription>
                        {pkg.dailyAds} daily verified ads • {Math.round(Number(pkg.commissionRate) * 100)}% commission
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-5">
                      <div className="text-3xl font-extrabold tabular-nums text-white">
                        {formatUSD(pkg.priceUSD)} <span className="text-xs font-normal text-muted">USD</span>
                      </div>
                      <ul className="space-y-2 text-xs text-slate-300">
                        <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-emerald" /> Webhook auto-activation</li>
                        <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-emerald" /> One-click renewal support</li>
                        <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-emerald" /> Referral bonus eligible</li>
                      </ul>
                      <Button className="w-full" variant={isActive ? "outline" : "gold"} onClick={() => setSelected(pkg)}>
                        {isActive ? <><RefreshCw className="h-4 w-4" /> Renew {pkg.name}</> : <><CreditCard className="h-4 w-4" /> Purchase / Upgrade</>}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          <Modal
            open={Boolean(selected)}
            onClose={() => setSelected(null)}
            title={`Confirm ${selected?.name ?? ""} Package`}
            description="You will be redirected to Stripe Checkout. Activation happens automatically post-webhook."
          >
            <div className="space-y-4">
              <div className="rounded-xl border border-white/10 bg-obsidian p-4 text-sm">
                <div className="flex justify-between"><span className="text-muted">Tier</span><strong className="text-white">{selected?.name}</strong></div>
                <div className="mt-2 flex justify-between"><span className="text-muted">Daily Ads</span><span className="text-white">{selected?.dailyAds}</span></div>
                <div className="mt-2 flex justify-between"><span className="text-muted">Validity</span><span className="text-white">{selected?.validityDays} days</span></div>
                <div className="mt-2 flex justify-between border-t border-white/10 pt-2"><span className="text-muted">Total Due</span><strong className="text-venus-light">{formatUSD(selected?.priceUSD)}</strong></div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setSelected(null)}>Cancel</Button>
                <Button disabled={busy} onClick={confirmPurchase}>{busy ? "Connecting Stripe..." : "Proceed to Stripe"}</Button>
              </div>
            </div>
          </Modal>
        </div>
      </AppShell>
    </AuthGuard>
  );
}

export default function PackagesPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-obsidian" />}>
      <PackagesContent />
    </Suspense>
  );
}
