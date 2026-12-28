"use client";

import React from "react";
import Link from "next/link";
import { ShieldCheck, Sparkles } from "lucide-react";
import { useAuthStore } from "@/store/auth.store";
import { Button } from "@/components/ui/button";

export function BrandLogo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 group">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-venus-gradient shadow-gold transition-transform group-hover:scale-105">
        <Sparkles className="h-5 w-5 text-obsidian" />
      </div>
      <div className="leading-none">
        <div className="text-sm font-extrabold tracking-widest text-white">
          VENUS <span className="gold-text">NEXUS</span>
        </div>
        <div className="text-[10px] font-medium tracking-[0.2em] text-gray-500">TREASURY</div>
      </div>
    </Link>
  );
}

export function Navbar() {
  const user = useAuthStore((s) => s.user);

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-obsidian/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <BrandLogo />
        <nav className="hidden items-center gap-8 text-sm text-gray-400 md:flex">
          <a href="#packages" className="transition hover:text-white">
            Packages
          </a>
          <a href="#architecture" className="transition hover:text-white">
            Security
          </a>
          <a href="#compliance" className="transition hover:text-white">
            Compliance
          </a>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald/25 bg-emerald/10 px-3 py-1 text-[11px] font-semibold text-emerald">
            <ShieldCheck className="h-3.5 w-3.5" /> US USD Ledger
          </span>
        </nav>
        <div className="flex items-center gap-3">
          {user ? (
            <Link href={user.role === "USER" ? "/dashboard" : "/admin"}>
              <Button size="sm">Open Console</Button>
            </Link>
          ) : (
            <>
              <Link href="/login">
                <Button variant="ghost" size="sm">
                  Sign in
                </Button>
              </Link>
              <Link href="/register">
                <Button size="sm">Get Started</Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
