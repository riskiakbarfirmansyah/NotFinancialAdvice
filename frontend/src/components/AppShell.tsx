"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useApp } from "@/context/AppContext";
import BrandLogo from "@/components/BrandLogo";
import { AppBootShimmer } from "@/components/Shimmer";
import {
  LayoutGrid,
  ArrowLeftRight,
  Wallet,
  Tags,
  CircleDollarSign,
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
  Search,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
} from "lucide-react";

const primaryNavItems = [
  { href: "/", label: "Dashboard", icon: LayoutGrid },
  { href: "/transactions", label: "Transaksi", icon: ArrowLeftRight },
  { href: "/wallets", label: "Rekening", icon: Wallet },
  { href: "/savings", label: "Tabungan", icon: Target },
  { href: "/budgets", label: "Anggaran", icon: CircleDollarSign },
  { href: "/reports", label: "Analitik & Laporan", icon: BarChart3 },
  { href: "/health-score", label: "Health Score", icon: HeartPulse },
];

const secondaryNavItems = [
  { href: "/emergency-fund", label: "Dana Darurat", icon: ShieldCheck },
  { href: "/bills", label: "Tagihan", icon: Receipt },
  { href: "/debts", label: "Utang & Piutang", icon: HandCoins },
  { href: "/recurring", label: "Berulang", icon: Repeat },
  { href: "/calendar", label: "Kalender", icon: CalendarDays },
  { href: "/categories", label: "Kategori", icon: Tags },
  { href: "/settings", label: "Pengaturan", icon: Settings },
];

export default function AppShell({
  title,
  subtitle,
  actions,
  hideQuickAdd = false,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  hideQuickAdd?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, darkMode, toggleDarkMode, unreadCount, logout } = useApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  if (loading) {
    return <AppBootShimmer />;
  }

  if (!user) return null;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    setSearchQuery("");
    router.push(q ? `/transactions?search=${encodeURIComponent(q)}` : "/transactions");
  };

  const renderNavLink = (item: { href: string; label: string; icon: React.ElementType }) => {
    const Icon = item.icon;
    const active = pathname === item.href;
    return (
      <Link
        key={item.href}
        href={item.href}
        title={collapsed ? item.label : undefined}
        onClick={() => setSidebarOpen(false)}
        className={`flex items-center ${
          collapsed ? "lg:justify-center lg:px-0" : "gap-3 px-4"
        } py-2.5 rounded-full text-[13px] transition-all ${
          active
            ? "bg-[#1d7bf6] text-white font-bold shadow-[0_8px_18px_-6px_rgba(29,123,246,0.5)]"
            : "text-[#334155] dark:text-slate-400 font-semibold hover:bg-white dark:hover:bg-slate-800/70 hover:text-[#0f172a] dark:hover:text-white"
        }`}
      >
        <Icon
          className={`w-[18px] h-[18px] shrink-0 ${
            active ? "text-white" : "text-[#475569] dark:text-slate-400"
          }`}
        />
        <span className={collapsed ? "lg:hidden truncate" : "truncate"}>{item.label}</span>
      </Link>
    );
  };

  return (
    <div className="min-h-screen flex bg-white dark:bg-[#080e1e]">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/45 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar Rail */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 bg-[#f4f8ff] dark:bg-[#0c1426] border-r border-[#e5eefb] dark:border-slate-800/90 flex flex-col transition-all duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        } ${collapsed ? "w-[248px] lg:w-[84px]" : "w-[248px]"}`}
      >
        {/* Desktop Collapse Button on Sidebar Border */}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? "Perluas bilah samping" : "Ciutkan bilah samping"}
          className="hidden lg:flex absolute -right-3 top-14 z-20 h-6 w-6 rounded-full bg-white dark:bg-[#10192e] border border-[#dbeafe] dark:border-slate-700 text-[#475569] dark:text-slate-300 hover:text-[#1d7bf6] items-center justify-center transition"
        >
          {collapsed ? (
            <ChevronRight className="w-3.5 h-3.5" />
          ) : (
            <ChevronLeft className="w-3.5 h-3.5" />
          )}
        </button>

        {/* Brand Header */}
        <div
          className={`pt-6 pb-4 flex items-center justify-between ${
            collapsed ? "px-5 lg:justify-center lg:px-2" : "px-5"
          }`}
        >
          <Link href="/" className="inline-flex items-center">
            <span className={collapsed ? "hidden lg:inline-flex" : "hidden"}>
              <BrandLogo iconOnly size="md" />
            </span>
            <span className={collapsed ? "inline-flex lg:hidden" : "inline-flex"}>
              <BrandLogo size="md" />
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Tutup menu navigasi"
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Menu utama" className="flex-1 overflow-y-auto px-3.5 py-2 space-y-1">
          {primaryNavItems.map(renderNavLink)}
          <div className="my-2.5 border-t border-[#e2ecf9] dark:border-slate-800/80" />
          {secondaryNavItems.map(renderNavLink)}
        </nav>

        {/* Sidebar Bottom Utilities + Pill Theme Switch */}
        <div className="px-3.5 pt-2 pb-5 space-y-3 border-t border-[#e2ecf9]/80 dark:border-slate-800/80">
          <div className="space-y-0.5">
            <Link
              href="/welcome"
              title={collapsed ? "Halaman Depan" : undefined}
              className={`flex items-center ${
                collapsed ? "lg:justify-center lg:px-0" : "gap-3 px-4"
              } py-2 rounded-full text-[13px] font-semibold text-[#334155] dark:text-slate-400 hover:bg-white dark:hover:bg-slate-800/70 hover:text-[#0f172a] dark:hover:text-white transition`}
            >
              <HelpCircle className="w-[18px] h-[18px] text-[#475569] dark:text-slate-400 shrink-0" />
              <span className={collapsed ? "lg:hidden" : ""}>Panduan</span>
            </Link>
            <button
              type="button"
              onClick={logout}
              title={collapsed ? "Keluar" : undefined}
              className={`w-full flex items-center ${
                collapsed ? "lg:justify-center lg:px-0" : "gap-3 px-4"
              } py-2 rounded-full text-[13px] font-semibold text-[#334155] dark:text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 transition`}
            >
              <LogOut className="w-[18px] h-[18px] shrink-0" />
              <span className={collapsed ? "lg:hidden" : ""}>Keluar</span>
            </button>
          </div>

          <div className={collapsed ? "flex lg:justify-center px-2 lg:px-0" : "px-2"}>
            <div className="inline-flex items-center p-1 rounded-full bg-[#e5effe] dark:bg-[#131f38]">
              <button
                type="button"
                onClick={() => {
                  if (darkMode) toggleDarkMode();
                }}
                aria-label="Aktifkan Mode Terang"
                className={`h-8 w-8 rounded-full flex items-center justify-center transition ${
                  !darkMode
                    ? "bg-[#1d7bf6] text-white"
                    : "text-[#64748b] dark:text-slate-400 hover:text-white"
                }`}
              >
                <Sun className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!darkMode) toggleDarkMode();
                }}
                aria-label="Aktifkan Mode Gelap"
                className={`h-8 w-8 rounded-full flex items-center justify-center transition ${
                  darkMode
                    ? "bg-[#1d7bf6] text-white"
                    : "text-[#475569] hover:text-[#0f172a]"
                }`}
              >
                <Moon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex-1 flex flex-col min-w-0 bg-white dark:bg-[#080e1e]">
        <header className="px-4 sm:px-7 lg:px-9 pt-5 sm:pt-7 pb-2 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden h-10 w-10 rounded-full border border-[#e5eefb] dark:border-slate-700 flex items-center justify-center text-[#0f172a] dark:text-slate-200"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-[26px] font-extrabold tracking-tight text-[#0f172a] dark:text-white truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs sm:text-[13px] text-[#64748b] dark:text-slate-400 mt-0.5 truncate">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 ml-auto">
            {actions}

            {!hideQuickAdd && pathname !== "/transactions" && pathname !== "/" && (
              <Link
                href="/transactions?new=1"
                className="hidden sm:inline-flex nfa-btn-primary text-xs py-2.5 px-4"
              >
                <Plus className="w-4 h-4" />
                Catat Transaksi
              </Link>
            )}

            {searchOpen ? (
              <form onSubmit={handleSearchSubmit} className="flex items-center">
                <input
                  type="search"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onBlur={() => {
                    if (!searchQuery.trim()) setSearchOpen(false);
                  }}
                  placeholder="Cari transaksi"
                  aria-label="Cari transaksi"
                  className="h-10 w-40 sm:w-52 rounded-full border border-[#1d7bf6] bg-white dark:bg-[#10192e] px-4 text-xs text-[#0f172a] dark:text-white placeholder:text-[#94a3b8] focus:outline-none"
                />
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Cari transaksi"
                className="h-10 w-10 rounded-full border border-[#e5eefb] dark:border-slate-700 bg-white dark:bg-[#10192e] text-[#0f172a] dark:text-slate-200 hover:border-[#1d7bf6] hover:text-[#1d7bf6] flex items-center justify-center transition"
              >
                <Search className="w-[17px] h-[17px]" />
              </button>
            )}

            <Link
              href="/notifications"
              aria-label="Pusat Notifikasi"
              className="relative h-10 w-10 rounded-full border border-[#e5eefb] dark:border-slate-700 bg-white dark:bg-[#10192e] text-[#0f172a] dark:text-slate-200 hover:border-[#1d7bf6] hover:text-[#1d7bf6] flex items-center justify-center transition"
            >
              <Bell className="w-[17px] h-[17px]" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 h-[18px] min-w-[18px] px-1 rounded-full bg-rose-500 text-[10px] font-extrabold text-white flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </Link>

            <Link
              href="/settings"
              className="rounded-full border border-[#e5eefb] dark:border-slate-700 bg-white dark:bg-[#10192e] hover:border-[#bfdbfe] dark:hover:border-slate-600 py-1.5 pl-1.5 pr-3.5 sm:pr-4 flex items-center gap-2.5 transition"
            >
              <span className="h-8 w-8 rounded-full bg-gradient-to-br from-[#388bff] to-[#155eef] text-white font-extrabold text-xs flex items-center justify-center shrink-0">
                {user.name.charAt(0).toUpperCase()}
              </span>
              <span className="hidden sm:block text-left max-w-[150px]">
                <span className="block text-xs font-extrabold text-[#0f172a] dark:text-white truncate leading-tight">
                  {user.name}
                </span>
                <span className="block text-[11px] text-[#64748b] dark:text-slate-400 truncate leading-tight">
                  {user.email}
                </span>
              </span>
            </Link>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-7 lg:px-9 py-4 sm:py-5 max-w-[1400px] w-full mx-auto space-y-5">
          {children}
        </main>
      </div>
    </div>
  );
}
