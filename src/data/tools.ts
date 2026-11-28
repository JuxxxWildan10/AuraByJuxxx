import { ToolMetadata } from '../types';

export const CATEGORY_INFO = {
  all: {
    label: 'Semua Fitur',
    description: 'Seluruh 21+ perangkat produktivitas, AI Image, PDF, dan Media dalam satu workspace.'
  },
  image: {
    label: 'Image & AI Studio',
    description: 'AI Upscaler, penghapus background pas foto, kompresi pintar, OCR, dan batch editor.'
  },
  pdf: {
    label: 'PDF Powerhouse',
    description: 'Gabung, pisah, kompres, tanda tangan digital, konversi 2 arah, dan manajemen halaman PDF.'
  },
  media: {
    label: 'Audio, Video & Media',
    description: 'Ekstrak audio MP3/WAV, pemotong & kompresor video, pembuat GIF, dan perekam layar.'
  },
  productivity: {
    label: 'Productivity & Data',
    description: 'QR Studio, analisis teks & diff checker, konversi JSON/CSV/Excel, kalkulator unit & keamanan.'
  }
} as const;

export const TOOLS: ToolMetadata[] = [
  // ================= 1. IMAGE & AI STUDIO =================
  {
    id: 'upscaler',
    title: 'AI Image Upscaler & Enhancer',
    shortTitle: 'AI Upscaler',
    subtitle: 'Perbesar resolusi foto 2x hingga 4x lebih tajam dengan algoritma Super-Resolution & Unsharp Mask.',
    category: 'image',
    badge: 'AI Populer',
    iconName: 'Sparkles',
    accent: 'from-violet-500 to-indigo-600',
    accepts: ['image'],
    outputs: ['image'],
    keywords: ['upscale', 'hd', 'resolusi', 'tajam', 'enhance', '4k', '2x', '4x', 'foto buram'],
    popular: true
  },
  {
    id: 'bg-remover',
    title: 'AI Background Remover & Pas Foto',
    shortTitle: 'Hapus Background',
    subtitle: 'Hapus latar belakang otomatis & ganti warna backdrop (Merah/Biru Pas Foto, Transparan, Custom).',
    category: 'image',
    badge: 'Pas Foto',
    iconName: 'Eraser',
    accent: 'from-fuchsia-500 to-pink-600',
    accepts: ['image'],
    outputs: ['image'],
    keywords: ['hapus background', 'remove bg', 'pas foto', 'latar merah', 'latar biru', 'transparan', 'png'],
    popular: true
  },
  {
    id: 'image-compressor',
    title: 'Smart Image Compressor',
    shortTitle: 'Kompres Gambar',
    subtitle: 'Perkecil ukuran file JPG, PNG, dan WebP hingga 85% secara massal tanpa terlihat pecah.',
    category: 'image',
    badge: 'Batch ZIP',
    iconName: 'Minimize2',
    accent: 'from-emerald-500 to-teal-600',
    accepts: ['image'],
    outputs: ['image'],
    keywords: ['kompres', 'compress', 'perkecil ukuran', 'kb', 'mb', 'cpns', 'optimasi gambar'],
    popular: true
  },
  {
    id: 'image-converter',
    title: 'Batch Image Converter',
    shortTitle: 'Konversi Format Gambar',
    subtitle: 'Ubah format puluhan gambar sekaligus ke PNG, JPG, WebP, AVIF, ICO, atau SVG.',
    category: 'image',
    iconName: 'RefreshCw',
    accent: 'from-sky-500 to-blue-600',
    accepts: ['image'],
    outputs: ['image'],
    keywords: ['convert', 'ubah format', 'webp ke jpg', 'png ke jpg', 'heic', 'ico', 'svg']
  },
  {
    id: 'image-editor',
    title: 'Resize, Crop & Watermark Studio',
    shortTitle: 'Resize & Watermark',
    subtitle: 'Preset ukuran Pas Foto (3x4, 4x6), Sosmed, rotasi, serta tempel watermark teks/logo sekaligus.',
    category: 'image',
    iconName: 'Crop',
    accent: 'from-amber-500 to-orange-600',
    accepts: ['image'],
    outputs: ['image'],
    keywords: ['resize', 'crop', 'potong', 'watermark', '3x4', '4x6', 'instagram', 'logo']
  },
  {
    id: 'ocr',
    title: 'OCR — Image to Text Extractor',
    shortTitle: 'OCR (Gambar ke Teks)',
    subtitle: 'Ekstrak tulisan dari foto dokumen, struk belanja, atau screenshot (Bahasa Indonesia & Inggris).',
    category: 'image',
    badge: 'AI OCR',
    iconName: 'ScanText',
    accent: 'from-cyan-500 to-blue-600',
    accepts: ['image'],
    outputs: ['text'],
    keywords: ['ocr', 'ekstrak teks', 'gambar ke teks', 'scan dokumen', 'struk', 'tesseract']
  },

  // ================= 2. PDF POWERHOUSE =================
  {
    id: 'pdf-merge-split',
    title: 'Merge & Split PDF',
    shortTitle: 'Gabung & Pisah PDF',
    subtitle: 'Gabungkan banyak file PDF jadi satu dokumen urut, atau pisahkan halaman PDF tertentu.',
    category: 'pdf',
    badge: 'Wajib',
    iconName: 'Files',
    accent: 'from-rose-500 to-red-600',
    accepts: ['pdf'],
    outputs: ['pdf'],
    keywords: ['merge pdf', 'split pdf', 'gabung pdf', 'pisah pdf', 'ilovepdf', 'ekstrak halaman'],
    popular: true
  },
  {
    id: 'pdf-compress',
    title: 'Compress & Optimize PDF',
    shortTitle: 'Kompres PDF',
    subtitle: 'Perkecil ukuran MB dokumen PDF untuk syarat unggah lamaran kerja, kampus, atau e-meterai.',
    category: 'pdf',
    badge: 'Populer',
    iconName: 'FileDown',
    accent: 'from-orange-500 to-red-600',
    accepts: ['pdf'],
    outputs: ['pdf'],
    keywords: ['kompres pdf', 'compress pdf', 'perkecil pdf', 'ukuran pdf', 'smallpdf'],
    popular: true
  },
  {
    id: 'pdf-converter',
    title: 'Konversi PDF 2 Arah (Gambar / Word / Teks)',
    shortTitle: 'Konversi PDF 2 Arah',
    subtitle: 'Ubah kumpulan foto JPG/PNG menjadi PDF rapi, atau ekstrak halaman PDF menjadi Gambar & Word/Teks.',
    category: 'pdf',
    badge: '2-Arah',
    iconName: 'FileSpreadsheet',
    accent: 'from-red-500 to-pink-600',
    accepts: ['pdf', 'image', 'text'],
    outputs: ['pdf', 'image', 'text'],
    keywords: ['jpg ke pdf', 'pdf ke jpg', 'pdf ke word', 'word ke pdf', 'image to pdf', 'pdf to image'],
    popular: true
  },
  {
    id: 'pdf-organize',
    title: 'Organize, Rotate & Nomor Halaman PDF',
    shortTitle: 'Atur & Nomor PDF',
    subtitle: 'Lihat thumbnail tiap halaman, putar halaman 90°, hapus halaman, dan beri nomor halaman otomatis.',
    category: 'pdf',
    iconName: 'LayoutGrid',
    accent: 'from-pink-500 to-rose-600',
    accepts: ['pdf'],
    outputs: ['pdf'],
    keywords: ['rotate pdf', 'putar pdf', 'nomor halaman', 'hapus halaman pdf', 'urutkan pdf']
  },
  {
    id: 'pdf-sign',
    title: 'E-Sign & Stamp PDF',
    shortTitle: 'Tanda Tangan PDF',
    subtitle: 'Gambar tanda tangan digital langsung di kanvas atau unggah stempel PNG ke dokumen PDF.',
    category: 'pdf',
    badge: 'E-Sign',
    iconName: 'PenTool',
    accent: 'from-indigo-500 to-violet-600',
    accepts: ['pdf', 'image'],
    outputs: ['pdf'],
    keywords: ['tanda tangan pdf', 'sign pdf', 'stempel pdf', 'e-sign', 'paraf'],
    popular: true
  },
  {
    id: 'pdf-security',
    title: 'Protect, Watermark & Metadata PDF',
    shortTitle: 'Proteksi & Metadata PDF',
    subtitle: 'Pasang watermark rahasia diagonal, edit metadata resmi (Author/Title), dan bersihkan struktur PDF.',
    category: 'pdf',
    iconName: 'ShieldCheck',
    accent: 'from-slate-600 to-slate-800',
    accepts: ['pdf'],
    outputs: ['pdf'],
    keywords: ['password pdf', 'protect pdf', 'unlock pdf', 'metadata pdf', 'watermark pdf']
  },

  // ================= 3. AUDIO, VIDEO & MEDIA =================
  {
    id: 'media-converter',
    title: 'Video to Audio Extractor & Converter',
    shortTitle: 'Video ke MP3/WAV',
    subtitle: 'Ekstrak trek suara jernih (WAV / WebM Audio) dari file video MP4/MOV lengkap dengan visualisasi gelombang.',
    category: 'media',
    badge: 'Instan',
    iconName: 'Music',
    accent: 'from-purple-500 to-indigo-600',
    accepts: ['video', 'audio'],
    outputs: ['audio'],
    keywords: ['mp4 ke mp3', 'video ke audio', 'ekstrak suara', 'wav', 'audio converter']
  },
  {
    id: 'video-trimmer',
    title: 'Video Compressor & Trimmer',
    shortTitle: 'Potong & Kompres Video',
    subtitle: 'Potong durasi video dan perkecil resolusi/bitrate agar muat dikirim lewat WhatsApp, Discord, atau Email.',
    category: 'media',
    iconName: 'Scissors',
    accent: 'from-blue-500 to-indigo-600',
    accepts: ['video'],
    outputs: ['video'],
    keywords: ['potong video', 'trim video', 'kompres video', 'perkecil video', 'whatsapp']
  },
  {
    id: 'video-to-gif',
    title: 'Video to Animated GIF Maker',
    shortTitle: 'Video ke GIF',
    subtitle: 'Ubah cuplikan video pendek menjadi animasi GIF murni dengan pengaturan FPS, ukuran, dan teks meme.',
    category: 'media',
    badge: 'GIF89a',
    iconName: 'Film',
    accent: 'from-pink-500 to-purple-600',
    accepts: ['video'],
    outputs: ['image'],
    keywords: ['video ke gif', 'gif maker', 'ezgif', 'animasi gif', 'meme']
  },
  {
    id: 'screen-recorder',
    title: 'Screen, Webcam & Voice Recorder',
    shortTitle: 'Rekam Layar & Suara',
    subtitle: 'Rekam layar presentasi + mikrofon atau voice note langsung dari browser tanpa instal aplikasi.',
    category: 'media',
    iconName: 'Video',
    accent: 'from-red-500 to-orange-600',
    accepts: [],
    outputs: ['video', 'audio'],
    keywords: ['screen recorder', 'rekam layar', 'rekam suara', 'voice recorder', 'presentasi']
  },

  // ================= 4. DAILY PRODUCTIVITY & DATA =================
  {
    id: 'qr-studio',
    title: 'QR Code Studio & Scanner',
    shortTitle: 'QR Code Studio',
    subtitle: 'Buat QR Code kustom (URL, Wi-Fi otomatis, WhatsApp, vCard) dengan warna & logo tengah + pemindai QR.',
    category: 'productivity',
    badge: 'Custom Logo',
    iconName: 'QrCode',
    accent: 'from-teal-500 to-emerald-600',
    accepts: ['image', 'text'],
    outputs: ['image'],
    keywords: ['qr code', 'barcode', 'wifi qr', 'whatsapp qr', 'scan qr'],
    popular: true
  },
  {
    id: 'text-studio',
    title: 'Text Analyzer, Case & Diff Checker',
    shortTitle: 'Text & Diff Studio',
    subtitle: 'Hitung kata/karakter, waktu baca, ubah format huruf, rapikan baris, dan bandingkan 2 teks (Diff).',
    category: 'productivity',
    iconName: 'FileText',
    accent: 'from-indigo-500 to-blue-600',
    accepts: ['text'],
    outputs: ['text'],
    keywords: ['hitung kata', 'word counter', 'diff checker', 'uppercase', 'lowercase', 'bandingkan teks']
  },
  {
    id: 'data-converter',
    title: 'Data Studio (JSON ↔ CSV ↔ Excel)',
    shortTitle: 'JSON ↔ CSV ↔ Excel',
    subtitle: 'Ubah data JSON atau CSV menjadi tabel Excel (.xlsx/.xls) rapi, validasi JSON, dan preview tabel interaktif.',
    category: 'productivity',
    iconName: 'Table',
    accent: 'from-emerald-600 to-green-600',
    accepts: ['text'],
    outputs: ['text'],
    keywords: ['json ke excel', 'csv ke excel', 'json formatter', 'csv viewer', 'tabel']
  },
  {
    id: 'unit-converter',
    title: 'Unit, Currency & World Timezone',
    shortTitle: 'Unit, Kurs & Waktu',
    subtitle: 'Konversi satuan lengkap, kalkulator mata uang (IDR/USD/EUR/SGD), dan pencocok jam rapat lintas zona waktu.',
    category: 'productivity',
    iconName: 'Globe',
    accent: 'from-amber-500 to-yellow-600',
    accepts: [],
    outputs: [],
    keywords: ['konversi satuan', 'kurs', 'mata uang', 'timezone', 'wib', 'utc', 'kalkulator']
  },
  {
    id: 'security-tools',
    title: 'Password, Hash & UUID Generator',
    shortTitle: 'Password & Hash',
    subtitle: 'Generator password kriptografi aman, cek estimasi waktu retas, UUID v4 massal, Base64, dan SHA-256.',
    category: 'productivity',
    iconName: 'KeyRound',
    accent: 'from-slate-700 to-indigo-700',
    accepts: ['text'],
    outputs: ['text'],
    keywords: ['password generator', 'uuid', 'sha256', 'base64', 'enkripsi', 'keamanan']
  }
];

