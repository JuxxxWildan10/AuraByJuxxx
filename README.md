# Aura By Juxxx v2.5 — 28-in-1 Personal Super App (Android APK & Offline PWA)

Platform aplikasi personal **28-in-1** karya **Juxxx** dengan arsitektur **100% Local-First** — tersedia sebagai **APK Android Native** (Capacitor 7 + GPS native) maupun **Offline PWA**.

## Download APK Android (Otomatis Build via GitHub Actions)
- **Link Download Terbaru:** [Aura By Juxxx APK (Latest Release)](https://github.com/JuxxxWildan10/AuraByJuxxx/releases/tag/latest-apk)
- Setiap `push` ke branch `main`, GitHub Actions otomatis membangun `Aura-By-Juxxx.apk` dan memperbarui release `latest-apk`.

## Daftar 28 Fitur Utama

### 0. Personal & Daily OS (6 Fitur)
- **Aura Run & Ride Tracker (GPS ala Strava)** *(Baru v2.5)* — lacak lari/jalan/sepeda dengan GPS native Android/Web, peta Leaflet live & mode track offline, split per km, export `.GPX`, dan **Kartu Story 1080×1920 PNG (Transparan / Dark Neon / Sunset)**.
- **Quick Capture & Snippet Vault** — catatan cepat, link otomatis, snippet kode & prompt AI.
- **Tracker Uang Jajan 1-Baris & Split Bill** — parser natural (`kopi 22k qris`), hitung *Jatah Aman Hari Ini*, langganan bulanan, & ringkasan patungan WA.
- **Focus Cockpit & Ambient Sound Mixer** — Top 3 target harian, Pomodoro/Deep Work timer + chime, & 4 suara ambient offline.
- **Habit Streak & "Kapan Terakhir...?"** — tracker kebiasaan 7 hari + countdown perawatan rutin.
- **Dev & Campus Studio** — JWT Decoder, Regex Tester preset Indonesia, Color & Tailwind Shades, & Markdown → Print PDF.

### 1. Image & AI Studio (7 Fitur)
- AI Image Upscaler, AI Background Remover (Mode Cepat + Mode AI Presisi), AI Privacy & Sensor Dokumen (KTP/Ijazah), Smart Batch Compressor, Batch Converter, Resize/Crop/Watermark, & OCR.

### 2. PDF Powerhouse (6 Fitur)
- Merge & Split PDF, Compress PDF, Konversi 2 Arah, Organize/Rotate/Nomor Halaman, E-Sign & Stamp, Protect/Watermark/Metadata.

### 3. Audio, Video & Media Studio (4 Fitur)
- Video to Audio WAV Extractor, Video Compressor & Trimmer, Video to GIF89a, Screen & Voice Recorder.

### 4. Daily Productivity & Data Tools (5 Fitur)
- QR Code Studio, Text Analyzer & Diff Checker, Data Studio (`JSON ↔ CSV ↔ Excel`), Unit/Currency/Timezone, Password/Hash/UUID Generator.

## Pengembangan
```bash
npm install
npm run build        # build web + sw.js
npx cap sync android # sinkronisasi aset ke proyek Android native
```
