"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  FileBarChart2,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PlayCircle,
  ReceiptText,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  Vault,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuthStore } from "@/store/auth.store";
import { useUiStore } from "@/store/ui.store";
import { isAdminRole } from "@/lib/auth";
import { apiRequest } from "@/lib/api";
import { cn, formatUSD } from "@/lib/utils";
import { BrandLogo } from "./navbar";
import { Badge, KycBadge } from "@/components/ui/badge";

const USER_NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/packages", label: "Packages", icon: Package },
  { href: "/ads", label: "Ads", icon: PlayCircle },
  { href: "/earnings", label: "Earnings", icon: ReceiptText },
  { href: "/referral", label: "Referral", icon: Users },
  { href: "/withdraw", label: "Withdraw", icon: Vault },
  { href: "/kyc", label: "KYC", icon: ShieldCheck },
];

const MOBILE_TABS = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/ads", label: "Ads", icon: PlayCircle },
  { href: "/packages", label: "Plans", icon: Package },
  { href: "/withdraw", label: "Vault", icon: Vault },
  { href: "/earnings", label: "Ledger", icon: ReceiptText },
];

const ADMIN_NAV = [
  { href: "/admin", label: "Overview", icon: ShieldAlert },
  { href: "/admin/packages", label: "Packages", icon: Package },
  { href: "/admin/withdrawals", label: "Withdrawals", icon: Vault },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/reports", label: "Reports", icon: FileBarChart2 },
  { href: "/admin/settings", label: "Settings", icon: SlidersHorizontal },
];

export function AppShell({ children, isAdmin = false }: { children: React.ReactNode; isAdmin?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, clearSession } = useAuthStore();
  const { sidebarOpen, setSidebarOpen } = useUiStore();

  const items = isAdmin ? ADMIN_NAV : USER_NAV;

  async function handleLogout() {
    try {
      await apiRequest("/auth/logout", { method: "POST", skipAuthRefresh: true });
    } catch {
      // ignore
    }
    clearSession();
    toast.success("Signed out");
    router.push("/login");
  }

  return (
    <div className="min-h-screen bg-obsidian bg-obsidian-radial text-slate-100 pb-20 lg:pb-0">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-white/[0.06] bg-[#0C0E13]/95 backdrop-blur-xl lg:flex">
        <div className="flex h-16 items-center border-b border-white/[0.06] px-6">
          <BrandLogo />
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5" aria-label="Primary navigation">
          <div className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
            {isAdmin ? "Admin Console" : "Member Treasury"}
          </div>
          {items.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== "/admin" && item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-btn px-3.5 py-2.5 text-sm font-medium transition-all",
                  active
                    ? "bg-venus-light/12 text-venus-light border border-venus-light/30 shadow-gold"
                    : "text-muted hover:bg-white/[0.05] hover:text-white border border-transparent"
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}

          {isAdminRole(user?.role) && (
            <div className="pt-5">
              <div className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                Switch Workspace
              </div>
              <Link
                href={isAdmin ? "/dashboard" : "/admin"}
                className="flex items-center gap-3 rounded-btn border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm font-medium text-slate-200 hover:border-venus-light/40 hover:text-white"
              >
                {isAdmin ? (
                  <LayoutDashboard className="h-4 w-4 text-venus-light" />
                ) : (
                  <ShieldAlert className="h-4 w-4 text-venus-light" />
                )}
                {isAdmin ? "User Dashboard" : "Admin Console"}
              </Link>
            </div>
          )}
        </nav>

        <div className="border-t border-white/[0.06] p-4">
          <div className="mb-3 rounded-card border border-white/[0.06] bg-surface p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-muted">Available</span>
              <KycBadge status={user?.kycStatus} />
            </div>
            <div className="mt-1.5 text-lg font-bold tabular-nums text-white">
              {formatUSD(user?.availableUSD)}
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-btn px-3 py-2 text-sm text-muted transition hover:bg-white/[0.05] hover:text-danger"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/70" onClick={() => setSidebarOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col border-r border-white/10 bg-[#0C0E13] p-4">
            <div className="mb-4 flex items-center justify-between">
              <BrandLogo />
              <button onClick={() => setSidebarOpen(false)} className="text-muted hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="space-y-1">
              {items.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-btn px-3.5 py-2.5 text-sm font-medium",
                      pathname === item.href ? "bg-venus-light/15 text-venus-light" : "text-muted hover:text-white"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <button
              onClick={handleLogout}
              className="mt-auto flex items-center gap-2 rounded-btn px-3 py-2 text-sm text-danger"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-white/[0.06] bg-obsidian/80 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="rounded-lg border border-white/10 p-2 text-slate-300 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="text-xs text-muted sm:text-sm">
              Welcome, <span className="font-semibold text-white">{user?.name}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {isAdmin && <Badge variant="gold">{user?.role}</Badge>}
            <div className="hidden sm:block">
              <KycBadge status={user?.kycStatus} />
            </div>
            <button
              aria-label="Notifications"
              onClick={() => toast.info("All system alerts and payouts are up to date.")}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-surface text-muted transition hover:text-white"
            >
              <Bell className="h-4 w-4" />
            </button>
            <Link
              href={isAdmin ? "/admin/settings" : "/kyc"}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-venus-gradient text-xs font-bold text-obsidian"
              title={user?.email}
            >
              {user?.name?.charAt(0).toUpperCase() || "V"}
            </Link>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">{children}</main>
      </div>

      {/* Mobile Bottom Nav for Dashboard */}
      {!isAdmin && (
        <nav
          aria-label="Mobile quick navigation"
          className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-white/[0.08] bg-[#0C0E13]/95 py-2 backdrop-blur-xl lg:hidden"
        >
          {MOBILE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = pathname === tab.href;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  "flex flex-col items-center gap-1 px-3 py-1 text-[10px] font-semibold",
                  active ? "text-venus-light" : "text-muted"
                )}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
