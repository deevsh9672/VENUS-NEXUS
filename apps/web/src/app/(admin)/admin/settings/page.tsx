"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api";
import { AuthGuard } from "@/components/layout/auth-guard";
import { AppShell } from "@/components/layout/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export default function AdminSettingsPage() {
  const [commissionRate, setCommissionRate] = useState("0.20");
  const [bonusUSD, setBonusUSD] = useState("25");
  const [minWithdrawal, setMinWithdrawal] = useState("2000");
  const [dailyCap, setDailyCap] = useState("50000");

  async function saveCommission(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiRequest("/admin/settings/commission", {
        method: "PATCH",
        body: JSON.stringify({ commissionRate: Number(commissionRate), applyToAllPackages: true }),
      });
      toast.success("Commission rate saved & audited");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    }
  }

  async function saveReferral(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiRequest("/admin/settings/referral-bonus", {
        method: "PATCH",
        body: JSON.stringify({ referralBonusUSD: Number(bonusUSD), requirePolicyCheck: true }),
      });
      toast.success("Referral bonus updated & audited");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    }
  }

  async function saveLimits(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiRequest("/admin/settings/withdrawal-limits", {
        method: "PATCH",
        body: JSON.stringify({ minWithdrawal: Number(minWithdrawal), dailyGlobalWithdrawalCap: Number(dailyCap) }),
      });
      toast.success("Withdrawal limits updated & audited");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    }
  }

  return (
    <AuthGuard requireAdmin>
      <AppShell isAdmin>
        <div className="mx-auto max-w-3xl space-y-6">
          <div><h1 className="text-2xl font-bold text-white">Platform Settings</h1><p className="text-sm text-muted">All changes are immutably logged in PostgreSQL AuditLog.</p></div>

          <Card>
            <CardHeader><CardTitle>Commission Rate</CardTitle><CardDescription>Default: 0.20 (20%)</CardDescription></CardHeader>
            <CardContent>
              <form onSubmit={saveCommission} className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1 space-y-1"><Label>Decimal Rate</Label><Input type="number" step="0.01" min="0.01" max="0.95" value={commissionRate} onChange={(e) => setCommissionRate(e.target.value)} /></div>
                <Button type="submit">Save Rate</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Referral Bonus</CardTitle><CardDescription>Credited only after referred package purchase & admin check.</CardDescription></CardHeader>
            <CardContent>
              <form onSubmit={saveReferral} className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1 space-y-1"><Label>Bonus (USD)</Label><Input type="number" step="0.01" min="0" value={bonusUSD} onChange={(e) => setBonusUSD(e.target.value)} /></div>
                <Button type="submit" variant="outline">Save Bonus</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Withdrawal Limits</CardTitle><CardDescription>Synced with PostgreSQL SystemLimit singleton.</CardDescription></CardHeader>
            <CardContent>
              <form onSubmit={saveLimits} className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1"><Label>Minimum (USD)</Label><Input type="number" min="100" value={minWithdrawal} onChange={(e) => setMinWithdrawal(e.target.value)} /></div>
                <div className="space-y-1"><Label>Daily Global Cap (USD)</Label><Input type="number" min="2000" value={dailyCap} onChange={(e) => setDailyCap(e.target.value)} /></div>
                <div className="sm:col-span-2"><Button type="submit">Save Limits</Button></div>
              </form>
            </CardContent>
          </Card>
        </div>
      </AppShell>
    </AuthGuard>
  );
}
