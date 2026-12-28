"use client";

import React, { useState } from "react";
import { CheckCircle2, Clock, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api";
import { useAuthStore } from "@/store/auth.store";
import { AuthGuard } from "@/components/layout/auth-guard";
import { AppShell } from "@/components/layout/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { KycBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export default function KycPage() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    fullLegalName: user?.name || "",
    dateOfBirth: "1992-05-14",
    country: "US",
    idType: "DRIVERS_LICENSE",
    ssnLast4: "",
    addressLine1: "",
    city: "",
    state: "",
    postalCode: "",
    documentFrontUrl: "",
    selfieUrl: "",
  });

  async function submit() {
    setBusy(true);
    try {
      await apiRequest("/kyc/submit", { method: "POST", body: JSON.stringify(form) });
      if (user) setUser({ ...user, kycStatus: "SUBMITTED" });
      toast.success("KYC submitted for compliance review.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "KYC submission failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthGuard>
      <AppShell>
        <div className="mx-auto max-w-2xl space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-white">KYC Identity Verification</h1>
              <p className="text-sm text-muted">Personal Info → ID Upload → Selfie → Review</p>
            </div>
            <KycBadge status={user?.kycStatus} />
          </div>

          {user?.kycStatus === "VERIFIED" ? (
            <Card className="border-emerald/40 bg-emerald/10">
              <CardContent className="flex items-center gap-4 p-8">
                <CheckCircle2 className="h-10 w-10 text-emerald" />
                <div><h2 className="font-bold text-white">Verified</h2><p className="text-sm text-emerald/90">Withdrawals unlocked.</p></div>
              </CardContent>
            </Card>
          ) : user?.kycStatus === "SUBMITTED" ? (
            <Card className="border-amber-500/30 bg-amber-500/10">
              <CardContent className="flex items-center gap-4 p-8">
                <Clock className="h-10 w-10 text-amber-400" />
                <div><h2 className="font-bold text-white">Under Review</h2><p className="text-sm text-amber-200/90">Compliance team is reviewing your documents.</p></div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <div className="mb-3 flex gap-2">
                  {[1, 2, 3, 4].map((n) => (
                    <div key={n} className={`h-1.5 flex-1 rounded-full ${step >= n ? "bg-venus-gradient" : "bg-white/10"}`} />
                  ))}
                </div>
                <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-venus-light" /> Step {step} of 4</CardTitle>
                <CardDescription>{["Personal Details", "Government ID", "Selfie Verification", "Review & Submit"][step - 1]}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {step === 1 && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2 space-y-1"><Label>Full Legal Name</Label><Input value={form.fullLegalName} onChange={(e) => setForm({ ...form, fullLegalName: e.target.value })} /></div>
                    <div className="space-y-1"><Label>DOB</Label><Input type="date" value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} /></div>
                    <div className="space-y-1"><Label>SSN Last 4</Label><Input maxLength={4} value={form.ssnLast4} onChange={(e) => setForm({ ...form, ssnLast4: e.target.value })} placeholder="1234" /></div>
                    <div className="sm:col-span-2 space-y-1"><Label>Address</Label><Input value={form.addressLine1} onChange={(e) => setForm({ ...form, addressLine1: e.target.value })} /></div>
                    <div className="space-y-1"><Label>City</Label><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1"><Label>State</Label><Input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} /></div>
                      <div className="space-y-1"><Label>ZIP</Label><Input value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} /></div>
                    </div>
                  </div>
                )}
                {step === 2 && (
                  <div className="space-y-3">
                    <div className="space-y-1"><Label>ID Type</Label><select value={form.idType} onChange={(e) => setForm({ ...form, idType: e.target.value })} className="flex h-11 w-full rounded-btn border border-white/10 bg-[#0E1016] px-3 text-sm text-white"><option value="DRIVERS_LICENSE">Driver&apos;s License</option><option value="PASSPORT">Passport</option><option value="STATE_ID">State ID</option></select></div>
                    <div className="space-y-1"><Label>Document URL (S3 / Cloudinary)</Label><Input type="url" value={form.documentFrontUrl} onChange={(e) => setForm({ ...form, documentFrontUrl: e.target.value })} placeholder="https://..." /></div>
                  </div>
                )}
                {step === 3 && (
                  <div className="space-y-1"><Label>Selfie URL (Optional)</Label><Input type="url" value={form.selfieUrl} onChange={(e) => setForm({ ...form, selfieUrl: e.target.value })} placeholder="https://..." /></div>
                )}
                {step === 4 && (
                  <div className="rounded-xl border border-white/10 bg-obsidian p-4 text-xs space-y-1.5 text-slate-300">
                    <div>Name: <strong className="text-white">{form.fullLegalName}</strong></div>
                    <div>ID Type: <strong className="text-white">{form.idType}</strong></div>
                    <div>Address: <strong className="text-white">{form.addressLine1}, {form.city}, {form.state} {form.postalCode}</strong></div>
                  </div>
                )}
                <div className="flex justify-between pt-2">
                  <Button variant="ghost" disabled={step === 1} onClick={() => setStep((s) => s - 1)}>Back</Button>
                  {step < 4 ? <Button onClick={() => setStep((s) => s + 1)}>Continue</Button> : <Button disabled={busy} onClick={submit}>{busy ? "Submitting..." : "Submit KYC"}</Button>}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </AppShell>
    </AuthGuard>
  );
}
