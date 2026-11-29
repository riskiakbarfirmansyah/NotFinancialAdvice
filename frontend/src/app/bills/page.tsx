"use client";

import React, { useEffect, useState, useCallback } from "react";
import AppShell from "@/components/AppShell";
import Modal from "@/components/Modal";
import { CardGridShimmer, ListRowsShimmer, ShimmerBlock } from "@/components/Shimmer";
import { apiFetch } from "@/lib/api";
import { formatIDR, formatDateID, todayISO } from "@/lib/format";
import { useApp } from "@/context/AppContext";
import { Plus, CheckCircle2, Pencil } from "lucide-react";

export default function BillsPage() {
  const { refreshUnread } = useApp();
  const [bills, setBills] = useState<any[]>([]);
  const [unpaidTotal, setUnpaidTotal] = useState(0);
  const [history, setHistory] = useState<any[]>([]);
  const [wallets, setWallets] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal Create / Edit
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState(todayISO());
  const [frequency, setFrequency] = useState("monthly");
  const [status, setStatus] = useState("pending");
  const [notes, setNotes] = useState("");

  // Confirm Payment Modal
  const [payBillItem, setPayBillItem] = useState<any | null>(null);
  const [payWalletId, setPayWalletId] = useState("");
  const [payDate, setPayDate] = useState(todayISO());
  const [payNote, setPayNote] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [bRes, wRes, cRes] = await Promise.all([
        apiFetch("/api/bills"),
        apiFetch("/api/wallets"),
        apiFetch("/api/categories?type=expense"),
      ]);
      setBills(bRes.bills || []);
      setUnpaidTotal(bRes.unpaid_total || 0);
      setHistory(bRes.history || []);
      setWallets(wRes.wallets || []);
      setCategories(cRes.categories || []);
      if ((wRes.wallets || []).length > 0 && !payWalletId) {
        setPayWalletId(String(wRes.wallets[0].id));
      }
      if ((cRes.categories || []).length > 0 && !categoryId) {
        setCategoryId(String(cRes.categories[0].id));
      }
    } finally {
      setLoading(false);
    }
  }, [payWalletId, categoryId]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setAmount("");
    setDueDate(todayISO());
    setFrequency("monthly");
    setStatus("pending");
    setNotes("");
    setModalOpen(true);
  };

  const openEdit = (b: any) => {
    setEditing(b);
    setName(b.name);
    setCategoryId(b.category_id ? String(b.category_id) : "");
    setAmount(String(b.amount));
    setDueDate(b.due_date);
    setFrequency(b.frequency);
    setStatus(b.status);
    setNotes(b.notes || "");
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name,
      category_id: categoryId ? Number(categoryId) : null,
      amount: Number(amount),
      due_date: dueDate,
      frequency,
      status,
      notes,
    };
    if (editing) {
      await apiFetch(`/api/bills/${editing.id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
    } else {
      await apiFetch("/api/bills", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    }
    setModalOpen(false);
    await Promise.all([load(), refreshUnread()]);
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payBillItem) return;
    await apiFetch(`/api/bills/${payBillItem.id}/pay`, {
      method: "POST",
      body: JSON.stringify({
        wallet_id: Number(payWalletId),
        paid_date: payDate,
        note: payNote,
      }),
    });
    setPayBillItem(null);
    setPayNote("");
    await Promise.all([load(), refreshUnread()]);
  };

  const statusBadge = (s: string) => {
    switch (s) {
      case "paid":
        return "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300";
      case "overdue":
        return "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300";
      case "cancelled":
        return "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400";
      default:
        return "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300";
    }
  };

  return (
    <AppShell
      title="Manajemen Tagihan (Bills)"
      subtitle="Pantau tagihan mendatang & jatuh tempo. Transaksi pengeluaran dibuat saat pembayaran dikonfirmasi."
      actions={
        <button onClick={openCreate} className="nfa-btn-primary text-xs py-2">
          <Plus className="w-4 h-4" />
          Tambah Tagihan
        </button>
      }
    >
      <div className="nfa-card p-5 flex items-center justify-between">
        <div>
          <p className="text-xs text-slate-500">Total Tagihan Belum Dibayar (Pending & Overdue)</p>
          {loading ? (
            <ShimmerBlock className="h-8 w-40 mt-2" />
          ) : (
            <p className="text-2xl font-extrabold text-rose-600 mt-1">{formatIDR(unpaidTotal)}</p>
          )}
        </div>
      </div>

      {/* Bills List */}
      {loading ? (
        <CardGridShimmer cards={4} />
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {bills.map((b) => (
          <div key={b.id} className="nfa-card p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">{b.name}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {b.category_name} • Jatuh tempo: <strong>{formatDateID(b.due_date)}</strong>
                </p>
                {b.notes && <p className="text-xs text-slate-400 mt-1">{b.notes}</p>}
              </div>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${statusBadge(b.status)}`}>
                {b.status}
              </span>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
              <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                {formatIDR(b.amount)}
              </p>
              <div className="flex items-center gap-2">
                {(b.status === "pending" || b.status === "overdue") && (
                  <button
                    onClick={() => setPayBillItem(b)}
                    className="nfa-btn-primary text-xs py-2 px-3"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Konfirmasi Bayar
                  </button>
                )}
                <button
                  onClick={() => openEdit(b)}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-[#1d7bf6]"
                >
                  <Pencil className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
      )}

      {/* Payment History */}
      <div className="nfa-card p-5">
        <h3 className="font-extrabold text-sm text-slate-900 dark:text-white mb-3">
          Riwayat Pembayaran Tagihan
        </h3>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {loading ? (
            <ListRowsShimmer rows={3} />
          ) : history.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              Belum ada riwayat pembayaran tagihan.
            </p>
          ) : (
            history.map((h) => (
              <div key={h.id} className="py-3 flex items-center justify-between text-xs">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{h.bill_name}</p>
                  <p className="text-slate-500">
                    Dibayar pada {formatDateID(h.paid_date)} via {h.wallet_name}
                  </p>
                </div>
                <span className="font-bold text-emerald-600">{formatIDR(h.amount)}</span>
              </div>
            ))
          )}
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Ubah Tagihan" : "Buat Tagihan Baru"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="nfa-label">Nama Tagihan *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Listrik PLN / Internet WiFi"
              className="nfa-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="nfa-label">Nominal Tagihan *</label>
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
              <label className="nfa-label">Jatuh Tempo *</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="nfa-input"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="nfa-label">Kategori</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="nfa-input"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="nfa-label">Frekuensi</label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
                className="nfa-input"
              >
                <option value="once">Sekali Bayar</option>
                <option value="monthly">Bulanan</option>
                <option value="yearly">Tahunan</option>
              </select>
            </div>
          </div>
          {editing && (
            <div>
              <label className="nfa-label">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="nfa-input"
              >
                <option value="pending">Pending</option>
                <option value="overdue">Overdue</option>
                <option value="paid">Paid</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          )}
          <div>
            <label className="nfa-label">Catatan / No. Pelanggan</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="nfa-input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="nfa-btn-secondary">
              Batal
            </button>
            <button type="submit" className="nfa-btn-primary">
              Simpan
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(payBillItem)}
        onClose={() => setPayBillItem(null)}
        title="Konfirmasi Pembayaran Tagihan"
      >
        {payBillItem && (
          <>
            <p className="text-xs text-slate-500">
              Tagihan <strong>{payBillItem.name}</strong> sebesar{" "}
              <strong>{formatIDR(payBillItem.amount)}</strong> akan dicatat sebagai transaksi pengeluaran.
            </p>
            <form onSubmit={handleConfirmPayment} className="space-y-4">
              <div>
                <label className="nfa-label">Bayar dari Rekening *</label>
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
              <div>
                <label className="nfa-label">Tanggal Pembayaran *</label>
                <input
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="nfa-input"
                />
              </div>
              <div>
                <label className="nfa-label">Catatan</label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="Opsional"
                  className="nfa-input"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setPayBillItem(null)} className="nfa-btn-secondary">
                  Batal
                </button>
                <button type="submit" className="nfa-btn-primary">
                  Konfirmasi & Catat Pengeluaran
                </button>
              </div>
            </form>
          </>
        )}
      </Modal>
    </AppShell>
  );
}
