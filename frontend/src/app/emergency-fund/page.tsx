"use client";

import React, { useEffect, useState, useCallback } from "react";
import AppShell from "@/components/AppShell";
import Modal from "@/components/Modal";
import { ListRowsShimmer, ShimmerBlock } from "@/components/Shimmer";
import { apiFetch } from "@/lib/api";
import { formatIDR, formatDateID, todayISO } from "@/lib/format";
import { ShieldCheck, ArrowDownLeft, ArrowUpRight, Settings2 } from "lucide-react";

export default function EmergencyFundPage() {
  const [fund, setFund] = useState<any>({});
  const [entries, setEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [configModal, setConfigModal] = useState(false);
  const [entryModal, setEntryModal] = useState<"deposit" | "withdrawal" | null>(null);

  // Config states
  const [targetAmount, setTargetAmount] = useState("");
  const [initialBalance, setInitialBalance] = useState("");
  const [monthlyExpense, setMonthlyExpense] = useState("");
  const [targetMonths, setTargetMonths] = useState("6");
  const [notes, setNotes] = useState("");

  // Entry states
  const [entryAmount, setEntryAmount] = useState("");
  const [entryDate, setEntryDate] = useState(todayISO());
  const [entryNote, setEntryNote] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/api/emergency-fund");
      setFund(res.fund || {});
      setEntries(res.entries || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openConfig = () => {
    setTargetAmount(String(fund.target_amount || 0));
    setInitialBalance(String(fund.initial_balance || 0));
    setMonthlyExpense(String(fund.monthly_expense_estimate || 0));
    setTargetMonths(String(fund.target_months || 6));
    setNotes(fund.notes || "");
    setError("");
    setConfigModal(true);
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await apiFetch("/api/emergency-fund", {
        method: "PUT",
        body: JSON.stringify({
          target_amount: Number(targetAmount),
          initial_balance: Number(initialBalance),
          monthly_expense_estimate: Number(monthlyExpense),
          target_months: Number(targetMonths),
          notes,
        }),
      });
      setConfigModal(false);
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryModal) return;
    setError("");
    try {
      await apiFetch("/api/emergency-fund/entries", {
        method: "POST",
        body: JSON.stringify({
          type: entryModal,
          amount: Number(entryAmount),
          date: entryDate,
          note: entryNote,
        }),
      });
      setEntryModal(null);
      setEntryAmount("");
      setEntryNote("");
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <AppShell
      title="Dana Darurat (Emergency Fund)"
      subtitle="Kelola jaring pengaman finansial Anda secara manual dengan histori penambahan dan penarikan transparan"
      actions={
        <div className="flex items-center gap-2">
          <button onClick={openConfig} className="nfa-btn-secondary text-xs py-2">
            <Settings2 className="w-4 h-4" />
            Atur Target & Saldo Awal
          </button>
        </div>
      }
    >
      {/* Hero Progress */}
      <div className="p-6 rounded-[24px] bg-gradient-to-br from-[#388bff] via-[#1d7bf6] to-[#1e40af] text-white shadow-[0_18px_40px_-10px_rgba(29,123,246,0.40)] space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 rounded-2xl bg-white/20 flex items-center justify-center">
              <ShieldCheck className="w-7 h-7 text-blue-100" />
            </div>
            <div>
              <p className="text-xs font-bold text-blue-100">
                Saldo Dana Darurat Tersedia
              </p>
              {loading ? (
                <ShimmerBlock className="h-9 w-48 mt-2 bg-white/30" />
              ) : (
                <p className="text-3xl font-extrabold mt-0.5">
                  {formatIDR(fund.current_balance)}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setError("");
                setEntryModal("deposit");
              }}
              className="px-4 py-2.5 rounded-full bg-white text-[#1d7bf6] hover:bg-blue-50 font-bold text-xs flex items-center gap-1.5 shadow-sm transition"
            >
              <ArrowDownLeft className="w-4 h-4" />
              Catat Penambahan
            </button>
            <button
              onClick={() => {
                setError("");
                setEntryModal("withdrawal");
              }}
              className="px-4 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white font-semibold text-xs flex items-center gap-1.5 transition"
            >
              <ArrowUpRight className="w-4 h-4" />
              Catat Penarikan
            </button>
          </div>
        </div>

        <div>
          <div className="flex justify-between text-xs text-blue-100 mb-1.5">
            <span>Progress terhadap target ({formatIDR(fund.target_amount)})</span>
            <span className="font-bold text-white">{fund.percentage || 0}%</span>
          </div>
          <div className="h-3 rounded-full bg-white/20 overflow-hidden">
            <div
              className="h-full rounded-full bg-white transition-all"
              style={{ width: `${Math.min(100, fund.percentage || 0)}%` }}
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-4 pt-4 border-t border-white/20 text-xs">
            <div>
              <p className="text-blue-100">Saldo Awal Manual</p>
              <p className="font-bold mt-0.5">{formatIDR(fund.initial_balance)}</p>
            </div>
            <div>
              <p className="text-blue-100">Total Penambahan</p>
              <p className="font-bold mt-0.5">+{formatIDR(fund.total_deposits)}</p>
            </div>
            <div>
              <p className="text-blue-100">Total Penarikan</p>
              <p className="font-bold mt-0.5">-{formatIDR(fund.total_withdrawals)}</p>
            </div>
            <div>
              <p className="text-blue-100">Sisa Kekurangan Target</p>
              <p className="font-bold mt-0.5">{formatIDR(fund.remaining_amount)}</p>
            </div>
          </div>
        </div>
      </div>

      {/* History Table */}
      <div className="nfa-card p-5">
        <h3 className="font-extrabold text-base text-slate-900 dark:text-white mb-4">
          Histori Aktivitas Dana Darurat
        </h3>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {loading ? (
            <ListRowsShimmer rows={4} />
          ) : entries.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              Belum ada catatan penambahan atau penarikan dana darurat.
            </p>
          ) : (
            entries.map((e) => (
              <div key={e.id} className="py-3.5 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {e.note || (e.type === "deposit" ? "Penambahan Dana Darurat" : "Penarikan Dana Darurat")}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatDateID(e.date)} •{" "}
                    {e.type === "deposit" ? "Penambahan Dana" : "Penarikan Dana"}
                  </p>
                </div>
                <span
                  className={`text-sm font-bold ${
                    e.type === "deposit" ? "text-emerald-600" : "text-rose-600"
                  }`}
                >
                  {e.type === "deposit" ? "+" : "-"}
                  {formatIDR(e.amount)}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      <Modal open={configModal} onClose={() => setConfigModal(false)} title="Pengaturan Dana Darurat">
        {error && <div className="p-3 rounded-xl bg-rose-50 text-xs text-rose-600">{error}</div>}
        <form onSubmit={handleSaveConfig} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="nfa-label">Estimasi Pengeluaran/Bln</label>
              <input
                type="number"
                value={monthlyExpense}
                onChange={(e) => {
                  setMonthlyExpense(e.target.value);
                  if (Number(e.target.value) > 0) {
                    setTargetAmount(String(Number(e.target.value) * Number(targetMonths || 6)));
                  }
                }}
                placeholder="Contoh: 5000000"
                className="nfa-input"
              />
            </div>
            <div>
              <label className="nfa-label">Kelipatan Bulan Ideal</label>
              <input
                type="number"
                min="1"
                value={targetMonths}
                onChange={(e) => {
                  setTargetMonths(e.target.value);
                  if (Number(monthlyExpense) > 0) {
                    setTargetAmount(String(Number(monthlyExpense) * Number(e.target.value || 6)));
                  }
                }}
                className="nfa-input"
              />
            </div>
          </div>
          <div>
            <label className="nfa-label">Nominal Target Dana Darurat (IDR) *</label>
            <input
              type="number"
              min="0"
              required
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              className="nfa-input font-semibold"
            />
          </div>
          <div>
            <label className="nfa-label">Saldo Awal Manual (IDR) *</label>
            <input
              type="number"
              min="0"
              required
              value={initialBalance}
              onChange={(e) => setInitialBalance(e.target.value)}
              className="nfa-input"
            />
          </div>
          <div>
            <label className="nfa-label">Catatan</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Disimpan di RDPU / Rekening Terpisah"
              className="nfa-input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConfigModal(false)} className="nfa-btn-secondary">
              Batal
            </button>
            <button type="submit" className="nfa-btn-primary">
              Simpan Pengaturan
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(entryModal)}
        onClose={() => setEntryModal(null)}
        title={
          entryModal === "deposit"
            ? "Catat Penambahan Dana Darurat"
            : "Catat Penarikan Dana Darurat"
        }
      >
        {entryModal === "withdrawal" && (
          <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 p-3 rounded-xl">
            Saldo tersedia saat ini: <strong>{formatIDR(fund.current_balance)}</strong>. Penarikan tidak dapat melebihi saldo tersedia.
          </p>
        )}
        {error && <div className="p-3 rounded-xl bg-rose-50 text-xs text-rose-600">{error}</div>}
        <form onSubmit={handleAddEntry} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="nfa-label">Nominal (IDR) *</label>
              <input
                type="number"
                min="1"
                required
                value={entryAmount}
                onChange={(e) => setEntryAmount(e.target.value)}
                className="nfa-input"
              />
            </div>
            <div>
              <label className="nfa-label">Tanggal *</label>
              <input
                type="date"
                required
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="nfa-input"
              />
            </div>
          </div>
          <div>
            <label className="nfa-label">Keterangan *</label>
            <input
              type="text"
              required
              value={entryNote}
              onChange={(e) => setEntryNote(e.target.value)}
              placeholder={
                entryModal === "deposit"
                  ? "Contoh: Alokasi bonus tahunan"
                  : "Contoh: Biaya berobat darurat"
              }
              className="nfa-input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEntryModal(null)} className="nfa-btn-secondary">
              Batal
            </button>
            <button type="submit" className="nfa-btn-primary">
              Simpan Catatan
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
