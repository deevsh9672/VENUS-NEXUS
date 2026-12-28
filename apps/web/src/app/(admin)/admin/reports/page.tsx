"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { FileSpreadsheet, FileText } from "lucide-react";
import { toast } from "sonner";
import { apiRequest, downloadFinancialReport } from "@/lib/api";
import { formatDateTime, formatUSD } from "@/lib/utils";
import { AuthGuard } from "@/components/layout/auth-guard";
import { AppShell } from "@/components/layout/app-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function AdminReportsPage() {
  const { data } = useQuery({
    queryKey: ["admin-reports-full"],
    queryFn: async () =>
      (await apiRequest<{ summary: Record<string, any>; recentTransactions: Array<{ txnId: string; email: string; type: string; status: string; amountUSD: string; createdAt: string }> }>("/admin/reports/financial?format=json")).data!,
  });

  async function exp(fmt: "csv" | "pdf") {
    try {
      await downloadFinancialReport(fmt);
      toast.success(`Exported ${fmt.toUpperCase()} report`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed");
    }
  }

  return (
    <AuthGuard requireAdmin>
      <AppShell isAdmin>
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div><h1 className="text-2xl font-bold text-white">Financial Reports</h1><p className="text-sm text-muted">Auditable USD ledger exports.</p></div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => exp("csv")}><FileSpreadsheet className="h-4 w-4 text-emerald" /> CSV</Button>
              <Button onClick={() => exp("pdf")}><FileText className="h-4 w-4" /> PDF</Button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Package Revenue", data?.summary.grossPackageRevenueUSD],
              ["Commissions Paid", data?.summary.commissionsPaidUSD],
              ["Referral Bonuses", data?.summary.referralBonusesPaidUSD],
              ["Withdrawals Paid", data?.summary.withdrawalsPaidUSD],
            ].map(([label, val]) => (
              <Card key={String(label)}>
                <CardContent className="p-5">
                  <div className="text-xs uppercase text-muted">{label}</div>
                  <div className="mt-2 text-2xl font-bold tabular-nums text-white">{formatUSD(val)}</div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader><CardTitle>Recent Ledger Snapshot</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[11px] uppercase tracking-wider text-muted">
                    <th className="py-2.5 pr-4">Date</th><th className="py-2.5 pr-4">Email</th><th className="py-2.5 pr-4">Type</th><th className="py-2.5 pr-4">Status</th><th className="py-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {(data?.recentTransactions ?? []).map((t) => (
                    <tr key={t.txnId}>
                      <td className="py-3 pr-4 text-xs text-muted">{formatDateTime(t.createdAt)}</td>
                      <td className="py-3 pr-4 text-xs text-slate-200">{t.email}</td>
                      <td className="py-3 pr-4 text-xs text-slate-300">{t.type}</td>
                      <td className="py-3 pr-4"><StatusBadge status={t.status} /></td>
                      <td className="py-3 text-right font-semibold tabular-nums text-white">{formatUSD(t.amountUSD)}</td>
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
