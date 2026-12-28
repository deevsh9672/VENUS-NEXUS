"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Lock, Vault } from "lucide-react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api";
import { getDeviceFingerprint, getDevTurnstileToken } from "@/lib/fingerprint";
import { isKycVerified } from "@/lib/auth";
import { useAuthStore } from "@/store/auth.store";
import type { WithdrawalMethod } from "@/lib/types";
import { formatDateTime, formatUSD } from "@/lib/utils";
import { AuthGuard } from "@/components/layout/auth-guard";
import { AppShell } from "@/components/layout/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { KycBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Progress } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";

export default function WithdrawPage() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const qc = useQueryClient();

  const [amount, setAmount] = useState("2000");
  const [method, setMethod] = useState<WithdrawalMethod>("PAYPAL");
  const [destination, setDestination] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const { data: limits } = useQuery({
    queryKey: ["withdrawal-limits"],
    queryFn: async () =>
      (await apiRequest<{ minWithdrawalUSD: string; dailyGlobalWithdrawalCapUSD: string; dailyUsedAmountUSD: string; remainingGlobalCapUSD: string }>("/withdrawals/limits")).data!,
  });

  const { data: history } = useQuery({
    queryKey: ["withdrawal-history"],
    queryFn: async () =>
      (await apiRequest<Array<{ id: string; withdrawalId: string; amountUSD: string; method: string; status: string; rejectionReason: string | null; payoutTxnId: string | null; createdAt: string }>>("/withdrawals/history?limit=25")).data ?? [],
  });

  const avail = Number(user?.availableUSD ?? 0);
  const minW = Number(limits?.minWithdrawalUSD ?? 2000);
  const cap = Number(limits?.dailyGlobalWithdrawalCapUSD ?? 50000);
  const used = Number(limits?.dailyUsedAmountUSD ?? 0);
  const verified = isKycVerified(user);

  async function submitWithdrawal() {
    setBusy(true);
    try {
      const deviceFingerprint = await getDeviceFingerprint();
      const turnstileToken = getDevTurnstileToken();
      const payoutDetails =
        method === "PAYPAL"
          ? { email: destination }
          : method === "CRYPTO"
            ? { walletAddress: destination }
            : { stripeAccountId: destination };

      const res = await apiRequest<{
        withdrawal: { withdrawalId: string };
        balances: { availableUSD: string; pendingUSD: string };
      }>("/withdrawals/request", {
        method: "POST",
        body: JSON.stringify({ amountUSD: Number(amount), method, payoutDetails, deviceFingerprint, turnstileToken }),
      });

      if (user && res.data?.balances) {
        setUser({ ...user, availableUSD: res.data.balances.availableUSD, pendingUSD: res.data.balances.pendingUSD });
      }
      toast.success(`Withdrawal ${res.data?.withdrawal.withdrawalId} is under admin review.`);
      setConfirmOpen(false);
      setDestination("");
      qc.invalidateQueries({ queryKey: ["withdrawal-limits"] });
      qc.invalidateQueries({ queryKey: ["withdrawal-history"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Withdrawal failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthGuard>
      <AppShell>
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold text-white">Withdrawal Vault</h1>
              <p className="text-sm text-muted">Minimum $2,000 USD • Global daily cap $50,000 USD (atomic Lua + PG lock).</p>
            </div>
            <KycBadge status={user?.kycStatus} />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Card className="active-glow">
              <CardContent className="space-y-3 p-5">
                <div className="flex justify-between text-xs uppercase text-muted"><span>Progress to $2,000 Min</span><span className="text-venus-light">{Math.min(100, (avail / minW) * 100).toFixed(1)}%</span></div>
                <div className="text-2xl font-bold tabular-nums text-white">{formatUSD(avail)}</div>
                <Progress value={(avail / minW) * 100} />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="space-y-3 p-5">
                <div className="flex justify-between text-xs uppercase text-muted"><span>Daily Cap Remaining</span><span className="text-emerald">{formatUSD(limits?.remainingGlobalCapUSD ?? 50000)}</span></div>
                <div className="text-2xl font-bold tabular-nums text-white">{formatUSD(used)} <span className="text-xs font-normal text-muted">/ {formatUSD(cap)}</span></div>
                <Progress value={(used / cap) * 100} barClassName="bg-emerald" />
              </CardContent>
            </Card>
          </div>

          {!verified && (
            <Card className="border-danger/30 bg-danger/10">
              <CardContent className="flex flex-col items-start justify-between gap-3 p-5 sm:flex-row sm:items-center">
                <div className="flex items-center gap-2 text-sm text-red-200"><AlertTriangle className="h-5 w-5" /> KYC VERIFIED status is required to unlock withdrawals.</div>
                <Link href="/kyc"><Button size="sm" variant="outline">Complete KYC</Button></Link>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Vault className="h-5 w-5 text-venus-light" /> Request Payout</CardTitle>
              <CardDescription>Only verified eligible earnings are withdrawable.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Amount (USD)</Label>
                <Input type="number" min={minW} max={cap} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Method</Label>
                <select value={method} onChange={(e) => setMethod(e.target.value as WithdrawalMethod)} className="flex h-11 w-full rounded-btn border border-white/10 bg-[#0E1016] px-3 text-sm text-white">
                  <option value="PAYPAL">PayPal Payouts</option>
                  <option value="BANK_ACH">Bank ACH (Stripe)</option>
                  <option value="BANK_WIRE">Bank Wire</option>
                  <option value="CRYPTO">Crypto Settlement</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>{method === "PAYPAL" ? "PayPal Email" : method === "CRYPTO" ? "Wallet Address" : "Stripe Account ID"}</Label>
                <Input value={destination} onChange={(e) => setDestination(e.target.value)} placeholder={method === "PAYPAL" ? "payout@email.com" : "acct_..."} />
              </div>
              <div className="flex items-center justify-between md:col-span-3">
                <span className="flex items-center gap-1.5 text-xs text-muted"><Lock className="h-3.5 w-3.5 text-emerald" /> Atomic Redis Lua + PostgreSQL FOR UPDATE lock</span>
                <Button disabled={!verified || Number(amount) < minW || !destination} onClick={() => setConfirmOpen(true)}>Request Withdrawal</Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Withdrawal History</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[11px] uppercase tracking-wider text-muted">
                    <th className="py-2.5 pr-4">ID</th><th className="py-2.5 pr-4">Date</th><th className="py-2.5 pr-4">Method</th><th className="py-2.5 pr-4">Status</th><th className="py-2.5 pr-4 text-right">Amount</th><th className="py-2.5">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {(history ?? []).length === 0 ? <tr><td colSpan={6} className="py-8 text-center text-xs text-muted">No withdrawals requested yet.</td></tr> : (history ?? []).map((w) => (
                    <tr key={w.id}>
                      <td className="py-3 pr-4 font-mono text-xs text-slate-300">{w.withdrawalId.slice(0, 10)}…</td>
                      <td className="py-3 pr-4 text-xs text-muted">{formatDateTime(w.createdAt)}</td>
                      <td className="py-3 pr-4 text-xs text-slate-300">{w.method}</td>
                      <td className="py-3 pr-4"><StatusBadge status={w.status} /></td>
                      <td className="py-3 pr-4 text-right font-semibold tabular-nums text-white">{formatUSD(w.amountUSD)}</td>
                      <td className="py-3 text-xs text-muted">{w.rejectionReason || w.payoutTxnId || "Under admin review"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)} title="Confirm Withdrawal Request" description="Funds move from Available to Pending until admin approval.">
            <div className="space-y-4">
              <div className="rounded-xl border border-white/10 bg-obsidian p-4 text-sm">
                <div className="flex justify-between"><span className="text-muted">Amount</span><strong className="text-white">{formatUSD(amount)}</strong></div>
                <div className="mt-2 flex justify-between"><span className="text-muted">Method</span><span className="text-white">{method}</span></div>
                <div className="mt-2 flex justify-between"><span className="text-muted">Destination</span><span className="font-mono text-xs text-venus-light">{destination}</span></div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setConfirmOpen(false)}>Cancel</Button>
                <Button disabled={busy} onClick={submitWithdrawal}>{busy ? "Locking Vault..." : "Confirm & Lock Funds"}</Button>
              </div>
            </div>
          </Modal>
        </div>
      </AppShell>
    </AuthGuard>
  );
}
