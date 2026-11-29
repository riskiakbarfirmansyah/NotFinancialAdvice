"use client";

import React, { useEffect, useState, useCallback } from "react";
import AppShell from "@/components/AppShell";
import Modal from "@/components/Modal";
import { CardGridShimmer } from "@/components/Shimmer";
import { apiFetch } from "@/lib/api";
import { Plus, Pencil, Trash2, Tag } from "lucide-react";

export default function CategoriesPage() {
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"expense" | "income">("expense");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState("#1d7bf6");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/api/categories");
      setCategories(res.categories || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = categories.filter((c) => c.type === tab);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setColor(tab === "income" ? "#10b981" : "#f59e0b");
    setModalOpen(true);
  };

  const openEdit = (c: any) => {
    setEditing(c);
    setName(c.name);
    setColor(c.color || "#10b981");
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editing) {
      await apiFetch(`/api/categories/${editing.id}`, {
        method: "PUT",
        body: JSON.stringify({ name, color, icon: "tag" }),
      });
    } else {
      await apiFetch("/api/categories", {
        method: "POST",
        body: JSON.stringify({ name, type: tab, color, icon: "tag" }),
      });
    }
    setModalOpen(false);
    load();
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Hapus kategori ini?")) return;
    await apiFetch(`/api/categories/${id}`, { method: "DELETE" });
    load();
  };

  return (
    <AppShell
      title="Manajemen Kategori"
      subtitle="Kelompokkan pemasukan dan pengeluaran agar analisis anggaran dan laporan lebih terstruktur"
      actions={
        <button onClick={openCreate} className="nfa-btn-primary text-xs py-2">
          <Plus className="w-4 h-4" />
          Tambah Kategori
        </button>
      }
    >
      <div className="flex gap-2">
        {(
          [
            { k: "expense", l: "Kategori Pengeluaran" },
            { k: "income", l: "Kategori Pemasukan" },
          ] as const
        ).map((t) => (
          <button
            key={t.k}
            onClick={() => setTab(t.k)}
            className={`px-4 py-2 rounded-full text-xs font-bold transition ${
              tab === t.k
                ? "bg-[#1d7bf6] text-white shadow-sm"
                : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800"
            }`}
          >
            {t.l} ({categories.filter((c) => c.type === t.k).length})
          </button>
        ))}
      </div>

      {loading ? (
        <CardGridShimmer cards={6} cols="sm:grid-cols-2 lg:grid-cols-3" />
      ) : (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((c) => (
          <div key={c.id} className="nfa-card p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div
                className="h-10 w-10 rounded-xl flex items-center justify-center text-white"
                style={{ backgroundColor: c.color }}
              >
                <Tag className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">{c.name}</p>
                <p className="text-xs text-slate-500">
                  {c.type === "income" ? "Pemasukan" : "Pengeluaran"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => openEdit(c)}
                aria-label={`Ubah ${c.name}`}
                className="p-2 text-slate-400 hover:text-emerald-600"
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                onClick={() => handleDelete(c.id)}
                aria-label={`Hapus ${c.name}`}
                className="p-2 text-slate-400 hover:text-rose-600"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-sm"
        title={
          editing
            ? "Ubah Kategori"
            : `Tambah Kategori ${tab === "income" ? "Pemasukan" : "Pengeluaran"}`
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="nfa-label">Nama Kategori *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="nfa-input"
              placeholder="Contoh: Kopi & Jajanan"
            />
          </div>
          <div>
            <label className="nfa-label">Warna Label</label>
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="h-10 w-20 rounded-lg cursor-pointer"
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
              Simpan
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
