"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { ListRowsShimmer } from "@/components/Shimmer";
import { apiFetch } from "@/lib/api";
import { useApp } from "@/context/AppContext";
import { Bell, CheckCheck, Check } from "lucide-react";

export default function NotificationsPage() {
  const { refreshUnread } = useApp();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterUnread, setFilterUnread] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/api/notifications");
      setNotifications(res.notifications || []);
      refreshUnread();
    } finally {
      setLoading(false);
    }
  }, [refreshUnread]);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id: number) => {
    await apiFetch(`/api/notifications/${id}/read`, { method: "POST" });
    load();
  };

  const markAllRead = async () => {
    await apiFetch("/api/notifications/read-all", { method: "POST" });
    load();
  };

  const displayed = filterUnread
    ? notifications.filter((n) => !n.is_read)
    : notifications;

  return (
    <AppShell
      title="Pusat Notifikasi"
      subtitle="Pantau pengingat jatuh tempo tagihan, penggunaan anggaran, jadwal berulang, dan pencapaian target tabungan"
      actions={
        <button onClick={markAllRead} className="nfa-btn-secondary text-xs py-2">
          <CheckCheck className="w-4 h-4 text-emerald-600" />
          Tandai Semua Dibaca
        </button>
      }
    >
      <div className="flex gap-2">
        <button
          onClick={() => setFilterUnread(false)}
          className={`px-4 py-2 rounded-full text-xs font-bold ${
            !filterUnread
              ? "bg-[#1d7bf6] text-white shadow-sm"
              : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          }`}
        >
          Semua Notifikasi ({notifications.length})
        </button>
        <button
          onClick={() => setFilterUnread(true)}
          className={`px-4 py-2 rounded-full text-xs font-bold ${
            filterUnread
              ? "bg-[#1d7bf6] text-white shadow-sm"
              : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          }`}
        >
          Belum Dibaca ({notifications.filter((n) => !n.is_read).length})
        </button>
      </div>

      <div className="space-y-3">
        {loading ? (
          <div className="nfa-card p-5">
            <ListRowsShimmer rows={4} />
          </div>
        ) : displayed.length === 0 ? (
          <div className="nfa-card p-10 text-center text-xs text-slate-400">
            Tidak ada notifikasi untuk ditampilkan.
          </div>
        ) : (
          displayed.map((n) => (
            <div
              key={n.id}
              className={`nfa-card p-4 flex items-start justify-between gap-4 ${
                !n.is_read
                  ? "bg-blue-50/50 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/30"
                  : "opacity-80"
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="h-9 w-9 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-[#1d7bf6] flex items-center justify-center shrink-0 mt-0.5">
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{n.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{n.message}</p>
                  <div className="flex items-center gap-3 mt-2 text-[11px] text-slate-400">
                    <span>{n.created_at?.slice(0, 16).replace("T", " ")}</span>
                    {n.link && (
                      <Link href={n.link} className="text-[#1d7bf6] font-bold hover:underline">
                        Buka Halaman →
                      </Link>
                    )}
                  </div>
                </div>
              </div>
              {!n.is_read && (
                <button
                  onClick={() => markRead(n.id)}
                  className="nfa-btn-secondary text-xs py-1.5 px-2.5 shrink-0"
                >
                  <Check className="w-3.5 h-3.5" /> Dibaca
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </AppShell>
  );
}
