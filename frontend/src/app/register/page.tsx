"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { useApp, User } from "@/context/AppContext";
import { Sparkles, ArrowRight } from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();
  const { loginWithToken } = useApp();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [occupation, setOccupation] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const prefill = new URLSearchParams(window.location.search).get("email");
      if (prefill) setEmail(prefill);
    }
  }, []);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await apiFetch<{ token: string; user: User }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, phone, occupation, password }),
      });
      loginWithToken(res.token, res.user);
      router.push("/");
    } catch (err: any) {
      setError(err.message || "Gagal mendaftar");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="nfa-card w-full max-w-lg p-7 sm:p-9 space-y-6">
        <Link href="/welcome" className="flex items-center gap-2.5 w-fit">
          <div className="h-9 w-9 rounded-full bg-gradient-to-b from-[#388bff] to-[#1d7bf6] flex items-center justify-center text-white shadow-sm">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <span className="font-extrabold text-base text-slate-900 dark:text-white block leading-none">
              Not Financial Advice
            </span>
            <span className="text-xs font-semibold text-[#1d7bf6] dark:text-blue-400">
              Registrasi Akun Baru
            </span>
          </div>
        </Link>

        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Mulai kelola keuangan lebih terstruktur
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Kategori default dan Dompet Tunai dalam Rupiah (IDR) akan disiapkan otomatis.
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs font-medium text-rose-600 dark:text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleRegister} className="space-y-4">
          <div>
            <label className="nfa-label">Nama Lengkap *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Andi Wijaya"
              className="nfa-input"
            />
          </div>

          <div>
            <label className="nfa-label">Alamat Email *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="andi@email.com"
              className="nfa-input"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="nfa-label">No. Telepon (Opsional)</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0812..."
                className="nfa-input"
              />
            </div>
            <div>
              <label className="nfa-label">Status / Pekerjaan</label>
              <input
                type="text"
                value={occupation}
                onChange={(e) => setOccupation(e.target.value)}
                placeholder="Mahasiswa / Pekerja"
                className="nfa-input"
              />
            </div>
          </div>

          <div>
            <label className="nfa-label">Kata Sandi * (Min. 6 Karakter)</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="nfa-input"
            />
          </div>

          <button type="submit" disabled={submitting} className="nfa-btn-primary w-full py-3">
            {submitting ? "Menyiapkan Buku Kas..." : "Buat Akun Sekarang"}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <p className="text-center text-sm text-slate-500 dark:text-slate-400">
          Sudah punya akun?{" "}
          <Link href="/login" className="font-bold text-[#1d7bf6] hover:underline">
            Masuk di sini
          </Link>
        </p>
      </div>
    </div>
  );
}
