"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { useApp, User } from "@/context/AppContext";
import { Sparkles, ArrowRight, Eye, EyeOff, TrendingUp } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const { loginWithToken } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await apiFetch<{ token: string; user: User }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      loginWithToken(res.token, res.user);
      router.push("/");
    } catch (err: any) {
      setError(err.message || "Gagal masuk");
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

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[#f6f9ff] dark:bg-[#080e1e]">
      {/* Left Luminous Sky-Blue Showcase Panel */}
      <div
        className="hidden lg:flex flex-col justify-between p-12 relative overflow-hidden border-r border-blue-100 dark:border-slate-800"
        style={{
          backgroundImage:
            "radial-gradient(circle at 20% 15%, rgba(147,197,253,0.55), transparent 50%), radial-gradient(circle at 80% 85%, rgba(96,165,250,0.45), transparent 55%)",
        }}
      >
        <Link href="/welcome" className="relative z-10 flex items-center gap-3 w-fit">
          <div className="h-10 w-10 rounded-full bg-gradient-to-b from-[#388bff] to-[#1d7bf6] text-white flex items-center justify-center shadow-md">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <p className="font-extrabold text-base tracking-tight text-slate-900 dark:text-white">
              Not Financial Advice
            </p>
            <p className="text-xs font-semibold text-[#1d7bf6] dark:text-blue-400">
              Personal Finance IDR
            </p>
          </div>
        </Link>

        <div className="relative z-10 space-y-6 max-w-lg">
          <h2 className="text-4xl font-extrabold leading-tight tracking-tight text-slate-900 dark:text-white">
            Kelola arus kas, anggaran, dan <span className="text-[#1d7bf6]">Health Score</span> dalam satu tempat.
          </h2>
          <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed">
            Pantau multi-rekening bank & e-wallet dalam Rupiah (IDR), cegah pengeluaran berlebih dengan peringatan 70%/90%/100%, dan tahan tagihan berulang sebelum Anda setujui.
          </p>

          {/* Tilted Floating Preview Cards matching Reference */}
          <div className="grid grid-cols-2 gap-4 pt-3">
            <div className="-rotate-2 rounded-2xl bg-white dark:bg-[#10192e] border border-blue-100 dark:border-slate-800 p-4 shadow-[0_14px_30px_-8px_rgba(29,123,246,0.16)]">
              <p className="text-xs font-bold text-slate-500">Disiplin Anggaran</p>
              <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">82%</p>
              <p className="text-xs font-bold text-emerald-600 mt-1 inline-flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5" /> +12,4% bulan ini
              </p>
            </div>
            <div className="rotate-2 rounded-2xl bg-white dark:bg-[#10192e] border border-blue-100 dark:border-slate-800 p-4 shadow-[0_14px_30px_-8px_rgba(29,123,246,0.16)]">
              <p className="text-xs font-bold text-slate-500">Health Score</p>
              <p className="text-2xl font-black text-[#1d7bf6] mt-1">84,5 / 100</p>
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-1">
                5 Indikator Transparan
              </p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-500 dark:text-slate-400">
          © 2026 Not Financial Advice • Informasi bersifat edukatif, bukan nasihat keuangan profesional.
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="nfa-card w-full max-w-md p-7 sm:p-9 space-y-6">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              Selamat datang kembali
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Masuk ke akun Anda untuk melanjutkan pencatatan keuangan.
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs font-medium text-rose-600 dark:text-rose-300">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="nfa-label">Alamat Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="nfa-input"
              />
            </div>

            <div>
              <label className="nfa-label">Kata Sandi</label>
              <div className="relative">
                <input
                  type={showPass ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="nfa-input pr-10"
                />
                <button
                  type="button"
                  aria-label="Tampilkan atau sembunyikan kata sandi"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={submitting} className="nfa-btn-primary w-full py-3">
              {submitting ? "Memverifikasi Sesi..." : "Masuk ke Akun"}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
            <span className="flex-shrink mx-3 text-xs text-slate-400">atau coba langsung</span>
            <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
          </div>

          <button
            type="button"
            onClick={handleDemoLogin}
            disabled={submitting}
            className="nfa-btn-secondary w-full py-2.5 text-[#1d7bf6] dark:text-blue-300 border-blue-200 dark:border-blue-800/60"
          >
            <Sparkles className="w-4 h-4 text-[#1d7bf6]" />
            Masuk Instan dengan Akun Demo Lengkap
          </button>

          <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
            <Link href="/welcome" className="hover:text-[#1d7bf6] hover:underline">
              ← Lihat Halaman Depan
            </Link>
            <span>
              Belum punya akun?{" "}
              <Link href="/register" className="font-bold text-[#1d7bf6] hover:underline">
                Daftar
              </Link>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
