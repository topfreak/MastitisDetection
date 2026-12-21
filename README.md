# Mastitis Detection — Kelompok 3 AMIKOM

Aplikasi **pendukung keputusan skrining awal** deteksi dini mastitis sapi perah (*offline-first frontend*, biaya infrastruktur **Rp0**, persistensi lokal melalui `localStorage` kunci `sigap_mastitis_v4_state_v1`, dilengkapi `manifest.webmanifest` agar siap dipasang ke layar utama HP).

> **Catatan Kejujuran Akademis:** Model terlatih Dataset 2 (`hasil_d2`) memiliki efek langit-langit (`AUC = 1,0`). Aplikasi ini **hanya mendemonstrasikan alur peringatan risiko**, bukan diagnosis klinis. Keputusan akhir berada pada uji **CMT** dan **dokter hewan**.

## Fitur Operasional Utama
- **Autentikasi Pengguna (Login & Daftar Akun):**
  - Halaman masuk/daftar responsif dengan hash kata sandi **SHA-256 + salt** per pengguna di penyimpanan lokal perangkat (`mastitis_detection_accounts_v1` & `mastitis_detection_session_v1`).
  - Akun awal siap pakai:
    - **Dokter Hewan:** username `dokter` / kata sandi `dokter123`
    - **Petugas Kandang:** username `petugas` / kata sandi `petugas123`
  - **Hak akses berbeda per peran:**
    - **Dokter Hewan:** akses penuh — `Pantau Kawanan` (termasuk **Impor CSV**, **Template CSV**, **Hapus Sapi**), **`Sensor IoT`** (integrasi virtual aliran telemetri 4 sensor susu), `Ambang & Biaya (W4)`, `Evaluasi Model`, dan **Reset** data.
    - **Petugas Kandang:** tampilan operasional harian — `Prioritas Hari Ini` (antrean cepat `Catat CMT`), `Pantau Kawanan` (`Input Harian`, `Tambah Sapi`, tombol cepat `CMT`), dan `Riwayat Input & CMT`, tanpa akses ubah ambang, evaluasi model, impor CSV, hapus sapi, maupun reset data.
  - Nama & peran pengguna aktif ditampilkan di `TopBar` dan otomatis mengisi kolom `Diubah oleh` pada **Audit Log** pengaturan ambang.
  - *Catatan keamanan:* Autentikasi ini berjalan sisi klien (*frontend-only*, biaya Rp0). Untuk penerapan multi-pengguna melalui internet, hubungkan ke layanan autentikasi backend.
- **TopBar:** Status sinkronisasi offline-first (`Tersinkron` / `Menunggu` / `Gagal` + pendeteksi `online`/`offline` browser), `Notifikasi` alarm gabungan (mendukung Web Notifications API), menu `Ekspor CSV` (Kawanan / Riwayat Susu / Riwayat CMT), `Reset`, profil pengguna aktif, dan `Keluar`.
- **Responsif Otomatis (tanpa tombol switch manual):**
  - Layar **mobile (`< 768px`)** otomatis menampilkan tampilan **Kandang** (`M1`–`M4`, `Kawanan`, `Riwayat`, bottom nav tetap di bawah).
  - Layar **desktop (`>= 768px`)** otomatis menampilkan **Dashboard penuh** (`Pantau Kawanan`, `Ambang & Biaya`, `Evaluasi Model`) dengan panel samping (*slide-over drawer*) untuk `Detail & Tren`, `Catat Hasil CMT`, dan `Input Harian`.
- **Mode Kandang (Mobile Frame):**
  - `M1 · Hari Ini` — ringkasan jumlah, daftar `PERLU DICEK` terurut risiko (sapi `Tidak perlu tindakan` disembunyikan di beranda), daftar `SUDAH DICEK`, bottom nav 4 tab (`Hari Ini`, `Kawanan`, `Input`, `Riwayat`).
  - `M2 · Detail Sapi` — banner status + frekuensi alami (`Sekitar X dari 10 sapi...`), maks. 3 bar alasan kualitatif tanpa angka mentah, grafik SVG `Tren 7 hari` (toggle `Konduktivitas`, `Suhu`, `Produksi`, `pH` + pita normal), riwayat CMT, tombol `Catat hasil CMT`.
  - `M3 · Input Harian` — tanggal & sesi pemerahan (`Pagi` / `Sore`), praset cepat `S01`, `S02`, `C0693`, `S04`, `S05`, pratinjau status otomatis saat mengetik, validasi 4 nilai susu (`Lengkapi data`), simpan ke antrean & tombol langsung ke detail sapi.
  - `M4 · Catat Hasil CMT` — tombol cepat `Semua kuartir negatif`, skor 4 kuartir (`Neg`, `Trace`, `1`, `2`, `3`), tindak lanjut (`Pantau` / `Hubungi dokter hewan`), catatan opsional.
  - `Kawanan` — pencarian + registrasi **Tambah Sapi Baru** langsung dari HP.
- **Mode Klinik/Kantor (Web Dashboard):**
  - `W4 · Pengaturan Ambang dan Biaya` — input `C_FN` (`500000`) & `C_FP` (`50000`), slider ambang (`0.01–0.90`) dengan penanda `0.50` & `0.091`, praset v4 (`RF@tuned 0.240`, `LightGBM@tuned 0.145`, `Bayes 0.091`, `Default 0.500`), **kurva biaya SVG 30 hari**, perbandingan reaktif (`0,50` vs `aktif`), `Diubah oleh`, `Simpan dan catat perubahan`, dan tabel `Audit Log`.
  - `Tab Ringkasan v4` — ringkasan `D1-A`, `D1-B`, `D1-C` (biaya total, biaya/100 sapi, recall, AUC, ECE) serta tabel referensi `hasil_d1/ringkasan_rasio_10.csv` dan peringatan efek langit-langit `hasil_d2`.
  - `Pantau Kawanan` — tambah/hapus sapi, unduh **Template CSV**, **Impor CSV** catatan harian (tervalidasi rentang 4 nilai susu), dan **Cetak Laporan** (`window.print()`).

## Pedoman Bahasa (Non-Negotiable)
- **Wajib dipakai:** `Perlu cek CMT segera`, `Perlu cek CMT`, `Tidak perlu tindakan`, `Lengkapi data`.
- **Dilarang di UI:** `Sapi sakit`, `Positif mastitis`, `Alarm salah`, `Prediksi keliru`, serta angka mentah `SHAP` pada bar alasan utama.

## Menjalankan Secara Lokal
```bash
npm install
npm test
npx tsc --noEmit
npm run build
npm run dev
```

## Deploy Gratis ke Vercel
Proyek ini sudah menyertakan [vercel.json](./vercel.json) dengan `rewrites` ke `/index.html`.
1. Unggah folder ini ke repositori GitHub.
2. Impor repositori di Vercel (Framework Preset: **Vite**).
3. Build command: `npm run build`, Output directory: `dist`.
4. Klik **Deploy** (paket Hobby Rp0).
