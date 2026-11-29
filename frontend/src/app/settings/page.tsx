"use client";

import React, { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import { useApp } from "@/context/AppContext";
import { UserCheck, KeyRound } from "lucide-react";

export default function SettingsPage() {
  const { user, refreshUser } = useApp();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [occupation, setOccupation] = useState("");
  const [profileMsg, setProfileMsg] = useState("");
  const [profileErr, setProfileErr] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passMsg, setPassMsg] = useState("");
  const [passErr, setPassErr] = useState("");

  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setEmail(user.email || "");
      setPhone(user.phone || "");
      setOccupation(user.occupation || "");
    }
  }, [user]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg("");
    setProfileErr("");
    try {
      await apiFetch("/api/auth/profile", {
        method: "PUT",
        body: JSON.stringify({ name, email, phone, occupation }),
      });
      await refreshUser();
      setProfileMsg("Informasi profil berhasil diperbarui.");
    } catch (err: any) {
      setProfileErr(err.message);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMsg("");
    setPassErr("");
    try {
      await apiFetch("/api/auth/password", {
        method: "PUT",
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setPassMsg("Kata sandi berhasil diperbarui.");
    } catch (err: any) {
      setPassErr(err.message);
    }
  };

  return (
    <AppShell
      title="Pengaturan Akun & Keamanan"
      subtitle="Kelola informasi profil pribadi dan perbarui kata sandi akun Anda"
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Profile Form (FR-003) */}
        <div className="nfa-card p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <UserCheck className="w-5 h-5 text-[#1d7bf6]" />
            <h2 className="font-extrabold text-base text-slate-900 dark:text-white">
              Informasi Profil
            </h2>
          </div>

          {profileMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
              {profileMsg}
            </div>
          )}
          {profileErr && (
            <div className="p-3 rounded-xl bg-rose-50 text-xs text-rose-600">{profileErr}</div>
          )}

          <form onSubmit={handleUpdateProfile} className="space-y-4">
            <div>
              <label className="nfa-label">Nama Lengkap *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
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
                className="nfa-input"
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="nfa-label">Nomor Telepon</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="nfa-input"
                />
              </div>
              <div>
                <label className="nfa-label">Pekerjaan / Persona</label>
                <input
                  type="text"
                  value={occupation}
                  onChange={(e) => setOccupation(e.target.value)}
                  className="nfa-input"
                />
              </div>
            </div>
            <div>
              <label className="nfa-label">Mata Uang Utama</label>
              <input type="text" disabled value="Indonesian Rupiah (IDR)" className="nfa-input opacity-60" />
            </div>
            <button type="submit" className="nfa-btn-primary">
              Simpan Perubahan Profil
            </button>
          </form>
        </div>

        {/* Change Password Form (FR-004) */}
        <div className="nfa-card p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <KeyRound className="w-5 h-5 text-[#1d7bf6]" />
            <h2 className="font-extrabold text-base text-slate-900 dark:text-white">
              Ubah Kata Sandi
            </h2>
          </div>

          {passMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
              {passMsg}
            </div>
          )}
          {passErr && (
            <div className="p-3 rounded-xl bg-rose-50 text-xs text-rose-600">{passErr}</div>
          )}

          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label className="nfa-label">Kata Sandi Saat Ini *</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="nfa-input"
              />
            </div>
            <div>
              <label className="nfa-label">Kata Sandi Baru (Min. 6 Karakter) *</label>
              <input
                type="password"
                minLength={6}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="nfa-input"
              />
            </div>
            <button type="submit" className="nfa-btn-primary">
              Perbarui Kata Sandi
            </button>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
