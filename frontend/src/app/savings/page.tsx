"use client";

import React, { useEffect, useState, useCallback } from "react";
import AppShell from "@/components/AppShell";
import Modal from "@/components/Modal";
import { CardGridShimmer, ShimmerBlock } from "@/components/Shimmer";
import { apiFetch } from "@/lib/api";
import { formatIDR, formatDateID, todayISO } from "@/lib/format";
import { useApp } from "@/context/AppContext";
import { Plus, Target, History, Pencil, Ban, Coins } from "lucide-react";

export default function SavingsPage() {
  const { refreshUnread } = useApp();
  const [goals, setGoals] = useState<any[]>([]);
  const [totalSaved, setTotalSaved] = useState(0);
  const [totalTarget, setTotalTarget] = useState(0);
  const [wallets, setWallets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Goal Modal
  const [goalModal, setGoalModal] = useState(false);
  const [editingGoal, setEditingGoal] = useState<any | null>(null);
  const [name, setName] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [deadline, setDeadline] = useState("");
  const [color, setColor] = useState("#10b981");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  // Contribution Modal
  const [contribGoal, setContribGoal] = useState<any | null>(null);
  const [contribAmount, setContribAmount] = useState("");
  const [contribDate, setContribDate] = useState(todayISO());
  const [contribWalletId, setContribWalletId] = useState("");
  const [deductWallet, setDeductWallet] = useState(true);
  const [contribNote, setContribNote] = useState("");

  // History Modal
  const [historyGoal, setHistoryGoal] = useState<any | null>(null);
  const [contributions, setContributions] = useState<any[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [gRes, wRes] = await Promise.all([
        apiFetch("/api/savings-goals"),
        apiFetch("/api/wallets"),
      ]);
      setGoals(gRes.goals || []);
      setTotalSaved(gRes.total_saved || 0);
      setTotalTarget(gRes.total_target || 0);
      setWallets(wRes.wallets || []);
      if ((wRes.wallets || []).length > 0 && !contribWalletId) {
        setContribWalletId(String(wRes.wallets[0].id));
      }
    } finally {
      setLoading(false);
    }
  }, [contribWalletId]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditingGoal(null);
    setName("");
    setTargetAmount("");
    setDeadline("");
    setColor("#10b981");
    setNotes("");
    setError("");
    setGoalModal(true);
  };

  const openEdit = (g: any) => {
    setEditingGoal(g);
    setName(g.name);
    setTargetAmount(String(g.target_amount));
    setDeadline(g.deadline || "");
    setColor(g.color || "#10b981");
    setNotes(g.notes || "");
    setError("");
    setGoalModal(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      if (editingGoal) {
        await apiFetch(`/api/savings-goals/${editingGoal.id}`, {
          method: "PUT",
          body: JSON.stringify({
            name,
            target_amount: Number(targetAmount),
            deadline,
            color,
            icon: "piggy-bank",
            status: editingGoal.status,
            notes,
          }),
        });
      } else {
        await apiFetch("/api/savings-goals", {
          method: "POST",
          body: JSON.stringify({
            name,
            target_amount: Number(targetAmount),
            deadline,
            color,
            notes,
          }),
        });
      }
      setGoalModal(false);
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleCancelGoal = async (g: any) => {
    if (!confirm(`Batalkan target tabungan "${g.name}"?`)) return;
    await apiFetch(`/api/savings-goals/${g.id}`, {
      method: "PUT",
      body: JSON.stringify({
        name: g.name,
        target_amount: g.target_amount,
        deadline: g.deadline,
        color: g.color,
        icon: g.icon,
        status: "cancelled",
        notes: g.notes,
      }),
    });
    load();
  };

  const handleAddContrib = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contribGoal) return;
    try {
      await apiFetch(`/api/savings-goals/${contribGoal.id}/contribute`, {
        method: "POST",
        body: JSON.stringify({
          wallet_id: contribWalletId ? Number(contribWalletId) : null,
          deduct_wallet: deductWallet,
          amount: Number(contribAmount),
          date: contribDate,
          note: contribNote,
        }),
      });
      setContribGoal(null);
      setContribAmount("");
      setContribNote("");
      await Promise.all([load(), refreshUnread()]);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const openHistory = async (g: any) => {
    setHistoryGoal(g);
    const res = await apiFetch(`/api/savings-goals/${g.id}/contributions`);
    setContributions(res.contributions || []);
  };

  return (
    <AppShell
      title="Target Tabungan (Savings Goals)"
      subtitle="Rencanakan tujuan finansial Anda, tambahkan kontribusi bertahap, dan pantau sisa nominal"
      actions={
        <button onClick={openCreate} className="nfa-btn-primary text-xs py-2">
          <Plus className="w-4 h-4" />
          Buat Target Baru
        </button>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="nfa-card p-5">
          <p className="text-xs text-slate-500">Total Kontribusi Terkumpul</p>
          {loading ? (
            <ShimmerBlock className="h-8 w-36 mt-2" />
          ) : (
            <p className="text-2xl font-extrabold text-emerald-600 mt-1">
              {formatIDR(totalSaved)}
            </p>
          )}
        </div>
        <div className="nfa-card p-5">
          <p className="text-xs text-slate-500">Total Nominal Target Aktif</p>
          {loading ? (
            <ShimmerBlock className="h-8 w-36 mt-2" />
          ) : (
            <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
              {formatIDR(totalTarget)}
            </p>
          )}
        </div>
        <div className="nfa-card p-5">
          <p className="text-xs text-slate-500">Sisa yang Perlu Dikumpulkan</p>
          {loading ? (
            <ShimmerBlock className="h-8 w-36 mt-2" />
          ) : (
            <p className="text-2xl font-extrabold text-[#1d7bf6] mt-1">
              {formatIDR(Math.max(0, totalTarget - totalSaved))}
            </p>
          )}
        </div>
      </div>

      {loading ? (
        <CardGridShimmer cards={4} />
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {goals.map((g) => (
          <div
            key={g.id}
            className={`nfa-card p-6 space-y-4 ${g.status === "cancelled" ? "opacity-55" : ""}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className="h-11 w-11 rounded-2xl flex items-center justify-center text-white"
                  style={{ backgroundColor: g.color || "#10b981" }}
                >
                  <Target className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">{g.name}</h3>
                  <p className="text-xs text-slate-500">
                    Deadline: {g.deadline ? formatDateID(g.deadline) : "Fleksibel"}
                  </p>
                </div>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  g.status === "completed"
                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                    : g.status === "cancelled"
                    ? "bg-slate-200 text-slate-600"
                    : "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300"
                }`}
              >
                {g.status === "completed"
                  ? "Tercapai"
                  : g.status === "cancelled"
                  ? "Dibatalkan"
                  : "Aktif"}
              </span>
            </div>

            {g.notes && <p className="text-xs text-slate-500">{g.notes}</p>}

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {formatIDR(g.current_amount)} / {formatIDR(g.target_amount)}
                </span>
                <span className="font-extrabold text-emerald-600">{g.percentage}%</span>
              </div>
              <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, g.percentage)}%`,
                    backgroundColor: g.color || "#10b981",
                  }}
                />
              </div>
              <p className="text-xs text-slate-500 mt-2">
                Sisa nominal perlu dikumpulkan:{" "}
                <strong className="text-slate-900 dark:text-white">
                  {formatIDR(g.remaining_amount)}
                </strong>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              {g.status === "active" && (
                <button
                  onClick={() => setContribGoal(g)}
                  className="nfa-btn-primary text-xs py-2 flex-1"
                >
                  <Coins className="w-4 h-4" />
                  Tambah Kontribusi
                </button>
              )}
              <button
                onClick={() => openHistory(g)}
                className="nfa-btn-secondary text-xs py-2"
              >
                <History className="w-3.5 h-3.5" />
                Riwayat
              </button>
              <button
                onClick={() => openEdit(g)}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-emerald-600"
                title="Ubah Target"
              >
                <Pencil className="w-4 h-4" />
              </button>
              {g.status === "active" && (
                <button
                  onClick={() => handleCancelGoal(g)}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600"
                  title="Batalkan Target"
                >
                  <Ban className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
      )}

      <Modal
        open={goalModal}
        onClose={() => setGoalModal(false)}
        title={editingGoal ? "Ubah Target Tabungan" : "Buat Target Tabungan"}
      >
        {error && <div className="p-3 rounded-xl bg-rose-50 text-xs text-rose-600">{error}</div>}
        <form onSubmit={handleSaveGoal} className="space-y-4">
          <div>
            <label className="nfa-label">Nama Target *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Dana Menikah / Laptop Baru"
              className="nfa-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="nfa-label">Nominal Target (IDR) *</label>
              <input
                type="number"
                min="1"
                required
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                className="nfa-input"
              />
            </div>
            <div>
              <label className="nfa-label">Deadline Target</label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="nfa-input"
              />
            </div>
          </div>
          <div>
            <label className="nfa-label">Catatan</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Opsional"
              className="nfa-input"
            />
          </div>
          <div>
            <label className="nfa-label">Warna</label>
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="h-10 w-20 rounded-lg cursor-pointer"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setGoalModal(false)} className="nfa-btn-secondary">
              Batal
            </button>
            <button type="submit" className="nfa-btn-primary">
              Simpan Target
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(contribGoal)}
        onClose={() => setContribGoal(null)}
        title={`Tambah Kontribusi: ${contribGoal?.name || ""}`}
      >
        <form onSubmit={handleAddContrib} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="nfa-label">Nominal Kontribusi *</label>
              <input
                type="number"
                min="1"
                required
                value={contribAmount}
                onChange={(e) => setContribAmount(e.target.value)}
                className="nfa-input"
              />
            </div>
            <div>
              <label className="nfa-label">Tanggal *</label>
              <input
                type="date"
                required
                value={contribDate}
                onChange={(e) => setContribDate(e.target.value)}
                className="nfa-input"
              />
            </div>
          </div>
          <div>
            <label className="nfa-label">Sumber Rekening</label>
            <select
              value={contribWalletId}
              onChange={(e) => setContribWalletId(e.target.value)}
              className="nfa-input"
            >
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({formatIDR(w.balance)})
                </option>
              ))}
            </select>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={deductWallet}
              onChange={(e) => setDeductWallet(e.target.checked)}
              className="accent-emerald-600"
            />
            Potong otomatis dari saldo rekening yang dipilih
          </label>
          <div>
            <label className="nfa-label">Catatan Setoran</label>
            <input
              type="text"
              value={contribNote}
              onChange={(e) => setContribNote(e.target.value)}
              placeholder="Contoh: Sisihan gaji bulan ini"
              className="nfa-input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setContribGoal(null)} className="nfa-btn-secondary">
              Batal
            </button>
            <button type="submit" className="nfa-btn-primary">
              Simpan Kontribusi
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(historyGoal)}
        onClose={() => setHistoryGoal(null)}
        maxWidth="max-w-lg"
        title={`Riwayat Kontribusi: ${historyGoal?.name || ""}`}
      >
        <div className="max-h-[65vh] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {contributions.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">Belum ada kontribusi.</p>
          ) : (
            contributions.map((c) => (
              <div key={c.id} className="py-3 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {c.note || "Setoran Tabungan"}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatDateID(c.date)} • {c.wallet_name}
                  </p>
                </div>
                <span className="text-xs font-bold text-emerald-600">+{formatIDR(c.amount)}</span>
              </div>
            ))
          )}
        </div>
      </Modal>
    </AppShell>
  );
}
