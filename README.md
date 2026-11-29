# Not Financial Advice — Personal Finance Management System

Aplikasi web manajemen keuangan pribadi berbasis **Next.js (Frontend)** dan **Go + SQLite (Backend)** sesuai **PRD Not Financial Advice v1.0** dengan mata uang utama **Rupiah (IDR)**.

## Fitur Utama (Cakupan Penuh PRD FR-001 s/d FR-109)
- **Authentication & Account Management**: Registrasi, Login JWT, Logout, Ubah Profil, Ubah Kata Sandi, isolasi data per akun, serta tombol **Akun Demo Instan**.
- **Financial Dashboard**: Ringkasan saldo seluruh rekening, pemasukan, pengeluaran, tabungan & dana darurat, grafik arus kas 6 bulan, transaksi terbaru, progress tabungan, ringkasan anggaran & tagihan, serta filter periode.
- **Transaction Management**: Pemasukan, Pengeluaran, Transfer antar rekening (tidak dihitung sebagai pemasukan/pengeluaran), unggah lampiran bukti transaksi (JPG/PNG/WEBP/PDF), pencarian & filter multi-kriteria, pembaruan saldo rekening otomatis secara atomik.
- **Wallet Management**: Rekening Bank, E-Wallet, Dompet Tunai, ubah informasi, nonaktifkan/aktifkan rekening, serta modal riwayat mutasi rekening.
- **Category & Budget Management**: Kategori kustom pemasukan/pengeluaran, batas anggaran bulanan per kategori, dan peringatan otomatis pada **70%, 90%, dan 100%**.
- **Savings Goals & Emergency Fund**: Target tabungan dengan kontribusi & sisa nominal, serta Dana Darurat manual dengan validasi penarikan tidak boleh melebihi saldo tersedia.
- **Debt, Receivables & Bills Management**: Pencatatan utang & piutang dengan pembayaran bertahap yang memperbarui saldo rekening, serta manajemen tagihan (`pending`, `overdue`, `paid`, `cancelled`) di mana transaksi pengeluaran hanya dibuat setelah pembayaran dikonfirmasi.
- **Recurring Transactions (Manual Approval)**: Aturan transaksi berulang menghasilkan jadwal `pending_approval` dan hanya memengaruhi saldo setelah disetujui pengguna (`Approve` / `Skip` / `Reject`).
- **Financial Calendar**: Kalender bulanan interaktif menampilkan transaksi, jatuh tempo tagihan & utang, jadwal berulang, serta deadline tabungan.
- **Financial Reports & Export**: Laporan pemasukan, pengeluaran, distribusi kategori, tren 12 bulan, serta ekspor dokumen **PDF** dan **Excel (.xlsx)**.
- **Financial Health Score**: Skor skala 0–100 dengan 5 indikator berbobot transparan (Rasio Tabungan 25%, Dana Darurat 25%, Pengendalian Pengeluaran 20%, Rasio Utang 20%, Konsistensi Pencatatan 10%), normalisasi bobot otomatis jika ada indikator belum dapat dinilai, rekomendasi personal, serta histori & perbandingan antarperiode.
- **Notification Management**: Pengingat otomatis tagihan mendekati jatuh tempo, tagihan terlambat, batas anggaran, jadwal recurring, dan pencapaian target tabungan.

## Cara Menjalankan Aplikasi

### 1. Jalankan Backend (Go — Port 8080)
```powershell
cd backend
go run ./cmd/server
# atau jalankan binary yang sudah dikompilasi:
.\nfa-server.exe
```
Database SQLite akan otomatis dibuat di `backend/data/notfinancialadvice.db` beserta data akun demo.

### 2. Jalankan Frontend (Next.js — Port 3000)
Buka terminal kedua:
```powershell
cd frontend
npm run dev
```
Buka browser di **http://localhost:3000**.

### Akun Demo Siap Pakai
- **Email**: `demo@notfinancialadvice.id`
- **Kata Sandi**: `Demo1234!`
(Atau klik tombol **"Masuk Instan dengan Akun Demo Lengkap"** pada halaman Login).
