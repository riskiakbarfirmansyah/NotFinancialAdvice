"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "@/context/AppContext";
import { AppBootShimmer } from "@/components/Shimmer";
import {
  LayoutDashboard,
  ArrowLeftRight,
  Wallet,
  Tags,
  PieChart,
  Target,
  ShieldCheck,
  HandCoins,
  Receipt,
  Repeat,
  CalendarDays,
  BarChart3,
  HeartPulse,
  Bell,
  Settings,
  LogOut,
  Sun,
  Moon,
  Menu,
  X,
  Plus,
  Sparkles,
} from "lucide-react";

const navGroups = [
  {
    label: "Utama & Analisis",
    items: [
      { href: "/", label: "Dashboard", icon: LayoutDashboard },
      { href: "/health-score", label: "Health Score", icon: HeartPulse },
      { href: "/reports", label: "Laporan & Ekspor", icon: BarChart3 },
      { href: "/calendar", label: "Kalender Keuangan", icon: CalendarDays },
    ],
  },
  {
    label: "Transaksi & Rekening",
    items: [
      { href: "/transactions", label: "Transaksi", icon: ArrowLeftRight },
      { href: "/wallets", label: "Rekening & Dompet", icon: Wallet },
      { href: "/recurring", label: "Transaksi Berulang", icon: Repeat },
      { href: "/categories", label: "Kategori", icon: Tags },
    ],
  },
  {
    label: "Perencanaan & Kewajiban",
    items: [
      { href: "/budgets", label: "Anggaran (Budget)", icon: PieChart },
      { href: "/savings", label: "Target Tabungan", icon: Target },
      { href: "/emergency-fund", label: "Dana Darurat", icon: ShieldCheck },
      { href: "/bills", label: "Tagihan (Bills)", icon: Receipt },
      { href: "/debts", label: "Utang & Piutang", icon: HandCoins },
    ],
  },
  {
    label: "Sistem & Akun",
    items: [
      { href: "/notifications", label: "Notifikasi", icon: Bell, badge: true },
      { href: "/settings", label: "Pengaturan Akun", icon: Settings },
    ],
  },
];

export default function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user, loading, darkMode, toggleDarkMode, unreadCount, logout } = useApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (loading) {
    return <AppBootShimmer />;
  }

  if (!user) return null;

  return (
    <div className="min-h-screen flex">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 bg-white/95 dark:bg-[#10192e]/95 backdrop-blur-md border-r border-blue-100/90 dark:border-slate-800 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        style={{ width: "268px" }}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-blue-100/70 dark:border-slate-800/80">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-full bg-gradient-to-b from-[#388bff] to-[#1d7bf6] flex items-center justify-center text-white shadow-[0_6px_16px_-3px_rgba(29,123,246,0.45)]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <span className="font-extrabold text-sm tracking-tight text-slate-900 dark:text-white block leading-none">
                Not Financial Advice
              </span>
              <span className="text-[11px] text-[#1d7bf6] dark:text-blue-400 font-semibold">
                Personal Finance IDR
              </span>
            </div>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            aria-label="Tutup menu navigasi"
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {navGroups.map((group) => (
            <div key={group.label}>
              <p className="px-3 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center justify-between px-3.5 py-2 rounded-full text-sm font-medium transition ${
                        active
                          ? "bg-blue-50 dark:bg-blue-500/15 text-[#1d7bf6] dark:text-blue-300 font-bold shadow-sm"
                          : "text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-200"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon
                          className={`w-4 h-4 ${
                            active
                              ? "text-[#1d7bf6] dark:text-blue-400"
                              : "text-slate-400 dark:text-slate-500"
                          }`}
                        />
                        {item.label}
                      </span>
                      {item.badge && unreadCount > 0 && (
                        <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-rose-500 text-white">
                          {unreadCount}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-blue-100/70 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-[#f6f9ff] dark:bg-slate-800/60">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 rounded-full bg-blue-100 dark:bg-blue-500/20 text-[#1d7bf6] dark:text-blue-300 font-bold text-sm flex items-center justify-center shrink-0">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                  {user.name}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {user.email}
                </p>
              </div>
            </div>
            <button
              onClick={logout}
              aria-label="Keluar dari akun"
              title="Keluar"
              className="p-2 rounded-full text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white/80 dark:bg-[#10192e]/85 backdrop-blur-md border-b border-blue-100/80 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 rounded-full border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 truncate">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {actions}
            {pathname !== "/transactions" && (
              <Link
                href="/transactions?new=1"
                className="hidden sm:inline-flex nfa-btn-primary text-xs py-2 px-4"
              >
                <Plus className="w-4 h-4" />
                Catat Transaksi
              </Link>
            )}
            <Link
              href="/notifications"
              aria-label="Pusat Notifikasi"
              className="relative p-2.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-slate-700 transition"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-rose-500 text-[10px] font-bold text-white flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </Link>
            <button
              onClick={toggleDarkMode}
              aria-label={darkMode ? "Aktifkan Mode Terang" : "Aktifkan Mode Gelap"}
              className="p-2.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-slate-700 transition"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {children}
        </main>
      </div>
    </div>
  );
}
