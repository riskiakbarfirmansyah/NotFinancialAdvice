"use client";

import React, { useEffect, useState, useCallback } from "react";
import AppShell from "@/components/AppShell";
import Modal from "@/components/Modal";
import { CardGridShimmer, ShimmerBlock } from "@/components/Shimmer";
import { apiFetch } from "@/lib/api";
import { formatIDR, currentMonthISO } from "@/lib/format";
import { useApp } from "@/context/AppContext";
import { Plus, Trash2, AlertTriangle, CheckCircle2 } from "lucide-react";

export default function BudgetsPage() {
  const { refreshUnread } = useApp();
  const [period, setPeriod] = useState(currentMonthISO());
  const [budgets, setBudgets] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [bRes, cRes] = await Promise.all([
        apiFetch(`/api/budgets?period=${period}`),
        apiFetch("/api/categories?type=expense"),
      ]);
      setBudgets(bRes.budgets || []);
      setSummary(bRes.summary || {});
      setCategories(cRes.categories || []);
      if ((cRes.categories || []).length > 0 && !categoryId) {
        setCategoryId(String(cRes.categories[0].id));
      }
    } finally {
      setLoading(false);
    }
  }, [period, categoryId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await apiFetch("/api/budgets", {
        method: "POST",
        body: JSON.stringify({
          category_id: Number(categoryId),
          amount: Number(amount),
          period,
        }),
      });
      setModalOpen(false);
      setAmount("");
      await Promise.all([load(), refreshUnread()]);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Hapus anggaran kategori ini?")) return;
    await apiFetch(`/api/budgets/${id}`, { method: "DELETE" });
    load();
  };

  return (
    <AppShell
      title="Manajemen Anggaran (Budgeting)"
      subtitle="Tetapkan batas pengeluaran per kategori dengan peringatan otomatis pada 70%, 90%, dan 100%"
      actions={
        <div className="flex items-center gap-2">
          <input
            type="month"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="nfa-input py-2 text-xs font-semibold w-auto"
          />
          <button
            onClick={() => {
              setError("");
              setModalOpen(true);
            }}
            className="nfa-btn-primary text-xs py-2"
          >
            <Plus className="w-4 h-4" />
            Atur Anggaran
          </button>
        </div>
      }
    >
      {/* Overall Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="nfa-card p-5">
          <p className="text-xs text-slate-500">Total Anggaran ({period})</p>
          {loading ? (
            <ShimmerBlock className="h-8 w-36 mt-2" />
          ) : (
            <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
              {formatIDR(summary.total_budget)}
            </p>
          )}
        </div>
        <div className="nfa-card p-5">
          <p className="text-xs text-slate-500">Realisasi Pengeluaran</p>
          {loading ? (
            <ShimmerBlock className="h-8 w-36 mt-2" />
          ) : (
            <>
              <p className="text-2xl font-extrabold text-rose-600 mt-1">
                {formatIDR(summary.total_spent)}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Terpakai {summary.percentage || 0}% dari total anggaran
              </p>
            </>
          )}
        </div>
        <div className="nfa-card p-5">
          <p className="text-xs text-slate-500">Sisa Anggaran</p>
          {loading ? (
            <ShimmerBlock className="h-8 w-36 mt-2" />
          ) : (
            <p
              className={`text-2xl font-extrabold mt-1 ${
                (summary.remaining || 0) >= 0 ? "text-emerald-600" : "text-rose-600"
              }`}
            >
              {formatIDR(summary.remaining)}
            </p>
          )}
        </div>
      </div>

      {/* Budget Cards */}
      {loading ? (
        <CardGridShimmer cards={4} />
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {budgets.length === 0 ? (
          <div className="nfa-card p-10 text-center md:col-span-2 text-sm text-slate-400">
            Belum ada anggaran untuk bulan {period}. Klik &ldquo;Atur Anggaran&rdquo; untuk memulai.
          </div>
        ) : (
          budgets.map((b) => {
            const barColor =
              b.percentage >= 100
                ? "bg-rose-500"
                : b.percentage >= 90
                ? "bg-orange-500"
                : b.percentage >= 70
                ? "bg-amber-500"
                : "bg-emerald-500";

            const badge =
              b.percentage >= 100
                ? { text: "Melebihi Batas (100%+)", cls: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300" }
                : b.percentage >= 90
                ? { text: "Kritis (>=90%)", cls: "bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300" }
                : b.percentage >= 70
                ? { text: "Waspada (>=70%)", cls: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300" }
                : { text: "Aman (<70%)", cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300" };

            return (
              <div key={b.id} className="nfa-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: b.category_color }}
                      />
                      <h3 className="font-bold text-base text-slate-900 dark:text-white">
                        {b.category_name}
                      </h3>
                    </div>
                    <span className={`inline-flex items-center gap-1 mt-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${badge.cls}`}>
                      {b.percentage >= 70 ? (
                        <AlertTriangle className="w-3 h-3" />
                      ) : (
                        <CheckCircle2 className="w-3 h-3" />
                      )}
                      {badge.text}
                    </span>
                  </div>
                  <button
                    onClick={() => handleDelete(b.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600"
                    title="Hapus Anggaran"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-slate-500">
                      Realisasi: <strong className="text-slate-900 dark:text-white">{formatIDR(b.spent)}</strong>
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {b.percentage}% dari {formatIDR(b.amount)}
                    </span>
                  </div>
                  <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${Math.min(100, b.percentage)}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-500 mt-2">
                    {b.remaining >= 0
                      ? `Sisa anggaran: ${formatIDR(b.remaining)}`
                      : `Melebihi anggaran sebesar ${formatIDR(Math.abs(b.remaining))} (transaksi tetap tercatat)`}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`Tetapkan Anggaran (${period})`}
      >
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 text-xs text-rose-600">{error}</div>
        )}
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="nfa-label">Kategori Pengeluaran *</label>
            <select
              required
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
            <label className="nfa-label">Nominal Batas Anggaran (IDR) *</label>
            <input
              type="number"
              min="1"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Contoh: 2000000"
              className="nfa-input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="nfa-btn-secondary"
            >
              Batal
            </button>
            <button type="submit" className="nfa-btn-primary">
              Simpan Anggaran
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
