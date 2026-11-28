# Aura By Juxxx — All-in-One AI Image Upscaler, PDF Powerhouse & Productivity Suite

Platform web multiguna **21-in-1** karya **Juxxx** dengan arsitektur **100% Client-Side Local Processing** (tanpa biaya server, privasi dokumen aman, dan siap di-deploy ke **Vercel** dalam 1 klik).

## Daftar 21 Fitur Utama
1. **Image & AI Studio (6 Fitur):**
   - AI Image Upscaler & Enhancer (2x & 4x Ultra HD + Before/After Split Slider)
   - AI Background Remover & Pas Foto Studio (Merah `#DB1514`, Biru `#0054A6`, Transparan PNG)
   - Smart Batch Image Compressor (WebP/JPG + Unduh `.ZIP`)
   - Batch Image Converter (`PNG`, `JPG`, `WebP`, `ICO`, `SVG`)
   - Resize, Crop & Watermark Studio (Preset Pas Foto 3×4, 4×6, Instagram, YouTube)
   - AI OCR — Image to Text Extractor (Bahasa Indonesia & Inggris via Tesseract.js)
2. **PDF Powerhouse (6 Fitur):**
   - Merge & Split PDF
   - Compress & Optimize PDF
   - Konversi PDF 2 Arah (`Gambar ↔ PDF`, `PDF → Word .DOC`, `Teks → PDF`)
   - Organize, Rotate & Nomor Halaman Otomatis PDF
   - E-Sign & Stamp PDF (Kanvas Tanda Tangan Digital Interaktif)
   - Protect, Watermark & Metadata PDF
3. **Audio, Video & Media Studio (4 Fitur):**
   - Video to Audio WAV Extractor & Gain Booster + Waveform Visualizer
   - Video Compressor & Trimmer (WhatsApp/Discord Ready)
   - Video to Animated GIF89a Maker
   - Screen & Voice Studio Recorder
4. **Daily Productivity & Data Tools (5 Fitur):**
   - QR Code Studio (URL, Wi-Fi Auto-Connect, WhatsApp Direct Chat + Custom Badge Logo)
   - Text Analyzer, Case Converter & Side-by-Side Diff Checker
   - Data Studio (`JSON ↔ CSV ↔ Excel .XLS`)
   - Unit, Currency & World Timezone Meeting Planner
   - Cryptographic Password, UUID v4, Base64 & SHA-256 Generator

---

## Cara Deploy ke Vercel

### Cara 1: Melalui GitHub + Dashboard Vercel (Disarankan)
1. Push folder proyek ini ke repositori GitHub Anda:
   ```bash
   git init
   git add .
   git commit -m "feat: initial release AuraTools 21-in-1 studio"
   git branch -M main
   git remote add origin https://github.com/USERNAME/REPO.git
   git push -u origin main
   ```
2. Buka [vercel.com/new](https://vercel.com/new) dan pilih repositori GitHub Anda.
3. Vercel akan otomatis membaca file `vercel.json` (`Framework: Vite`, `Build Command: npm run build`, `Output Directory: dist`).
4. Klik **Deploy** — aplikasi langsung online!

### Cara 2: Deploy Langsung dari Terminal (Vercel CLI)
Jalankan perintah berikut di terminal pada folder `d:\WEB MULTIGUNA`:
```bash
npx vercel --prod
```

