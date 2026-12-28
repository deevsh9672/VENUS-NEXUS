"use client";

import React, { useState } from "react";
import { Download, FileDown } from "lucide-react";
import { useEarningsHistory } from "@/hooks/useEarnings";
import { formatDateTime, formatUSD } from "@/lib/utils";
import { AuthGuard } from "@/components/layout/auth-guard";
import { AppShell } from "@/components/layout/app-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { DataTable, type Column } from "@/components/ui/data-table";
import type { TransactionItem } from "@/lib/types";

const FILTERS = ["", "AD_COMMISSION", "REFERRAL_BONUS", "PACKAGE_PURCHASE", "WITHDRAWAL"];

export default function EarningsPage() {
  const [type, setType] = useState("");
  const { data, isLoading } = useEarningsHistory({ page: 1, limit: 100, type });
  const rows = data?.items ?? [];

  function exportCsv() {
    const header = "txnId,createdAt,type,status,amountUSD\n";
    const body = rows.map((r) => `"${r.txnId}","${r.createdAt}","${r.type}","${r.status}","${r.amountUSD}"`).join("\n");
    const blob = new Blob([header + body], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "venus-nexus-earnings.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const columns: Column<TransactionItem>[] = [
    { key: "createdAt", header: "Date", sortable: true, sortValue: (r) => r.createdAt, render: (r) => <span className="text-xs text-muted">{formatDateTime(r.createdAt)}</span> },
    { key: "type", header: "Type", render: (r) => <span className="text-xs font-medium text-white">{r.type.replace(/_/g, " ")}</span> },
    { key: "txnId", header: "Txn ID", render: (r) => <div className="flex items-center gap-1.5 font-mono text-xs text-slate-300">{r.txnId.slice(0, 10)}… <CopyButton value={r.txnId} iconOnly size="icon" variant="ghost" /></div> },
    { key: "status", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
    { key: "amountUSD", header: "Amount", align: "right", sortable: true, sortValue: (r) => Number(r.amountUSD), render: (r) => <span className="font-semibold tabular-nums text-emerald">{formatUSD(r.amountUSD)}</span> },
    {
      key: "invoice",
      header: "Invoice",
      align: "right",
      render: (r) => r.invoiceUrl ? <a href={r.invoiceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-venus-light hover:underline"><FileDown className="h-3.5 w-3.5" /> PDF</a> : <span className="text-xs text-slate-600">—</span>,
    },
  ];

  return (
    <AuthGuard>
      <AppShell>
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold text-white">Earnings & Ledger</h1>
              <p className="text-sm text-muted">Auditable PostgreSQL transactions with PDF invoices.</p>
            </div>
            <Button variant="outline" onClick={exportCsv} disabled={rows.length === 0}>
              <Download className="h-4 w-4" /> Export CSV
            </Button>
          </div>

          <div className="flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <button
                key={f}
                onClick={() => setType(f)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  type === f ? "border-venus-light/40 bg-venus-light/15 text-venus-light" : "border-white/10 bg-surface text-muted hover:text-white"
                }`}
              >
                {f ? f.replace(/_/g, " ") : "All"}
              </button>
            ))}
          </div>

          <Card>
            <CardHeader><CardTitle>Transaction History</CardTitle></CardHeader>
            <CardContent>
              <DataTable data={rows} columns={columns} loading={isLoading} pageSize={15} />
            </CardContent>
          </Card>
        </div>
      </AppShell>
    </AuthGuard>
  );
}
