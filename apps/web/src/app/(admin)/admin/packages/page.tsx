"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api";
import type { PackageItem } from "@/lib/types";
import { formatUSD } from "@/lib/utils";
import { AuthGuard } from "@/components/layout/auth-guard";
import { AppShell } from "@/components/layout/app-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";

export default function AdminPackagesPage() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<PackageItem | null>(null);
  const [form, setForm] = useState({ priceUSD: "", dailyAds: "", validityDays: "", commissionRate: "" });

  const { data: packages } = useQuery({
    queryKey: ["admin-packages"],
    queryFn: async () => (await apiRequest<PackageItem[]>("/admin/packages")).data ?? [],
  });

  function openEdit(pkg: PackageItem) {
    setEditing(pkg);
    setForm({
      priceUSD: String(Number(pkg.priceUSD)),
      dailyAds: String(pkg.dailyAds),
      validityDays: String(pkg.validityDays),
      commissionRate: String(Number(pkg.commissionRate)),
    });
  }

  async function save() {
    if (!editing) return;
    try {
      await apiRequest(`/admin/packages/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          priceUSD: Number(form.priceUSD),
          dailyAds: Number(form.dailyAds),
          validityDays: Number(form.validityDays),
          commissionRate: Number(form.commissionRate),
        }),
      });
      toast.success(`${editing.name} updated`);
      setEditing(null);
      qc.invalidateQueries({ queryKey: ["admin-packages"] });
      qc.invalidateQueries({ queryKey: ["packages"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  }

  return (
    <AuthGuard requireAdmin>
      <AppShell isAdmin>
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-white">Packages Management</h1>
            <p className="text-sm text-muted">Edit pricing, daily ads, validity days, and commission rate.</p>
          </div>
          <Card>
            <CardHeader><CardTitle>5 Platform Tiers</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[11px] uppercase tracking-wider text-muted">
                    <th className="py-2.5 pr-4">Name</th><th className="py-2.5 pr-4">Price</th><th className="py-2.5 pr-4">Daily Ads</th><th className="py-2.5 pr-4">Validity</th><th className="py-2.5 pr-4">Commission</th><th className="py-2.5 pr-4">Status</th><th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {(packages ?? []).map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 pr-4 font-semibold text-white">{p.name}</td>
                      <td className="py-3 pr-4 tabular-nums text-slate-200">{formatUSD(p.priceUSD)}</td>
                      <td className="py-3 pr-4 tabular-nums text-slate-300">{p.dailyAds}</td>
                      <td className="py-3 pr-4 text-slate-300">{p.validityDays}d</td>
                      <td className="py-3 pr-4 text-emerald">{Math.round(Number(p.commissionRate) * 100)}%</td>
                      <td className="py-3 pr-4"><StatusBadge status={p.isActive ? "ACTIVE" : "EXPIRED"} /></td>
                      <td className="py-3 text-right"><Button size="sm" variant="outline" onClick={() => openEdit(p)}>Edit</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={`Edit ${editing?.name ?? ""}`}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1"><Label>Price USD</Label><Input type="number" step="0.01" value={form.priceUSD} onChange={(e) => setForm({ ...form, priceUSD: e.target.value })} /></div>
              <div className="space-y-1"><Label>Daily Ads</Label><Input type="number" value={form.dailyAds} onChange={(e) => setForm({ ...form, dailyAds: e.target.value })} /></div>
              <div className="space-y-1"><Label>Validity Days</Label><Input type="number" value={form.validityDays} onChange={(e) => setForm({ ...form, validityDays: e.target.value })} /></div>
              <div className="space-y-1"><Label>Commission Rate (0.20)</Label><Input type="number" step="0.01" value={form.commissionRate} onChange={(e) => setForm({ ...form, commissionRate: e.target.value })} /></div>
              <div className="flex justify-end gap-2 pt-3 sm:col-span-2">
                <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
                <Button onClick={save}>Save Changes</Button>
              </div>
            </div>
          </Modal>
        </div>
      </AppShell>
    </AuthGuard>
  );
}
