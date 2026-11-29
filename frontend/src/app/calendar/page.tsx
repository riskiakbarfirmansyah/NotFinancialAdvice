"use client";

import React, { useEffect, useState, useCallback } from "react";
import AppShell from "@/components/AppShell";
import { ListRowsShimmer, ShimmerBlock } from "@/components/Shimmer";
import { apiFetch } from "@/lib/api";
import { formatIDR, formatDateID, currentMonthISO, todayISO } from "@/lib/format";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";

export default function CalendarPage() {
  const [month, setMonth] = useState(currentMonthISO());
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(todayISO());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/calendar?month=${month}`);
      setEvents(res.events || []);
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
    if (!selectedDate.startsWith(month)) {
      setSelectedDate(`${month}-01`);
    }
  }, [month, load, selectedDate]);

  const shiftMonth = (delta: number) => {
    const [y, m] = month.split("-").map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    const nextYM = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    setMonth(nextYM);
  };

  // Build calendar grid
  const [yearNum, monthNum] = month.split("-").map(Number);
  const firstDayOfWeek = new Date(yearNum, monthNum - 1, 1).getDay(); // 0 Sun..6 Sat
  const daysInMonth = new Date(yearNum, monthNum, 0).getDate();

  const cells: (string | null)[] = [];
  for (let i = 0; i < firstDayOfWeek; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(`${month}-${String(d).padStart(2, "0")}`);
  }

  const eventsByDate: Record<string, any[]> = {};
  for (const ev of events) {
    const d = ev.date?.slice(0, 10);
    if (!d) continue;
    if (!eventsByDate[d]) eventsByDate[d] = [];
    eventsByDate[d].push(ev);
  }

  const selectedEvents = eventsByDate[selectedDate] || [];

  const badgeStyle = (ev: any) => {
    if (ev.kind === "transaction") {
      if (ev.sub_type === "income") return "bg-emerald-500 text-white";
      if (ev.sub_type === "expense") return "bg-rose-500 text-white";
      return "bg-blue-500 text-white";
    }
    if (ev.kind === "bill") return "bg-amber-500 text-slate-950";
    if (ev.kind === "debt") return "bg-purple-500 text-white";
    if (ev.kind === "recurring") return "bg-teal-600 text-white";
    return "bg-indigo-500 text-white";
  };

  return (
    <AppShell
      title="Kalender Keuangan"
      subtitle="Pantau transaksi harian, jatuh tempo tagihan, utang, jadwal berulang, dan deadline target tabungan"
      actions={
        <div className="flex items-center gap-2">
          <button onClick={() => shiftMonth(-1)} className="nfa-btn-secondary p-2">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="nfa-input py-1.5 text-xs font-bold w-auto"
          />
          <button onClick={() => shiftMonth(1)} className="nfa-btn-secondary p-2">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      }
    >
      {/* Legend */}
      <div className="flex flex-wrap gap-3 text-xs">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Pemasukan
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Pengeluaran
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Jatuh Tempo Tagihan
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-purple-500" /> Jatuh Tempo Utang/Piutang
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-teal-600" /> Jadwal Berulang
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" /> Deadline Tabungan
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Grid */}
        <div className="nfa-card p-4 sm:p-5 lg:col-span-2">
          <div className="grid grid-cols-7 text-center text-xs font-bold text-slate-400 pb-3">
            {["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          {loading ? (
            <div className="grid grid-cols-7 gap-1.5" role="status" aria-label="Memuat kalender">
              {Array.from({ length: 35 }).map((_, i) => (
                <ShimmerBlock key={i} className="h-24 w-full rounded-xl" />
              ))}
            </div>
          ) : (
          <div className="grid grid-cols-7 gap-1.5">
            {cells.map((dateStr, idx) => {
              if (!dateStr) {
                return <div key={`empty_${idx}`} className="h-24 rounded-xl bg-transparent" />;
              }
              const dayNum = Number(dateStr.slice(8, 10));
              const dayEvents = eventsByDate[dateStr] || [];
              const isSelected = dateStr === selectedDate;
              const isToday = dateStr === todayISO();

              return (
                <button
                  key={dateStr}
                  onClick={() => setSelectedDate(dateStr)}
                  className={`h-24 p-1.5 rounded-xl border text-left flex flex-col justify-between transition overflow-hidden ${
                    isSelected
                      ? "border-[#1d7bf6] bg-blue-50/70 dark:bg-blue-500/15 ring-2 ring-blue-500/25"
                      : "border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`text-xs font-bold h-6 w-6 rounded-full flex items-center justify-center ${
                        isToday
                          ? "bg-[#1d7bf6] text-white"
                          : "text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      {dayNum}
                    </span>
                    {dayEvents.length > 0 && (
                      <span className="text-[10px] font-bold text-slate-400">
                        {dayEvents.length}
                      </span>
                    )}
                  </div>

                  <div className="space-y-0.5 w-full overflow-hidden">
                    {dayEvents.slice(0, 2).map((ev) => (
                      <div
                        key={ev.id}
                        className={`px-1.5 py-0.5 rounded text-[9px] font-semibold truncate ${badgeStyle(
                          ev
                        )}`}
                      >
                        {ev.title}
                      </div>
                    ))}
                    {dayEvents.length > 2 && (
                      <p className="text-[9px] text-slate-400 pl-1">
                        +{dayEvents.length - 2} lainnya
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
          )}
        </div>

        {/* Selected Date Activity Details (FR-086) */}
        <div className="nfa-card p-5 space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-3">
            <CalendarDays className="w-5 h-5 text-[#1d7bf6]" />
            <div>
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                Detail Aktivitas Tanggal
              </h3>
              <p className="text-xs text-[#1d7bf6] font-bold">
                {formatDateID(selectedDate)}
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {loading ? (
              <ListRowsShimmer rows={3} />
            ) : selectedEvents.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                Tidak ada aktivitas keuangan pada tanggal ini.
              </p>
            ) : (
              selectedEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="py-3.5 first:pt-0 last:pb-0 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${badgeStyle(ev)}`}>
                      {ev.meta}
                    </span>
                    <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                      {formatIDR(ev.amount)}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100 pt-1">
                    {ev.title}
                  </p>
                  <p className="text-[11px] text-slate-500">Status: {ev.status}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
