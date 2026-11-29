"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { formatIDR } from "@/lib/format";
import { useApp, User } from "@/context/AppContext";
import {
  Sparkles,
  Check,
  SkipForward,
  ArrowRight,
  ShieldCheck,
  ArrowLeftRight,
  FileSpreadsheet,
  HeartPulse,
  TrendingUp,
  TrendingDown,
} from "lucide-react";

declare global {
  interface Window {
    ScrollCraft?: {
      mount: (root?: HTMLElement) => { destroy: () => void; layout: () => void };
    };
  }
}

interface SimEntry {
  day: number;
  title: string;
  wallet: string;
  category: string;
  type: "income" | "expense" | "transfer";
  amount: number;
}

const SIM_LEDGER: SimEntry[] = [
  { day: 1, title: "Gaji Bulanan PT Teknologi Nusantara", wallet: "BCA Tahapan", category: "Gaji Bulanan", type: "income", amount: 12500000 },
  { day: 3, title: "Sewa Apartemen Studio", wallet: "BCA Tahapan", category: "Tempat Tinggal", type: "expense", amount: 2500000 },
  { day: 6, title: "Top up saldo GoPay dari BCA", wallet: "BCA → GoPay", category: "Transfer Internal", type: "transfer", amount: 1000000 },
  { day: 9, title: "Belanja bahan dapur & makan siang", wallet: "GoPay Utama", category: "Makanan & Minuman", type: "expense", amount: 840000 },
  { day: 14, title: "Kopi kerja & makan malam tim", wallet: "GoPay Utama", category: "Makanan & Minuman", type: "expense", amount: 610000 },
  { day: 19, title: "Proyek Desain Antarmuka", wallet: "BCA Tahapan", category: "Freelance", type: "income", amount: 3200000 },
  { day: 23, title: "Jamuan keluarga akhir pekan", wallet: "BCA Tahapan", category: "Makanan & Minuman", type: "expense", amount: 410000 },
  { day: 28, title: "Belanja stok kopi & katering harian", wallet: "Dompet Tunai", category: "Makanan & Minuman", type: "expense", amount: 220000 },
];

const FOOD_BUDGET = 2000000;
const RECURRING_AMOUNT = 135000;

export default function ScrollCraftShowcase() {
  const router = useRouter();
  const { user, loginWithToken } = useApp();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const pinSectionRef = useRef<HTMLElement | null>(null);

  const [quickEmail, setQuickEmail] = useState("");
  const [simDay, setSimDay] = useState(12);
  const [recurringState, setRecurringState] = useState<"pending" | "approved" | "skipped">("pending");
  const [demoLoading, setDemoLoading] = useState(false);

  const [calcIncome, setCalcIncome] = useState("10000000");
  const [calcExpense, setCalcExpense] = useState("6500000");
  const [calcEmergency, setCalcEmergency] = useState("18000000");

  useEffect(() => {
    let scInstance: { destroy: () => void; layout: () => void } | null = null;
    let cancelled = false;

    let linkEl = document.querySelector('link[data-sc-engine="true"]') as HTMLLinkElement | null;
    if (!linkEl) {
      linkEl = document.createElement("link");
      linkEl.rel = "stylesheet";
      linkEl.href = "/scrollcraft/scrollcraft.css";
      linkEl.setAttribute("data-sc-engine", "true");
      document.head.appendChild(linkEl);
    }

    const mountEngine = () => {
      if (cancelled || !rootRef.current || !window.ScrollCraft) return;
      scInstance = window.ScrollCraft.mount(rootRef.current);
    };

    const existingScript = document.querySelector('script[data-sc-engine="true"]') as HTMLScriptElement | null;
    if (window.ScrollCraft) {
      mountEngine();
    } else if (existingScript) {
      existingScript.addEventListener("load", mountEngine, { once: true });
    } else {
      const script = document.createElement("script");
      script.src = "/scrollcraft/scrollcraft.js";
      script.async = true;
      script.setAttribute("data-sc-engine", "true");
      script.addEventListener("load", mountEngine, { once: true });
      document.body.appendChild(script);
    }

    const onScroll = () => {
      const el = pinSectionRef.current;
      if (!el) return;
      const p = parseFloat(el.style.getPropertyValue("--sc-p"));
      if (!Number.isNaN(p)) {
        setSimDay(Math.max(1, Math.min(30, Math.round(1 + p * 29))));
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      cancelled = true;
      window.removeEventListener("scroll", onScroll);
      if (scInstance) scInstance.destroy();
      const activeLink = document.querySelector('link[data-sc-engine="true"]');
      if (activeLink) activeLink.remove();
    };
  }, []);

  const simComputed = useMemo(() => {
    const visible = SIM_LEDGER.filter((e) => e.day <= simDay);
    let income = 0;
    let expense = 0;
    let foodSpent = 0;
    for (const item of visible) {
      if (item.type === "income") income += item.amount;
      if (item.type === "expense") {
        expense += item.amount;
        if (item.category === "Makanan & Minuman") foodSpent += item.amount;
      }
    }
    const recurringTriggered = simDay >= 15;
    if (recurringTriggered && recurringState === "approved") {
      expense += RECURRING_AMOUNT;
    }

    const activeBalance = 14250000 + income - expense;
    const foodPct = Math.round((foodSpent / FOOD_BUDGET) * 100);
    const savingsRatio = income > 0 ? ((income - expense) / income) * 100 : 0;
    const sSavings = Math.min(100, Math.max(25, Math.round((savingsRatio / 25) * 90)));
    const sBudget = foodPct <= 70 ? 96 : foodPct <= 90 ? 82 : foodPct <= 100 ? 68 : 48;
    const sConsistency = Math.min(100, Math.round((visible.length / 8) * 100));
    const healthScore =
      Math.round((sSavings * 0.25 + 78 * 0.25 + sBudget * 0.2 + 88 * 0.2 + sConsistency * 0.1) * 10) / 10;

    return { visible, income, expense, foodSpent, foodPct, activeBalance, recurringTriggered, healthScore };
  }, [simDay, recurringState]);

  const calcPreview = useMemo(() => {
    const inc = Math.max(0, Number(calcIncome) || 0);
    const exp = Math.max(0, Number(calcExpense) || 0);
    const ef = Math.max(0, Number(calcEmergency) || 0);
    const idealEF = exp > 0 ? exp * 6 : 18000000;
    const sr = inc > 0 ? Math.round(((inc - exp) / inc) * 1000) / 10 : 0;
    const efPct = idealEF > 0 ? Math.min(100, Math.round((ef / idealEF) * 100)) : 0;
    const scoreSavings = inc > 0 ? Math.max(0, Math.min(100, 25 + (sr / 20) * 75)) : 50;
    const estScore = Math.round(scoreSavings * 0.45 + efPct * 0.55);
    return { sr, idealEF, estScore };
  }, [calcIncome, calcExpense, calcEmergency]);

  const handleDemoLogin = async () => {
    setDemoLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: User }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: "demo@notfinancialadvice.id",
          password: "Demo1234!",
        }),
      });
      loginWithToken(res.token, res.user);
      router.push("/");
    } catch {
      router.push("/login");
    } finally {
      setDemoLoading(false);
    }
  };

  const handleQuickStart = (e: React.FormEvent) => {
    e.preventDefault();
    const target = quickEmail.trim()
      ? `/register?email=${encodeURIComponent(quickEmail.trim())}`
      : "/register";
    router.push(target);
  };

  const themeVars = {
    "--sc-canvas": "#f5f9ff",
    "--sc-surface": "#ffffff",
    "--sc-ink": "#0f172a",
    "--sc-ink-soft": "#475569",
    "--sc-accent": "#1d7bf6",
    "--sc-accent-ink": "#ffffff",
  } as React.CSSProperties;

  return (
    <div
      ref={rootRef}
      style={themeVars}
      className="min-h-screen bg-[#f5f9ff] text-[#0f172a] selection:bg-[#1d7bf6]/20 selection:text-[#155eef]"
    >
      <div data-sc-progress aria-hidden="true" />

      {/* Floating Pill Navbar (Directly styled from Reference Image 1) */}
      <div className="sticky top-4 z-50 px-4">
        <header className="max-w-4xl mx-auto h-14 px-4 sm:px-5 rounded-full bg-white/95 backdrop-blur-md border border-blue-100 shadow-[0_10px_30px_-8px_rgba(29,123,246,0.16)] flex items-center justify-between gap-3">
          <Link href="/welcome" className="flex items-center gap-2.5 shrink-0">
            <span className="h-8 w-8 rounded-full bg-gradient-to-b from-[#388bff] to-[#1d7bf6] text-white flex items-center justify-center shadow-sm">
              <Sparkles className="w-4 h-4" />
            </span>
            <span className="font-extrabold text-sm tracking-tight text-[#0f172a]">
              Not Financial Advice
            </span>
          </Link>

          <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-6 text-xs font-semibold text-[#475569]">
            <a href="#act-hero" className="text-[#1d7bf6] underline underline-offset-4">
              Ringkasan
            </a>
            <a href="#act-transformasi" className="hover:text-[#0f172a] transition">
              Transformasi
            </a>
            <a href="#act-simulasi" className="hover:text-[#0f172a] transition">
              Simulasi 30 Hari
            </a>
            <a href="#act-mulai" className="hover:text-[#0f172a] transition">
              Kalkulator
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <Link href="/" className="nfa-btn-primary text-xs py-2 px-4">
                Dashboard →
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="hidden sm:inline-flex px-3.5 py-1.5 rounded-full text-xs font-bold text-[#0f172a] hover:bg-blue-50 transition"
                >
                  Masuk
                </Link>
                <button
                  type="button"
                  onClick={handleDemoLogin}
                  disabled={demoLoading}
                  className="nfa-btn-primary text-xs py-2 px-4"
                >
                  {demoLoading ? "Memuat..." : "Coba Akun Demo"}
                </button>
              </>
            )}
          </div>
        </header>
      </div>

      {/* ACT 1: High-Key Sky-Blue Hero + Dimensional Floating Dashboard Cluster (Reference Image 1 & 2) */}
      <section
        id="act-hero"
        data-sc-act="flow"
        data-sc-drift="#f5f9ff"
        className="relative overflow-hidden pt-10 sm:pt-14 pb-20"
      >
        {/* Atmospheric Sky-Blue Halo Arcs + Subtle Grid Plane */}
        <div
          data-sc-parallax="-0.08"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(ellipse 75% 55% at 50% 0%, rgba(147,197,253,0.45), transparent 70%), radial-gradient(circle at 50% 85%, rgba(96,165,250,0.32), transparent 58%), linear-gradient(to right, rgba(29,123,246,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(29,123,246,0.04) 1px, transparent 1px)",
            backgroundSize: "100% 100%, 100% 100%, 44px 44px, 44px 44px",
          }}
        />

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 text-center">
          {/* Display Headline with Inline Tilted Badge & Blue Keyword */}
          <h1
            data-sc-in
            className="max-w-3xl mx-auto text-3xl sm:text-5xl lg:text-[3.45rem] font-extrabold tracking-tight leading-[1.12] text-[#0f172a]"
          >
            Sistem Keuangan yang{" "}
            <span className="inline-flex items-center justify-center align-middle mx-1 px-2.5 py-1 rounded-2xl bg-white border border-blue-200 shadow-[0_8px_20px_-4px_rgba(29,123,246,0.28)] -rotate-6 text-[#1d7bf6] text-2xl sm:text-4xl font-black">
              Rp
            </span>{" "}
            Tidak Melewatkan <span className="text-[#1d7bf6]">Satu Rupiah</span>
          </h1>

          <p
            data-sc-in
            className="max-w-xl mx-auto mt-4 text-sm sm:text-base leading-relaxed text-[#475569]"
          >
            Gantikan catatan manual yang tercecer dengan manajemen multi-rekening, anggaran cerdas, persetujuan tagihan berulang, dan Financial Health Score transparan.
          </p>

          {/* Inline Pill Email Input + Glossy Blue Pill CTA (Reference Image 2) */}
          <form
            onSubmit={handleQuickStart}
            data-sc-in
            className="max-w-md mx-auto mt-7 p-1.5 rounded-full bg-white border border-blue-100 shadow-[0_12px_32px_-8px_rgba(29,123,246,0.18)] flex items-center gap-2"
          >
            <input
              type="email"
              value={quickEmail}
              onChange={(e) => setQuickEmail(e.target.value)}
              placeholder="Masukkan alamat email Anda..."
              aria-label="Alamat email untuk mulai gratis"
              className="flex-1 bg-transparent pl-4 pr-2 py-2 text-sm text-[#0f172a] placeholder:text-[#64748b] focus:outline-none"
            />
            <button type="submit" className="nfa-btn-primary text-xs sm:text-sm py-2.5 px-5 shrink-0">
              Mulai Gratis <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-3 flex items-center justify-center gap-4 text-xs font-semibold text-[#475569]">
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={demoLoading}
              className="text-[#1d7bf6] hover:underline"
            >
              {demoLoading ? "Membuka Akun Demo..." : "Atau masuk instan dengan Akun Demo →"}
            </button>
          </div>

          {/* Dimensional Layered Dashboard Stage (Reference Image 2 Floating Cluster) */}
          <div className="relative max-w-4xl mx-auto mt-14 pt-6">
            {/* Top Floating Stat Card (Depth Plane 3) */}
            <div
              data-sc-parallax="-0.06"
              data-sc-tilt="6"
              className="hidden sm:flex items-center justify-between gap-5 w-60 mx-auto -mb-6 relative z-20 rounded-2xl bg-white border border-blue-100 p-4 shadow-[0_18px_38px_-10px_rgba(29,123,246,0.22)] text-left"
            >
              <div>
                <p className="text-[11px] font-bold text-[#475569]">Total Saldo Likuid</p>
                <p className="text-xl font-extrabold text-[#0f172a] mt-0.5">
                  Rp <span data-sc-count="0 20155000">20.155.000</span>
                </p>
              </div>
              <div className="flex items-end gap-1 h-8" aria-hidden="true">
                <span className="w-2 h-4 rounded-t bg-[#60a5fa]" />
                <span className="w-2 h-8 rounded-t bg-[#1d7bf6]" />
                <span className="w-2 h-5 rounded-t bg-[#93c5fd]" />
              </div>
            </div>

            {/* Central Account Card (Depth Plane 2) */}
            <div
              data-sc-in
              className="relative z-10 max-w-2xl mx-auto rounded-[28px] bg-white border border-blue-100/90 p-5 sm:p-7 shadow-[0_24px_60px_-15px_rgba(29,123,246,0.20)] text-left"
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base sm:text-lg font-extrabold text-[#0f172a]">
                  Ringkasan Akun (IDR)
                </h2>
                <span className="px-3 py-1 rounded-full bg-blue-50 text-[#1d7bf6] text-xs font-bold">
                  3 Rekening Aktif
                </span>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                {/* Left sub-panel: Amber Daily Expense Bars */}
                <div className="rounded-2xl bg-[#f8faff] border border-blue-100/70 p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs font-bold text-[#0f172a]">
                    <span>Pengeluaran Harian</span>
                    <span className="text-[#475569]">Nov</span>
                  </div>
                  <div className="flex items-end gap-2 h-16 pt-2" aria-hidden="true">
                    <span className="flex-1 h-12 rounded-md bg-amber-400" />
                    <span className="flex-1 h-6 rounded-md bg-amber-300" />
                    <span className="flex-1 h-10 rounded-md bg-amber-400" />
                    <span className="flex-1 h-9 rounded-md bg-amber-400" />
                    <span className="flex-1 h-14 rounded-md bg-amber-500" />
                    <span className="flex-1 h-4 rounded-md bg-amber-300" />
                  </div>
                  <div>
                    <p className="text-base font-extrabold text-[#0f172a]">Rp 5.581.000</p>
                    <p className="text-[11px] font-semibold text-emerald-600">
                      Terkendali di bawah batas Rp 7.000.000
                    </p>
                  </div>
                </div>

                {/* Right sub-panel: Allocation Pillars */}
                <div className="rounded-2xl bg-[#f8faff] border border-blue-100/70 p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs font-bold text-[#0f172a]">
                    <span>Alokasi Pos Utama</span>
                    <span className="text-[#1d7bf6]">Sehat</span>
                  </div>
                  <div>
                    <p className="text-base font-extrabold text-[#0f172a]">Rp 15.700.000</p>
                    <p className="text-[11px] text-[#475569]">Pemasukan bersih bulan berjalan</p>
                  </div>
                  <div className="grid grid-cols-3 gap-2 items-end h-20 pt-1 text-center text-[10px] font-bold">
                    <div className="space-y-1">
                      <span className="text-[#475569] block">22%</span>
                      <div className="h-9 rounded-xl bg-[#38bdf8] text-white flex items-center justify-center">
                        Tagihan
                      </div>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[#475569] block">48%</span>
                      <div className="h-14 rounded-xl bg-[#10b981] text-white flex items-center justify-center">
                        Tabungan
                      </div>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[#475569] block">30%</span>
                      <div className="h-11 rounded-xl bg-[#f59e0b] text-white flex items-center justify-center">
                        Harian
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Left Tilted Floating Card (Reference Image 2 "82%") */}
            <div
              data-sc-tilt="7"
              className="hidden md:block absolute left-0 bottom-4 z-20 w-48 -rotate-6 rounded-2xl bg-white border border-blue-100 p-4 shadow-[0_18px_38px_-10px_rgba(29,123,246,0.22)] text-left"
            >
              <p className="text-xs font-bold text-[#0f172a]">Disiplin Anggaran</p>
              <p className="text-3xl font-black text-[#0f172a] mt-1">82%</p>
              <p className="text-[11px] text-[#475569] mt-1">Bulan berjalan</p>
              <p className="text-[11px] font-bold text-emerald-600">▲ +12,4% lebih hemat</p>
            </div>

            {/* Right Tilted Floating Card (Reference Image 2 "14%") */}
            <div
              data-sc-tilt="7"
              className="hidden md:block absolute right-0 -bottom-2 z-20 w-48 rotate-6 rounded-2xl bg-white border border-blue-100 p-4 shadow-[0_18px_38px_-10px_rgba(29,123,246,0.22)] text-left"
            >
              <p className="text-xs font-bold text-[#0f172a]">Rasio Utang</p>
              <p className="text-3xl font-black text-[#0f172a] mt-1">11%</p>
              <p className="text-[11px] text-[#475569] mt-1">Batas aman &lt; 30%</p>
              <p className="text-[11px] font-bold text-[#1d7bf6]">Health Score 84,5</p>
            </div>
          </div>
        </div>
      </section>

      {/* ACT 2: Tilted "Before -> After" Transformation (Directly inspired by Reference Image 1) */}
      <section
        id="act-transformasi"
        data-sc-act="flow"
        className="py-16 sm:py-24 max-w-6xl mx-auto px-4 sm:px-6"
      >
        <div className="text-center max-w-2xl mx-auto mb-12" data-sc-in>
          <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#0f172a]">
            Dari Pencatatan Tercecer Menuju <span className="text-[#1d7bf6]">Keputusan Berbasis Data</span>
          </h2>
          <p className="text-sm text-[#475569] mt-2">
            Bandingkan kondisi arus kas sebelum dan sesudah seluruh rekening, tagihan, serta anggaran terhubung dalam satu sistem.
          </p>
        </div>

        <div className="grid md:grid-cols-11 gap-6 items-center">
          {/* BEFORE Card */}
          <div className="md:col-span-5 relative" data-sc-in>
            <p className="text-center text-sm font-bold text-[#64748b] mb-3">Sebelum</p>
            <div className="relative -rotate-2 rounded-3xl bg-white border border-slate-200 p-6 shadow-lg space-y-3">
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-rose-50 border border-rose-200 text-xs font-extrabold text-rose-600 shadow-sm">
                <TrendingDown className="w-3.5 h-3.5" /> Pengeluaran Bocor -Rp 1,4 Jt
              </span>
              <h3 className="text-lg font-extrabold text-[#0f172a]">Spreadsheet & Catatan Terpisah</h3>
              <ul className="text-xs text-[#475569] space-y-2">
                <li>• Transfer top up e-wallet terhitung dua kali sebagai pengeluaran</li>
                <li>• Tagihan langganan memotong saldo tanpa pengingat jatuh tempo</li>
                <li>• Tidak tahu berapa sisa dana darurat yang benar-benar aman</li>
              </ul>
              <div className="pt-2 flex justify-end">
                <span className="px-3 py-1 rounded-xl bg-rose-50 border border-rose-200 text-xs font-extrabold text-rose-600">
                  Tagihan Terlewat -14%
                </span>
              </div>
            </div>
          </div>

          {/* Curved Arrow */}
          <div className="md:col-span-1 flex justify-center" aria-hidden="true">
            <svg width="64" height="36" viewBox="0 0 64 36" fill="none" className="text-[#60a5fa] rotate-90 md:rotate-0">
              <path
                d="M4 26C20 8 42 8 58 22M58 22L48 24M58 22L54 12"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          {/* AFTER Card */}
          <div className="md:col-span-5 relative" data-sc-in>
            <p className="text-center text-sm font-bold text-[#1d7bf6] mb-3">Sesudah</p>
            <div className="relative rotate-2 rounded-3xl bg-white border-2 border-blue-200 p-6 shadow-[0_20px_50px_-12px_rgba(29,123,246,0.22)] space-y-3">
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-extrabold text-emerald-600 shadow-sm">
                <TrendingUp className="w-3.5 h-3.5" /> Tabungan Terkumpul +Rp 15 Jt
              </span>
              <h3 className="text-lg font-extrabold text-[#0f172a]">Not Financial Advice</h3>
              <ul className="text-xs text-[#475569] space-y-2">
                <li>• Saldo Bank, E-Wallet, dan Tunai akurat dengan mutasi transfer netral</li>
                <li>• Peringatan anggaran otomatis di 70%, 90%, dan 100%</li>
                <li>• Jadwal berulang ditahan sampai Anda klik Setujui secara manual</li>
              </ul>
              <div className="pt-2 flex justify-end">
                <span className="px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-extrabold text-emerald-600">
                  Health Score 84,5 / 100
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ACT 3: Pinned 30-Day Interactive Rupiah Simulator */}
      <section
        id="act-simulasi"
        ref={pinSectionRef}
        data-sc-act="pin"
        data-sc-span="2.6"
        data-sc-drift="#eef5ff"
      >
        <div data-sc-stage className="sc-stage flex items-center py-6">
          <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white/90 border border-blue-100 px-5 py-3.5 shadow-sm">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0f172a]">
                  Simulasi Interaktif 30 Hari: Tanggal {String(simDay).padStart(2, "0")} Nov
                </h2>
                <p className="text-xs text-[#475569]">
                  Gulir halaman atau geser tanggal untuk menguji reaksi saldo, anggaran, dan persetujuan berulang.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <label htmlFor="sc-day-range" className="text-xs font-bold text-[#475569]">
                  Hari:
                </label>
                <input
                  id="sc-day-range"
                  type="range"
                  min={1}
                  max={30}
                  value={simDay}
                  onChange={(e) => setSimDay(Number(e.target.value))}
                  className="w-32 sm:w-44 accent-[#1d7bf6] cursor-pointer"
                />
                <span className="px-3 py-1 rounded-full bg-blue-50 text-[#1d7bf6] text-xs font-extrabold">
                  {String(simDay).padStart(2, "0")} Nov
                </span>
              </div>
            </div>

            <div className="grid lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7 rounded-3xl bg-white border border-blue-100 p-5 shadow-sm space-y-3">
                <div className="grid grid-cols-3 gap-3 pb-3 border-b border-slate-100 text-xs">
                  <div>
                    <span className="text-[#475569] block">Saldo Aktif</span>
                    <strong className="text-sm sm:text-base text-[#0f172a]">
                      {formatIDR(simComputed.activeBalance)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#475569] block">Pemasukan</span>
                    <strong className="text-sm sm:text-base text-emerald-600">
                      +{formatIDR(simComputed.income)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#475569] block">Pengeluaran</span>
                    <strong className="text-sm sm:text-base text-rose-600">
                      -{formatIDR(simComputed.expense)}
                    </strong>
                  </div>
                </div>

                <div className="divide-y divide-slate-100 max-h-52 overflow-y-auto pr-1">
                  {simComputed.visible.map((item) => (
                    <div
                      key={`${item.day}-${item.title}`}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-[#0f172a] truncate">
                          {String(item.day).padStart(2, "0")} Nov • {item.title}
                        </p>
                        <p className="text-[#475569]">
                          {item.wallet} • {item.category}
                        </p>
                      </div>
                      <span
                        className={`font-extrabold shrink-0 ${
                          item.type === "income"
                            ? "text-emerald-600"
                            : item.type === "expense"
                            ? "text-rose-600"
                            : "text-[#1d7bf6]"
                        }`}
                      >
                        {item.type === "income" ? "+" : item.type === "expense" ? "-" : ""}
                        {formatIDR(item.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 space-y-4">
                <div className="rounded-3xl bg-white border border-blue-100 p-4 shadow-sm space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#0f172a]">Anggaran Makanan & Minuman</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-bold ${
                        simComputed.foodPct >= 100
                          ? "bg-rose-100 text-rose-700"
                          : simComputed.foodPct >= 70
                          ? "bg-amber-100 text-amber-800"
                          : "bg-emerald-100 text-emerald-700"
                      }`}
                    >
                      {simComputed.foodPct}%
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${
                        simComputed.foodPct >= 100
                          ? "bg-rose-500"
                          : simComputed.foodPct >= 70
                          ? "bg-amber-500"
                          : "bg-[#1d7bf6]"
                      }`}
                      style={{ width: `${Math.min(100, simComputed.foodPct)}%` }}
                    />
                  </div>
                  <p className="text-xs text-[#475569]">
                    Terpakai {formatIDR(simComputed.foodSpent)} dari batas {formatIDR(FOOD_BUDGET)}
                  </p>
                </div>

                <div className="rounded-3xl bg-white border border-blue-100 p-4 shadow-sm space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#0f172a]">Transaksi Berulang (15 Nov)</span>
                    <span className="text-[#1d7bf6] font-extrabold">{formatIDR(RECURRING_AMOUNT)}</span>
                  </div>
                  {!simComputed.recurringTriggered ? (
                    <p className="text-xs text-[#475569]">
                      Gulir melewati 15 Nov untuk menguji persetujuan manual langganan Google One.
                    </p>
                  ) : recurringState === "pending" ? (
                    <div className="space-y-2">
                      <p className="text-xs text-amber-700 font-medium">
                        Menunggu Persetujuan: saldo belum terpotong sebelum Anda memilih.
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setRecurringState("approved")}
                          className="nfa-btn-primary text-xs py-1.5 px-3.5"
                        >
                          <Check className="w-3.5 h-3.5" /> Setujui
                        </button>
                        <button
                          type="button"
                          onClick={() => setRecurringState("skipped")}
                          className="nfa-btn-secondary text-xs py-1.5 px-3.5"
                        >
                          <SkipForward className="w-3.5 h-3.5" /> Lewati
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-emerald-700 font-bold">
                        Status: {recurringState === "approved" ? "Disetujui" : "Dilewati"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setRecurringState("pending")}
                        className="underline text-[#1d7bf6]"
                      >
                        Reset
                      </button>
                    </div>
                  )}
                </div>

                <div className="rounded-3xl bg-gradient-to-r from-[#1d7bf6] to-[#155eef] text-white p-4 shadow-md flex items-center justify-between">
                  <div>
                    <p className="text-xs text-blue-100 font-semibold">Financial Health Score Live</p>
                    <p className="text-2xl font-extrabold">
                      {simComputed.healthScore} <span className="text-xs font-normal text-blue-100">/ 100</span>
                    </p>
                  </div>
                  <HeartPulse className="w-7 h-7 text-blue-100" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ACT 4: Horizontal Feature Rail (pan) + Operable Calculator Close */}
      <section data-sc-act="pan" data-sc-span="2.0" className="py-10">
        <div data-sc-stage className="sc-stage flex flex-col justify-center">
          <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 mb-6">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0f172a]">
              Empat Pilar Penjaga Konsistensi Saldo
            </h2>
          </div>
          <div className="pl-4 sm:pl-8">
            <div data-sc-pan="0.5" className="gap-5 pr-12">
              <article className="w-[80vw] sm:w-[360px] shrink-0 rounded-3xl bg-white border border-blue-100 p-6 shadow-sm space-y-2.5">
                <ArrowLeftRight className="w-6 h-6 text-[#1d7bf6]" />
                <h3 className="text-base font-extrabold text-[#0f172a]">Transfer Netral Arus Kas</h3>
                <p className="text-xs leading-relaxed text-[#475569]">
                  Pindah saldo antar bank dan e-wallet memperbarui kedua rekening secara atomik tanpa tercatat sebagai pengeluaran semu.
                </p>
              </article>
              <article className="w-[80vw] sm:w-[360px] shrink-0 rounded-3xl bg-white border border-blue-100 p-6 shadow-sm space-y-2.5">
                <ShieldCheck className="w-6 h-6 text-[#1d7bf6]" />
                <h3 className="text-base font-extrabold text-[#0f172a]">Proteksi Dana Darurat</h3>
                <p className="text-xs leading-relaxed text-[#475569]">
                  Penarikan dana darurat divalidasi otomatis agar tidak pernah melebihi saldo simpanan darurat yang tersedia.
                </p>
              </article>
              <article className="w-[80vw] sm:w-[360px] shrink-0 rounded-3xl bg-white border border-blue-100 p-6 shadow-sm space-y-2.5">
                <HeartPulse className="w-6 h-6 text-[#1d7bf6]" />
                <h3 className="text-base font-extrabold text-[#0f172a]">5 Indikator Transparan</h3>
                <p className="text-xs leading-relaxed text-[#475569]">
                  Menampilkan bobot asli serta menormalisasi perhitungan secara jujur bila ada indikator yang belum cukup data.
                </p>
              </article>
              <article className="w-[80vw] sm:w-[360px] shrink-0 rounded-3xl bg-white border border-blue-100 p-6 shadow-sm space-y-2.5">
                <FileSpreadsheet className="w-6 h-6 text-[#1d7bf6]" />
                <h3 className="text-base font-extrabold text-[#0f172a]">Ekspor PDF & Excel</h3>
                <p className="text-xs leading-relaxed text-[#475569]">
                  Unduh laporan bulanan maupun tahunan lengkap dalam format PDF siap cetak dan Excel tiga lembar kerja.
                </p>
              </article>
            </div>
          </div>
        </div>
      </section>

      <section id="act-mulai" data-sc-act="flow" className="py-16 sm:py-24 max-w-4xl mx-auto px-4 sm:px-6">
        <div
          data-sc-in
          data-sc-reveal="up"
          className="rounded-[28px] bg-white border border-blue-100 p-6 sm:p-9 shadow-[0_24px_60px_-15px_rgba(29,123,246,0.18)] space-y-6"
        >
          <div>
            <h2 className="text-2xl font-extrabold text-[#0f172a]">
              Cek Proyeksi Awal Anda dalam Rupiah
            </h2>
            <p className="text-sm text-[#475569] mt-1">
              Uji estimasi pemasukan dan dana darurat Anda, lalu lanjutkan ke akun penuh.
            </p>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="calc-inc" className="nfa-label">
                Pemasukan Bulanan (IDR)
              </label>
              <input
                id="calc-inc"
                type="number"
                min={0}
                value={calcIncome}
                onChange={(e) => setCalcIncome(e.target.value)}
                className="nfa-input font-bold"
              />
            </div>
            <div>
              <label htmlFor="calc-exp" className="nfa-label">
                Pengeluaran Rutin (IDR)
              </label>
              <input
                id="calc-exp"
                type="number"
                min={0}
                value={calcExpense}
                onChange={(e) => setCalcExpense(e.target.value)}
                className="nfa-input font-bold"
              />
            </div>
            <div>
              <label htmlFor="calc-ef" className="nfa-label">
                Dana Darurat Saat Ini (IDR)
              </label>
              <input
                id="calc-ef"
                type="number"
                min={0}
                value={calcEmergency}
                onChange={(e) => setCalcEmergency(e.target.value)}
                className="nfa-input font-bold"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
            <div>
              <span className="text-xs text-[#475569] block">Rasio Tabungan</span>
              <strong className="text-lg text-emerald-600">{calcPreview.sr}%</strong>
            </div>
            <div>
              <span className="text-xs text-[#475569] block">Target Dana Darurat (6x)</span>
              <strong className="text-lg text-[#0f172a]">{formatIDR(calcPreview.idealEF)}</strong>
            </div>
            <div>
              <span className="text-xs text-[#475569] block">Estimasi Skor Awal</span>
              <strong className="text-lg text-[#1d7bf6]">{calcPreview.estScore} / 100</strong>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-100">
            <p className="text-xs text-[#475569]">
              Informasi bersifat edukatif, bukan nasihat keuangan profesional.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleDemoLogin}
                disabled={demoLoading}
                className="nfa-btn-secondary text-xs"
              >
                Masuk Akun Demo
              </button>
              <Link href="/register" className="nfa-btn-primary text-xs">
                Buat Akun Gratis <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
