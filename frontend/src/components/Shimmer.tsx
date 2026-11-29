"use client";

import React from "react";

export function ShimmerBlock({ className = "h-4 w-24" }: { className?: string }) {
  return <div aria-hidden="true" className={`nfa-shimmer ${className}`} />;
}

export function AppBootShimmer() {
  return (
    <div
      role="status"
      aria-label="Memuat antarmuka"
      className="min-h-screen flex bg-white dark:bg-[#080e1e]"
    >
      {/* Sidebar skeleton */}
      <div className="hidden lg:flex w-[248px] flex-col gap-5 p-5 bg-[#f4f8ff] dark:bg-[#0c1426] border-r border-[#e5eefb] dark:border-slate-800">
        <div className="flex items-center gap-3">
          <ShimmerBlock className="h-10 w-10 rounded-xl shrink-0" />
          <div className="space-y-1.5 flex-1">
            <ShimmerBlock className="h-3 w-16" />
            <ShimmerBlock className="h-3 w-24" />
            <ShimmerBlock className="h-3 w-20" />
          </div>
        </div>
        <div className="space-y-2.5 pt-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <ShimmerBlock key={i} className="h-10 w-full rounded-full" />
          ))}
        </div>
      </div>

      {/* Main area skeleton */}
      <div className="flex-1 px-4 sm:px-7 lg:px-9 py-6 max-w-[1400px] mx-auto space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-2">
            <ShimmerBlock className="h-7 w-64" />
            <ShimmerBlock className="h-3.5 w-72 hidden sm:block" />
          </div>
          <div className="flex items-center gap-2.5">
            <ShimmerBlock className="h-10 w-10 rounded-full" />
            <ShimmerBlock className="h-10 w-10 rounded-full" />
            <ShimmerBlock className="h-11 w-40 rounded-full hidden sm:block" />
          </div>
        </div>
        <DashboardShimmer />
      </div>
    </div>
  );
}

export function DashboardShimmer() {
  return (
    <div role="status" aria-label="Memuat ringkasan keuangan" className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-[24px] border border-[#e5eefb] dark:border-slate-800 bg-white dark:bg-[#10192e] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <ShimmerBlock className="h-4 w-28" />
              <ShimmerBlock className="h-9 w-9 rounded-full" />
            </div>
            <ShimmerBlock className="h-8 w-40" />
            <ShimmerBlock className="h-5 w-32 rounded-full" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 rounded-[24px] border border-[#e5eefb] dark:border-slate-800 bg-white dark:bg-[#10192e] p-5 space-y-4">
          <div className="flex justify-between items-center">
            <ShimmerBlock className="h-5 w-32" />
            <div className="flex gap-2">
              <ShimmerBlock className="h-8 w-28 rounded-full" />
              <ShimmerBlock className="h-8 w-24 rounded-full" />
            </div>
          </div>
          <ShimmerBlock className="h-64 w-full rounded-2xl" />
        </div>
        <div className="lg:col-span-4 rounded-[24px] border border-[#e5eefb] dark:border-slate-800 bg-white dark:bg-[#10192e] p-5 space-y-4">
          <div className="flex justify-between items-center">
            <ShimmerBlock className="h-5 w-28" />
            <ShimmerBlock className="h-9 w-9 rounded-full" />
          </div>
          <ShimmerBlock className="h-64 w-full rounded-2xl" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 rounded-[24px] border border-[#e5eefb] dark:border-slate-800 bg-white dark:bg-[#10192e] p-5 space-y-3.5">
          <ShimmerBlock className="h-5 w-40" />
          <ShimmerBlock className="h-9 w-full rounded-xl" />
          <ShimmerBlock className="h-11 w-full rounded-xl" />
          <ShimmerBlock className="h-11 w-full rounded-xl" />
          <ShimmerBlock className="h-11 w-full rounded-xl" />
        </div>
        <div className="lg:col-span-4 rounded-[24px] border border-[#e5eefb] dark:border-slate-800 bg-white dark:bg-[#10192e] p-5 space-y-4">
          <ShimmerBlock className="h-5 w-36" />
          <ShimmerBlock className="h-10 w-full rounded-full" />
          <ShimmerBlock className="h-10 w-full rounded-full" />
          <ShimmerBlock className="h-10 w-full rounded-full" />
        </div>
      </div>
    </div>
  );
}

export function CardGridShimmer({
  cards = 4,
  cols = "md:grid-cols-2",
}: {
  cards?: number;
  cols?: string;
}) {
  return (
    <div
      role="status"
      aria-label="Memuat kartu data"
      className={`grid grid-cols-1 ${cols} gap-5`}
    >
      {Array.from({ length: cards }).map((_, i) => (
        <div key={i} className="nfa-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <ShimmerBlock className="h-11 w-11 rounded-2xl shrink-0" />
              <div className="space-y-2">
                <ShimmerBlock className="h-4 w-36" />
                <ShimmerBlock className="h-3 w-24" />
              </div>
            </div>
            <ShimmerBlock className="h-6 w-16 rounded-full" />
          </div>
          <ShimmerBlock className="h-3 w-full rounded-full" />
          <div className="flex justify-between items-center pt-1">
            <ShimmerBlock className="h-5 w-28" />
            <ShimmerBlock className="h-8 w-24 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function TableRowsShimmer({ rows = 6, cols = 6 }: { rows?: number; cols?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, r) => (
        <tr key={r}>
          {Array.from({ length: cols }).map((__, c) => (
            <td key={c} className="px-4 py-3.5">
              <ShimmerBlock className={`h-4 ${c === 0 ? "w-20" : c === cols - 1 ? "w-16 ml-auto" : "w-28"}`} />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

export function ListRowsShimmer({ rows = 4 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Memuat daftar" className="space-y-3 py-2">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center justify-between gap-4 py-2">
          <div className="space-y-2 flex-1">
            <ShimmerBlock className="h-4 w-48" />
            <ShimmerBlock className="h-3 w-64" />
          </div>
          <ShimmerBlock className="h-5 w-24 shrink-0" />
        </div>
      ))}
    </div>
  );
}
