<div align="center">
  <img src="./frontend/src/app/icon.svg" width="76" height="76" alt="Not Financial Advice Logo" />

  <h1>Not Financial Advice</h1>

  <p>
    <strong>Buku kas pribadi modern untuk mengelola multi-rekening, anggaran, tabungan, kewajiban, dan kesehatan finansial dalam Rupiah (IDR).</strong>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Next.js-14-0f172a?logo=nextdotjs" alt="Next.js 14" />
    <img src="https://img.shields.io/badge/TypeScript-5.7-1d7bf6?logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Go-Backend_API-00ADD8?logo=go&logoColor=white" alt="Go Backend" />
    <img src="https://img.shields.io/badge/SQLite-Pure_Go_(Zero_CGO)-0ea5e9?logo=sqlite&logoColor=white" alt="SQLite" />
    <img src="https://img.shields.io/badge/Mata_Uang-IDR_(Rp)-10b981" alt="IDR Currency" />
  </p>
</div>

---

## Mengapa Proyek Ini Dibuat?

Banyak pencatatan keuangan harian berantakan bukan karena malas mencatat, melainkan karena aplikasi pencatat yang salah mengasumsikan alur uang:

- **Top-up e-wallet dihitung dua kali sebagai pengeluaran.** Di *Not Financial Advice*, transfer antar rekening bank, e-wallet, dan dompet tunai memperbarui kedua saldo secara atomik tanpa mengotori laporan pemasukan maupun pengeluaran.
- **Tagihan langganan memotong saldo diam-diam.** Jadwal berulang (*recurring*) berhenti di antrean persetujuan manual (*Approve / Skip / Reject*) — saldo Anda tidak pernah berubah sebelum Anda menyetujuinya.
- **Skor finansial tanpa penjelasan.** *Financial Health Score* membuka rumus dan bobot kelima indikatornya secara transparan, lengkap dengan normalisasi otomatis saat suatu indikator belum memiliki cukup data.

---

## Sorotan Fitur

| Area | Apa yang Bisa Dilakukan |
| :--- | :--- |
| **Landing Interaktif & Mode Gelap** | Halaman depan interaktif dengan simulasi arus kas 30 hari & kalkulator dana darurat, ditambah dukungan penuh *Light Mode* dan *Dark Mode*. |
| **Dashboard Terpadu** | Pantau total saldo likuid, pemasukan, pengeluaran, grafik arus kas berpasangan, cincin donat anggaran, transaksi terbaru, serta progres target tabungan dalam satu layar. |
| **Multi-Rekening & Bukti Transaksi** | Kelola rekening Bank, E-Wallet, dan Tunai beserta riwayat mutasinya; lampirkan foto struk/nota (`JPG`, `PNG`, `WEBP`, `PDF`) langsung pada transaksi. |
| **Anggaran & Peringatan Dini** | Tetapkan batas belanja bulanan per kategori dan terima notifikasi otomatis saat pemakaian menyentuh **70%**, **90%**, dan **100%**. |
| **Target Tabungan & Dana Darurat** | Pisahkan pos tabungan berjangka dari simpanan darurat, dengan proteksi agar penarikan dana darurat tidak pernah melebihi saldo yang tersedia. |
| **Utang, Piutang & Tagihan** | Catat cicilan bertahap yang langsung menyesuaikan saldo rekening, serta kelola status jatuh tempo tagihan (*pending*, *overdue*, *paid*, *cancelled*). |
| **Kalender & Ekspor Laporan** | Lihat seluruh jadwal keuangan dalam kalender bulanan, lalu unduh laporan lengkap dalam format **PDF** siap cetak maupun **Excel (`.xlsx`)**. |

---

## Transparansi *Financial Health Score* (0–100)

Setiap akun dievaluasi menggunakan lima indikator terbuka:

| Indikator | Bobot | Fokus Evaluasi |
| :--- | :---: | :--- |
| **Rasio Tabungan** | `25%` | Porsi pendapatan bersih yang berhasil disisihkan pada periode berjalan |
| **Kesiapan Dana Darurat** | `25%` | Kecukupan dana darurat dibanding pengeluaran rutin bulanan |
| **Pengendalian Anggaran** | `20%` | Kepatuhan belanja aktual terhadap batas anggaran kategori |
| **Rasio Kewajiban Utang** | `20%` | Beban pembayaran kewajiban terhadap pemasukan |
| **Konsistensi Pencatatan** | `10%` | Keaktifan dan keteraturan pencatatan transaksi |

> Jika pengguna baru belum memiliki anggaran atau utang aktif, bobot indikator tersebut dinormalisasi secara proporsional agar skor tetap adil dan tidak menghukum data kosong.

---

## Arsitektur & Teknologi

```mermaid
flowchart LR
  UI["Next.js 14 + Tailwind + Recharts\n(Port 3000)"] <-->|"REST JSON + JWT Cookie / Bearer"| API["Go HTTP Server\n(Port 8080)"]
  API <--> DB[("SQLite Pure-Go\n(modernc.org/sqlite)")]
  API --> DOC["Generator Laporan\nPDF (fpdf) & Excel (excelize)"]
```

- **Frontend (`/frontend`):** Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Recharts, Lucide Icons.
- **Backend (`/backend`):** Go standar `net/http`, autentikasi JWT (`golang-jwt/jwt/v5`) + `bcrypt`, database SQLite murni Go tanpa ketergantungan `CGO` (`modernc.org/sqlite`), ekspor PDF (`go-pdf/fpdf`) & Excel (`excelize/v2`).

```text
NotFinancialAdvice/
├── backend/
│   ├── cmd/server/          # Entry point server HTTP & pengujian integrasi API
│   └── internal/
│       ├── database/        # Skema SQLite, migrasi otomatis & seeder akun demo
│       ├── handlers/        # Endpoint transaksi, rekening, anggaran, laporan & skor
│       └── middleware/      # Autentikasi JWT & CORS
├── frontend/
│   └── src/
│       ├── app/             # Halaman Next.js App Router (Dashboard, Login, Modul)
│       ├── components/      # AppShell, BrandLogo, Modal, Skeleton Shimmer, Landing
│       ├── context/         # State sesi pengguna, tema gelap/terang & notifikasi
│       └── lib/             # Klien API & pemformatan nominal Rupiah
└── start-dev.ps1            # Skrip jalan cepat satu langkah untuk Windows
```

---

## Mulai Cepat (*Quick Start*)

### Prasyarat
- **Go** `1.22+` (tanpa perlu instalasi compiler C/GCC karena memakai driver SQLite murni Go)
- **Node.js** `18+` & **npm**

### 1. Klon Repositori
```bash
git clone https://github.com/riskiakbarfirmansyah/NotFinancialAdvice.git
cd NotFinancialAdvice
```

### 2. Jalankan Backend API (`http://localhost:8080`)
```bash
cd backend
go run ./cmd/server
```
Saat pertama kali dijalankan, skema database SQLite beserta data simulasi akun demo akan otomatis dibuat di `backend/data/notfinancialadvice.db`.

### 3. Jalankan Frontend Web (`http://localhost:3000`)
Buka terminal baru:
```bash
cd frontend
npm install
npm run dev
```
Lalu buka **http://localhost:3000** di browser Anda.

> **Pengguna Windows (PowerShell):** Bila binary backend sudah dikompilasi, Anda juga dapat menjalankan `./start-dev.ps1` dari root proyek untuk menyalakan kedua server sekaligus.

---

## Akun Demo Instan

Ingin langsung menjelajahi grafik, mutasi multi-rekening, anggaran, dan *Health Score* tanpa mengisi data dari nol? Klik tombol **Masuk Akun Demo** pada halaman `/login`, atau masuk menggunakan:

- **Email:** `demo@notfinancialadvice.id`
- **Kata Sandi:** `Demo1234!`

---

## Variabel Lingkungan (*Environment Variables*)

Aplikasi dapat langsung berjalan di lokal tanpa file `.env`. Untuk kebutuhan *deployment* publik, sesuaikan variabel berikut:

| Variabel | Lokasi | Default Lokal | Keterangan |
| :--- | :---: | :--- | :--- |
| `PORT` | Backend | `8080` | Port HTTP server Go |
| `DB_PATH` | Backend | `data/notfinancialadvice.db` | Lokasi file database SQLite |
| `UPLOAD_DIR` | Backend | `data/uploads` | Direktori penyimpanan lampiran bukti transaksi |
| `JWT_SECRET` | Backend | *(fallback dev)* | **Wajib diganti** dengan string acak kuat sebelum di-deploy ke publik |
| `NEXT_PUBLIC_API_URL` | Frontend | *(proxy lokal)* | URL dasar API backend bila di-host terpisah |

### Menjalankan Pengujian Backend
```bash
cd backend
go test ./... -v
```

---

## Penafian (*Disclaimer*)

Sesuai namanya, **Not Financial Advice** adalah perangkat lunak pencatatan dan visualisasi keuangan pribadi. Seluruh skor, indikator, dan rekomendasi di dalam aplikasi dihitung secara matematis dari data yang Anda catat sendiri dan bersifat edukatif, bukan nasihat keuangan, pajak, maupun investasi berlisensi.
