# KelasDigitalku (Web & Windows PWA)

KelasDigitalku adalah ruang belajar dan produktivitas sekolah berbasis **React + TypeScript + Vite + PWA** yang berjalan ringan di **browser web** maupun sebagai **aplikasi Windows** (cukup klik *Install* di Edge/Chrome), dengan penyimpanan offline otomatis di **IndexedDB** (via Dexie.js).

## Fitur Utama

- **Dashboard Harian**: ringkasan PR/tugas belum selesai, tenggat dekat, tugas kelompok aktif, dan jadwal pelajaran hari ini.
- **Modul Akademik Lengkap (Offline IndexedDB)**: Jadwal Pelajaran, PR dan Tugas, Jadwal Piket, Jadwal Seragam, Buku yang Dibawa (termasuk saran otomatis dari jadwal), Buku yang Dikumpulkan, dan Tugas Kelompok.
- **CatatanKu**: pustaka dokumen lokal, template dokumen sekolah (`.docx`), impor/ekspor `.docx`, editor teks kaya dengan ribbon ala Word, Navigation Pane, dan AutoSave.
- **Installable PWA**: bekerja offline berkat Service Worker dan dapat dipasang langsung ke Start Menu & Taskbar Windows tanpa Rust atau installer berat.

## Cara Menjalankan

Cukup gunakan **Node.js** (tanpa perlu Rust atau C++ Build Tools):

```powershell
npm install
npm run dev
```

Buka alamat yang muncul (default `http://localhost:5173`).

## Build Produksi & Preview PWA

```powershell
npm run build
npm run preview
```

## Cara Pasang sebagai Aplikasi Windows

1. Buka aplikasi yang sudah dideploy (misalnya di Cloudflare Pages / Vercel) atau lewat `npm run preview` di **Microsoft Edge** atau **Google Chrome**.
2. Klik tombol **Install Aplikasi** di pojok kanan atas aplikasi (atau ikon *Install* di bilah alamat browser).
3. KelasDigitalku akan terpasang di Start Menu/Taskbar dan berjalan dalam jendela desktop sendiri secara offline.
