"use client";

import React, { useEffect, useState, useCallback } from "react";
import AppShell from "@/components/AppShell";
import Modal from "@/components/Modal";
import { CardGridShimmer, ListRowsShimmer, ShimmerBlock } from "@/components/Shimmer";
import { apiFetch } from "@/lib/api";
import { formatIDR, formatDateID } from "@/lib/format";
import {
  Plus,
  Landmark,
  Smartphone,
  Banknote,
  History,
  Power,
  Pencil,
  ArrowDownRight,
  ArrowUpRight,
} from "lucide-react";

export default function WalletsPage() {
  const [wallets, setWallets] = useState<any[]>([]);
  const [totalActive, setTotalActive] = useState(0);
  const [showInactive, setShowInactive] = useState(true);
  const [loading, setLoading] = useState(true);

  // Add / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<any | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<"bank" | "ewallet" | "cash">("bank");
  const [provider, setProvider] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [initialBalance, setInitialBalance] = useState("0");
  const [color, setColor] = useState("#10b981");
  const [error, setError] = useState("");

  // Mutation History Drawer
  const [selectedWallet, setSelectedWallet] = useState<any | null>(null);
  const [mutations, setMutations] = useState<any[]>([]);
  const [loadingMut, setLoadingMut] = useState(false);

  const loadWallets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/wallets?include_inactive=${showInactive}`);
      setWallets(res.wallets || []);
      setTotalActive(res.total_active_balance || 0);
    } finally {
      setLoading(false);
    }
  }, [showInactive]);

  useEffect(() => {
    loadWallets();
  }, [loadWallets]);

  const openCreate = () => {
    setEditingWallet(null);
    setName("");
    setType("bank");
    setProvider("");
    setAccountNumber("");
    setInitialBalance("0");
    setColor("#10b981");
    setError("");
    setModalOpen(true);
  };

  const openEdit = (w: any) => {
    setEditingWallet(w);
    setName(w.name);
    setType(w.type);
    setProvider(w.provider || "");
    setAccountNumber(w.account_number || "");
    setInitialBalance(String(w.initial_balance || 0));
    setColor(w.color || "#10b981");
    setError("");
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      if (editingWallet) {
        await apiFetch(`/api/wallets/${editingWallet.id}`, {
          method: "PUT",
          body: JSON.stringify({
            name,
            type,
            provider,
            account_number: accountNumber,
            color,
          }),
        });
      } else {
        await apiFetch("/api/wallets", {
          method: "POST",
          body: JSON.stringify({
            name,
            type,
            provider,
            account_number: accountNumber,
            initial_balance: Number(initialBalance || 0),
            color,
          }),
        });
      }
      setModalOpen(false);
      loadWallets();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleToggleActive = async (w: any) => {
    try {
      await apiFetch(`/api/wallets/${w.id}/toggle`, { method: "PATCH" });
      loadWallets();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const openMutations = async (w: any) => {
    setSelectedWallet(w);
    setLoadingMut(true);
    try {
      const res = await apiFetch(`/api/wallets/${w.id}/mutations`);
      setSelectedWallet(res.wallet);
      setMutations(res.mutations || []);
    } finally {
      setLoadingMut(false);
    }
  };

  const iconForType = (t: string) => {
    if (t === "bank") return <Landmark className="w-5 h-5" />;
    if (t === "ewallet") return <Smartphone className="w-5 h-5" />;
    return <Banknote className="w-5 h-5" />;
  };

  const labelForType = (t: string) => {
    if (t === "bank") return "Rekening Bank";
    if (t === "ewallet") return "E-Wallet";
    return "Dompet Tunai";
  };

  return (
    <AppShell
      title="Rekening & Dompet"
      subtitle="Kelola rekening bank, dompet digital (e-wallet), uang tunai, dan pantau mutasi saldo"
      actions={
        <button onClick={openCreate} className="nfa-btn-primary text-xs py-2">
          <Plus className="w-4 h-4" />
          Tambah Rekening
        </button>
      }
    >
      {/* Hero Banner */}
      <div className="p-6 rounded-[22px] flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-[#388bff] via-[#1d7bf6] to-[#155eef] text-white shadow-[0_14px_30px_-8px_rgba(29,123,246,0.40)]">
        <div>
          <p className="text-xs font-bold text-blue-100">
            Total Saldo Rekening Aktif
          </p>
          {loading ? (
            <ShimmerBlock className="h-9 w-48 mt-2 bg-white/30" />
          ) : (
            <p className="text-3xl font-extrabold mt-1">{formatIDR(totalActive)}</p>
          )}
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold bg-white/15 px-4 py-2 rounded-full cursor-pointer">
          <input
            type="checkbox"
            checked={showInactive}
            onChange={(e) => setShowInactive(e.target.checked)}
            className="rounded accent-white"
          />
          Tampilkan rekening nonaktif
        </label>
      </div>

      {/* Wallet Cards */}
      {loading ? (
        <CardGridShimmer cards={3} cols="md:grid-cols-2 lg:grid-cols-3" />
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {wallets.map((w) => (
            <div
              key={w.id}
              className={`nfa-card p-5 flex flex-col justify-between gap-4 ${
                !w.is_active ? "opacity-60 grayscale-[30%]" : ""
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div
                      className="h-11 w-11 rounded-2xl flex items-center justify-center text-white shadow-xs"
                      style={{ backgroundColor: w.color || "#10b981" }}
                    >
                      {iconForType(w.type)}
                    </div>
                    <div>
                      <h3 className="font-bold text-base text-slate-900 dark:text-white">
                        {w.name}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {labelForType(w.type)} {w.provider ? `• ${w.provider}` : ""}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${
                      w.is_active
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                        : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                    }`}
                  >
                    {w.is_active ? "Aktif" : "Nonaktif"}
                  </span>
                </div>

                {w.account_number && w.account_number !== "-" && (
                  <p className="mt-3 text-xs font-mono text-slate-400">
                    No: {w.account_number}
                  </p>
                )}

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                    Saldo Saat Ini
                  </p>
                  <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                    {formatIDR(w.balance)}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                <button
                  onClick={() => openMutations(w)}
                  className="nfa-btn-secondary text-xs py-2 flex-1"
                >
                  <History className="w-3.5 h-3.5" />
                  Riwayat Mutasi
                </button>
                <button
                  onClick={() => openEdit(w)}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-emerald-600 transition"
                  title="Ubah Informasi"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleToggleActive(w)}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-amber-600 transition"
                  title={w.is_active ? "Nonaktifkan Rekening" : "Aktifkan Rekening"}
                >
                  <Power className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        }
      </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingWallet ? "Ubah Rekening / Dompet" : "Tambah Rekening / Dompet"}
      >
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-xs text-rose-600">
            {error}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="nfa-label">Jenis Penyimpanan *</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as any)}
              className="nfa-input"
            >
              <option value="bank">Rekening Bank (BCA, Mandiri, BRI, dll)</option>
              <option value="ewallet">E-Wallet (GoPay, OVO, DANA, ShopeePay)</option>
              <option value="cash">Dompet Tunai</option>
            </select>
          </div>
          <div>
            <label className="nfa-label">Nama Rekening / Dompet *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: BCA Gaji Utama"
              className="nfa-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="nfa-label">Bank / Provider</label>
              <input
                type="text"
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                placeholder="Contoh: Bank BCA"
                className="nfa-input"
              />
            </div>
            <div>
              <label className="nfa-label">Nomor Rekening / HP</label>
              <input
                type="text"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="Opsional"
                className="nfa-input"
              />
            </div>
          </div>
          {!editingWallet && (
            <div>
              <label className="nfa-label">Saldo Awal (IDR)</label>
              <input
                type="number"
                value={initialBalance}
                onChange={(e) => setInitialBalance(e.target.value)}
                className="nfa-input"
              />
            </div>
          )}
          <div>
            <label className="nfa-label">Warna Kartu</label>
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="h-10 w-20 rounded-lg cursor-pointer"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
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
        open={Boolean(selectedWallet)}
        onClose={() => setSelectedWallet(null)}
        maxWidth="max-w-2xl"
        title={`Riwayat Mutasi: ${selectedWallet?.name || ""}`}
      >
        {selectedWallet && (
          <>
            <p className="text-xs text-slate-500">
              Saldo Saat Ini:{" "}
              <strong className="text-emerald-600">{formatIDR(selectedWallet.balance)}</strong>
            </p>
            <div className="max-h-[65vh] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {loadingMut ? (
                <ListRowsShimmer rows={4} />
              ) : mutations.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">
                  Belum ada riwayat mutasi pada rekening ini.
                </p>
              ) : (
                mutations.map((m) => (
                  <div key={m.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${
                          m.direction === "credit"
                            ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600"
                            : "bg-rose-50 dark:bg-rose-500/15 text-rose-600"
                        }`}
                      >
                        {m.direction === "credit" ? (
                          <ArrowDownRight className="w-4 h-4" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {m.description || m.category_name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatDateID(m.date)} • {m.category_name}{" "}
                          {m.counterparty ? `(${m.counterparty})` : ""}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-bold shrink-0 ${
                        m.direction === "credit" ? "text-emerald-600" : "text-rose-600"
                      }`}
                    >
                      {m.direction === "credit" ? "+" : "-"}
                      {formatIDR(m.amount)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </Modal>
    </AppShell>
  );
}
