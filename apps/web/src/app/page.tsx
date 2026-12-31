"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Lock,
  ShieldCheck,
  Zap,
  Globe2,
  FileText,
} from "lucide-react";
import { SEED_PACKAGES } from "@venus-nexus/shared";
import { Navbar } from "@/components/layout/navbar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-obsidian text-gray-100">
      <Navbar />

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-white/[0.06] bg-obsidian-radial pb-24 pt-20 sm:pt-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="mx-auto max-w-3xl text-center"
          >
            <Badge variant="gold" className="mb-6 px-3.5 py-1">
              USA Enterprise Ad-Revenue Treasury
            </Badge>
            <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
              Institutional{" "}
              <span className="gold-text">Ad-Revenue Sharing</span> Built Like a Neo-Bank
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-gray-400">
              Participate in verified US advertising inventory with immutable PostgreSQL ledgers,
              20% commission tracking, Stripe webhook settlement, and atomic Redis-locked USD withdrawals.
            </p>
            <div className="mt-9 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link href="/register">
                <Button size="lg" className="w-full sm:w-auto">
                  Open Treasury Account <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a href="#packages">
                <Button variant="outline" size="lg" className="w-full sm:w-auto">
                  Explore 5 Packages
                </Button>
              </a>
            </div>
          </motion.div>

          {/* Trust Stats Bar */}
          <div className="mx-auto mt-16 grid max-w-4xl grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: "Commission Rate", value: "20%" },
              { label: "Min Withdrawal", value: "$2,000" },
              { label: "Global Daily Cap", value: "$50,000" },
              { label: "Ledger Precision", value: "ACID USD" },
            ].map((stat) => (
              <div
                key={stat.label}
                className="glass-card rounded-2xl p-4 text-center"
              >
                <div className="text-2xl font-bold tabular-nums gold-text">{stat.value}</div>
                <div className="mt-1 text-xs font-medium uppercase tracking-wider text-gray-400">
                  {stat.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Packages Grid */}
      <section id="packages" className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <div className="mb-14 text-center">
          <Badge variant="emerald" className="mb-3">
            5 Verified Tiers
          </Badge>
          <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Select Your Allocation Package
          </h2>
          <p className="mt-3 text-gray-400">
            Auto-activated exclusively upon confirmed Stripe payment webhook. Digital PDF invoice included.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-5">
          {SEED_PACKAGES.map((pkg, idx) => {
            const featured = pkg.slug === "gold";
            return (
              <motion.div
                key={pkg.slug}
                initial={{ opacity: 0.92, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: "some" }}
                transition={{ duration: 0.35, delay: idx * 0.04 }}
              >
                <Card
                  className={`flex h-full flex-col justify-between p-6 ${
                    featured ? "border-venus-light/50 shadow-gold" : ""
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-base font-bold text-white">{pkg.name}</span>
                      <Badge variant={featured ? "gold" : "muted"}>{pkg.badge}</Badge>
                    </div>
                    <div className="mt-4 flex items-baseline gap-1">
                      <span className="text-3xl font-extrabold tabular-nums text-white">
                        ${pkg.priceUSD.toLocaleString()}
                      </span>
                      <span className="text-xs text-gray-400">USD</span>
                    </div>
                    <div className="mt-2 text-xs text-emerald font-medium">
                      {pkg.dailyAds} Daily Ads • {pkg.validityDays} Days
                    </div>
                    <ul className="mt-5 space-y-2.5 text-xs text-gray-300">
                      {pkg.features.map((f) => (
                        <li key={f} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <Link href={`/register`} className="mt-6 block">
                    <Button variant={featured ? "gold" : "outline"} size="sm" className="w-full">
                      Select {pkg.name}
                    </Button>
                  </Link>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Architecture / Security Section */}
      <section id="architecture" className="border-y border-white/[0.06] bg-[#0D0F15] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-12 max-w-2xl">
            <Badge variant="gold" className="mb-3">
              3-Tier Polyglot Architecture
            </Badge>
            <h2 className="text-3xl font-bold text-white">Engineered for Zero Drift Financial Integrity</h2>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {[
              {
                icon: Database,
                title: "PostgreSQL ACID Ledger",
                desc: "All balances, withdrawals, commissions, and limits use NUMERIC(18,2) precision with SELECT ... FOR UPDATE row locks.",
              },
              {
                icon: Zap,
                title: "Redis Atomic Lua Caps",
                desc: "Global and per-user $50,000 daily withdrawal caps execute atomically via Lua scripts with automatic rollback on PG failure.",
              },
              {
                icon: Lock,
                title: "MongoDB Fraud & Audit Trail",
                desc: "FingerprintJS signals, IP drift, Cloudflare Turnstile events, and raw Stripe/PayPal webhook payloads are isolated from core finance tables.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.title}>
                  <CardContent className="p-6">
                    <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-venus-light/10 text-venus-light border border-venus-light/25">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-lg font-semibold text-white">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-gray-400">{item.desc}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Compliance Footer */}
      <footer id="compliance" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 border-t border-white/[0.06] pt-8 md:flex-row md:items-center">
          <div className="flex flex-wrap items-center gap-5 text-xs text-gray-400">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald" /> Stripe Identity KYC
            </span>
            <span className="flex items-center gap-1.5">
              <Globe2 className="h-4 w-4 text-venus-light" /> Cloudflare Turnstile
            </span>
            <span className="flex items-center gap-1.5">
              <FileText className="h-4 w-4 text-gray-300" /> PDFKit Digital Invoices
            </span>
          </div>
          <div className="text-xs text-gray-500">
            © {new Date().getFullYear()} VENUS NEXUS. Commissions apply exclusively to verified eligible advertising revenue.
          </div>
        </div>
      </footer>
    </div>
  );
}
