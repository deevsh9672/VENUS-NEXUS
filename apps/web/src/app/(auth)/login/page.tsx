"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Lock, Mail, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api";
import { getDeviceFingerprint } from "@/lib/fingerprint";
import { isAdminRole } from "@/lib/auth";
import { useAuthStore } from "@/store/auth.store";
import type { UserProfile } from "@/lib/types";
import { BrandLogo } from "@/components/layout/navbar";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export default function LoginPage() {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const deviceFingerprint = await getDeviceFingerprint();
      const res = await apiRequest<{ user: UserProfile; accessToken: string }>("/auth/login", {
        method: "POST",
        skipAuthRefresh: true,
        body: JSON.stringify({ email, password, deviceFingerprint }),
      });
      if (res.data?.user) {
        setSession(res.data.user, res.data.accessToken);
        toast.success(`Welcome back, ${res.data.user.name}`);
        router.push(isAdminRole(res.data.user.role) ? "/admin" : "/dashboard");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Invalid email or password");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-obsidian lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-white/[0.06] bg-[#0D0F15] p-12 lg:flex">
        <div className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-orb-gold blur-3xl" />
        <BrandLogo />
        <div className="relative z-10 max-w-md space-y-4">
          <h1 className="text-4xl font-extrabold leading-tight text-white">
            Institutional <span className="gold-text">USD Treasury</span> Access
          </h1>
          <p className="text-sm leading-relaxed text-muted">
            Sign in to track verified daily ad revenue, inspect your immutable PostgreSQL ledger, and manage atomic USD payouts.
          </p>
        </div>
        <div className="relative z-10 flex items-center gap-2 text-xs text-muted">
          <ShieldCheck className="h-4 w-4 text-emerald" />
          Protected by JWT Rotation, FingerprintJS & Cloudflare Turnstile
        </div>
      </div>

      <div className="flex flex-col items-center justify-center px-6 py-12">
        <div className="mb-8 lg:hidden">
          <BrandLogo />
        </div>
        <div className="w-full max-w-md space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-white">Sign in to your account</h2>
            <p className="mt-1 text-sm text-muted">Enter your credentials to open your Venus Nexus console.</p>
          </div>
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email Address</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                <Input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="pl-10"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                <Input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="pl-10"
                />
              </div>
            </div>
            <Button type="submit" size="lg" disabled={loading} className="w-full">
              {loading ? "Signing in..." : "Sign In"} <ArrowRight className="h-4 w-4" />
            </Button>
          </form>
          <p className="text-center text-sm text-muted">
            New to Venus Nexus?{" "}
            <Link href="/register" className="font-semibold text-venus-light hover:underline">
              Create account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
