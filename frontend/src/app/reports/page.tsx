"use client";

import React, { useEffect, useState, useCallback } from "react";
import AppShell from "@/components/AppShell";
import { ShimmerBlock } from "@/components/Shimmer";
import { apiFetch, buildExportUrl } from "@/lib/api";
import { formatIDR, formatCompactIDR } from "@/lib/format";
import { FileDown, FileSpreadsheet } from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

export default function ReportsPage() {
  const [period, setPeriod] = useState("this_month");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams({ period });
      if (period === "custom" && startDate && endDate) {
        q.set("start_date", startDate);
        q.set("end_date", endDate);
      }
      const res = await apiFetch(`/api/reports?${q.toString()}`);
      setData(res);
    } finally {
      setLoading(false);
    }
  }, [period, startDate, endDate]);

  useEffect(() => {
    if (period !== "custom" || (startDate && endDate)) {
      load();
    }
  }, [period, startDate, endDate, load]);

  const exportParams: Record<string, string> = { period };
  if (period === "custom" && startDate && endDate) {
    exportParams.start_date = startDate;
    exportParams.end_date = endDate;
  }

  const summary = data?.summary || {};
  const expCats = data?.expense_by_category || [];
  const incCats = data?.income_by_category || [];

  return (
    <AppShell
      title="Laporan & Analitik Keuangan"
      subtitle="Evaluasi pemasukan, pengeluaran, distribusi kategori, tren 12 bulan, dan unduh laporan PDF / Excel"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="nfa-input py-2 text-xs font-semibold w-auto"
          >
            <option value="this_month">Bulan Ini</option>
            <option value="last_month">Bulan Lalu</option>
            <option value="this_year">Tahun Ini</option>
            <option value="custom">Rentang Kustom</option>
          </select>
          <a
            href={buildExportUrl("pdf", exportParams)}
            className="nfa-btn-secondary text-xs py-2"
          >
            <FileDown className="w-4 h-4 text-rose-500" />
            Unduh PDF
          </a>
          <a
            href={buildExportUrl("excel", exportParams)}
            className="nfa-btn-primary text-xs py-2"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Unduh Excel
          </a>
        </div>
      }
    >
      {period === "custom" && (
        <div className="nfa-card p-4 flex flex-wrap gap-3">
          <div>
            <label className="nfa-label">Dari Tanggal</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="nfa-input"
            />
          </div>
          <div>
            <label className="nfa-label">Sampai Tanggal</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="nfa-input"
            />
          </div>
        </div>
      )}

      {/* Summary KPIs */}
      {loading ? (
        <div role="status" aria-label="Memuat laporan" className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="nfa-card p-5 space-y-2.5">
                <ShimmerBlock className="h-3.5 w-28" />
                <ShimmerBlock className="h-8 w-36" />
              </div>
            ))}
          </div>
          <div className="nfa-card p-5 space-y-4">
            <ShimmerBlock className="h-5 w-64" />
            <ShimmerBlock className="h-72 w-full rounded-2xl" />
          </div>
        </div>
      ) : (
      <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="nfa-card p-5">
          <p className="text-xs text-slate-500">Laporan Pemasukan</p>
          <p className="text-2xl font-extrabold text-emerald-600 mt-1">
            {formatIDR(summary.total_income)}
          </p>
        </div>
        <div className="nfa-card p-5">
          <p className="text-xs text-slate-500">Laporan Pengeluaran</p>
          <p className="text-2xl font-extrabold text-rose-600 mt-1">
            {formatIDR(summary.total_expense)}
          </p>
        </div>
        <div className="nfa-card p-5">
          <p className="text-xs text-slate-500">Selisih Pemasukan & Pengeluaran</p>
          <p
            className={`text-2xl font-extrabold mt-1 ${
              (summary.net_cashflow || 0) >= 0 ? "text-emerald-600" : "text-rose-600"
            }`}
          >
            {formatIDR(summary.net_cashflow)}
          </p>
        </div>
        <div className="nfa-card p-5">
          <p className="text-xs text-slate-500">Rasio Tabungan (Savings Rate)</p>
          <p className="text-2xl font-extrabold text-blue-600 mt-1">
            {summary.savings_rate ?? 0}%
          </p>
        </div>
      </div>

      {/* 12 Month Financial Trend (FR-091) */}
      <div className="nfa-card p-5">
        <h2 className="font-bold text-base text-slate-900 dark:text-white mb-1">
          Tren Keuangan Bulanan (12 Bulan Terakhir)
        </h2>
        <p className="text-xs text-slate-500 mb-4">
          Perbandingan pergerakan pemasukan dan pengeluaran setiap bulan
        </p>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data?.monthly_trend || []}>
              <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={(v) => formatCompactIDR(v)} tick={{ fontSize: 11 }} width={78} />
              <Tooltip formatter={(val: any) => formatIDR(Number(val))} />
              <Legend />
              <Area
                type="monotone"
                dataKey="income"
                name="Pemasukan"
                stroke="#1d7bf6"
                fill="#1d7bf6"
                fillOpacity={0.18}
              />
              <Area
                type="monotone"
                dataKey="expense"
                name="Pengeluaran"
                stroke="#f59e0b"
                fill="#f59e0b"
                fillOpacity={0.15}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Category Breakdowns (FR-089) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="nfa-card p-5 space-y-4">
          <h3 className="font-bold text-base text-slate-900 dark:text-white">
            Distribusi Pengeluaran per Kategori
          </h3>
          {expCats.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              Belum ada pengeluaran pada periode ini.
            </p>
          ) : (
            <>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expCats}
                      dataKey="amount"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={3}
                    >
                      {expCats.map((entry: any, idx: number) => (
                        <Cell key={idx} fill={entry.color || "#10b981"} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: any) => formatIDR(Number(v))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2.5">
                {expCats.map((c: any) => (
                  <div key={c.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: c.color }}
                      />
                      <span className="font-semibold">{c.name}</span>
                      <span className="text-slate-400">({c.count}x)</span>
                    </div>
                    <span className="font-bold">
                      {formatIDR(c.amount)} ({c.percentage}%)
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="nfa-card p-5 space-y-4">
          <h3 className="font-bold text-base text-slate-900 dark:text-white">
            Distribusi Pemasukan per Kategori
          </h3>
          {incCats.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              Belum ada pemasukan pada periode ini.
            </p>
          ) : (
            <div className="space-y-3">
              {incCats.map((c: any) => (
                <div key={c.name} className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold">
                      {c.name} ({c.count}x)
                    </span>
                    <span className="font-bold text-emerald-600">
                      {formatIDR(c.amount)} ({c.percentage}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${Math.min(100, c.percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      </>
      )}
    </AppShell>
  );
}
