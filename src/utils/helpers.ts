import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { isNativeAndroid, shareOrDownloadBase64 } from './nativeBridge';

export function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

function triggerAnchorDownload(href: string, filename: string, revoke = false) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  if (revoke) {
    setTimeout(() => URL.revokeObjectURL(href), 3000);
  }
}

export function downloadBlob(blob: Blob, filename: string) {
  if (isNativeAndroid()) {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (result) {
        void shareOrDownloadBase64(result, filename);
      }
    };
    reader.onerror = () => {
      const url = URL.createObjectURL(blob);
      triggerAnchorDownload(url, filename, true);
    };
    reader.readAsDataURL(blob);
    return;
  }
  const url = URL.createObjectURL(blob);
  triggerAnchorDownload(url, filename, true);
}

export function downloadDataUrl(dataUrl: string, filename: string) {
  if (isNativeAndroid()) {
    void shareOrDownloadBase64(dataUrl, filename);
    return;
  }
  triggerAnchorDownload(dataUrl, filename, false);
}

export async function dataUrlToFile(
  dataUrl: string,
  filename: string,
  mimeType?: string
): Promise<File> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return new File([blob], filename, { type: mimeType || blob.type });
}

export async function blobToFile(blob: Blob, filename: string): Promise<File> {
  return new File([blob], filename, { type: blob.type });
}

/**
 * Generates a realistic sample photo with a distinct solid studio background
 * and crisp subject + text so users can test Upscaler, BG Remover, Compressor, and OCR in 1 click.
 */
export async function createSampleImageFile(mode: 'portrait' | 'document' = 'portrait'): Promise<File> {
  const canvas = document.createElement('canvas');
  if (mode === 'document') {
    canvas.width = 720;
    canvas.height = 480;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 34px Inter, Arial, sans-serif';
    ctx.fillText('INVOICE & RECEIPT #2026-089', 56, 95);

    ctx.fillStyle = '#334155';
    ctx.font = '24px Inter, Arial, sans-serif';
    ctx.fillText('Aura By Juxxx — Productivity Workspace', 56, 145);
    ctx.fillText('Date: 28 November 2026', 56, 185);
    ctx.fillText('Plan: Enterprise All-in-One Studio', 56, 235);
    ctx.fillText('Total Paid: IDR 1.500.000 (LUNAS)', 56, 285);
    ctx.fillText('Verification Code: JUXXX-9941-X', 56, 335);

    ctx.fillStyle = '#4F46E5';
    ctx.font = 'bold 22px Inter, Arial, sans-serif';
    ctx.fillText('Thank you for using 100% Local Processing!', 56, 405);
  } else {
    canvas.width = 480;
    canvas.height = 600;
    const ctx = canvas.getContext('2d')!;

    // Uniform light green-teal studio background (easy for chroma/flood background removal)
    ctx.fillStyle = '#D8F3DC';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw a stylized portrait silhouette (shoulders + suit + face + glasses)
    // Suit / shoulders
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.ellipse(240, 560, 175, 145, 0, Math.PI, 0, false);
    ctx.closePath();
    ctx.fill();

    // White shirt collar / tie
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(200, 420);
    ctx.lineTo(280, 420);
    ctx.lineTo(240, 520);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#4F46E5';
    ctx.beginPath();
    ctx.moveTo(232, 435);
    ctx.lineTo(248, 435);
    ctx.lineTo(254, 535);
    ctx.lineTo(240, 555);
    ctx.lineTo(226, 535);
    ctx.closePath();
    ctx.fill();

    // Neck
    ctx.fillStyle = '#F1C27D';
    ctx.fillRect(212, 355, 56, 75);

    // Head
    ctx.fillStyle = '#FFDBAC';
    ctx.beginPath();
    ctx.ellipse(240, 255, 88, 110, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hair
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.ellipse(240, 175, 92, 52, 0, Math.PI, 0, false);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(165, 200, 22, 0, Math.PI * 2);
    ctx.arc(315, 200, 22, 0, Math.PI * 2);
    ctx.fill();

    // Eyes & Smile
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(206, 245, 8, 0, Math.PI * 2);
    ctx.arc(274, 245, 8, 0, Math.PI * 2);
    ctx.fill();

    // Glasses frame
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.strokeRect(180, 226, 52, 36);
    ctx.strokeRect(248, 226, 52, 36);
    ctx.beginPath();
    ctx.moveTo(232, 244);
    ctx.lineTo(248, 244);
    ctx.stroke();

    // Smile
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(240, 292, 26, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    // Subtle badge
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(305, 505, 16, 0, Math.PI * 2);
    ctx.fill();
  }

  return new Promise<File>((resolve) => {
    canvas.toBlob((blob) => {
      resolve(
        new File(
          [blob!],
          mode === 'document' ? 'sample-invoice-ocr.png' : 'sample-portrait-studio.png',
          { type: 'image/png' }
        )
      );
    }, 'image/png');
  });
}

/**
 * Generates a 3-page sample PDF file using pdf-lib for instant 1-click testing
 */
export async function createSamplePdfFile(name = 'Dokumen-Sampel-AuraByJuxxx.pdf'): Promise<File> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle('Proposal & Laporan Proyek Aura By Juxxx 2026');
  pdfDoc.setAuthor('Aura By Juxxx');
  pdfDoc.setSubject('Dokumen Uji Coba PDF Powerhouse');

  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const pagesData = [
    {
      title: 'HALAMAN 1: RINGKASAN EKSEKUTIF',
      subtitle: 'Dokumen Sampel Resmi — Aura By Juxxx PDF Powerhouse',
      body: [
        'Dokumen ini dibuat secara otomatis di browser Anda untuk memudahkan uji coba:',
        '1. Merge & Split PDF (Gabung atau pisahkan halaman 1, 2, dan 3)',
        '2. Compress PDF (Optimasi struktur objek PDF)',
        '3. Konversi PDF ke Gambar (JPG/PNG) atau Ekstrak Teks',
        '4. Organize & Rotate PDF (Putar orientasi halaman & tambah nomor halaman)',
        '5. E-Sign & Stamp PDF (Bubuhkan tanda tangan digital di bagian bawah)'
      ]
    },
    {
      title: 'HALAMAN 2: DATA & TABEL ANGGARAN',
      subtitle: 'Rincian Implementasi Sistem Produktivitas Terpadu',
      body: [
        'Komponen 01 : Modul AI Image Upscaler & Enhancer — Status: Aktif (100% Client-Side)',
        'Komponen 02 : Modul AI Background Remover & Pas Foto — Status: Aktif',
        'Komponen 03 : Modul PDF Powerhouse (Merge/Split/Sign) — Status: Aktif',
        'Komponen 04 : Modul Audio, Video & GIF Studio — Status: Aktif',
        'Total Penghematan Server: Rp 0 / bulan (Zero Cloud Upload Architecture)'
      ]
    },
    {
      title: 'HALAMAN 3: LEMBAR PENGESAHAN & TANDA TANGAN',
      subtitle: 'Silakan gunakan menu E-Sign PDF untuk menandatangani halaman ini',
      body: [
        'Dengan ini dinyatakan bahwa seluruh dokumen telah diverifikasi secara lokal.',
        'Privasi Terjamin: File tidak pernah meninggalkan perangkat Anda.',
        '',
        'Tempat & Tanggal : Jakarta, 28 November 2026',
        'Penanggung Jawab : ____________________________'
      ]
    }
  ];

  for (let i = 0; i < pagesData.length; i++) {
    const page = pdfDoc.addPage([595.28, 841.89]); // A4
    const { height } = page.getSize();
    const item = pagesData[i];

    // Header Banner
    page.drawRectangle({
      x: 40,
      y: height - 110,
      width: 515,
      height: 65,
      color: rgb(0.95, 0.96, 1)
    });

    page.drawText(item.title, {
      x: 56,
      y: height - 72,
      size: 16,
      font: fontBold,
      color: rgb(0.18, 0.2, 0.55)
    });

    page.drawText(item.subtitle, {
      x: 56,
      y: height - 94,
      size: 10.5,
      font: fontRegular,
      color: rgb(0.35, 0.4, 0.5)
    });

    let yPos = height - 160;
    for (const line of item.body) {
      page.drawText(line, {
        x: 56,
        y: yPos,
        size: 11.5,
        font: fontRegular,
        color: rgb(0.12, 0.15, 0.2)
      });
      yPos -= 28;
    }

    // Signature box on page 3
    if (i === 2) {
      page.drawRectangle({
        x: 56,
        y: 160,
        width: 240,
        height: 110,
        borderColor: rgb(0.6, 0.65, 0.78),
        borderWidth: 1.5
      });
      page.drawText('Area Tanda Tangan / Stempel E-Sign', {
        x: 72,
        y: 250,
        size: 9.5,
        font: fontBold,
        color: rgb(0.4, 0.45, 0.6)
      });
    }
  }

  const bytes = await pdfDoc.save();
  return new File([bytes as unknown as BlobPart], name, { type: 'application/pdf' });
}

/**
 * Encodes an AudioBuffer into a standard 16-bit PCM WAV Blob
 */
export function encodeWAV(audioBuffer: AudioBuffer): Blob {
  const numChannels = Math.min(audioBuffer.numberOfChannels, 2);
  const sampleRate = audioBuffer.sampleRate;
  const format = 1; // PCM
  const bitDepth = 16;

  const samples = audioBuffer.length;
  const blockAlign = (numChannels * bitDepth) / 8;
  const byteRate = sampleRate * blockAlign;
  const dataSize = samples * blockAlign;

  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, format, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(audioBuffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < samples; i++) {
    for (let c = 0; c < numChannels; c++) {
      const s = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * Pure TypeScript Animated GIF89a Encoder (3-3-2 RGB Global Palette + LZW compression)
 */
export function encodeGIF89a(frames: ImageData[], delayMs: number): Blob {
  if (frames.length === 0) return new Blob([], { type: 'image/gif' });
  const width = frames[0].width;
  const height = frames[0].height;
  const delayCs = Math.max(2, Math.round(delayMs / 10));

  const out: number[] = [];
  const writeBytes = (...bytes: number[]) => out.push(...bytes);
  const writeStr = (s: string) => {
    for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
  };
  const writeU16 = (v: number) => {
    out.push(v & 0xff, (v >> 8) & 0xff);
  };

  // Header
  writeStr('GIF89a');
  writeU16(width);
  writeU16(height);
  // Global color table flag (1), color res (7), sort (0), size of GCT = 7 (256 colors) -> 0xF7
  writeBytes(0xf7, 0, 0);

  // Build 256-color 3-3-2 RGB global palette
  for (let i = 0; i < 256; i++) {
    const r = Math.round(((i >> 5) & 0x07) * (255 / 7));
    const g = Math.round(((i >> 2) & 0x07) * (255 / 7));
    const b = Math.round((i & 0x03) * (255 / 3));
    writeBytes(r, g, b);
  }

  // Netscape 2.0 Application Extension for infinite looping
  writeBytes(0x21, 0xff, 0x0b);
  writeStr('NETSCAPE2.0');
  writeBytes(0x03, 0x01, 0x00, 0x00, 0x00);

  // LZW compress helper for 8-bit indexed pixels
  const lzwEncode = (indexedPixels: Uint8Array): number[] => {
    const minCodeSize = 8;
    const clearCode = 1 << minCodeSize;
    const endCode = clearCode + 1;

    const bytesOut: number[] = [minCodeSize];
    let subBlock: number[] = [];
    let bitBuffer = 0;
    let bitCount = 0;

    const flushByte = (b: number) => {
      subBlock.push(b);
      if (subBlock.length === 255) {
        bytesOut.push(255, ...subBlock);
        subBlock = [];
      }
    };

    const writeCode = (code: number, size: number) => {
      bitBuffer |= code << bitCount;
      bitCount += size;
      while (bitCount >= 8) {
        flushByte(bitBuffer & 0xff);
        bitBuffer >>= 8;
        bitCount -= 8;
      }
    };

    let codeSize = minCodeSize + 1;
    let nextCode = endCode + 1;
    let dict = new Map<number, number>();

    writeCode(clearCode, codeSize);

    let prefix = indexedPixels[0];
    for (let i = 1; i < indexedPixels.length; i++) {
      const c = indexedPixels[i];
      const key = (prefix << 8) | c;
      const found = dict.get(key);
      if (found !== undefined) {
        prefix = found;
      } else {
        writeCode(prefix, codeSize);
        if (nextCode < 4096) {
          dict.set(key, nextCode++);
          if (nextCode > 1 << codeSize && codeSize < 12) {
            codeSize++;
          }
        } else {
          writeCode(clearCode, codeSize);
          dict.clear();
          codeSize = minCodeSize + 1;
          nextCode = endCode + 1;
        }
        prefix = c;
      }
    }

    writeCode(prefix, codeSize);
    writeCode(endCode, codeSize);

    if (bitCount > 0) {
      flushByte(bitBuffer & 0xff);
    }
    if (subBlock.length > 0) {
      bytesOut.push(subBlock.length, ...subBlock);
    }
    bytesOut.push(0); // Block terminator
    return bytesOut;
  };

  for (const frame of frames) {
    // Graphic Control Extension
    writeBytes(0x21, 0xf9, 0x04, 0x00);
    writeU16(delayCs);
    writeBytes(0x00, 0x00);

    // Image Descriptor
    writeBytes(0x2c);
    writeU16(0);
    writeU16(0);
    writeU16(width);
    writeU16(height);
    writeBytes(0x00);

    // Quantize pixels to 3-3-2 palette index
    const data = frame.data;
    const indexed = new Uint8Array(width * height);
    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      const r = data[i] >> 5;
      const g = data[i + 1] >> 5;
      const b = data[i + 2] >> 6;
      indexed[p] = (r << 5) | (g << 2) | b;
    }

    const compressed = lzwEncode(indexed);
    for (let i = 0; i < compressed.length; i++) {
      out.push(compressed[i]);
    }
  }

  // Trailer
  writeBytes(0x3b);
  return new Blob([new Uint8Array(out) as unknown as BlobPart], { type: 'image/gif' });
}

