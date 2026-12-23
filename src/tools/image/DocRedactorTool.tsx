import React, { useEffect, useRef, useState } from 'react';
import { createWorker } from 'tesseract.js';
import {
  EyeOff,
  Download,
  Undo2,
  Trash2,
  ScanSearch,
  Upload,
  ShieldAlert,
  CheckCircle2
} from 'lucide-react';
import { SharedFilePayload, ToolId } from '../../types';
import {
  createSampleImageFile,
  dataUrlToFile,
  downloadDataUrl
} from '../../utils/helpers';
import { ChainWorkflowBar } from '../../components/ChainWorkflowBar';

interface DocRedactorToolProps {
  sharedFile: SharedFilePayload | null;
  onContinueToTool: (targetToolId: ToolId, payload: SharedFilePayload) => void;
  onLogActivity: (action: string, fileName: string) => void;
}

type RedactStyle = 'blur' | 'mosaic' | 'solid';

interface RedactBox {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
}

const SENSITIVE_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'NIK', regex: /\b\d{14,16}\b/ },
  { label: 'Rekening', regex: /\b\d{10,13}\b/ },
  { label: 'No HP', regex: /(?:\+62|62|0)8\d{7,11}/ },
  { label: 'Email', regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/ }
];

function matchSensitive(text: string): string | null {
  const compact = text.replace(/[\s-]/g, '');
  for (const p of SENSITIVE_PATTERNS) {
    if (p.regex.test(text) || p.regex.test(compact)) {
      return p.label;
    }
  }
  return null;
}

interface BboxWord {
  text: string;
  bbox: { x0: number; y0: number; x1: number; y1: number };
}

function extractWordsFromOcr(data: unknown): BboxWord[] {
  const d = data as {
    words?: BboxWord[];
    blocks?: Array<{
      paragraphs?: Array<{
        lines?: Array<{
          words?: BboxWord[];
        }>;
      }>;
    }>;
  };
  if (Array.isArray(d?.words) && d.words.length > 0) return d.words;
  const collected: BboxWord[] = [];
  d?.blocks?.forEach((block) =>
    block.paragraphs?.forEach((p) =>
      p.lines?.forEach((line) =>
        line.words?.forEach((w) => {
          if (w && w.bbox && w.text) collected.push(w);
        })
      )
    )
  );
  return collected;
}

export const DocRedactorTool: React.FC<DocRedactorToolProps> = ({
  sharedFile,
  onContinueToTool,
  onLogActivity
}) => {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string>('');
  const [imgSize, setImgSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [boxes, setBoxes] = useState<RedactBox[]>([]);
  const [style, setStyle] = useState<RedactStyle>('mosaic');
  const [intensity, setIntensity] = useState<number>(14);
  const [isScanning, setIsScanning] = useState(false);
  const [scanMsg, setScanMsg] = useState<string>('');
  const [resultFile, setResultFile] = useState<File | null>(null);
  const [resultUrl, setResultUrl] = useState<string>('');

  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const [draftBox, setDraftBox] = useState<RedactBox | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (sharedFile && sharedFile.kind === 'image') {
      handleLoadFile(sharedFile.file);
    }
  }, [sharedFile]);

  const handleLoadFile = (file: File) => {
    setSourceFile(file);
    setBoxes([]);
    setScanMsg('');
    const url = URL.createObjectURL(file);
    setSourceUrl(url);

    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      setImgSize({ w: img.width, h: img.height });
    };
    img.src = url;
  };

  // Render canvas whenever image, boxes, draftBox, style, or intensity changes
  useEffect(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img || imgSize.w === 0) return;

    canvas.width = imgSize.w;
    canvas.height = imgSize.h;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, imgSize.w, imgSize.h);
    ctx.drawImage(img, 0, 0);

    const applyRedaction = (box: RedactBox, isDraft = false) => {
      const rx = Math.max(0, Math.floor(box.x));
      const ry = Math.max(0, Math.floor(box.y));
      const rw = Math.min(imgSize.w - rx, Math.floor(box.w));
      const rh = Math.min(imgSize.h - ry, Math.floor(box.h));
      if (rw <= 2 || rh <= 2) return;

      if (style === 'solid') {
        ctx.fillStyle = isDraft ? 'rgba(15,23,42,0.75)' : '#0f172a';
        ctx.fillRect(rx, ry, rw, rh);
      } else if (style === 'mosaic') {
        const block = Math.max(4, intensity);
        const temp = document.createElement('canvas');
        const tw = Math.max(1, Math.ceil(rw / block));
        const th = Math.max(1, Math.ceil(rh / block));
        temp.width = tw;
        temp.height = th;
        const tctx = temp.getContext('2d')!;
        tctx.drawImage(img, rx, ry, rw, rh, 0, 0, tw, th);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(temp, 0, 0, tw, th, rx, ry, rw, rh);
        ctx.imageSmoothingEnabled = true;
      } else {
        ctx.save();
        ctx.beginPath();
        ctx.rect(rx, ry, rw, rh);
        ctx.clip();
        ctx.filter = `blur(${Math.max(4, intensity)}px)`;
        ctx.drawImage(img, 0, 0);
        ctx.restore();
      }

      if (isDraft) {
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = Math.max(2, Math.round(imgSize.w / 400));
        ctx.setLineDash([8, 6]);
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.setLineDash([]);
      }
    };

    boxes.forEach((b) => applyRedaction(b));
    if (draftBox) applyRedaction(draftBox, true);
  }, [imgSize, boxes, draftBox, style, intensity]);

  // Keep output file updated for ChainWorkflowBar
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !sourceFile || imgSize.w === 0 || draftBox) return;
    const url = canvas.toDataURL('image/png');
    setResultUrl(url);
    const baseName = sourceFile.name.replace(/\.[^/.]+$/, '');
    dataUrlToFile(url, `${baseName}-sensored.png`, 'image/png').then((f) => setResultFile(f));
  }, [boxes, style, intensity, imgSize, draftBox, sourceFile]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = imgSize.w / rect.width;
    const scaleY = imgSize.h / rect.height;
    return {
      x: Math.max(0, Math.min(imgSize.w, (e.clientX - rect.left) * scaleX)),
      y: Math.max(0, Math.min(imgSize.h, (e.clientY - rect.top) * scaleY))
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!imgRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    dragStartRef.current = pt;
    setDraftBox({ id: 'draft', x: pt.x, y: pt.y, w: 0, h: 0 });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragStartRef.current) return;
    const pt = getCanvasPoint(e);
    const start = dragStartRef.current;
    setDraftBox({
      id: 'draft',
      x: Math.min(start.x, pt.x),
      y: Math.min(start.y, pt.y),
      w: Math.abs(pt.x - start.x),
      h: Math.abs(pt.y - start.y)
    });
  };

  const handlePointerUp = () => {
    if (draftBox && draftBox.w > 8 && draftBox.h > 8) {
      setBoxes((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          x: draftBox.x,
          y: draftBox.y,
          w: draftBox.w,
          h: draftBox.h,
          label: 'Manual'
        }
      ]);
    }
    dragStartRef.current = null;
    setDraftBox(null);
  };

  const handleAutoDetect = async () => {
    if (!sourceUrl || !sourceFile) return;
    setIsScanning(true);
    setScanMsg('Memuat AI OCR untuk memindai NIK, No HP & Email...');
    try {
      const worker = await createWorker(['ind', 'eng'], 1, {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            setScanMsg(`Memindai dokumen (${Math.round(m.progress * 100)}%)...`);
          }
        }
      });

      const ret = await worker.recognize(sourceUrl, {}, { blocks: true });
      await worker.terminate();

      const words = extractWordsFromOcr(ret.data);
      const found: RedactBox[] = [];
      const pad = 6;
      words.forEach((word) => {
        const label = matchSensitive(word.text);
        if (label) {
          found.push({
            id: `ocr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            x: Math.max(0, word.bbox.x0 - pad),
            y: Math.max(0, word.bbox.y0 - pad),
            w: word.bbox.x1 - word.bbox.x0 + pad * 2,
            h: word.bbox.y1 - word.bbox.y0 + pad * 2,
            label
          });
        }
      });

      if (found.length > 0) {
        setBoxes((prev) => [...prev, ...found]);
        setScanMsg(`Berhasil mendeteksi & menyensor otomatis ${found.length} data sensitif!`);
      } else {
        setScanMsg(
          'Tidak ditemukan pola NIK/HP/Email otomatis. Kamu tetap bisa geser kotak sensor manual langsung di gambar.'
        );
      }
      onLogActivity('AI Auto-Sensor Dokumen', sourceFile.name);
    } catch {
      setScanMsg(
        'OCR belum bisa dijalankan (pastikan online saat pertama kali mengunduh kamus bahasa). Mode sensor manual tetap jalan 100% offline!'
      );
    } finally {
      setIsScanning(false);
    }
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas || !sourceFile) return;
    const url = canvas.toDataURL('image/png');
    const baseName = sourceFile.name.replace(/\.[^/.]+$/, '');
    downloadDataUrl(url, `${baseName}-sensored.png`);
    onLogActivity('Unduh Dokumen Tersensor', sourceFile.name);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Canvas Area */}
        <div className="lg:col-span-8">
          {!sourceUrl ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-[360px] cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-300 bg-white/80 p-8 text-center transition hover:border-rose-500 hover:bg-rose-50/20 dark:border-slate-700 dark:bg-slate-900/60"
            >
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-600 to-orange-600 text-white shadow-lg">
                <EyeOff className="h-7 w-7" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Sensor KTP, Ijazah, Struk & Dokumen Sensitif
              </h3>
              <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
                100% lokal di HP/browser tanpa pernah upload foto ke server. Bisa deteksi otomatis NIK/HP/Email atau drag kotak sensor dengan jari.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white">
                  <Upload className="h-4 w-4" /> Unggah Dokumen / Foto
                </span>
                <button
                  type="button"
                  onClick={async (e) => {
                    e.stopPropagation();
                    const sample = await createSampleImageFile('document');
                    handleLoadFile(sample);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Coba Dokumen Sampel
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Sentuh / Geser di gambar untuk menambah blok sensor ({boxes.length} area)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setBoxes((prev) => prev.slice(0, -1))}
                    disabled={boxes.length === 0}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300"
                  >
                    <Undo2 className="h-3.5 w-3.5" /> Undo
                  </button>
                  <button
                    type="button"
                    onClick={() => setBoxes([])}
                    disabled={boxes.length === 0}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-rose-600 disabled:opacity-40 dark:border-slate-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Bersihkan
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs font-bold text-rose-600 hover:underline"
                  >
                    Ganti Foto
                  </button>
                </div>
              </div>

              <div className="flex justify-center overflow-auto rounded-2xl bg-slate-100 p-2 dark:bg-slate-950/60">
                <canvas
                  ref={canvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className="max-h-[520px] w-auto max-w-full cursor-crosshair rounded-xl shadow-sm touch-none select-none"
                />
              </div>
            </div>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.[0]) handleLoadFile(e.target.files[0]);
            }}
          />
        </div>

        {/* Right Controls */}
        <div className="lg:col-span-4">
          <div className="space-y-5 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h3 className="flex items-center gap-2 border-b border-slate-100 pb-4 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
              <ShieldAlert className="h-4 w-4 text-rose-600" />
              Kontrol Sensor Privasi
            </h3>

            <button
              type="button"
              onClick={handleAutoDetect}
              disabled={!sourceUrl || isScanning}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-50"
            >
              <ScanSearch className="h-4 w-4" />
              <span>{isScanning ? 'Memindai OCR...' : 'Deteksi Otomatis NIK / HP / Email'}</span>
            </button>

            {scanMsg && (
              <p className="rounded-xl bg-slate-50 p-3 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {scanMsg}
              </p>
            )}

            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Gaya Sensor
              </label>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'mosaic', label: 'Pixelate' },
                    { id: 'blur', label: 'Blur' },
                    { id: 'solid', label: 'Hitam' }
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStyle(s.id)}
                    className={`rounded-xl py-2 text-xs font-bold transition ${
                      style === s.id
                        ? 'bg-rose-600 text-white shadow-2xs'
                        : 'border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {style !== 'solid' && (
              <div>
                <div className="flex justify-between text-xs font-semibold">
                  <span>Kekuatan {style === 'blur' ? 'Blur' : 'Pixelate'}</span>
                  <span className="font-mono text-rose-600">{intensity} px</span>
                </div>
                <input
                  type="range"
                  min={6}
                  max={32}
                  value={intensity}
                  onChange={(e) => setIntensity(Number(e.target.value))}
                  className="mt-2 h-1.5 w-full cursor-pointer accent-rose-600"
                />
              </div>
            )}

            {sourceUrl && (
              <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-500/30 dark:bg-emerald-950/30">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Siap Diunduh (Aman Tanpa Server)</span>
                </div>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-orange-600 px-4 py-3 text-xs font-bold text-white shadow-md hover:opacity-95"
                >
                  <Download className="h-4 w-4" />
                  <span>Unduh Gambar Tersensor (PNG)</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {resultFile && (
        <ChainWorkflowBar
          currentToolId="doc-redactor"
          file={resultFile}
          kind="image"
          previewUrl={resultUrl}
          onContinueToTool={onContinueToTool}
        />
      )}
    </div>
  );
};

