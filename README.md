# Benelli Motobi 200 EVO // Log Perawatan & Pengeluaran

Aplikasi web PWA (bisa dipasang di layar utama HP & laptop) khusus satu pengguna untuk melacak perawatan **Benelli Motobi 200 EVO** dengan sinkronisasi otomatis via **Supabase** (gratis) dan hosting gratis (**Vercel**, **Netlify**, atau **Cloudflare Pages**).

---

## Fitur Utama

1. **Ringkasan Satu Layar**
   - Peringatan merah otomatis di atas halaman jika ada item servis yang lewat jatuh tempo.
   - Status seluruh 6 item servis (`Oli`, `Rem`, `Rantai`, `Gir`, `Ban`, `Aki`).
   - Total pengeluaran bulan ini + rincian per kategori.
   - Jumlah kerusakan aktif (item di tab *Problem Solved* tidak ikut dihitung).
2. **Servis Berkala**
   - Batas bulan default: Oli `3`, Rem `6`, Rantai `6`, Gir `24`, Ban `24`, Aki `24` (semua bisa diubah).
   - Status otomatis: Hijau (`> 7 hari`), Kuning (`≤ 7 hari`), Merah (`lewat jatuh tempo`), atau `Belum diisi`.
   - Tombol **Diganti hari ini** langsung mengisi tanggal ganti hari ini dan mencatat riwayat sparepart.
   - Integrasi kalender: tombol **Tambah ke Google Calendar** dan unduh file **`.ics`** (dengan pengingat H-7).
3. **Pengeluaran**
   - Kategori: `bensin`, `servis & sparepart`, `pajak/STNK`.
   - Biaya sparepart **tidak** otomatis masuk pengeluaran (diinput terpisah).
4. **Kerusakan (To-do Perbaikan)**
   - Centang selesai memindahkan item ke tab **Problem Solved**, dan bisa dikembalikan ke daftar aktif.
5. **Riwayat Sparepart & Foto Nota**
   - Menyimpan item, tanggal, biaya per sparepart, nama bengkel/toko, catatan, dan foto nota di **Supabase Storage** (bucket privat).
   - Mencatat sparepart memperbarui tanggal terakhir ganti servis **hanya jika tanggalnya lebih baru** dari yang tersimpan.
6. **Keamanan & Backup**
   - Tanpa form login email/daftar: cukup **Passcode Bengkel** satu kali per perangkat.
   - Aturan akses database (RLS) & Storage terkunci hanya untuk pemilik.
   - Tombol **Backup JSON** mengunduh seluruh data kapan saja.

---

## Struktur Folder

```text
motobi-200-evo/
├── .github/workflows/
│   └── service-reminders.yml       # Cron harian gratis (jika hosting di Netlify/Cloudflare)
├── api/cron/
│   └── check-service-reminders.mjs # Endpoint cron harian (jika hosting di Vercel)
├── public/
│   ├── icons/
│   │   ├── apple-touch-icon.png
│   │   ├── icon-192.png
│   │   └── icon-512.png
│   ├── manifest.webmanifest        # Konfigurasi PWA
│   └── sw.js                       # Service Worker (offline cache & Web Push)
├── scripts/
│   ├── generate-icons.mjs          # Generator ikon PNG
│   └── send-reminders.mjs          # Pengirim notifikasi Web Push (H-7 & lewat jatuh tempo)
├── src/
│   ├── components/
│   │   ├── DamagesSection.tsx
│   │   ├── ExpensesSection.tsx
│   │   ├── OverviewStrip.tsx
│   │   ├── PasscodeGate.tsx
│   │   ├── ServiceSection.tsx
│   │   ├── SettingsPanel.tsx
│   │   └── SparepartsSection.tsx
│   ├── lib/
│   │   ├── api.ts                  # Integrasi Supabase DB, Storage, Push
│   │   ├── business.test.ts        # Unit test aturan bisnis
│   │   ├── business.ts             # Perhitungan jatuh tempo, status, kalender, backup
│   │   ├── image.ts                # Kompresi foto nota sebelum upload
│   │   ├── push.ts                 # Helper Web Push & deteksi iOS PWA
│   │   └── supabase.ts             # Inisialisasi client Supabase
│   ├── types/
│   │   └── index.ts
│   ├── App.tsx
│   ├── index.css                   # Desain sistem Industrial Dark Mode
│   └── main.tsx
├── supabase/
│   └── schema.sql                  # Skema 5 tabel + RLS + Storage bucket privat + Realtime
├── .env.example
├── index.html
├── package.json
├── tsconfig.json
├── vercel.json                     # Jadwal cron Vercel (setiap hari jam 08:00 WIB)
└── vite.config.ts
```

---

## Panduan Setup Supabase untuk Pemula (Langkah demi Langkah)

### Langkah 1: Buat Project Supabase Gratis
1. Buka [https://supabase.com](https://supabase.com) lalu klik **Start your project** (login menggunakan GitHub).
2. Klik **New Project**.
3. Isi **Name**: `motobi-200-evo`.
4. Isi **Database Password** (simpan baik-baik), pilih **Region**: `Singapore (ap-southeast-1)` agar paling cepat dari Indonesia.
5. Pastikan plan **Free** terpilih, lalu klik **Create new project** dan tunggu ~1–2 menit hingga selesai.

### Langkah 2: Jalankan Skema Database & Aturan Keamanan
1. Di sidebar kiri Supabase, klik **SQL Editor** → **New query**.
2. Buka file `supabase/schema.sql` dari proyek ini, salin **seluruh isinya**, tempel ke SQL Editor, lalu klik **Run** (atau `Ctrl + Enter`).
3. Pastikan muncul pesan `Success`. Skrip ini otomatis membuat:
   - 5 tabel (`service_items`, `expenses`, `damages`, `spareparts`, `push_subscriptions`).
   - 6 baris awal komponen servis (`Oli`, `Rem`, `Rantai`, `Gir`, `Ban`, `Aki`) dalam keadaan kosong tanggal (`NULL`).
   - **Row Level Security (RLS)** agar publik/anonim tidak bisa membaca atau mengubah data apa pun.
   - Bucket Storage **privat** bernama `receipts` untuk foto nota.
   - Sinkronisasi Realtime antara HP dan laptop.

### Langkah 3: Kunci Akses ke Satu Pengguna (Passcode Tunggal)
Agar tidak ada form login/daftar publik, aplikasi memakai **satu akun tunggal** di balik layar yang password-nya berfungsi sebagai **Passcode Bengkel** Anda:
1. Di sidebar kiri Supabase, buka **Authentication** → **Providers** → klik **Email**.
2. Matikan/nonaktifkan **Confirm email** jika ingin cepat, lalu **MATIKAN** opsi **Allow new users to sign up** (ada di **Authentication** → **Sign In / Providers** atau **Authentication** → **Settings** → matikan *Enable Signups*). Ini menjamin orang lain tidak bisa mendaftar!
3. Sekarang buka **Authentication** → **Users** → klik **Add user** → **Create new user**:
   - **Email**: `owner@motobi200.app`
   - **Password**: isi Passcode rahasia pilihan Anda (minimal 6 karakter, misal `200evo!99` atau PIN panjang).
   - Centang **Auto Confirm User**, lalu klik **Create user**.

### Langkah 4: Ambil URL dan API Keys Supabase
1. Buka **Project Settings** (ikon roda gigi di kiri bawah) → **API**.
2. Catat 3 nilai ini:
   - **Project URL** (`https://xxxx.supabase.co`) → untuk `VITE_SUPABASE_URL` dan `SUPABASE_URL`.
   - **anon / public key** → untuk `VITE_SUPABASE_ANON_KEY`.
   - **service_role key** (klik *Reveal*) → **RAHASIA**, hanya untuk cron pengingat Web Push (`SUPABASE_SERVICE_ROLE_KEY`), JANGAN pernah taruh di `VITE_*`!

---

## Panduan Setup Web Push (Opsional tapi Direkomendasikan)

1. Di terminal folder proyek, buat sepasang kunci VAPID gratis:
   ```bash
   npx web-push generate-vapid-keys
   ```
2. Anda akan mendapat `Public Key` dan `Private Key`.
   - Masukkan `Public Key` ke `VITE_VAPID_PUBLIC_KEY` dan `VAPID_PUBLIC_KEY`.
   - Masukkan `Private Key` ke `VAPID_PRIVATE_KEY` (khusus server/cron, jangan di `VITE_*`).

> **Catatan khusus iPhone (iOS):** Di iPhone/iPad, notifikasi Web Push **hanya berjalan jika aplikasi dipasang ke Layar Utama** (*Share* → *Tambah ke Layar Utama / Add to Home Screen*) dan menggunakan **iOS 16.4 atau lebih baru**. Setelah terpasang, buka aplikasi dari ikon di Layar Utama, masuk ke tab **Sistem**, lalu tekan **Aktifkan Pengingat Push**.

---

## Cara Menjalankan di Laptop (Lokal)

1. Salin `.env.example` menjadi `.env`:
   ```bash
   cp .env.example .env
   ```
2. Isi `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_OWNER_EMAIL` (`owner@motobi200.app`), dan `VITE_VAPID_PUBLIC_KEY` di `.env`.
3. Install & jalankan:
   ```bash
   npm install
   npm run dev
   ```
4. Buka browser ke URL yang muncul, masukkan Passcode yang Anda buat di Langkah 3 Supabase.

---

## Langkah Deploy ke Hosting Gratis

### Opsi A: Vercel (Paling Praktis — Termasuk Cron Web Push Otomatis)
1. Upload proyek ini ke repository **GitHub** (bisa dibuat *Private*).
2. Buka [https://vercel.com](https://vercel.com) → **Add New Project** → pilih repo GitHub Anda.
3. Framework Preset otomatis terdeteksi **Vite**.
4. Buka bagian **Environment Variables** dan tambahkan:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_OWNER_EMAIL` (`owner@motobi200.app`)
   - `VITE_VAPID_PUBLIC_KEY`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `VAPID_PUBLIC_KEY`
   - `VAPID_PRIVATE_KEY`
   - `VAPID_SUBJECT` (`mailto:owner@motobi200.app`)
   - `CRON_SECRET` (string acak panjang)
5. Klik **Deploy**. File `vercel.json` otomatis menjalankan `/api/cron/check-service-reminders` setiap hari jam **08:00 WIB**.

### Opsi B: Cloudflare Pages atau Netlify (Plus GitHub Actions Cron)
1. Hubungkan repo GitHub Anda ke **Cloudflare Pages** atau **Netlify**.
   - Build command: `npm run build`
   - Output directory: `dist`
2. Masukkan 4 variabel frontend (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_OWNER_EMAIL`, `VITE_VAPID_PUBLIC_KEY`) di pengaturan Environment Variables hosting.
3. Untuk pengingat Web Push harian, buka repo GitHub → **Settings** → **Secrets and variables** → **Actions**, tambahkan `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`. Workflow `.github/workflows/service-reminders.yml` akan jalan otomatis setiap hari jam 08:00 WIB.

---

## Cara Pasang ke Layar Utama HP (PWA)

- **Android (Chrome):** Buka URL web → menu titik tiga (⋮) → **Tambahkan ke layar utama / Install app**.
- **iPhone (Safari, iOS 16.4+):** Buka URL web di Safari → tombol **Share** (kotak dengan panah ke atas) → **Tambah ke Layar Utama / Add to Home Screen**.

Masukkan Passcode satu kali di HP dan satu kali di laptop. Setelah itu kedua perangkat otomatis tersinkronisasi secara real-time.
