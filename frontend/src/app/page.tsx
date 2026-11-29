"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import ScrollCraftShowcase from "@/components/ScrollCraftShowcase";
import { AppBootShimmer, DashboardShimmer } from "@/components/Shimmer";
import { useApp } from "@/context/AppContext";
import { apiFetch } from "@/lib/api";
import { formatIDR, formatCompactIDR, formatDateID } from "@/lib/format";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  HeartPulse,
  ArrowUpRight,
  ArrowDownRight,
  ArrowLeftRight,
  Clock,
  ChevronRight,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";

export default function DashboardPage() {
  const { user, loading: authLoading } = useApp();
  const [period, setPeriod] = useState("this_month");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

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

  if (authLoading) {
    return <AppBootShimmer />;
  }

  if (!user) {
    return <ScrollCraftShowcase />;
  }

  const cards = data?.cards || {};

  return (
    <AppShell
      title="Dashboard Keuangan"
      subtitle="Ringkasan saldo, arus kas, anggaran, tabungan, dan kesehatan finansial Anda"
      actions={
        <div className="flex items-center gap-2">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="nfa-input rounded-full py-2 px-4 text-xs font-semibold w-auto"
          >
            <option value="this_month">Bulan Ini</option>
            <option value="last_month">Bulan Lalu</option>
            <option value="this_year">Tahun Ini</option>
            <option value="custom">Periode Kustom</option>
          </select>
        </div>
      }
    >
      {period === "custom" && (
        <div className="nfa-card p-4 flex flex-wrap items-end gap-3">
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
          {data?.pending_recurring_count > 0 && (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
                    {data.pending_recurring_count} Jadwal Transaksi Berulang Menunggu Persetujuan
                  </p>
                  <p className="text-xs text-amber-700 dark:text-amber-300/80">
                    Saldo rekening tidak berubah sebelum Anda memberikan persetujuan manual.
                  </p>
                </div>
              </div>
              <Link
                href="/recurring"
                className="px-4 py-2 rounded-full bg-amber-600 hover:bg-amber-700 text-xs font-bold text-white transition"
              >
                Tinjau Sekarang
              </Link>
            </div>
          )}

          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="p-5 rounded-[22px] bg-gradient-to-br from-[#388bff] via-[#1d7bf6] to-[#155eef] text-white shadow-[0_14px_30px_-8px_rgba(29,123,246,0.42)]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-blue-100">Total Saldo Rekening</span>
                <div className="h-9 w-9 rounded-xl bg-white/20 flex items-center justify-center">
                  <Wallet className="w-5 h-5" />
                </div>
              </div>
              <p className="text-2xl font-extrabold mt-3 tracking-tight">
                {formatIDR(cards.total_balance)}
              </p>
              <div className="mt-3 flex items-center justify-between text-xs text-blue-100">
                <span>Seluruh rekening aktif</span>
                <Link href="/wallets" className="underline font-semibold text-white">
                  Kelola →
                </Link>
              </div>
            </div>

            <div className="nfa-card p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  Total Pemasukan
                </span>
                <div className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5" />
                </div>
              </div>
              <p className="text-2xl font-extrabold mt-3 text-slate-900 dark:text-white">
                {formatIDR(cards.total_income)}
              </p>
              <p className="mt-3 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                {data?.period?.start_date
                  ? `${formatDateID(data.period.start_date)} – ${formatDateID(data.period.end_date)}`
                  : "Periode terpilih"}
              </p>
            </div>

            <div className="nfa-card p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  Total Pengeluaran
                </span>
                <div className="h-9 w-9 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                  <TrendingDown className="w-5 h-5" />
                </div>
              </div>
              <p className="text-2xl font-extrabold mt-3 text-slate-900 dark:text-white">
                {formatIDR(cards.total_expense)}
              </p>
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                Arus Kas Bersih:{" "}
                <span
                  className={`font-bold ${
                    (cards.net_cashflow || 0) >= 0 ? "text-emerald-600" : "text-rose-600"
                  }`}
                >
                  {formatIDR(cards.net_cashflow)}
                </span>
              </p>
            </div>

            <div className="nfa-card p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  Tabungan & Dana Darurat
                </span>
                <div className="h-9 w-9 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-[#1d7bf6] dark:text-blue-400 flex items-center justify-center">
                  <PiggyBank className="w-5 h-5" />
                </div>
              </div>
              <p className="text-2xl font-extrabold mt-3 text-slate-900 dark:text-white">
                {formatIDR((cards.total_savings || 0) + (cards.emergency_fund_balance || 0))}
              </p>
              <div className="mt-3 flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">
                  Darurat: {formatCompactIDR(cards.emergency_fund_balance)}
                </span>
                <Link
                  href="/health-score"
                  className="inline-flex items-center gap-1 font-bold text-[#1d7bf6] dark:text-blue-400"
                >
                  <HeartPulse className="w-3.5 h-3.5" />
                  Skor: {data?.health_score?.score ?? 0}/100
                </Link>
              </div>
            </div>
          </div>

          {/* Main Chart + Health & Bills */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="nfa-card p-5 lg:col-span-2">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-extrabold text-base text-slate-900 dark:text-white">
                    Tren Pemasukan & Pengeluaran
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Perbandingan arus kas 6 bulan terakhir (di luar transfer antar rekening)
                  </p>
                </div>
                <Link
                  href="/reports"
                  className="text-xs font-bold text-[#1d7bf6] dark:text-blue-400 hover:underline flex items-center gap-1"
                >
                  Laporan Lengkap <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.cashflow_trend || []} barGap={6}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                    <YAxis
                      tickFormatter={(v) => formatCompactIDR(v)}
                      tick={{ fontSize: 11 }}
                      width={78}
                    />
                    <Tooltip
                      formatter={(value: any) => formatIDR(Number(value))}
                      contentStyle={{
                        borderRadius: "14px",
                        border: "1px solid #dbeafe",
                        fontSize: "12px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar dataKey="income" name="Pemasukan" fill="#1d7bf6" radius={[8, 8, 0, 0]} />
                    <Bar dataKey="expense" name="Pengeluaran" fill="#f59e0b" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="space-y-6">
              <div className="p-5 rounded-[22px] bg-gradient-to-br from-[#1d7bf6] to-[#1e40af] text-white shadow-[0_14px_30px_-8px_rgba(29,123,246,0.35)]">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-blue-100">Financial Health Score</h2>
                    <p className="text-3xl font-extrabold mt-1">
                      {data?.health_score?.score ?? 0}
                      <span className="text-sm font-normal text-blue-100"> / 100</span>
                    </p>
                    <span className="inline-block mt-2 px-3 py-0.5 rounded-full bg-white/20 text-white text-xs font-bold">
                      {data?.health_score?.grade || "-"}
                    </span>
                  </div>
                  <div className="h-14 w-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center">
                    <HeartPulse className="w-7 h-7 text-blue-100" />
                  </div>
                </div>
                <Link
                  href="/health-score"
                  className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-blue-100 hover:text-white"
                >
                  Lihat rincian 5 indikator & rekomendasi →
                </Link>
              </div>

              <div className="nfa-card p-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                    Tagihan Mendatang
                  </h3>
                  <Link
                    href="/bills"
                    className="text-xs font-bold text-[#1d7bf6] dark:text-blue-400 hover:underline"
                  >
                    Semua
                  </Link>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(data?.upcoming_bills || []).length === 0 ? (
                    <p className="text-xs text-slate-500 py-4 text-center">
                      Tidak ada tagihan yang belum dibayar.
                    </p>
                  ) : (
                    data.upcoming_bills.map((b: any) => (
                      <div
                        key={b.id}
                        className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {b.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            Jatuh tempo: {formatDateID(b.due_date)}
                          </p>
                        </div>
                        <div className="text-right shrink-0 ml-2">
                          <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                            {formatIDR(b.amount)}
                          </p>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                              b.status === "overdue"
                                ? "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                                : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                            }`}
                          >
                            {b.status === "overdue" ? "Terlambat" : "Pending"}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom 3 Panels */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="nfa-card p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                  Transaksi Terbaru
                </h3>
                <Link
                  href="/transactions"
                  className="text-xs font-bold text-[#1d7bf6] dark:text-blue-400 hover:underline"
                >
                  Lihat Semua
                </Link>
              </div>
              <div className="space-y-3">
                {(data?.recent_transactions || []).length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">Belum ada transaksi.</p>
                ) : (
                  data.recent_transactions.map((t: any) => (
                    <div key={t.id} className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                            t.type === "income"
                              ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600"
                              : t.type === "expense"
                              ? "bg-rose-50 dark:bg-rose-500/15 text-rose-600"
                              : "bg-blue-50 dark:bg-blue-500/15 text-[#1d7bf6]"
                          }`}
                        >
                          {t.type === "income" ? (
                            <ArrowDownRight className="w-4 h-4" />
                          ) : t.type === "expense" ? (
                            <ArrowUpRight className="w-4 h-4" />
                          ) : (
                            <ArrowLeftRight className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                            {t.description || t.category_name}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {t.wallet_name} • {formatDateID(t.date)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-extrabold shrink-0 ${
                          t.type === "income"
                            ? "text-emerald-600"
                            : t.type === "expense"
                            ? "text-rose-600"
                            : "text-[#1d7bf6]"
                        }`}
                      >
                        {t.type === "income" ? "+" : t.type === "expense" ? "-" : ""}
                        {formatIDR(t.amount)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="nfa-card p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                  Penggunaan Anggaran
                </h3>
                <Link
                  href="/budgets"
                  className="text-xs font-bold text-[#1d7bf6] dark:text-blue-400 hover:underline"
                >
                  Atur Budget
                </Link>
              </div>
              <div className="space-y-3.5">
                {(data?.budgets || []).length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    Belum ada anggaran pada periode ini.
                  </p>
                ) : (
                  data.budgets.map((b: any) => {
                    const barColor =
                      b.percentage >= 100
                        ? "bg-rose-500"
                        : b.percentage >= 90
                        ? "bg-orange-500"
                        : b.percentage >= 70
                        ? "bg-amber-500"
                        : "bg-[#1d7bf6]";
                    return (
                      <div key={b.id} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-800 dark:text-slate-200">
                            {b.category_name}
                          </span>
                          <span className="text-slate-500">
                            {formatCompactIDR(b.spent)} / {formatCompactIDR(b.amount)} (
                            <strong className="text-slate-800 dark:text-slate-100">
                              {b.percentage}%
                            </strong>
                            )
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${barColor}`}
                            style={{ width: `${Math.min(100, b.percentage)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="nfa-card p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                  Progress Target Tabungan
                </h3>
                <Link
                  href="/savings"
                  className="text-xs font-bold text-[#1d7bf6] dark:text-blue-400 hover:underline"
                >
                  Kelola Target
                </Link>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {(data?.savings_goals || []).length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    Belum ada target tabungan aktif.
                  </p>
                ) : (
                  data.savings_goals.map((g: any) => (
                    <div key={g.id} className="py-3 first:pt-0 last:pb-0 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-900 dark:text-white truncate">
                          {g.name}
                        </span>
                        <span className="font-extrabold text-[#1d7bf6] dark:text-blue-400">
                          {g.percentage}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#1d7bf6]"
                          style={{ width: `${Math.min(100, g.percentage)}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-xs text-slate-500">
                        <span>Terkumpul: {formatCompactIDR(g.current_amount)}</span>
                        <span>Sisa: {formatCompactIDR(g.remaining_amount)}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </AppShell>
  );
}
