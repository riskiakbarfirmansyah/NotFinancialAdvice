"use client";

import React, { useEffect, useState, useCallback } from "react";
import AppShell from "@/components/AppShell";
import { ListRowsShimmer, ShimmerBlock } from "@/components/Shimmer";
import { apiFetch } from "@/lib/api";
import { currentMonthISO } from "@/lib/format";
import { HeartPulse, Info, Sparkles, ArrowUpRight, ArrowDownRight } from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

export default function HealthScorePage() {
  const [period, setPeriod] = useState(currentMonthISO());
  const [comparePeriod, setComparePeriod] = useState("");
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams({ period });
      if (comparePeriod) q.set("compare_period", comparePeriod);
      const res = await apiFetch(`/api/health-score?${q.toString()}`);
      setData(res);
      if (!comparePeriod && res?.comparison?.compare_period) {
        setComparePeriod(res.comparison.compare_period);
      }
    } finally {
      setLoading(false);
    }
  }, [period, comparePeriod]);

  useEffect(() => {
    load();
  }, [load]);

  const current = data?.current || {};
  const comparison = data?.comparison || {};
  const indicators = current.indicators || [];
  const history = data?.history || [];

  return (
    <AppShell
      title="Financial Health Score"
      subtitle="Penilaian kesehatan keuangan skala 0–100 melalui 5 indikator berbobot transparan"
      actions={
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-slate-500 hidden sm:inline">Periode:</span>
            <input
              type="month"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="nfa-input py-1.5 text-xs font-bold w-auto"
            />
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-slate-500 hidden sm:inline">Bandingkan:</span>
            <input
              type="month"
              value={comparePeriod}
              onChange={(e) => setComparePeriod(e.target.value)}
              className="nfa-input py-1.5 text-xs w-auto"
            />
          </div>
        </div>
      }
    >
      {loading ? (
        <div role="status" aria-label="Memuat Health Score" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="nfa-card p-6 space-y-4">
              <ShimmerBlock className="h-4 w-32" />
              <ShimmerBlock className="h-14 w-36" />
              <ShimmerBlock className="h-6 w-28 rounded-full" />
              <ShimmerBlock className="h-4 w-full mt-4" />
            </div>
            <div className="nfa-card p-5 lg:col-span-2 space-y-4">
              <ShimmerBlock className="h-5 w-64" />
              <ShimmerBlock className="h-52 w-full rounded-2xl" />
            </div>
          </div>
          <div className="nfa-card p-6">
            <ListRowsShimmer rows={5} />
          </div>
        </div>
      ) : (
      <>
      {/* Hero Score & Period Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="p-6 rounded-[24px] bg-gradient-to-br from-[#388bff] via-[#1d7bf6] to-[#1e40af] text-white shadow-[0_18px_40px_-10px_rgba(29,123,246,0.40)] flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-sm font-bold text-blue-100">
                Skor Periode {current.period}
              </h2>
              <div className="flex items-baseline gap-2 mt-2">
                <span className="text-5xl font-extrabold">{current.final_score ?? 0}</span>
                <span className="text-lg text-blue-100">/ 100</span>
              </div>
              <span className="inline-block mt-3 px-3 py-1 rounded-full bg-white/20 border border-white/30 text-xs font-bold text-white">
                Predikat: {current.grade || "-"}
              </span>
            </div>
            <div className="h-14 w-14 rounded-2xl bg-white/15 flex items-center justify-center">
              <HeartPulse className="w-8 h-8 text-blue-100" />
            </div>
          </div>

          {/* Comparison Delta (FR-102) */}
          <div className="mt-6 pt-4 border-t border-white/20 text-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-blue-100">
                Dibandingkan {comparison.compare_period || "periode lalu"}:
              </span>
              {comparison.has_previous ? (
                <span className="inline-flex items-center gap-0.5 font-bold text-white">
                  {comparison.score_delta >= 0 ? (
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  ) : (
                    <ArrowDownRight className="w-3.5 h-3.5" />
                  )}
                  {comparison.score_delta >= 0 ? `+${comparison.score_delta}` : comparison.score_delta} poin (dari{" "}
                  {comparison.previous_score})
                </span>
              ) : (
                <span className="text-blue-100">Belum ada data pembanding</span>
              )}
            </div>
            <p className="text-xs text-blue-100">{current.normalized_note}</p>
          </div>
        </div>

        {/* Score History Chart (FR-101, FR-102) */}
        <div className="nfa-card p-5 lg:col-span-2">
          <h3 className="font-bold text-base text-slate-900 dark:text-white">
            Histori & Perbandingan Skor Antarperiode
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Perkembangan Financial Health Score yang tersimpan setiap periode evaluasi
          </p>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="final_score"
                  name="Health Score"
                  stroke="#1d7bf6"
                  strokeWidth={3}
                  dot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 5 Transparent Weighted Indicators (FR-097, FR-098, FR-099) */}
      <div className="nfa-card p-6 space-y-4">
        <div>
          <h2 className="font-bold text-base text-slate-900 dark:text-white">
            Rincian Indikator, Bobot, & Proses Perhitungan Skor
          </h2>
          <p className="text-xs text-slate-500">
            Indikator tanpa data cukup ditampilkan sebagai &ldquo;Belum dapat dinilai&rdquo; dan bobot indikator aktif dinormalisasi secara otomatis.
          </p>
        </div>

        <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
          {indicators.map((ind: any) => (
            <div
              key={ind.key}
              className="py-4 first:pt-1 last:pb-0 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                      {ind.name}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      Bobot Dasar: {ind.base_weight}%
                    </span>
                    {ind.scorable && ind.normalized_weight !== ind.base_weight && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                        Bobot Normalisasi: {ind.normalized_weight}%
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    {ind.metric_summary}
                  </p>
                </div>

                <div className="text-right">
                  {ind.scorable ? (
                    <>
                      <p className="text-lg font-extrabold text-emerald-600">
                        {ind.raw_score} <span className="text-xs font-normal text-slate-400">/ 100</span>
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Kontribusi Skor: <strong>+{ind.weighted_score}</strong>
                      </p>
                    </>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                      {ind.status_text}
                    </span>
                  )}
                </div>
              </div>

              {ind.scorable && (
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{ width: `${Math.min(100, ind.raw_score)}%` }}
                  />
                </div>
              )}

              <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 shrink-0" />
                {ind.formula_detail}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Recommendations (FR-100) */}
      <div className="nfa-card p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-emerald-600" />
          <h3 className="font-bold text-base text-slate-900 dark:text-white">
            Rekomendasi Pengelolaan Keuangan
          </h3>
        </div>
        <ul className="space-y-2">
          {(current.recommendations || []).map((rec: string, i: number) => (
            <li
              key={i}
              className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 text-xs font-medium text-slate-800 dark:text-slate-200 flex items-start gap-2.5"
            >
              <span className="h-5 w-5 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                {i + 1}
              </span>
              {rec}
            </li>
          ))}
        </ul>
        <p className="text-[11px] text-slate-400 pt-2">
          Catatan: Financial Health Score pada Not Financial Advice bersifat informatif berdasarkan data yang Anda masukkan dan bukan merupakan nasihat keuangan profesional.
        </p>
      </div>
      </>
      )}
    </AppShell>
  );
}
