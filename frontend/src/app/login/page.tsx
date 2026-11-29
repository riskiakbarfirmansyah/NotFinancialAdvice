"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { useApp, User } from "@/context/AppContext";
import BrandLogo from "@/components/BrandLogo";
import {
  Sparkles,
  Eye,
  EyeOff,
  TrendingUp,
  HeartPulse,
  Check,
  Plus,
  KeyRound,
  ArrowLeft,
  Loader2,
  Wallet,
  Smartphone,
  Banknote,
  Building2,
} from "lucide-react";

const SHOWCASE_SLIDES = [
  {
    title: "Kelola Rupiah lebih terarah",
    description:
      "Pantau saldo bank, e-wallet, dan tunai dalam satu sistem. Peringatan anggaran otomatis di 70%, 90%, dan 100% menjaga arus kas tetap terkendali.",
  },
  {
    title: "Transfer netral tanpa bias kas",
    description:
      "Top up antar rekening memperbarui kedua saldo secara atomik tanpa tercatat ganda sebagai pengeluaran bulanan Anda.",
  },
  {
    title: "Health Score 5 indikator jujur",
    description:
      "Evaluasi rasio tabungan, dana darurat, anggaran, utang, dan konsistensi pencatatan dengan rumus yang transparan.",
  },
];

const QUICK_WALLETS = [
  { id: "bca", label: "BCA", full: "BCA Tahapan", balance: "Rp 12.450.000", color: "bg-[#1d7bf6]", Icon: Building2 },
  { id: "gopay", label: "GoPay", full: "GoPay Utama", balance: "Rp 2.125.000", color: "bg-[#0ea5e9]", Icon: Smartphone },
  { id: "tunai", label: "Tunai", full: "Dompet Tunai", balance: "Rp 1.580.000", color: "bg-[#10b981]", Icon: Banknote },
  { id: "mandiri", label: "Mandiri", full: "Livin Mandiri", balance: "Rp 4.000.000", color: "bg-[#f59e0b]", Icon: Wallet },
];

export default function LoginPage() {
  const router = useRouter();
  const { loginWithToken } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [forgotInfo, setForgotInfo] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);
  const [selectedWallet, setSelectedWallet] = useState("bca");

  useEffect(() => {
    const saved = localStorage.getItem("nfa_remember_email");
    if (saved) setEmail(saved);
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await apiFetch<{ token: string; user: User }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      if (rememberMe) {
        localStorage.setItem("nfa_remember_email", email.trim());
      } else {
        localStorage.removeItem("nfa_remember_email");
      }
      loginWithToken(res.token, res.user);
      router.push("/");
    } catch (err: any) {
      setError(err.message || "Gagal masuk ke akun");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setError("");
    setSubmitting(true);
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
    } catch (err: any) {
      setError(err.message || "Gagal masuk akun demo");
    } finally {
      setSubmitting(false);
    }
  };

  const handleFillDemo = () => {
    setEmail("demo@notfinancialadvice.id");
    setPassword("Demo1234!");
    setError("");
    setForgotInfo(false);
  };

  const activeWallet = QUICK_WALLETS.find((w) => w.id === selectedWallet) || QUICK_WALLETS[0];
  const activeSlide = SHOWCASE_SLIDES[slideIdx];

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-white dark:bg-[#080e1e] text-[#0f172a] dark:text-[#f8fafc]">
      {/* Left Column: Clean Centered Sign-In Surface */}
      <div className="flex flex-col justify-between px-6 sm:px-12 lg:px-16 py-7 sm:py-9 bg-white dark:bg-[#080e1e]">
        {/* Top Brand Header (Matched to Homepage Pill Navbar Identity) */}
        <div>
          <Link href="/welcome" className="inline-flex items-center transition-opacity hover:opacity-90">
            <BrandLogo size="lg" />
          </Link>
        </div>

        {/* Center Sign-In Form */}
        <div className="w-full max-w-[390px] mx-auto my-auto py-8 space-y-6">
          <div className="text-center space-y-1.5">
            <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#0f172a] dark:text-white">
              Masuk ke Akun Anda
            </h1>
            <p className="text-xs sm:text-sm text-[#475569] dark:text-slate-400">
              Catat, kelola, dan rencanakan Rupiah lebih cerdas
            </p>
          </div>

          {/* Quick Demo Actions (2-Button Row matching Reference Composition) */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={submitting}
              className="h-11 rounded-xl border border-[#e2ecf9] dark:border-slate-700/90 bg-white dark:bg-[#10192e] hover:bg-[#f5f9ff] dark:hover:bg-slate-800 px-3 text-xs font-bold text-[#0f172a] dark:text-slate-100 inline-flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4 text-[#1d7bf6] shrink-0" />
              <span className="truncate">Masuk Akun Demo</span>
            </button>
            <button
              type="button"
              onClick={handleFillDemo}
              disabled={submitting}
              className="h-11 rounded-xl border border-[#e2ecf9] dark:border-slate-700/90 bg-white dark:bg-[#10192e] hover:bg-[#f5f9ff] dark:hover:bg-slate-800 px-3 text-xs font-bold text-[#0f172a] dark:text-slate-100 inline-flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              <KeyRound className="w-4 h-4 text-[#475569] dark:text-slate-300 shrink-0" />
              <span className="truncate">Isi Kredensial Demo</span>
            </button>
          </div>

          {/* Divider */}
          <div className="relative flex items-center">
            <div className="flex-grow border-t border-[#e2ecf9] dark:border-slate-800" />
            <span className="flex-shrink mx-3 text-xs font-medium text-[#64748b] dark:text-slate-400">
              Atau dengan email
            </span>
            <div className="flex-grow border-t border-[#e2ecf9] dark:border-slate-800" />
          </div>

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs font-medium text-rose-600 dark:text-rose-300"
            >
              {error}
            </div>
          )}

          {forgotInfo && (
            <div className="p-3.5 rounded-xl bg-[#eff6ff] dark:bg-blue-500/10 border border-[#dbeafe] dark:border-blue-500/30 text-xs text-[#1e3a8a] dark:text-blue-200 space-y-1.5">
              <p className="font-bold">Mode Lokal Tanpa Server Email</p>
              <p className="text-[#475569] dark:text-blue-200/80 leading-relaxed">
                Gunakan tombol <strong>Isi Kredensial Demo</strong> di atas untuk mencoba aplikasi langsung, atau buat akun baru dalam beberapa detik.
              </p>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="sr-only">
                Alamat Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="h-12 w-full rounded-xl border border-[#e2ecf9] dark:border-slate-700 bg-white dark:bg-[#10192e] px-4 text-sm text-[#0f172a] dark:text-white placeholder:text-[#94a3b8] focus:border-[#1d7bf6] focus:outline-none focus:ring-2 focus:ring-[#1d7bf6]/20 transition"
              />
            </div>

            <div className="relative">
              <label htmlFor="login-password" className="sr-only">
                Kata Sandi
              </label>
              <input
                id="login-password"
                type={showPass ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                className="h-12 w-full rounded-xl border border-[#e2ecf9] dark:border-slate-700 bg-white dark:bg-[#10192e] pl-4 pr-11 text-sm text-[#0f172a] dark:text-white placeholder:text-[#94a3b8] focus:border-[#1d7bf6] focus:outline-none focus:ring-2 focus:ring-[#1d7bf6]/20 transition"
              />
              <button
                type="button"
                aria-label="Tampilkan atau sembunyikan kata sandi"
                onClick={() => setShowPass(!showPass)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#64748b] hover:text-[#0f172a] dark:hover:text-white transition"
              >
                {showPass ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <button
                type="button"
                role="checkbox"
                aria-checked={rememberMe}
                onClick={() => setRememberMe(!rememberMe)}
                className="inline-flex items-center gap-2 text-xs font-semibold text-[#0f172a] dark:text-slate-200 select-none"
              >
                <span
                  className={`h-4 w-4 rounded-full flex items-center justify-center transition ${
                    rememberMe
                      ? "bg-[#1d7bf6] text-white"
                      : "border border-slate-300 dark:border-slate-600 bg-transparent"
                  }`}
                >
                  {rememberMe && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                </span>
                Ingat saya
              </button>

              <button
                type="button"
                onClick={() => setForgotInfo((prev) => !prev)}
                className="text-xs font-bold text-[#1d7bf6] hover:text-[#155eef] dark:text-blue-400 transition"
              >
                Lupa Kata Sandi?
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting}
              style={{
                background: "linear-gradient(180deg, #388bff 0%, #1d7bf6 55%, #155eef 100%)",
                boxShadow:
                  "0 10px 24px -6px rgba(29, 123, 246, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.32)",
              }}
              className="w-full h-12 rounded-xl text-sm font-bold text-white inline-flex items-center justify-center gap-2 transition hover:brightness-105 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Memverifikasi sesi
                </>
              ) : (
                "Masuk"
              )}
            </button>
          </form>

          <p className="text-center text-xs sm:text-sm text-[#475569] dark:text-slate-400">
            Belum punya akun?{" "}
            <Link
              href="/register"
              className="font-extrabold text-[#0f172a] dark:text-white hover:text-[#1d7bf6] dark:hover:text-blue-400 transition"
            >
              Daftar
            </Link>
          </p>
        </div>

        {/* Bottom Footer Row */}
        <div className="flex items-center justify-between text-xs font-medium text-[#64748b] dark:text-slate-400 pt-2">
          <Link
            href="/welcome"
            className="inline-flex items-center gap-1.5 hover:text-[#1d7bf6] transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Halaman Utama
          </Link>
          <span>Hak Cipta 2026</span>
        </div>
      </div>

      {/* Right Column: Luminous Sky-Blue Showcase Panel Matched to Homepage Palette */}
      <div className="hidden lg:flex p-3 xl:p-4 bg-white dark:bg-[#080e1e]">
        <div
          className="relative w-full rounded-[20px] overflow-hidden flex flex-col justify-between p-10 xl:p-12 text-white"
          style={{
            background:
              "radial-gradient(circle at 18% 16%, rgba(255, 255, 255, 0.18), transparent 45%), radial-gradient(circle at 84% 78%, rgba(147, 197, 253, 0.22), transparent 52%), linear-gradient(155deg, #388bff 0%, #1d7bf6 50%, #155eef 100%)",
          }}
        >
          {/* Decorative Crisp Geometric Accents (Top-Right Ticks, Soft Square, Bottom-Left Dots) */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute top-7 right-7 w-14 h-24 text-white/20"
            viewBox="0 0 56 96"
            fill="none"
          >
            {[0, 18, 36].map((x) =>
              [0, 18, 36, 54, 72].map((y) => (
                <rect
                  key={`${x}-${y}`}
                  x={x}
                  y={y}
                  width="3"
                  height="10"
                  rx="1.5"
                  fill="currentColor"
                />
              ))
            )}
          </svg>

          <svg
            aria-hidden="true"
            className="pointer-events-none absolute bottom-6 left-6 w-24 h-20 text-white/20"
            viewBox="0 0 96 80"
            fill="none"
          >
            {[0, 18, 36, 54, 72].map((x) =>
              [0, 18, 36, 54].map((y) => (
                <circle key={`${x}-${y}`} cx={x + 4} cy={y + 4} r="2.2" fill="currentColor" />
              ))
            )}
          </svg>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[17%] left-[14%] w-16 h-16 rounded-xl bg-white/10"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[24%] right-[12%] w-28 h-28 rounded-full bg-white/[0.07]"
          />

          {/* Top Spacer */}
          <div aria-hidden="true" className="h-2" />

          {/* Centerpiece Layered Financial Card Cluster */}
          <div className="relative z-10 my-auto py-6 flex items-center justify-center">
            <div className="relative w-full max-w-[356px]">
              {/* Top-Right Floating Total Balance Card */}
              <div className="absolute -right-5 xl:-right-9 -top-4 z-20 rounded-2xl bg-white text-[#0f172a] px-4 py-3 shadow-[0_20px_42px_-10px_rgba(8,20,56,0.34)] min-w-[190px]">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold text-[#64748b]">
                    Total Saldo Likuid
                  </span>
                  <span className="h-1.5 w-1.5 rounded-full bg-[#1d7bf6]" />
                </div>
                <p className="text-base font-extrabold text-[#1d7bf6] mt-0.5 tabular-nums">
                  Rp 20.155.000{" "}
                  <span className="text-[10px] font-bold text-[#64748b]">IDR</span>
                </p>
                <div className="flex items-center gap-2 mt-1 text-[10px]">
                  <span className="font-bold text-[#10b981] inline-flex items-center gap-0.5">
                    <TrendingUp className="w-3 h-3" /> +12,4%
                  </span>
                  <span className="text-[#94a3b8]">Bulan berjalan</span>
                </div>
              </div>

              {/* Main White Interactive Widget Card */}
              <div className="relative z-10 rounded-[22px] bg-white text-[#0f172a] p-5 shadow-[0_28px_60px_-15px_rgba(8,20,56,0.38)] space-y-4">
                <div className="text-center pt-1">
                  <p className="text-sm font-extrabold text-[#0f172a]">Alokasi & Mutasi Kas</p>
                  <p className="text-[11px] text-[#64748b] mt-0.5 leading-relaxed max-w-[230px] mx-auto">
                    Pilih rekening aktif dan catat transaksi harian tanpa selisih saldo
                  </p>
                </div>

                {/* Rekening Aktif Row */}
                <div className="space-y-2.5">
                  <p className="text-[11px] font-bold text-[#0f172a]">Rekening Aktif</p>
                  <div className="grid grid-cols-5 gap-1.5 text-center">
                    <Link
                      href="/register"
                      className="group flex flex-col items-center gap-1"
                    >
                      <span className="h-9 w-9 rounded-full border border-dashed border-slate-300 group-hover:border-[#1d7bf6] text-[#475569] group-hover:text-[#1d7bf6] flex items-center justify-center transition">
                        <Plus className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-[10px] font-semibold text-[#64748b]">Baru</span>
                    </Link>

                    {QUICK_WALLETS.map((w) => {
                      const Icon = w.Icon;
                      const isSelected = w.id === selectedWallet;
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => setSelectedWallet(w.id)}
                          className="flex flex-col items-center gap-1 focus:outline-none"
                        >
                          <span
                            className={`h-9 w-9 rounded-full ${w.color} text-white flex items-center justify-center transition ${
                              isSelected
                                ? "ring-2 ring-[#1d7bf6] ring-offset-2 ring-offset-white scale-105"
                                : "opacity-85 hover:opacity-100"
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </span>
                          <span
                            className={`text-[10px] font-bold truncate max-w-full ${
                              isSelected ? "text-[#1d7bf6]" : "text-[#64748b]"
                            }`}
                          >
                            {w.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Bottom Method & Summary Grid */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-[#0f172a]">Pos & Metode</span>
                    <span className="font-bold text-[#1d7bf6]">3 Rekening</span>
                  </div>

                  <div className="grid grid-cols-12 gap-2.5">
                    <div className="col-span-6 space-y-2">
                      <div className="rounded-xl border border-[#1d7bf6]/40 bg-[#f5f9ff] px-2.5 py-2 flex items-center justify-between">
                        <div className="min-w-0">
                          <p className="text-[10px] font-extrabold text-[#0f172a] truncate">
                            {activeWallet.full}
                          </p>
                          <p className="text-[9px] font-semibold text-[#64748b] tabular-nums">
                            {activeWallet.balance}
                          </p>
                        </div>
                        <span className="h-3.5 w-3.5 rounded-full bg-[#1d7bf6] text-white flex items-center justify-center shrink-0">
                          <Check className="w-2 h-2 stroke-[3]" />
                        </span>
                      </div>

                      <div className="rounded-xl bg-[#f8faff] px-2.5 py-2">
                        <p className="text-[10px] font-bold text-[#0f172a] truncate">
                          Batas Anggaran
                        </p>
                        <p className="text-[9px] font-semibold text-[#10b981]">
                          Aman di bawah 70%
                        </p>
                      </div>
                    </div>

                    <div className="col-span-6 space-y-2">
                      <div
                        className="rounded-xl p-2.5 text-white space-y-3"
                        style={{
                          background: "linear-gradient(135deg, #388bff 0%, #155eef 100%)",
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="w-4 h-3 rounded-[3px] bg-amber-300/90 inline-block" />
                          <span className="text-[9px] font-bold text-blue-100">Simpanan</span>
                        </div>
                        <div>
                          <p className="text-[9px] text-blue-100">Dana Darurat</p>
                          <div className="flex items-baseline justify-between gap-1">
                            <span className="text-[10px] font-extrabold tabular-nums">
                              Rp 18.000.000
                            </span>
                            <span className="text-[8px] font-extrabold text-blue-100">IDR</span>
                          </div>
                        </div>
                      </div>

                      <div className="rounded-xl border border-[#e2ecf9] px-2.5 py-1.5 flex items-center justify-between">
                        <div>
                          <p className="text-[8px] font-semibold text-[#94a3b8]">Nominal Catat</p>
                          <p className="text-[11px] font-extrabold text-[#0f172a] tabular-nums">
                            Rp 1.250.000
                          </p>
                        </div>
                        <svg
                          aria-label="IDR"
                          className="w-4 h-4 rounded-full shrink-0 ring-1 ring-slate-200"
                          viewBox="0 0 16 16"
                        >
                          <path d="M0 0h16v8H0z" fill="#e11d48" />
                          <path d="M0 8h16v8H0z" fill="#ffffff" />
                        </svg>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom-Left Floating Health Score Badge Card */}
              <div className="absolute -left-5 xl:-left-9 bottom-7 z-20 rounded-2xl bg-white text-[#0f172a] px-3.5 py-2.5 shadow-[0_20px_42px_-10px_rgba(8,20,56,0.34)] flex items-center gap-2.5 min-w-[216px]">
                <span className="h-8 w-8 rounded-full bg-[#eff6ff] text-[#1d7bf6] flex items-center justify-center shrink-0">
                  <HeartPulse className="w-4 h-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-extrabold text-[#0f172a]">Health Score</p>
                  <p className="text-[10px] text-[#64748b] truncate">Disiplin anggaran 82%</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[11px] font-extrabold text-[#10b981] tabular-nums">
                    +84,5/100
                  </p>
                  <p className="text-[9px] text-[#94a3b8]">Sehat</p>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Showcase Copy + Interactive Carousel Indicators */}
          <div className="relative z-10 text-center max-w-md mx-auto space-y-2.5">
            <h2 className="text-2xl xl:text-[28px] font-extrabold tracking-tight text-white">
              {activeSlide.title}
            </h2>
            <p className="text-xs leading-relaxed text-[#dbeafe]">
              {activeSlide.description}
            </p>
            <div
              role="tablist"
              aria-label="Sorotan fitur utama"
              className="flex items-center justify-center gap-1.5 pt-2"
            >
              {SHOWCASE_SLIDES.map((slide, i) => (
                <button
                  key={slide.title}
                  type="button"
                  role="tab"
                  aria-selected={i === slideIdx}
                  aria-label={slide.title}
                  onClick={() => setSlideIdx(i)}
                  className={`h-1.5 rounded-full transition-all ${
                    i === slideIdx ? "w-6 bg-white" : "w-1.5 bg-white/40 hover:bg-white/70"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
