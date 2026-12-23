# Aura By Juxxx v2.0 — 27-in-1 Personal Super App (Offline PWA)

Platform aplikasi personal **27-in-1** karya **Juxxx** dengan arsitektur **100% Client-Side Local-First & Offline PWA** — dapat dipasang di layar utama HP Android/iOS maupun desktop seperti aplikasi native tanpa biaya server dan privasi data terjaga.

## Daftar 27 Fitur Utama

### 0. Personal & Daily OS (5 Fitur Baru v2.0)
- **Quick Capture & Snippet Vault** — catatan cepat, link otomatis, potongan kode & prompt AI (offline)
- **Tracker Uang Jajan 1-Baris & Split Bill** — parser natural (`kopi 22k qris`), hitung *Jatah Aman Hari Ini*, langganan bulanan, & ringkasan patungan WA
- **Focus Cockpit & Ambient Sound Mixer** — Top 3 target harian, timer Pomodoro/Deep Work + chime, serta 4 suara ambient Web Audio API offline
- **Habit Streak & "Kapan Terakhir...?"** — tracker kebiasaan 7 hari + countdown perawatan rutin (oli motor, kos, laptop)
- **Dev & Campus Studio** — JWT Decoder lokal, Regex Tester preset Indonesia, Color & Tailwind Shades generator, serta Markdown → Print PDF

### 1. Image & AI Studio (7 Fitur)
- **AI Image Upscaler & Enhancer** (2x & 4x + Before/After Slider)
- **AI Background Remover & Pas Foto** — **Mode Cepat** (pas foto latar polos offline) & **Mode AI Presisi** (neural segmentation untuk foto outdoor/ramai)
- **AI Privacy & Sensor Dokumen (KTP/Ijazah)** *(Baru v2.0)* — deteksi otomatis NIK/HP/Email via OCR + kotak sensor manual touch/mouse (Pixelate, Blur, Solid)
- **Smart Batch Image Compressor** (WebP/JPG + `.ZIP`)
- **Batch Image Converter** (`PNG`, `JPG`, `WebP`, `ICO`, `SVG`)
- **Resize, Crop & Watermark Studio**
- **AI OCR — Image to Text Extractor** (Tesseract.js)

### 2. PDF Powerhouse (6 Fitur)
- Merge & Split PDF, Compress PDF, Konversi 2 Arah (`Gambar ↔ PDF`, `PDF → Word`), Organize/Rotate/Nomor Halaman, E-Sign & Stamp, Protect/Watermark/Metadata

### 3. Audio, Video & Media Studio (4 Fitur)
- Video to Audio WAV Extractor, Video Compressor & Trimmer, Video to GIF89a, Screen & Voice Recorder

### 4. Daily Productivity & Data Tools (5 Fitur)
- QR Code Studio, Text Analyzer & Diff Checker, Data Studio (`JSON ↔ CSV ↔ Excel`), Unit/Currency/Timezone, Password/Hash/UUID Generator

---

## Install ke HP (PWA Offline) & Backup Data
- **Android (Chrome):** Buka situs → tap menu **⋮** → **Install app / Tambahkan ke layar utama**.
- **iPhone (Safari):** Buka situs → tap **Bagikan (Share)** → **Tambah ke Layar Utama**.
- **Backup & Restore:** Tap tombol **Backup & App** (desktop) atau tab **App** di navigasi bawah (HP) untuk export/restore seluruh data personal ke file `.json`.

## Pengembangan & Deploy ke Vercel
```bash
npm install
npm run dev      # server lokal
npm run build    # build produksi + generate sw.js & manifest.webmanifest
npx vercel --prod
```
