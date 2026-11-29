"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import ScrollCraftShowcase from "@/components/ScrollCraftShowcase";
import { AppBootShimmer, DashboardShimmer } from "@/components/Shimmer";
import { useApp } from "@/context/AppContext";
import { apiFetch } from "@/lib/api";
import { formatIDR, formatCompactIDR, formatDateID } from "@/lib/format";
import {
  TrendingUp,
  TrendingDown,
  HeartPulse,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowLeftRight,
  Clock,
  ChevronRight,
  CalendarDays,
  LayoutGrid,
  Plus,
  Receipt,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts";

const DONUT_PALETTE = ["#1d7bf6", "#60a5fa", "#0f172a", "#38bdf8", "#93c5fd", "#64748b"];

function renderSplitIDR(amount: number | undefined | null) {
  return (
    <span className="tabular-nums">
      {formatIDR(amount)}
      <span className="text-[#cbd5e1] dark:text-slate-600 font-bold text-base sm:text-lg">,00</span>
    </span>
  );
}

export default function DashboardPage() {
  const { user, loading: authLoading } = useApp();
  const [period, setPeriod] = useState("this_month");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [flowFilter, setFlowFilter] = useState<"all" | "income" | "expense">("all");
  const [txFilter, setTxFilter] = useState<"all" | "income" | "expense" | "transfer">("all");
  const [widgetMenuOpen, setWidgetMenuOpen] = useState(false);
  const [showExtraRow, setShowExtraRow] = useState(true);

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const q = new URLSearchParams({ period });
      if (period === "custom" && startDate && endDate) {
        q.set("start_date", startDate);
        q.set("end_date", endDate);
      }
      const res = await apiFetch(`/api/dashboard?${q.toString()}`);
      setData(res);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [user, period, startDate, endDate]);

  useEffect(() => {
    if (user && (period !== "custom" || (startDate && endDate))) {
      loadDashboard();
    }
  }, [user, period, startDate, endDate, loadDashboard]);

  const cards = data?.cards || {};
  const trend: any[] = data?.cashflow_trend || [];
  const budgets: any[] = data?.budgets || [];
  const goals: any[] = data?.savings_goals || [];
  const recentTransactions: any[] = data?.recent_transactions || [];
  const upcomingBills: any[] = data?.upcoming_bills || [];

  const momStats = useMemo(() => {
    if (trend.length < 2) return { incPct: null as number | null, expPct: null as number | null };
    const curr = trend[trend.length - 1];
    const prev = trend[trend.length - 2];
    const incPct =
      prev?.income > 0 ? Math.round(((curr.income - prev.income) / prev.income) * 1000) / 10 : null;
    const expPct =
      prev?.expense > 0
        ? Math.round(((curr.expense - prev.expense) / prev.expense) * 1000) / 10
        : null;
    return { incPct, expPct };
  }, [trend]);

  const budgetChart = useMemo(() => {
    const totalLimit = budgets.reduce((s, b) => s + (Number(b.amount) || 0), 0);
    const totalSpent = budgets.reduce((s, b) => s + (Number(b.spent) || 0), 0);
    const slices = budgets.map((b, idx) => ({
      name: b.category_name,
      value: Math.max(0, Number(b.spent) || 0),
      limit: Number(b.amount) || 0,
      pct: b.percentage ?? 0,
      color: DONUT_PALETTE[idx % DONUT_PALETTE.length],
    }));
    const remaining = Math.max(0, totalLimit - totalSpent);
    const pieData =
      totalSpent === 0 && totalLimit === 0
        ? [{ name: "Kosong", value: 1, color: "#e5eefb" }]
        : [
            ...slices.filter((s) => s.value > 0),
            ...(remaining > 0 ? [{ name: "Sisa Anggaran", value: remaining, color: "#eaf2ff" }] : []),
          ];
    return { totalLimit, totalSpent, slices, pieData };
  }, [budgets]);

  const filteredTransactions = useMemo(() => {
    if (txFilter === "all") return recentTransactions;
    return recentTransactions.filter((t) => t.type === txFilter);
  }, [recentTransactions, txFilter]);

  if (authLoading) {
    return <AppBootShimmer />;
  }

  if (!user) {
    return <ScrollCraftShowcase />;
  }

  const firstName = user.name?.trim().split(/\s+/)[0] || "Pengguna";
  const totalSavingsCombined = (cards.total_savings || 0) + (cards.emergency_fund_balance || 0);
  const netCashflow = cards.net_cashflow || 0;

  return (
    <AppShell
      title={`Selamat datang kembali, ${firstName}!`}
      subtitle="Saat terbaik untuk mengelola keuangan dan arus kas Anda"
      hideQuickAdd
    >
      {/* Sub-Header Controls Row (Calendar + Period Pill on Left, Manage Widgets + Primary Add CTA on Right) */}
      <div className="flex flex-wrap items-center justify-between gap-3 relative">
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/calendar"
            aria-label="Buka Kalender Keuangan"
            title="Kalender Keuangan"
            className="h-10 w-10 rounded-full border border-[#e5eefb] dark:border-slate-700 bg-white dark:bg-[#10192e] text-[#0f172a] dark:text-slate-200 hover:border-[#1d7bf6] hover:text-[#1d7bf6] flex items-center justify-center transition"
          >
            <CalendarDays className="w-[17px] h-[17px]" />
          </Link>

          <select
            value={period}
            aria-label="Pilih periode ringkasan"
            onChange={(e) => setPeriod(e.target.value)}
            className="h-10 rounded-full border border-[#e5eefb] dark:border-slate-700 bg-white dark:bg-[#10192e] px-4 text-xs font-bold text-[#0f172a] dark:text-white focus:border-[#1d7bf6] focus:outline-none cursor-pointer transition"
          >
            <option value="this_month">Bulan Ini</option>
            <option value="last_month">Bulan Lalu</option>
            <option value="this_year">Tahun Ini</option>
            <option value="custom">Periode Kustom</option>
          </select>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative">
            <button
              type="button"
              onClick={() => setWidgetMenuOpen((v) => !v)}
              className="h-10 rounded-full border border-[#e5eefb] dark:border-slate-700 bg-white dark:bg-[#10192e] hover:border-[#bfdbfe] dark:hover:border-slate-600 px-4 text-xs font-bold text-[#0f172a] dark:text-slate-200 inline-flex items-center gap-2 transition"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-[#475569] dark:text-slate-400" />
              Kelola Widget
            </button>

            {widgetMenuOpen && (
              <div className="absolute right-0 mt-2 w-60 z-30 rounded-2xl border border-[#dbeafe] dark:border-slate-700 bg-white dark:bg-[#10192e] p-3.5 shadow-lg space-y-2.5">
                <p className="text-xs font-extrabold text-[#0f172a] dark:text-white">
                  Tampilan Panel Tambahan
                </p>
                <label className="flex items-center justify-between text-xs text-[#334155] dark:text-slate-300 cursor-pointer">
                  <span>Health Score & Tagihan</span>
                  <input
                    type="checkbox"
                    checked={showExtraRow}
                    onChange={(e) => setShowExtraRow(e.target.checked)}
                    className="accent-[#1d7bf6] h-4 w-4 rounded"
                  />
                </label>
              </div>
            )}
          </div>

          <Link
            href="/transactions?new=1"
            className="h-10 rounded-full bg-[#1d7bf6] hover:bg-[#155eef] px-5 text-xs font-bold text-white inline-flex items-center gap-1.5 shadow-[0_8px_20px_-6px_rgba(29,123,246,0.5)] transition"
          >
            <Plus className="w-4 h-4" />
            Catat Transaksi
          </Link>
        </div>
      </div>

      {period === "custom" && (
        <div className="rounded-[22px] border border-[#e5eefb] dark:border-slate-800 bg-white dark:bg-[#10192e] p-4 flex flex-wrap items-end gap-3">
          <div>
            <label className="nfa-label">Dari Tanggal</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="nfa-input py-1.5"
            />
          </div>
          <div>
            <label className="nfa-label">Sampai Tanggal</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="nfa-input py-1.5"
            />
          </div>
        </div>
      )}

      {loading ? (
        <DashboardShimmer />
      ) : (
        <>
          {/* Pending Recurring Manual Approval Notice */}
          {data?.pending_recurring_count > 0 && (
            <div className="p-4 rounded-[22px] bg-amber-50/90 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs sm:text-sm font-bold text-amber-950 dark:text-amber-200">
                    {data.pending_recurring_count} Jadwal Transaksi Berulang Menunggu Persetujuan
                  </p>
                  <p className="text-xs text-amber-800 dark:text-amber-300/80">
                    Saldo rekening tidak terpotong sebelum Anda menyetujui secara manual.
                  </p>
                </div>
              </div>
              <Link
                href="/recurring"
                className="px-4 py-2 rounded-full bg-amber-600 hover:bg-amber-700 text-xs font-bold text-white transition"
              >
                Tinjau Jadwal
              </Link>
            </div>
          )}

          {/* ROW 1: 4 Uniform Clean White KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {/* Total Balance */}
            <div className="rounded-[24px] border border-[#e5eefb] dark:border-slate-800 bg-white dark:bg-[#10192e] p-5 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#0f172a] dark:text-white">
                  Total Saldo
                </span>
                <Link
                  href="/wallets"
                  aria-label="Kelola Rekening"
                  className="h-9 w-9 rounded-full border border-[#e5eefb] dark:border-slate-700 text-[#0f172a] dark:text-slate-300 hover:border-[#1d7bf6] hover:text-[#1d7bf6] flex items-center justify-center transition"
                >
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
              <p className="text-xl xl:text-[23px] font-extrabold tracking-tight text-[#0f172a] dark:text-white">
                {renderSplitIDR(cards.total_balance)}
              </p>
              <div className="flex items-center gap-2 text-xs">
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold ${
                    netCashflow >= 0
                      ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400"
                      : "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400"
                  }`}
                >
                  {netCashflow >= 0 ? (
                    <TrendingUp className="w-3 h-3" />
                  ) : (
                    <TrendingDown className="w-3 h-3" />
                  )}
                  {formatCompactIDR(netCashflow)}
                </span>
                <span className="text-[#94a3b8] dark:text-slate-400 truncate">arus kas bersih</span>
              </div>
            </div>

            {/* Income */}
            <div className="rounded-[24px] border border-[#e5eefb] dark:border-slate-800 bg-white dark:bg-[#10192e] p-5 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#0f172a] dark:text-white">Pemasukan</span>
                <Link
                  href="/transactions"
                  aria-label="Lihat Pemasukan"
                  className="h-9 w-9 rounded-full border border-[#e5eefb] dark:border-slate-700 text-[#0f172a] dark:text-slate-300 hover:border-[#1d7bf6] hover:text-[#1d7bf6] flex items-center justify-center transition"
                >
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
              <p className="text-xl xl:text-[23px] font-extrabold tracking-tight text-[#0f172a] dark:text-white">
                {renderSplitIDR(cards.total_income)}
              </p>
              <div className="flex items-center gap-2 text-xs">
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold ${
                    (momStats.incPct ?? 0) >= 0
                      ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400"
                      : "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400"
                  }`}
                >
                  {(momStats.incPct ?? 0) >= 0 ? (
                    <TrendingUp className="w-3 h-3" />
                  ) : (
                    <TrendingDown className="w-3 h-3" />
                  )}
                  {momStats.incPct !== null
                    ? `${Math.abs(momStats.incPct)}%`
                    : "Periode aktif"}
                </span>
                <span className="text-[#94a3b8] dark:text-slate-400 truncate">vs bulan lalu</span>
              </div>
            </div>

            {/* Expense */}
            <div className="rounded-[24px] border border-[#e5eefb] dark:border-slate-800 bg-white dark:bg-[#10192e] p-5 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#0f172a] dark:text-white">
                  Pengeluaran
                </span>
                <Link
                  href="/transactions"
                  aria-label="Lihat Pengeluaran"
                  className="h-9 w-9 rounded-full border border-[#e5eefb] dark:border-slate-700 text-[#0f172a] dark:text-slate-300 hover:border-[#1d7bf6] hover:text-[#1d7bf6] flex items-center justify-center transition"
                >
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
              <p className="text-xl xl:text-[23px] font-extrabold tracking-tight text-[#0f172a] dark:text-white">
                {renderSplitIDR(cards.total_expense)}
              </p>
              <div className="flex items-center gap-2 text-xs">
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold ${
                    (momStats.expPct ?? 0) <= 0
                      ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400"
                      : "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400"
                  }`}
                >
                  {(momStats.expPct ?? 0) > 0 ? (
                    <TrendingUp className="w-3 h-3" />
                  ) : (
                    <TrendingDown className="w-3 h-3" />
                  )}
                  {momStats.expPct !== null
                    ? `${Math.abs(momStats.expPct)}%`
                    : "Terkendali"}
                </span>
                <span className="text-[#94a3b8] dark:text-slate-400 truncate">vs bulan lalu</span>
              </div>
            </div>

            {/* Total Savings */}
            <div className="rounded-[24px] border border-[#e5eefb] dark:border-slate-800 bg-white dark:bg-[#10192e] p-5 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#0f172a] dark:text-white">
                  Total Tabungan
                </span>
                <Link
                  href="/savings"
                  aria-label="Kelola Target Tabungan"
                  className="h-9 w-9 rounded-full border border-[#e5eefb] dark:border-slate-700 text-[#0f172a] dark:text-slate-300 hover:border-[#1d7bf6] hover:text-[#1d7bf6] flex items-center justify-center transition"
                >
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
              <p className="text-xl xl:text-[23px] font-extrabold tracking-tight text-[#0f172a] dark:text-white">
                {renderSplitIDR(totalSavingsCombined)}
              </p>
              <div className="flex items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                  <HeartPulse className="w-3 h-3" />
                  Skor {data?.health_score?.score ?? 0}
                </span>
                <span className="text-[#94a3b8] dark:text-slate-400 truncate">
                  + darurat {formatCompactIDR(cards.emergency_fund_balance)}
                </span>
              </div>
            </div>
          </div>

          {/* ROW 2: Money Flow Paired Bar Chart (8 cols) + Budget Donut Card (4 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Arus Kas (Money Flow) */}
            <div className="lg:col-span-8 rounded-[24px] border border-[#e5eefb] dark:border-slate-800 bg-white dark:bg-[#10192e] p-5 sm:p-6 flex flex-col justify-between">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <h2 className="text-base font-extrabold text-[#0f172a] dark:text-white">
                  Arus Kas
                </h2>

                <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                  <div className="flex items-center gap-3.5 text-xs font-semibold text-[#334155] dark:text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#1d7bf6]" />
                      Pemasukan
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#93c5fd]" />
                      Pengeluaran
                    </span>
                  </div>

                  <select
                    value={flowFilter}
                    aria-label="Filter tampilan grafik arus kas"
                    onChange={(e) => setFlowFilter(e.target.value as any)}
                    className="h-8 rounded-full border border-[#e5eefb] dark:border-slate-700 bg-white dark:bg-slate-800/80 px-3 text-xs font-semibold text-[#0f172a] dark:text-slate-200 focus:border-[#1d7bf6] focus:outline-none cursor-pointer"
                  >
                    <option value="all">Semua rekening</option>
                    <option value="income">Hanya pemasukan</option>
                    <option value="expense">Hanya pengeluaran</option>
                  </select>

                  <Link
                    href="/reports"
                    className="h-8 rounded-full border border-[#e5eefb] dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:border-[#1d7bf6] px-3 text-xs font-semibold text-[#0f172a] dark:text-slate-200 inline-flex items-center gap-1 transition"
                  >
                    6 Bulan <ChevronRight className="w-3.5 h-3.5 text-[#64748b]" />
                  </Link>
                </div>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trend} barGap={6} barSize={16}>
                    <CartesianGrid
                      vertical={false}
                      strokeDasharray="4 4"
                      stroke="#cbd5e1"
                      strokeOpacity={0.45}
                    />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 12, fill: "#94a3b8", fontWeight: 600 }}
                      dy={6}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => formatCompactIDR(v)}
                      tick={{ fontSize: 11, fill: "#94a3b8", fontWeight: 600 }}
                      width={76}
                    />
                    <Tooltip
                      cursor={{ fill: "rgba(29, 123, 246, 0.04)", radius: 12 }}
                      formatter={(value: any, name: any) => [formatIDR(Number(value)), name]}
                      contentStyle={{
                        borderRadius: "16px",
                        border: "1px solid #dbeafe",
                        boxShadow: "0 10px 24px -8px rgba(15, 23, 42, 0.12)",
                        fontSize: "12px",
                        fontWeight: 700,
                      }}
                    />
                    {flowFilter !== "expense" && (
                      <Bar
                        dataKey="income"
                        name="Pemasukan"
                        fill="#1d7bf6"
                        radius={[10, 10, 10, 10]}
                      />
                    )}
                    {flowFilter !== "income" && (
                      <Bar
                        dataKey="expense"
                        name="Pengeluaran"
                        fill="#93c5fd"
                        radius={[10, 10, 10, 10]}
                      />
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Anggaran (Budget Donut Ring Card) */}
            <div className="lg:col-span-4 rounded-[24px] border border-[#e5eefb] dark:border-slate-800 bg-white dark:bg-[#10192e] p-5 sm:p-6 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-extrabold text-[#0f172a] dark:text-white">
                  Anggaran
                </h2>
                <Link
                  href="/budgets"
                  aria-label="Atur Anggaran"
                  className="h-9 w-9 rounded-full border border-[#e5eefb] dark:border-slate-700 text-[#0f172a] dark:text-slate-300 hover:border-[#1d7bf6] hover:text-[#1d7bf6] flex items-center justify-center transition"
                >
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>

              {budgets.length === 0 ? (
                <div className="my-auto py-8 text-center space-y-2">
                  <p className="text-xs text-[#64748b] dark:text-slate-400">
                    Belum ada batas anggaran pada periode ini.
                  </p>
                  <Link
                    href="/budgets"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#1d7bf6] hover:underline"
                  >
                    Buat anggaran kategori <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-12 items-center gap-2 my-auto">
                  <div className="col-span-6 space-y-2.5 pr-1">
                    {budgetChart.slices.map((s) => (
                      <div key={s.name} className="flex items-center gap-2 min-w-0 text-xs">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: s.color }}
                        />
                        <span className="font-semibold text-[#334155] dark:text-slate-300 truncate">
                          {s.name}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="col-span-6 relative h-48 flex items-center justify-center">
                    {budgetChart.slices[0] && (
                      <div className="absolute -top-1 left-0 z-10 rounded-xl border border-[#e5eefb] dark:border-slate-700 bg-white dark:bg-[#10192e] px-2.5 py-1 text-center shadow-sm">
                        <span className="block text-[10px] font-semibold text-[#94a3b8]">
                          {budgetChart.slices[0].pct}%
                        </span>
                        <span className="block text-[11px] font-extrabold text-[#0f172a] dark:text-white tabular-nums">
                          {formatCompactIDR(budgetChart.slices[0].value)}
                        </span>
                      </div>
                    )}

                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={budgetChart.pieData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={52}
                          outerRadius={72}
                          paddingAngle={3}
                          cornerRadius={8}
                          stroke="none"
                        >
                          {budgetChart.pieData.map((entry: any, index: number) => (
                            <Cell key={`${entry.name}-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>

                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                      <span className="text-[10px] font-semibold text-[#94a3b8]">
                        Total bulan ini
                      </span>
                      <span className="text-xs sm:text-sm font-extrabold text-[#0f172a] dark:text-white tabular-nums mt-0.5">
                        {formatCompactIDR(budgetChart.totalSpent)}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ROW 3: Recent Transactions Clean Table (8 cols) + Saving Goals Pill Bars (4 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Transaksi Terbaru */}
            <div className="lg:col-span-8 rounded-[24px] border border-[#e5eefb] dark:border-slate-800 bg-white dark:bg-[#10192e] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h3 className="text-base font-extrabold text-[#0f172a] dark:text-white">
                  Transaksi Terbaru
                </h3>

                <div className="flex items-center gap-2">
                  <select
                    value={txFilter}
                    aria-label="Filter tipe transaksi terbaru"
                    onChange={(e) => setTxFilter(e.target.value as any)}
                    className="h-8 rounded-full border border-[#e5eefb] dark:border-slate-700 bg-white dark:bg-slate-800/80 px-3 text-xs font-semibold text-[#0f172a] dark:text-slate-200 focus:border-[#1d7bf6] focus:outline-none cursor-pointer"
                  >
                    <option value="all">Semua transaksi</option>
                    <option value="income">Pemasukan</option>
                    <option value="expense">Pengeluaran</option>
                    <option value="transfer">Transfer</option>
                  </select>

                  <Link
                    href="/transactions"
                    className="h-8 rounded-full border border-[#e5eefb] dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:border-[#1d7bf6] px-3.5 text-xs font-bold text-[#0f172a] dark:text-slate-200 inline-flex items-center gap-1 transition"
                  >
                    Lihat semua <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#eff6ff] dark:bg-slate-800/80 text-[11px] font-bold text-[#64748b] dark:text-slate-300">
                      <th className="py-2.5 pl-4 pr-3 rounded-l-xl">Tanggal</th>
                      <th className="py-2.5 px-3">Nominal</th>
                      <th className="py-2.5 px-3">Nama Transaksi</th>
                      <th className="py-2.5 px-3">Rekening</th>
                      <th className="py-2.5 pl-3 pr-4 rounded-r-xl">Kategori</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1f5f9] dark:divide-slate-800/80 text-xs">
                    {filteredTransactions.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-8 text-center text-xs text-[#64748b] dark:text-slate-400"
                        >
                          Belum ada transaksi pada filter ini.
                        </td>
                      </tr>
                    ) : (
                      filteredTransactions.slice(0, 6).map((t: any) => {
                        const isInc = t.type === "income";
                        const isExp = t.type === "expense";
                        return (
                          <tr
                            key={t.id}
                            className="hover:bg-[#f8fbff] dark:hover:bg-slate-800/40 transition"
                          >
                            <td className="py-3.5 pl-4 pr-3 font-semibold text-[#334155] dark:text-slate-300 whitespace-nowrap">
                              {formatDateID(t.date)}
                            </td>
                            <td
                              className={`py-3.5 px-3 font-extrabold whitespace-nowrap tabular-nums ${
                                isInc
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : isExp
                                  ? "text-[#0f172a] dark:text-white"
                                  : "text-[#1d7bf6] dark:text-blue-400"
                              }`}
                            >
                              {isInc ? "+ " : isExp ? "- " : ""}
                              {formatIDR(t.amount)}
                            </td>
                            <td className="py-3.5 px-3">
                              <div className="flex items-center gap-2.5 min-w-[140px]">
                                <span
                                  className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 ${
                                    isInc
                                      ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400"
                                      : isExp
                                      ? "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400"
                                      : "bg-blue-50 text-[#1d7bf6] dark:bg-blue-500/15 dark:text-blue-400"
                                  }`}
                                >
                                  {isInc ? (
                                    <ArrowDownLeft className="w-3.5 h-3.5" />
                                  ) : isExp ? (
                                    <ArrowUpRight className="w-3.5 h-3.5" />
                                  ) : (
                                    <ArrowLeftRight className="w-3.5 h-3.5" />
                                  )}
                                </span>
                                <span className="font-bold text-[#0f172a] dark:text-slate-100 truncate max-w-[200px]">
                                  {t.description || t.category_name}
                                </span>
                              </div>
                            </td>
                            <td className="py-3.5 px-3 font-medium text-[#475569] dark:text-slate-400 whitespace-nowrap">
                              {t.type === "transfer" && t.to_wallet_name
                                ? `${t.wallet_name} → ${t.to_wallet_name}`
                                : t.wallet_name}
                            </td>
                            <td className="py-3.5 pl-3 pr-4 font-medium text-[#475569] dark:text-slate-400 whitespace-nowrap">
                              {t.category_name}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Target Tabungan (Saving Goals Thick Pill Progress Bars) */}
            <div className="lg:col-span-4 rounded-[24px] border border-[#e5eefb] dark:border-slate-800 bg-white dark:bg-[#10192e] p-5 sm:p-6 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-extrabold text-[#0f172a] dark:text-white">
                  Target Tabungan
                </h3>
                <Link
                  href="/savings"
                  aria-label="Kelola Target Tabungan"
                  className="h-9 w-9 rounded-full border border-[#e5eefb] dark:border-slate-700 text-[#0f172a] dark:text-slate-300 hover:border-[#1d7bf6] hover:text-[#1d7bf6] flex items-center justify-center transition"
                >
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="space-y-4 my-auto">
                {goals.length === 0 ? (
                  <p className="text-xs text-[#64748b] dark:text-slate-400 py-8 text-center">
                    Belum ada target tabungan aktif.
                  </p>
                ) : (
                  goals.slice(0, 4).map((g: any) => {
                    const pct = Math.min(100, Math.max(0, Number(g.percentage) || 0));
                    const isSmall = pct < 16;
                    return (
                      <div key={g.id} className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-[#0f172a] dark:text-white truncate">
                            {g.name}
                          </span>
                          <span className="font-bold text-[#94a3b8] dark:text-slate-400 tabular-nums shrink-0">
                            {formatIDR(g.target_amount)}
                          </span>
                        </div>

                        <div className="h-7 w-full rounded-full bg-[#eff6ff] dark:bg-slate-800 p-1 flex items-center gap-1.5">
                          {isSmall ? (
                            <>
                              <div
                                className="h-5 rounded-full bg-[#1d7bf6] shrink-0 transition-all"
                                style={{ width: `${Math.max(20, pct * 2)}px` }}
                              />
                              <span className="text-[11px] font-extrabold text-[#1d7bf6] dark:text-blue-400 tabular-nums">
                                {pct}%
                              </span>
                            </>
                          ) : (
                            <div
                              className="h-full rounded-full bg-[#1d7bf6] flex items-center justify-center px-2.5 text-[11px] font-extrabold text-white tabular-nums transition-all"
                              style={{ width: `${pct}%` }}
                            >
                              {pct}%
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* ROW 4: Toggleable Health Score & Upcoming Bills Summary */}
          {showExtraRow && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 rounded-[24px] bg-gradient-to-br from-[#388bff] via-[#1d7bf6] to-[#155eef] text-white p-5 sm:p-6 flex items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-[#dbeafe]">Financial Health Score</p>
                  <p className="text-3xl font-extrabold tabular-nums">
                    {data?.health_score?.score ?? 0}
                    <span className="text-sm font-semibold text-[#dbeafe]"> / 100</span>
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <span className="px-3 py-0.5 rounded-full bg-white/20 text-xs font-bold">
                      {data?.health_score?.grade || "Stabil"}
                    </span>
                    <Link
                      href="/health-score"
                      className="text-xs font-bold text-[#dbeafe] hover:text-white underline"
                    >
                      Rincian 5 indikator
                    </Link>
                  </div>
                </div>
                <div className="h-14 w-14 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
                  <HeartPulse className="w-7 h-7 text-white" />
                </div>
              </div>

              <div className="lg:col-span-7 rounded-[24px] border border-[#e5eefb] dark:border-slate-800 bg-white dark:bg-[#10192e] p-5 sm:p-6">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-[#1d7bf6]" />
                    <h3 className="text-sm font-extrabold text-[#0f172a] dark:text-white">
                      Tagihan Mendatang
                    </h3>
                  </div>
                  <Link
                    href="/bills"
                    className="text-xs font-bold text-[#1d7bf6] dark:text-blue-400 hover:underline"
                  >
                    Kelola Tagihan
                  </Link>
                </div>

                {upcomingBills.length === 0 ? (
                  <p className="text-xs text-[#64748b] dark:text-slate-400 py-3">
                    Tidak ada tagihan yang menunggu pembayaran.
                  </p>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-3">
                    {upcomingBills.slice(0, 4).map((b: any) => (
                      <div
                        key={b.id}
                        className="rounded-2xl bg-[#f8fbff] dark:bg-slate-800/60 px-3.5 py-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0f172a] dark:text-white truncate">
                            {b.name}
                          </p>
                          <p className="text-[11px] text-[#64748b] dark:text-slate-400">
                            {formatDateID(b.due_date)}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-xs font-extrabold text-[#0f172a] dark:text-white tabular-nums">
                            {formatIDR(b.amount)}
                          </p>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              b.status === "overdue"
                                ? "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                                : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                            }`}
                          >
                            {b.status === "overdue" ? "Terlambat" : "Pending"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
