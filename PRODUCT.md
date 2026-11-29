# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Individu di Indonesia yang ingin mengelola keuangan pribadi secara mandiri dan terstruktur:
- **Mahasiswa:** Memiliki pemasukan terbatas dari uang saku atau pekerjaan sampingan; membutuhkan pencatatan pengeluaran harian, batas anggaran per kategori, dan pemantauan target tabungan.
- **Pekerja:** Memiliki pemasukan bulanan rutin, beberapa rekening bank dan dompet digital (e-wallet), tagihan berulang, serta cicilan/piutang; membutuhkan visibilitas arus kas bersih, kontrol kewajiban, dan evaluasi kesehatan finansial.

## Product Purpose

**Not Financial Advice** adalah Personal Finance Management System berbasis web responsif yang membantu individu mencatat pemasukan/pengeluaran, mengelola multi-rekening, mengontrol anggaran, merencanakan tabungan dan dana darurat, memantau utang/piutang serta tagihan, hingga mengambil keputusan finansial berbasis data melalui laporan dan Financial Health Score.

## Positioning

Menggabungkan pencatatan manual berintegritas tinggi dengan kendali penuh pengguna:
- Transfer antar rekening dipisahkan secara ketat dari perhitungan pemasukan dan pengeluaran.
- Transaksi berulang (*recurring*) hanya menghasilkan jadwal berstatus *pending approval* dan tidak pernah mengubah saldo sebelum disetujui pengguna.
- Tagihan hanya menghasilkan transaksi pengeluaran ketika pembayaran dikonfirmasi.
- **Financial Health Score (0–100)** menampilkan rumus, rincian nilai, dan bobot 5 indikator secara transparan (Rasio Tabungan 25%, Kesiapan Dana Darurat 25%, Pengendalian Pengeluaran 20%, Rasio Utang 20%, Konsistensi Pencatatan 10%) serta menormalisasi bobot otomatis bila terdapat indikator yang belum cukup data.

## Operating Context

Digunakan pada desktop, tablet, dan smartphone dalam Bahasa Indonesia dengan mata uang tunggal **Indonesian Rupiah (IDR)**. Mendukung mode terang (*Light Mode*) dan mode gelap (*Dark Mode*) untuk pencatatan harian cepat maupun evaluasi laporan bulanan (termasuk unduhan PDF dan Excel `.xlsx`).

## Capabilities and Constraints

- **In Scope (PRD v1.0):** Autentikasi & profil (isolasi kepemilikan akun), Dashboard periode fleksibel, Manajemen Transaksi + unggah bukti struk/nota, Manajemen Rekening (Bank, E-Wallet, Tunai) & mutasi, Kategori, Budgeting (peringatan 70%, 90%, 100%), Savings Goals, Dana Darurat manual (penarikan tidak boleh melebihi saldo), Utang & Piutang bertahap, Bills (`pending`, `paid`, `overdue`, `cancelled`), Recurring manual approval, Kalender Keuangan, Laporan PDF/Excel, Financial Health Score & komparasi periode, serta Notifikasi.
- **Out of Scope:** Integrasi/sinkronisasi otomatis mutasi bank, pembayaran tagihan langsung, portofolio investasi, konsultasi keuangan berlisensi, dan akun keluarga multi-user.
- **Stack:** Next.js 14 (React 18, TypeScript, Tailwind CSS, Recharts) sebagai Frontend dan Go 1.26 + SQLite (`modernc.org/sqlite`) sebagai Backend.

## Brand Commitments

- **Nama Resmi:** Not Financial Advice
- **Bahasa Antarmuka:** Bahasa Indonesia
- **Mata Uang Utama:** Rupiah (`IDR`, format angka tabular `Rp 12.500.000`)
- **Arah Visual yang Dikonfirmasi:** Modern Fintech bersih dengan dukungan Light & Dark mode serta aksen hijau/emerald terinspirasi referensi PRD (*Sprout* & *Cashly*).
- **Batasan Klaim:** Seluruh skor dan rekomendasi bersifat informatif berdasarkan data masukan pengguna, bukan nasihat keuangan profesional.

## Evidence on Hand

- Dokumen kebutuhan resmi PRD v1.0 (`Not Financial Advice — Personal Finance Management System`).
- Akun demo terisi data realistis (`demo@notfinancialadvice.id`) pada `backend/internal/database/db.go` untuk pengujian langsung tanpa fabrikasi klaim eksternal.

## Product Principles

1. **Integritas Saldo di Atas Segalanya:** Setiap mutasi transaksi, transfer, pembayaran tagihan, cicilan utang, dan kontribusi tabungan harus menjaga konsistensi saldo rekening secara atomik.
2. **Kendali Eksplisit Pengguna:** Sistem membantu mengingatkan dan menjadwalkan, tetapi tidak pernah memotong saldo dari jadwal berulang atau tagihan tanpa konfirmasi pengguna.
3. **Transparansi Perhitungan:** Setiap metrik—mulai dari persentase anggaran hingga Financial Health Score—menjelaskan komponen pembentuknya secara terbuka dan jujur ketika data belum mencukupi.
4. **Keterbacaan Operasional Cepat:** Angka Rupiah sejajar rapi (`tabular-nums`), status kewajiban terbaca dalam hitungan detik, dan alur pencatatan harian bebas hambatan di layar kecil maupun besar.
