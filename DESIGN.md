---
name: Not Financial Advice
description: Personal Finance Management System dalam Rupiah (IDR) dengan estetika SaaS cerah berlapis langit biru, permukaan putih bersih, dan skeleton shimmer halus.
colors:
  sky-brand: "#1d7bf6"
  sky-deep: "#155eef"
  sky-soft: "#dbeafe"
  sky-halo: "#eff6ff"
  canvas-light: "#f6f9ff"
  surface-light: "#ffffff"
  canvas-dark: "#080e1e"
  surface-dark: "#10192e"
  ink-primary: "#0f172a"
  ink-muted: "#475569"
  ink-on-dark: "#f8fafc"
  border-hairline: "#e2e8f0"
  border-blue-tint: "#dbeafe"
  border-dark: "#1e293b"
  semantic-income: "#10b981"
  semantic-danger: "#e11d48"
  semantic-warning: "#f59e0b"
typography:
  display:
    fontFamily: "'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif"
    fontSize: "3rem"
    fontWeight: 800
    lineHeight: 1.12
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 800
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  title:
    fontFamily: "'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 700
    lineHeight: 1.4
  body:
    fontFamily: "'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.4
rounded:
  sm: "10px"
  md: "14px"
  lg: "22px"
  pill: "9999px"
spacing:
  xs: "6px"
  sm: "12px"
  md: "20px"
  lg: "32px"
components:
  button-primary:
    backgroundColor: "{colors.sky-brand}"
    textColor: "#ffffff"
    rounded: "{rounded.pill}"
    padding: "10px 22px"
  button-secondary:
    backgroundColor: "{colors.surface-light}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.pill}"
    padding: "10px 20px"
  card-surface:
    backgroundColor: "{colors.surface-light}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.lg}"
    padding: "22px"
---

# Design System: Not Financial Advice

## Overview

**Creative North Star: "Langit Jernih Finansial" (*Luminous Sky Ledger*)**

Terinspirasi langsung dari referensi visual SaaS modern berlatar cerah (*InboxxHQ* & *Fundraising Machine*): kanvas putih-biru bercahaya (`#f6f9ff` dengan lengkung atmosfer `#dbeafe`), navigasi kapsul melayang (*floating pill bar*), tombol kapsul biru elektrik (`#1d7bf6`) dengan kilau tepi atas halus, serta kartu putih bersih berbayang lembut yang mengangkat angka Rupiah dan grafik dengan kontras tinggi.

Setiap pemuatan data (*loading*) menggunakan **Skeleton Shimmer** terarah yang meniru struktur kartu, grafik, dan tabel asli sehingga antarmuka selalu terasa cepat, hidup, dan tidak pernah menampilkan teks mentah `"..."`.

**Key Characteristics:**
- Palet merek utama menggunakan **Sky Brand (`#1d7bf6`)**, sehingga warna hijau (`#10b981`) dan merah (`#e11d48`) murni menjadi sinyal semantik pemasukan/surplus dan pengeluaran/defisit.
- Tombol aksi utama berbentuk kapsul (`rounded-full`) dengan kilau tepi dalam halus dan bayangan biru lembut ber-offset.
- Seluruh nominal IDR menerapkan `tabular-nums`, dan setiap transisi pemuatan data menampilkan animasi `.nfa-shimmer`.

## Colors

### Primary
- **Sky Brand** (`#1d7bf6`) & **Sky Deep** (`#155eef`): Tombol CTA utama, indikator navigasi aktif, sorotan kata kunci pada judul utama, dan kartu total saldo.
- **Sky Halo & Soft** (`#eff6ff` & `#dbeafe`): Lengkung cahaya latar pada halaman depan serta latar lencana aktif.

### Neutral & Surfaces
- **Canvas Light / Dark** (`#f6f9ff` / `#080e1e`): Latar dasar halaman bernuansa biru langit sangat lembut pada mode terang dan biru malam pekat pada mode gelap.
- **Surface Light / Dark** (`#ffffff` / `#10192e`): Kartu konten utama dengan garis batas tipis (`#e2e8f0` / `#dbeafe`).

### Semantic Financial Signals
- **Semantic Income** (`#10b981`): Pemasukan, kenaikan skor, dan progres sehat.
- **Semantic Danger** (`#e11d48`): Pengeluaran, tagihan terlambat, dan batas anggaran >= 100%.
- **Semantic Warning** (`#f59e0b`): Peringatan anggaran 70%–90% dan antrean persetujuan berulang.

## Typography

Keluarga huruf geometris bersih (`Plus Jakarta Sans` / sistem modern) dengan judul ber-tracking rapat (`-0.03em`), teks isi proporsional, serta angka `tabular-nums` di seluruh tabel dan kartu metrik.

## Layout

- Halaman publik menggunakan navigasi kapsul melayang di bagian atas, hero terpusat dengan komposisi kartu mengambang berlapis kedalaman (*Before/After* & kluster kartu metrik miring), dan input kapsul sebaris.
- Halaman aplikasi menggunakan bilah samping bersih serta kontainer `max-w-7xl` yang lega.

## Elevation & Depth

Menggunakan bayangan ber-offset lembut bernuansa biru (`0 14px 34px -10px rgba(29, 123, 246, 0.10), 0 2px 6px -1px rgba(15, 23, 42, 0.04)`) sehingga kartu putih terangkat alami di atas kanvas `#f6f9ff`.

## Shapes

- Tombol aksi dan bilah navigasi halaman depan menggunakan `rounded-full`.
- Kontainer kartu utama menggunakan `rounded-3xl` / `rounded-[22px]`.
- Input formulir menggunakan `rounded-xl`.

## Components

- **Buttons (`.nfa-btn-primary`):** Kapsul biru `#1d7bf6` dengan gradien halus, *inset highlight* putih di bibir atas, dan bayangan lembut.
- **Shimmer (`.nfa-shimmer` & `Shimmer.tsx`):** Elemen kerangka pemuatan beranimasi kilau horizontal yang menghormati `prefers-reduced-motion`.

## Do's and Don'ts

- **Do:** Gunakan komponen skeleton shimmer (`Shimmer.tsx`) pada seluruh status `loading` halaman maupun tabel.
- **Do:** Pertahankan pemisahan tegas antara biru merek (`#1d7bf6`) dan hijau pemasukan (`#10b981`).
- **Don't:** Jangan menampilkan teks `"..."` atau `"Memuat..."` polos saat data sedang diambil.
- **Don't:** Jangan menggunakan teks abu-abu kusam di atas permukaan biru gelap; gunakan putih atau biru pucat (`#dbeafe`).
