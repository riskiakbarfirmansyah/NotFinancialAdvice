"use client";

import React, { useEffect, useState, useCallback } from "react";
import AppShell from "@/components/AppShell";
import Modal from "@/components/Modal";
import { CardGridShimmer, ShimmerBlock } from "@/components/Shimmer";
import { apiFetch } from "@/lib/api";
import { formatIDR, formatDateID, todayISO } from "@/lib/format";
import { Plus, HandCoins, History, Trash2 } from "lucide-react";

export default function DebtsPage() {
  const [debts, setDebts] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [wallets, setWallets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"" | "debt" | "receivable">("");

  // Create Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [type, setType] = useState<"debt" | "receivable">("debt");
  const [personName, setPersonName] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [description, setDescription] = useState("");

  // Payment Modal
  const [payDebtItem, setPayDebtItem] = useState<any | null>(null);
  const [payWalletId, setPayWalletId] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payDate, setPayDate] = useState(todayISO());
  const [payNote, setPayNote] = useState("");
  const [error, setError] = useState("");

  // History Modal
  const [historyItem, setHistoryItem] = useState<any | null>(null);
  const [payments, setPayments] = useState<any[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [dRes, wRes] = await Promise.all([
        apiFetch(`/api/debts${tab ? `?type=${tab}` : ""}`),
        apiFetch("/api/wallets"),
      ]);
      setDebts(dRes.debts || []);
      setSummary(dRes.summary || {});
      setWallets(wRes.wallets || []);
      if ((wRes.wallets || []).length > 0 && !payWalletId) {
        setPayWalletId(String(wRes.wallets[0].id));
      }
    } finally {
      setLoading(false);
    }
  }, [tab, payWalletId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/api/debts", {
      method: "POST",
      body: JSON.stringify({
        type,
        person_name: personName,
        amount: Number(amount),
        due_date: dueDate,
        description,
      }),
    });
    setCreateOpen(false);
    setPersonName("");
    setAmount("");
    setDueDate("");
    setDescription("");
    load();
  };

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payDebtItem) return;
    setError("");
    try {
      await apiFetch(`/api/debts/${payDebtItem.id}/pay`, {
        method: "POST",
        body: JSON.stringify({
          wallet_id: Number(payWalletId),
          amount: Number(payAmount),
          payment_date: payDate,
          note: payNote,
        }),
      });
      setPayDebtItem(null);
      setPayAmount("");
      setPayNote("");
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const openHistory = async (d: any) => {
    setHistoryItem(d);
    const res = await apiFetch(`/api/debts/${d.id}/payments`);
    setPayments(res.payments || []);
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Hapus catatan utang/piutang ini?")) return;
    await apiFetch(`/api/debts/${id}`, { method: "DELETE" });
    load();
  };

  return (
    <AppShell
      title="Manajemen Utang & Piutang"
      subtitle="Pantau kewajiban utang dan tagihan piutang beserta pembayaran bertahap yang terintegrasi dengan saldo rekening"
      actions={
        <button onClick={() => setCreateOpen(true)} className="nfa-btn-primary text-xs py-2">
          <Plus className="w-4 h-4" />
          Catat Utang / Piutang
        </button>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="nfa-card p-5 border-rose-200/80 dark:border-rose-500/25 bg-rose-50/30 dark:bg-rose-500/5">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">Total Sisa Utang Saya (Kewajiban)</p>
          {loading ? (
            <ShimmerBlock className="h-8 w-40 mt-2" />
          ) : (
            <p className="text-2xl font-extrabold text-rose-600 dark:text-rose-400 mt-1">
              {formatIDR(summary.total_debt_remaining)}
            </p>
          )}
        </div>
        <div className="nfa-card p-5 border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/30 dark:bg-emerald-500/5">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">Total Sisa Piutang (Akan Diterima)</p>
          {loading ? (
            <ShimmerBlock className="h-8 w-40 mt-2" />
          ) : (
            <p className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
              {formatIDR(summary.total_receivable_remaining)}
            </p>
          )}
        </div>
      </div>

      <div className="flex gap-2">
        {[
          { k: "", l: "Semua" },
          { k: "debt", l: "Utang Saya" },
          { k: "receivable", l: "Piutang" },
        ].map((item) => (
          <button
            key={item.k}
            onClick={() => setTab(item.k as any)}
            className={`px-4 py-2 rounded-full text-xs font-bold transition ${
              tab === item.k
                ? "bg-[#1d7bf6] text-white shadow-sm"
                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
            }`}
          >
            {item.l}
          </button>
        ))}
      </div>

      {loading ? (
        <CardGridShimmer cards={4} />
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {debts.length === 0 ? (
          <div className="nfa-card p-10 text-center md:col-span-2 text-xs text-slate-400">
            Belum ada catatan utang maupun piutang.
          </div>
        ) : (
          debts.map((d) => {
            const pct = d.amount > 0 ? Math.min(100, Math.round((d.paid_amount / d.amount) * 100)) : 0;
            return (
              <div key={d.id} className="nfa-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase mb-1.5 ${
                        d.type === "debt"
                          ? "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                          : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                      }`}
                    >
                      {d.type === "debt" ? "Utang" : "Piutang"}
                    </span>
                    <h3 className="font-bold text-base text-slate-900 dark:text-white">
                      {d.person_name}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {d.description || "Tanpa deskripsi"} • Jatuh tempo:{" "}
                      {d.due_date ? formatDateID(d.due_date) : "-"}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                      d.status === "paid"
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                        : d.status === "partial"
                        ? "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {d.status === "paid"
                      ? "Lunas"
                      : d.status === "partial"
                      ? "Dibayar Sebagian"
                      : "Belum Dibayar"}
                  </span>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-500">
                      Terbayar: {formatIDR(d.paid_amount)} dari {formatIDR(d.amount)}
                    </span>
                    <span className="font-bold">{pct}%</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-500 mt-2">
                    Sisa Pembayaran:{" "}
                    <strong className="text-slate-900 dark:text-white">
                      {formatIDR(d.remaining_amount)}
                    </strong>
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {d.status !== "paid" && (
                    <button
                      onClick={() => {
                        setError("");
                        setPayAmount(String(d.remaining_amount));
                        setPayDebtItem(d);
                      }}
                      className="nfa-btn-primary text-xs py-2 flex-1"
                    >
                      <HandCoins className="w-4 h-4" />
                      {d.type === "debt" ? "Bayar Cicilan / Lunas" : "Terima Pembayaran"}
                    </button>
                  )}
                  <button
                    onClick={() => openHistory(d)}
                    className="nfa-btn-secondary text-xs py-2"
                  >
                    <History className="w-3.5 h-3.5" />
                    Riwayat
                  </button>
                  <button
                    onClick={() => handleDelete(d.id)}
                    className="p-2 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Catat Utang / Piutang Baru">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="nfa-label">Jenis Catatan *</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as any)}
              className="nfa-input"
            >
              <option value="debt">Utang (Saya meminjam uang / cicilan)</option>
              <option value="receivable">Piutang (Orang lain meminjam uang saya)</option>
            </select>
          </div>
          <div>
            <label className="nfa-label">Pihak Terkait *</label>
            <input
              type="text"
              required
              value={personName}
              onChange={(e) => setPersonName(e.target.value)}
              placeholder="Nama orang / lembaga"
              className="nfa-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="nfa-label">Nominal Awal (IDR) *</label>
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
              <label className="nfa-label">Jatuh Tempo</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="nfa-input"
              />
            </div>
          </div>
          <div>
            <label className="nfa-label">Keterangan</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Opsional"
              className="nfa-input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="nfa-btn-secondary">
              Batal
            </button>
            <button type="submit" className="nfa-btn-primary">
              Simpan
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(payDebtItem)}
        onClose={() => setPayDebtItem(null)}
        title={payDebtItem?.type === "debt" ? "Catat Pembayaran Utang" : "Catat Penerimaan Piutang"}
      >
        {payDebtItem && (
          <>
            <p className="text-xs text-slate-500">
              Pihak: <strong>{payDebtItem.person_name}</strong> • Sisa:{" "}
              <strong>{formatIDR(payDebtItem.remaining_amount)}</strong>
            </p>
            {error && <div className="p-3 rounded-xl bg-rose-50 text-xs text-rose-600">{error}</div>}
            <form onSubmit={handlePay} className="space-y-4">
              <div>
                <label className="nfa-label">
                  {payDebtItem.type === "debt"
                    ? "Rekening Pembayar (Saldo Berkurang) *"
                    : "Rekening Penerima (Saldo Bertambah) *"}
                </label>
                <select
                  required
                  value={payWalletId}
                  onChange={(e) => setPayWalletId(e.target.value)}
                  className="nfa-input"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({formatIDR(w.balance)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="nfa-label">Nominal Pembayaran *</label>
                  <input
                    type="number"
                    min="1"
                    max={payDebtItem.remaining_amount}
                    step="any"
                    required
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="nfa-input"
                  />
                </div>
                <div>
                  <label className="nfa-label">Tanggal *</label>
                  <input
                    type="date"
                    required
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="nfa-input"
                  />
                </div>
              </div>
              <div>
                <label className="nfa-label">Catatan</label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="Contoh: Pembayaran tahap ke-2"
                  className="nfa-input"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setPayDebtItem(null)} className="nfa-btn-secondary">
                  Batal
                </button>
                <button type="submit" className="nfa-btn-primary">
                  Konfirmasi Pembayaran
                </button>
              </div>
            </form>
          </>
        )}
      </Modal>

      <Modal
        open={Boolean(historyItem)}
        onClose={() => setHistoryItem(null)}
        title={`Riwayat Pembayaran: ${historyItem?.person_name || ""}`}
      >
        <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
          {payments.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">Belum ada pembayaran.</p>
          ) : (
            payments.map((p) => (
              <div key={p.id} className="py-3 flex justify-between items-center">
                <div>
                  <p className="text-xs font-semibold">{p.note || "Pembayaran"}</p>
                  <p className="text-xs text-slate-500">
                    {formatDateID(p.payment_date)} • {p.wallet_name}
                  </p>
                </div>
                <span className="text-xs font-bold text-emerald-600">{formatIDR(p.amount)}</span>
              </div>
            ))
          )}
        </div>
      </Modal>
    </AppShell>
  );
}
