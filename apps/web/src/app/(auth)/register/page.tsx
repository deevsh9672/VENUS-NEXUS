"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Gift, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api";
import { getDeviceFingerprint } from "@/lib/fingerprint";
import { useAuthStore } from "@/store/auth.store";
import type { UserProfile } from "@/lib/types";
import { BrandLogo } from "@/components/layout/navbar";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

function RegisterFormInner() {
  const router = useRouter();
  const search = useSearchParams();
  const setSession = useAuthStore((s) => s.setSession);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [ref, setRef] = useState("");
  const [lockedRef, setLockedRef] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const hasMinLen = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  useEffect(() => {
    const paramRef = search.get("ref");
    if (paramRef) {
      setRef(paramRef.toUpperCase());
      setLockedRef(true);
    }
  }, [search]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (name.trim().length < 2) {
      const msg = "Full name must be at least 2 characters.";
      setFormError(msg);
      toast.error(msg);
      return;
    }
    if (!hasMinLen || !hasUpper || !hasNumber) {
      const msg = "Password must be 8+ characters with at least 1 uppercase letter (A-Z) and 1 number (0-9).";
      setFormError(msg);
      toast.error(msg);
      return;
    }
    if (password !== confirmPassword) {
      const msg = "Passwords do not match.";
      setFormError(msg);
      toast.error(msg);
      return;
    }
    setLoading(true);
    try {
      const deviceFingerprint = await getDeviceFingerprint();
      const res = await apiRequest<{ user: UserProfile; accessToken: string }>("/auth/register", {
        method: "POST",
        skipAuthRefresh: true,
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
          ref: ref.trim() || undefined,
          deviceFingerprint,
        }),
      });
      if (res.data?.user) {
        setSession(res.data.user, res.data.accessToken);
        toast.success("Account created! Complete KYC to unlock payouts.");
        router.push("/kyc");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Registration failed";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="name">Full Legal Name</Label>
        <Input id="name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Alex Morgan" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="email">Email Address</Label>
        <Input
          id="email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="alex@company.com"
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Min 8, A-Z & 0-9"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirmPassword">Confirm</Label>
          <Input
            id="confirmPassword"
            type="password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Repeat password"
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1 rounded-xl border border-white/[0.06] bg-surface/60 px-3.5 py-2.5 text-[11px]">
        <span className={hasMinLen ? "text-emerald" : "text-muted"}>
          {hasMinLen ? "✓" : "•"} At least 8 characters
        </span>
        <span className={hasUpper ? "text-emerald" : "text-muted"}>
          {hasUpper ? "✓" : "•"} 1 uppercase letter (A-Z)
        </span>
        <span className={hasNumber ? "text-emerald" : "text-muted"}>
          {hasNumber ? "✓" : "•"} 1 number (0-9)
        </span>
        <span className={passwordsMatch ? "text-emerald" : "text-muted"}>
          {passwordsMatch ? "✓" : "•"} Passwords match
        </span>
      </div>
      {formError && (
        <div role="alert" className="rounded-xl border border-danger/40 bg-danger/10 px-3.5 py-2.5 text-xs text-red-200">
          {formError}
        </div>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="ref">Referral Code {lockedRef ? "(Auto-applied)" : "(Optional)"}</Label>
        <div className="relative">
          <Gift className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-venus-light" />
          <Input
            id="ref"
            readOnly={lockedRef}
            value={ref}
            onChange={(e) => setRef(e.target.value.toUpperCase())}
            placeholder="VENUSADMIN"
            className="pl-10 uppercase"
          />
        </div>
      </div>
      <Button type="submit" size="lg" disabled={loading} className="w-full">
        {loading ? "Opening Vault..." : "Create Treasury Account"} <ArrowRight className="h-4 w-4" />
      </Button>
    </form>
  );
}

export default function RegisterPage() {
  return (
    <div className="grid min-h-screen bg-obsidian lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-white/[0.06] bg-[#0D0F15] p-12 lg:flex">
        <div className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-orb-gold blur-3xl" />
        <BrandLogo />
        <div className="relative z-10 max-w-md space-y-4">
          <h1 className="text-4xl font-extrabold leading-tight text-white">
            Start Earning <span className="gold-text">20% Verified</span> Ad Revenue
          </h1>
          <p className="text-sm leading-relaxed text-muted">
            Instant USD ledger provisioning, Stripe webhook-secured package activation, and atomic $50,000 daily payout controls.
          </p>
        </div>
        <div className="relative z-10 flex items-center gap-2 text-xs text-muted">
          <ShieldCheck className="h-4 w-4 text-emerald" />
          Stripe Secured • KYC Compliant • Real-Time Ledger
        </div>
      </div>

      <div className="flex flex-col items-center justify-center px-6 py-12">
        <div className="mb-8 lg:hidden">
          <BrandLogo />
        </div>
        <div className="w-full max-w-md space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-white">Create your account</h2>
            <p className="mt-1 text-sm text-muted">Join thousands participating in verified US advertising inventory.</p>
          </div>
          <Suspense fallback={<div className="text-sm text-muted">Loading...</div>}>
            <RegisterFormInner />
          </Suspense>
          <p className="text-center text-sm text-muted">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-venus-light hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
