"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api";
import { formatDateTime, formatUSD } from "@/lib/utils";
import { AuthGuard } from "@/components/layout/auth-guard";
import { AppShell } from "@/components/layout/app-shell";
import { Card, CardContent } from "@/components/ui/card";
import { KycBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Input, Label } from "@/components/ui/input";

const TABS = ["ADMIN_REVIEW", "APPROVED", "PAID", "REJECTED"];

interface Row {
  id: string;
  withdrawalId: string;
  amountUSD: string;
  method: string;
  status: string;
  createdAt: string;
  user: { name: string; email: string; kycStatus: string; isFlagged: boolean; fraudScore: number };
}

export default function AdminWithdrawalsPage() {
  const qc = useQueryClient();
  const [status, setStatus] = useState("ADMIN_REVIEW");
  const [modalRow, setModalRow] = useState<{ row: Row; action: "APPROVE" | "REJECT" } | null>(null);
  const [verifiedFunds, setVerifiedFunds] = useState(false);
  const [reason, setReason] = useState("");

  const { data: rows } = useQuery({
    queryKey: ["admin-withdrawals", status],
    queryFn: async () => (await apiRequest<Row[]>(`/admin/withdrawals?status=${status}`)).data ?? [],
  });

  async function confirm() {
    if (!modalRow) return;
    if (modalRow.action === "APPROVE" && !verifiedFunds) {
      toast.error("Please confirm available funds check first.");
      return;
    }
    try {
      await apiRequest(`/admin/withdrawals/${modalRow.row.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          action: modalRow.action,
          ...(modalRow.action === "REJECT" ? { rejectionReason: reason || "Rejected by admin" } : {}),
        }),
      });
      toast.success(`Withdrawal ${modalRow.action === "APPROVE" ? "approved & queued" : "rejected & refunded"}`);
      setModalRow(null);
      setVerifiedFunds(false);
      setReason("");
      qc.invalidateQueries({ queryKey: ["admin-withdrawals"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    }
  }

  return (
    <AuthGuard requireAdmin>
      <AppShell isAdmin>
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-white">Withdrawal Approvals</h1>
            <p className="text-sm text-muted">Approve dispatches payoutQueue; Reject refunds pendingUSD & releases Redis cap.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {TABS.map((t) => (
              <button key={t} onClick={() => setStatus(t)} className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold ${status === t ? "border-venus-light/40 bg-venus-light/15 text-venus-light" : "border-white/10 bg-surface text-muted"}`}>
                {t.replace(/_/g, " ")}
              </button>
            ))}
          </div>
          <Card>
            <CardContent className="overflow-x-auto pt-6">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[11px] uppercase tracking-wider text-muted">
                    <th className="py-2.5 pr-4">Ref</th><th className="py-2.5 pr-4">User</th><th className="py-2.5 pr-4">Method</th><th className="py-2.5 pr-4">KYC</th><th className="py-2.5 pr-4">Status</th><th className="py-2.5 pr-4 text-right">Amount</th><th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {(rows ?? []).length === 0 ? <tr><td colSpan={7} className="py-8 text-center text-xs text-muted">No withdrawals in {status}.</td></tr> : (rows ?? []).map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 pr-4"><div className="font-mono text-xs text-white">{r.withdrawalId.slice(0, 10)}…</div><div className="text-[11px] text-muted">{formatDateTime(r.createdAt)}</div></td>
                      <td className="py-3 pr-4"><div className="font-medium text-white">{r.user.name}</div><div className="text-xs text-muted">{r.user.email}</div></td>
                      <td className="py-3 pr-4 text-xs text-slate-300">{r.method}</td>
                      <td className="py-3 pr-4"><KycBadge status={r.user.kycStatus} /></td>
                      <td className="py-3 pr-4"><StatusBadge status={r.status} /></td>
                      <td className="py-3 pr-4 text-right font-bold tabular-nums text-white">{formatUSD(r.amountUSD)}</td>
                      <td className="space-x-1.5 py-3 text-right">
                        {r.status === "ADMIN_REVIEW" && (
                          <>
                            <Button size="sm" variant="emerald" onClick={() => setModalRow({ row: r, action: "APPROVE" })}><Check className="h-3.5 w-3.5" /> Approve</Button>
                            <Button size="sm" variant="destructive" onClick={() => setModalRow({ row: r, action: "REJECT" })}><X className="h-3.5 w-3.5" /> Reject</Button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Modal open={Boolean(modalRow)} onClose={() => setModalRow(null)} title={`${modalRow?.action ?? ""} Withdrawal (${formatUSD(modalRow?.row.amountUSD)})`}>
            <div className="space-y-4">
              {modalRow?.action === "APPROVE" ? (
                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-200">
                  <input type="checkbox" checked={verifiedFunds} onChange={(e) => setVerifiedFunds(e.target.checked)} className="h-4 w-4 accent-venus-light" />
                  Verify available funds & compliance clearance
                </label>
              ) : (
                <div className="space-y-1.5">
                  <Label>Rejection Reason</Label>
                  <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="State compliance reason..." />
                </div>
              )}
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setModalRow(null)}>Cancel</Button>
                <Button variant={modalRow?.action === "APPROVE" ? "emerald" : "destructive"} onClick={confirm}>Confirm {modalRow?.action}</Button>
              </div>
            </div>
          </Modal>
        </div>
      </AppShell>
    </AuthGuard>
  );
}
