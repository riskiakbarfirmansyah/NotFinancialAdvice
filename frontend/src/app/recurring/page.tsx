"use client";

import React, { useEffect, useState, useCallback } from "react";
import AppShell from "@/components/AppShell";
import Modal from "@/components/Modal";
import { ListRowsShimmer } from "@/components/Shimmer";
import { apiFetch } from "@/lib/api";
import { formatIDR, formatDateID, todayISO } from "@/lib/format";
import { useApp } from "@/context/AppContext";
import { Plus, Check, SkipForward, XCircle, Power, Clock } from "lucide-react";

export default function RecurringPage() {
  const { refreshUnread } = useApp();
  const [rules, setRules] = useState<any[]>([]);
  const [schedules, setSchedules] = useState<any[]>([]);
  const [wallets, setWallets] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  // Rule Form
  const [title, setTitle] = useState("");
  const [type, setType] = useState<"expense" | "income">("expense");
  const [walletId, setWalletId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [frequency, setFrequency] = useState("monthly");
  const [startDate, setStartDate] = useState(todayISO());
  const [description, setDescription] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [rRes, wRes, cRes] = await Promise.all([
        apiFetch("/api/recurring"),
        apiFetch("/api/wallets"),
        apiFetch("/api/categories"),
      ]);
      setRules(rRes.rules || []);
      setSchedules(rRes.schedules || []);
      setWallets(wRes.wallets || []);
      setCategories(cRes.categories || []);
      if ((wRes.wallets || []).length > 0 && !walletId) {
        setWalletId(String(wRes.wallets[0].id));
      }
      const expCats = (cRes.categories || []).filter((c: any) => c.type === "expense");
      if (expCats.length > 0 && !categoryId) {
        setCategoryId(String(expCats[0].id));
      }
    } finally {
      setLoading(false);
    }
  }, [walletId, categoryId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/api/recurring/rules", {
      method: "POST",
      body: JSON.stringify({
        title,
        type,
        wallet_id: Number(walletId),
        category_id: categoryId ? Number(categoryId) : null,
        amount: Number(amount),
        frequency,
        start_date: startDate,
        description,
      }),
    });
    setModalOpen(false);
    setTitle("");
    setAmount("");
    setDescription("");
    await Promise.all([load(), refreshUnread()]);
  };

  const handleDecide = async (schedId: number, action: "approve" | "skip" | "reject") => {
    await apiFetch(`/api/recurring/schedules/${schedId}/decide`, {
      method: "POST",
      body: JSON.stringify({ action }),
    });
    await Promise.all([load(), refreshUnread()]);
  };

  const handleToggleRule = async (ruleId: number) => {
    await apiFetch(`/api/recurring/rules/${ruleId}/toggle`, { method: "PATCH" });
    load();
  };

  const pendingSchedules = schedules.filter((s) => s.status === "pending_approval");
  const pastSchedules = schedules.filter((s) => s.status !== "pending_approval");
  const filteredCats = categories.filter((c) => c.type === type);

  return (
    <AppShell
      title="Transaksi Berulang (Recurring)"
      subtitle="Sistem membuat jadwal otomatis, namun transaksi aktual dan perubahan saldo HANYA terjadi setelah Anda menyetujuinya."
      actions={
        <button onClick={() => setModalOpen(true)} className="nfa-btn-primary text-xs py-2">
          <Plus className="w-4 h-4" />
          Buat Aturan Berulang
        </button>
      }
    >
      {/* Pending Approval Section (FR-076, FR-077, FR-078) */}
      <div className="nfa-card p-5 border-2 border-blue-200 dark:border-blue-500/30">
        <div className="flex items-center gap-2.5 mb-4">
          <Clock className="w-5 h-5 text-amber-500" />
          <h2 className="font-extrabold text-base text-slate-900 dark:text-white">
            Jadwal Menunggu Persetujuan ({pendingSchedules.length})
          </h2>
        </div>

        {loading ? (
          <ListRowsShimmer rows={2} />
        ) : pendingSchedules.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">
            Tidak ada jadwal transaksi berulang yang menunggu persetujuan saat ini.
          </p>
        ) : (
          <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
            {pendingSchedules.map((s) => (
              <div
                key={s.id}
                className="py-4 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase mb-1 ${
                      s.type === "income"
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-rose-100 text-rose-700"
                    }`}
                  >
                    {s.type === "income" ? "Pemasukan" : "Pengeluaran"}
                  </span>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                    {s.rule_title}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Jadwal: <strong>{formatDateID(s.scheduled_date)}</strong> • {s.wallet_name} •{" "}
                    {s.category_name}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-extrabold text-slate-900 dark:text-white mr-2">
                    {formatIDR(s.amount)}
                  </span>
                  <button
                    onClick={() => handleDecide(s.id, "approve")}
                    className="nfa-btn-primary text-xs py-2 px-3.5"
                  >
                    <Check className="w-3.5 h-3.5" /> Setujui
                  </button>
                  <button
                    onClick={() => handleDecide(s.id, "skip")}
                    className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1"
                  >
                    <SkipForward className="w-3.5 h-3.5" /> Lewati
                  </button>
                  <button
                    onClick={() => handleDecide(s.id, "reject")}
                    className="px-3 py-2 rounded-xl bg-rose-100 dark:bg-rose-500/20 hover:bg-rose-200 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-1"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Tolak
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Rules Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="nfa-card p-5 space-y-4">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">
            Daftar Aturan Transaksi Berulang
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {rules.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">Belum ada aturan berulang.</p>
            ) : (
              rules.map((r) => (
                <div
                  key={r.id}
                  className={`py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 ${
                    !r.is_active ? "opacity-55" : ""
                  }`}
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{r.title}</p>
                    <p className="text-xs text-slate-500">
                      {formatIDR(r.amount)} • {r.frequency} • Jadwal berikutnya:{" "}
                      {formatDateID(r.next_run_date)}
                    </p>
                  </div>
                  <button
                    onClick={() => handleToggleRule(r.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                      r.is_active
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                        : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    {r.is_active ? "Aktif" : "Nonaktif"}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* History of Decisions */}
        <div className="nfa-card p-5 space-y-4">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">
            Riwayat Keputusan Jadwal
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {pastSchedules.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">Belum ada jadwal yang diproses.</p>
            ) : (
              pastSchedules.map((s) => (
                <div key={s.id} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{s.rule_title}</p>
                    <p className="text-slate-500">
                      {formatDateID(s.scheduled_date)} • {formatIDR(s.amount)}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                      s.status === "approved"
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                        : s.status === "skipped"
                        ? "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        : "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                    }`}
                  >
                    {s.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Buat Aturan Transaksi Berulang">
        <form onSubmit={handleCreateRule} className="space-y-4">
          <div>
            <label className="nfa-label">Nama Aturan *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Gaji Bulanan / Langganan Spotify"
              className="nfa-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="nfa-label">Jenis Transaksi *</label>
              <select
                value={type}
                onChange={(e) => {
                  const t = e.target.value as "income" | "expense";
                  setType(t);
                  const m = categories.filter((c) => c.type === t);
                  setCategoryId(m.length > 0 ? String(m[0].id) : "");
                }}
                className="nfa-input"
              >
                <option value="expense">Pengeluaran</option>
                <option value="income">Pemasukan</option>
              </select>
            </div>
            <div>
              <label className="nfa-label">Frekuensi *</label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
                className="nfa-input"
              >
                <option value="daily">Harian</option>
                <option value="weekly">Mingguan</option>
                <option value="monthly">Bulanan</option>
                <option value="yearly">Tahunan</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="nfa-label">Nominal (IDR) *</label>
              <input
                type="number"
                min="1"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="nfa-input"
              />
            </div>
            <div>
              <label className="nfa-label">Mulai Tanggal *</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="nfa-input"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="nfa-label">Rekening *</label>
              <select
                value={walletId}
                onChange={(e) => setWalletId(e.target.value)}
                className="nfa-input"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="nfa-label">Kategori *</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="nfa-input"
              >
                {filteredCats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="nfa-label">Keterangan</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="nfa-input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="nfa-btn-secondary">
              Batal
            </button>
            <button type="submit" className="nfa-btn-primary">
              Simpan Aturan
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
