"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Flag, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api";
import type { AdminUserItem } from "@/lib/types";
import { formatUSD } from "@/lib/utils";
import { AuthGuard } from "@/components/layout/auth-guard";
import { AppShell } from "@/components/layout/app-shell";
import { Card, CardContent } from "@/components/ui/card";
import { Badge, KycBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function AdminUsersPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");

  const { data: users } = useQuery({
    queryKey: ["admin-users", search],
    queryFn: async () => (await apiRequest<AdminUserItem[]>(`/admin/users?search=${encodeURIComponent(search)}`)).data ?? [],
  });

  async function toggleFlag(u: AdminUserItem) {
    try {
      await apiRequest(`/admin/users/${u.id}/flag`, {
        method: "POST",
        body: JSON.stringify({ isFlagged: !u.isFlagged, reason: u.isFlagged ? "Cleared by admin" : "Manual compliance flag" }),
      });
      toast.success(`${u.email} ${u.isFlagged ? "unflagged" : "flagged"}`);
      qc.invalidateQueries({ queryKey: ["admin-users"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  }

  async function approveKyc(u: AdminUserItem) {
    try {
      await apiRequest(`/admin/users/${u.id}/kyc`, { method: "POST", body: JSON.stringify({ kycStatus: "VERIFIED" }) });
      toast.success(`KYC verified for ${u.email}`);
      qc.invalidateQueries({ queryKey: ["admin-users"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "KYC update failed");
    }
  }

  return (
    <AuthGuard requireAdmin>
      <AppShell isAdmin>
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div><h1 className="text-2xl font-bold text-white">Users & Risk</h1><p className="text-sm text-muted">Manage KYC approvals, balances, and compliance flags.</p></div>
            <Input placeholder="Search email, name..." value={search} onChange={(e) => setSearch(e.target.value)} className="sm:w-72" />
          </div>
          <Card>
            <CardContent className="overflow-x-auto pt-6">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[11px] uppercase tracking-wider text-muted">
                    <th className="py-2.5 pr-4">User</th><th className="py-2.5 pr-4">Tier</th><th className="py-2.5 pr-4">KYC</th><th className="py-2.5 pr-4">Available</th><th className="py-2.5 pr-4">Risk</th><th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {(users ?? []).map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 pr-4"><div className="font-medium text-white">{u.name}</div><div className="text-xs text-muted">{u.email}</div></td>
                      <td className="py-3 pr-4 text-xs text-slate-300">{u.packageName || "None"}</td>
                      <td className="py-3 pr-4"><KycBadge status={u.kycStatus} /></td>
                      <td className="py-3 pr-4 font-semibold tabular-nums text-white">{formatUSD(u.availableUSD)}</td>
                      <td className="py-3 pr-4"><Badge variant={u.isFlagged ? "danger" : "muted"}>{u.isFlagged ? "Flagged" : `Score ${u.fraudScore}`}</Badge></td>
                      <td className="space-x-1.5 py-3 text-right">
                        {u.kycStatus !== "VERIFIED" && <Button size="sm" variant="emerald" onClick={() => approveKyc(u)}><ShieldCheck className="h-3.5 w-3.5" /> Verify</Button>}
                        <Button size="sm" variant={u.isFlagged ? "outline" : "destructive"} onClick={() => toggleFlag(u)}><Flag className="h-3.5 w-3.5" /> {u.isFlagged ? "Unflag" : "Flag"}</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      </AppShell>
    </AuthGuard>
  );
}
