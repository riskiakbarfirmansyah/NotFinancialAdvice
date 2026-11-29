"use client";

import React, { useEffect, useState, useCallback } from "react";
import AppShell from "@/components/AppShell";
import Modal from "@/components/Modal";
import { ShimmerBlock, TableRowsShimmer } from "@/components/Shimmer";
import { apiFetch, apiUpload } from "@/lib/api";
import { formatIDR, formatDateID, todayISO } from "@/lib/format";
import { useApp } from "@/context/AppContext";
import {
  Plus,
  Search,
  Paperclip,
  Pencil,
  Trash2,
  ArrowUpRight,
  ArrowDownRight,
  ArrowLeftRight,
  ExternalLink,
} from "lucide-react";

export default function TransactionsPage() {
  const { refreshUnread } = useApp();
  const [transactions, setTransactions] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [wallets, setWallets] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("");
  const [filterWallet, setFilterWallet] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Modal Form
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [txType, setTxType] = useState<"income" | "expense" | "transfer">("expense");
  const [walletId, setWalletId] = useState<string>("");
  const [toWalletId, setToWalletId] = useState<string>("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [amount, setAmount] = useState<string>("");
  const [date, setDate] = useState<string>(todayISO());
  const [description, setDescription] = useState<string>("");
  const [attachmentUrl, setAttachmentUrl] = useState<string>("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const loadMeta = useCallback(async () => {
    const [wRes, cRes] = await Promise.all([
      apiFetch("/api/wallets?include_inactive=true"),
      apiFetch("/api/categories"),
    ]);
    setWallets(wRes.wallets || []);
    setCategories(cRes.categories || []);
    if ((wRes.wallets || []).length > 0 && !walletId) {
      const firstActive = wRes.wallets.find((w: any) => w.is_active) || wRes.wallets[0];
      setWalletId(String(firstActive.id));
    }
  }, [walletId]);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (search) q.set("search", search);
      if (filterType) q.set("type", filterType);
      if (filterWallet) q.set("wallet_id", filterWallet);
      if (filterCategory) q.set("category_id", filterCategory);
      if (startDate) q.set("start_date", startDate);
      if (endDate) q.set("end_date", endDate);
      const res = await apiFetch(`/api/transactions?${q.toString()}`);
      setTransactions(res.transactions || []);
      setSummary(res.summary || {});
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [search, filterType, filterWallet, filterCategory, startDate, endDate]);

  useEffect(() => {
    loadMeta();
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const q = params.get("search");
      if (q) setSearch(q);
      if (params.get("new") === "1") setModalOpen(true);
    }
  }, [loadMeta]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const openCreateModal = () => {
    setEditingId(null);
    setTxType("expense");
    const activeWallets = wallets.filter((w) => w.is_active);
    if (activeWallets.length > 0) setWalletId(String(activeWallets[0].id));
    setToWalletId(activeWallets.length > 1 ? String(activeWallets[1].id) : "");
    const expCats = categories.filter((c) => c.type === "expense");
    setCategoryId(expCats.length > 0 ? String(expCats[0].id) : "");
    setAmount("");
    setDate(todayISO());
    setDescription("");
    setAttachmentUrl("");
    setError("");
    setModalOpen(true);
  };

  const openEditModal = (t: any) => {
    setEditingId(t.id);
    setTxType(t.type);
    setWalletId(String(t.wallet_id));
    setToWalletId(t.to_wallet_id ? String(t.to_wallet_id) : "");
    setCategoryId(t.category_id ? String(t.category_id) : "");
    setAmount(String(t.amount));
    setDate(t.date);
    setDescription(t.description || "");
    setAttachmentUrl(t.attachment_url || "");
    setError("");
    setModalOpen(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const res = await apiUpload(file);
      setAttachmentUrl(res.url);
    } catch (err: any) {
      setError(err.message || "Gagal mengunggah bukti transaksi");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      setError("Nominal transaksi harus lebih besar dari nol");
      return;
    }

    const payload: any = {
      wallet_id: Number(walletId),
      to_wallet_id: txType === "transfer" && toWalletId ? Number(toWalletId) : null,
      category_id: txType !== "transfer" && categoryId ? Number(categoryId) : null,
      type: txType,
      amount: numAmount,
      date,
      description,
      attachment_url: attachmentUrl,
    };

    try {
      if (editingId) {
        await apiFetch(`/api/transactions/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch("/api/transactions", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      setModalOpen(false);
      await Promise.all([loadTransactions(), loadMeta(), refreshUnread()]);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Hapus transaksi ini? Saldo rekening akan dikembalikan secara otomatis.")) return;
    try {
      await apiFetch(`/api/transactions/${id}`, { method: "DELETE" });
      await Promise.all([loadTransactions(), loadMeta()]);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const filteredCategoriesForForm = categories.filter((c) => c.type === txType);

  return (
    <AppShell
      title="Manajemen Transaksi"
      subtitle="Catat pemasukan, pengeluaran, transfer antar rekening, dan lampirkan bukti transaksi"
      actions={
        <button onClick={openCreateModal} className="nfa-btn-primary text-xs py-2">
          <Plus className="w-4 h-4" />
          Tambah Transaksi
        </button>
      }
    >
      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="nfa-card p-4">
          <p className="text-xs text-slate-500">Total Pemasukan</p>
          {loading ? (
            <ShimmerBlock className="h-7 w-32 mt-1.5" />
          ) : (
            <p className="text-lg font-extrabold text-emerald-600 mt-1">
              {formatIDR(summary.total_income)}
            </p>
          )}
        </div>
        <div className="nfa-card p-4">
          <p className="text-xs text-slate-500">Total Pengeluaran</p>
          {loading ? (
            <ShimmerBlock className="h-7 w-32 mt-1.5" />
          ) : (
            <p className="text-lg font-extrabold text-rose-600 mt-1">
              {formatIDR(summary.total_expense)}
            </p>
          )}
        </div>
        <div className="nfa-card p-4">
          <p className="text-xs text-slate-500">Transfer Antar Rekening</p>
          {loading ? (
            <ShimmerBlock className="h-7 w-32 mt-1.5" />
          ) : (
            <p className="text-lg font-extrabold text-[#1d7bf6] mt-1">
              {formatIDR(summary.total_transfer)}
            </p>
          )}
        </div>
        <div className="nfa-card p-4">
          <p className="text-xs text-slate-500">Selisih Bersih</p>
          {loading ? (
            <ShimmerBlock className="h-7 w-32 mt-1.5" />
          ) : (
            <p
              className={`text-lg font-extrabold mt-1 ${
                (summary.net_cashflow || 0) >= 0 ? "text-emerald-600" : "text-rose-600"
              }`}
            >
              {formatIDR(summary.net_cashflow)}
            </p>
          )}
        </div>
      </div>

      {/* Search & Filters */}
      <div className="nfa-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari deskripsi, kategori, rekening..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="nfa-input pl-9"
          />
        </div>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="nfa-input"
        >
          <option value="">Semua Jenis</option>
          <option value="income">Pemasukan</option>
          <option value="expense">Pengeluaran</option>
          <option value="transfer">Transfer</option>
        </select>
        <select
          value={filterWallet}
          onChange={(e) => setFilterWallet(e.target.value)}
          className="nfa-input"
        >
          <option value="">Semua Rekening</option>
          {wallets.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="nfa-input"
          title="Dari Tanggal"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="nfa-input"
          title="Sampai Tanggal"
        />
      </div>

      {/* Table */}
      <div className="nfa-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3.5">Tanggal</th>
                <th className="px-4 py-3.5">Jenis & Kategori</th>
                <th className="px-4 py-3.5">Deskripsi</th>
                <th className="px-4 py-3.5">Rekening</th>
                <th className="px-4 py-3.5 text-right">Nominal</th>
                <th className="px-4 py-3.5 text-center">Bukti</th>
                <th className="px-4 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <TableRowsShimmer rows={6} cols={7} />
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    Tidak ada transaksi ditemukan. Klik &ldquo;Tambah Transaksi&rdquo; untuk mulai mencatat.
                  </td>
                </tr>
              ) : (
                transactions.map((t) => (
                  <tr
                    key={t.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
                  >
                    <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-600 dark:text-slate-300">
                      {formatDateID(t.date)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`p-1.5 rounded-lg ${
                            t.type === "income"
                              ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600"
                              : t.type === "expense"
                              ? "bg-rose-50 dark:bg-rose-500/15 text-rose-600"
                              : "bg-blue-50 dark:bg-blue-500/15 text-blue-600"
                          }`}
                        >
                          {t.type === "income" ? (
                            <ArrowDownRight className="w-3.5 h-3.5" />
                          ) : t.type === "expense" ? (
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowLeftRight className="w-3.5 h-3.5" />
                          )}
                        </span>
                        <span className="font-semibold text-xs text-slate-900 dark:text-white">
                          {t.category_name}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700 dark:text-slate-300 max-w-xs truncate">
                      {t.description || "-"}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {t.type === "transfer"
                        ? `${t.wallet_name} → ${t.to_wallet_name}`
                        : t.wallet_name}
                    </td>
                    <td
                      className={`px-4 py-3.5 text-right font-bold text-xs whitespace-nowrap ${
                        t.type === "income"
                          ? "text-emerald-600"
                          : t.type === "expense"
                          ? "text-rose-600"
                          : "text-blue-600"
                      }`}
                    >
                      {t.type === "income" ? "+" : t.type === "expense" ? "-" : ""}
                      {formatIDR(t.amount)}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      {t.attachment_url ? (
                        <a
                          href={t.attachment_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-emerald-600 hover:underline"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> Lihat
                        </a>
                      ) : (
                        <span className="text-xs text-slate-300 dark:text-slate-600">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <button
                        onClick={() => openEditModal(t)}
                        className="p-1.5 text-slate-400 hover:text-emerald-600 transition"
                        title="Ubah"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(t.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 transition"
                        title="Hapus"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-lg"
        title={editingId ? "Ubah Transaksi" : "Tambah Transaksi Baru"}
      >
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-xs text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30">
            {error}
          </div>
        )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Type Tabs */}
              <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                {(
                  [
                    { key: "expense", label: "Pengeluaran" },
                    { key: "income", label: "Pemasukan" },
                    { key: "transfer", label: "Transfer" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setTxType(tab.key);
                      if (tab.key !== "transfer") {
                        const match = categories.filter((c) => c.type === tab.key);
                        setCategoryId(match.length > 0 ? String(match[0].id) : "");
                      }
                    }}
                    className={`py-2 rounded-lg text-xs font-bold transition ${
                      txType === tab.key
                        ? "bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="nfa-label">Nominal (IDR) *</label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="Contoh: 150000"
                    className="nfa-input font-semibold"
                  />
                </div>
                <div>
                  <label className="nfa-label">Tanggal Transaksi *</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="nfa-input"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="nfa-label">
                    {txType === "transfer" ? "Rekening Sumber *" : "Rekening *"}
                  </label>
                  <select
                    required
                    value={walletId}
                    onChange={(e) => setWalletId(e.target.value)}
                    className="nfa-input"
                  >
                    <option value="">Pilih Rekening</option>
                    {wallets
                      .filter((w) => w.is_active || String(w.id) === walletId)
                      .map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name} ({formatIDR(w.balance)})
                        </option>
                      ))}
                  </select>
                </div>

                {txType === "transfer" ? (
                  <div>
                    <label className="nfa-label">Rekening Tujuan *</label>
                    <select
                      required
                      value={toWalletId}
                      onChange={(e) => setToWalletId(e.target.value)}
                      className="nfa-input"
                    >
                      <option value="">Pilih Tujuan</option>
                      {wallets
                        .filter((w) => String(w.id) !== walletId)
                        .map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.name} ({formatIDR(w.balance)})
                          </option>
                        ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="nfa-label">Kategori *</label>
                    <select
                      required
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="nfa-input"
                    >
                      <option value="">Pilih Kategori</option>
                      {filteredCategoriesForForm.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="nfa-label">Deskripsi / Catatan</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Contoh: Makan siang bersama klien"
                  className="nfa-input"
                />
              </div>

              {/* Attachment Upload (FR-023) */}
              <div>
                <label className="nfa-label">Bukti Transaksi (Struk / Nota — Opsional)</label>
                <div className="flex items-center gap-3">
                  <label className="nfa-btn-secondary text-xs py-2 cursor-pointer">
                    <Paperclip className="w-4 h-4" />
                    {uploading ? "Mengunggah..." : "Pilih File (JPG/PNG/PDF)"}
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,.pdf"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                  {attachmentUrl && (
                    <div className="flex items-center gap-2 text-xs text-emerald-600 font-medium">
                      <a href={attachmentUrl} target="_blank" rel="noreferrer" className="underline">
                        Lampiran Tersimpan
                      </a>
                      <button
                        type="button"
                        onClick={() => setAttachmentUrl("")}
                        className="text-rose-500"
                      >
                        Hapus
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="nfa-btn-secondary"
                >
                  Batal
                </button>
                <button type="submit" disabled={uploading} className="nfa-btn-primary">
                  {editingId ? "Simpan Perubahan" : "Simpan Transaksi"}
                </button>
              </div>
            </form>
      </Modal>
    </AppShell>
  );
}
