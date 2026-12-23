import React, { useEffect, useRef, useState } from 'react';
import {
  Eraser,
  Download,
  Pipette,
  Sparkles,
  CheckCircle2,
  UserCheck,
  Cpu,
  Zap,
  AlertCircle
} from 'lucide-react';
import { SharedFilePayload, ToolId } from '../../types';
import {
  createSampleImageFile,
  dataUrlToFile,
  downloadDataUrl
} from '../../utils/helpers';
import { ChainWorkflowBar } from '../../components/ChainWorkflowBar';

interface BgRemoverToolProps {
  sharedFile: SharedFilePayload | null;
  onContinueToTool: (targetToolId: ToolId, payload: SharedFilePayload) => void;
  onLogActivity: (action: string, fileName: string) => void;
}

type RemovalMode = 'fast' | 'ai';

const BACKDROP_PRESETS = [
  { id: 'transparent', label: 'Transparan (PNG)', color: 'transparent' },
  { id: 'pasfoto-red', label: 'Merah Pas Foto', color: '#DB1514' },
  { id: 'pasfoto-blue', label: 'Biru Pas Foto', color: '#0054A6' },
  { id: 'white', label: 'Putih Bersih', color: '#FFFFFF' },
  { id: 'slate', label: 'Abu Studio', color: '#E2E8F0' },
  { id: 'navy', label: 'Biru Gelap Formal', color: '#1E293B' }
];

export const BgRemoverTool: React.FC<BgRemoverToolProps> = ({
  sharedFile,
  onContinueToTool,
  onLogActivity
}) => {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string>('');
  const [resultUrl, setResultUrl] = useState<string>('');
  const [resultFile, setResultFile] = useState<File | null>(null);

  const [mode, setMode] = useState<RemovalMode>('fast');
  const [aiCutoutUrl, setAiCutoutUrl] = useState<string>('');
  const [aiProgress, setAiProgress] = useState<number>(0);
  const [aiStatus, setAiStatus] = useState<string>('');
  const [aiError, setAiError] = useState<string>('');

  const [tolerance, setTolerance] = useState<number>(38);
  const [feather, setFeather] = useState<number>(2);
  const [backdropColor, setBackdropColor] = useState<string>('transparent');
  const [customColor, setCustomColor] = useState<string>('#DB1514');
  const [sampledBgRgb, setSampledBgRgb] = useState<[number, number, number] | null>(null);
  const [isPickingColor, setIsPickingColor] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (sharedFile && sharedFile.kind === 'image') {
      handleLoadFile(sharedFile.file);
    }
  }, [sharedFile]);

  const handleLoadFile = (file: File) => {
    setSourceFile(file);
    setSampledBgRgb(null);
    setAiCutoutUrl('');
    setAiError('');
    setAiProgress(0);
    setAiStatus('');
    const url = URL.createObjectURL(file);
    setSourceUrl(url);
  };

  useEffect(() => {
    if (!sourceUrl) return;
    if (mode === 'fast') {
      processBackgroundRemoval();
    } else if (aiCutoutUrl) {
      compositeCutoutOntoBackdrop(aiCutoutUrl);
    }
  }, [sourceUrl, mode, tolerance, feather, backdropColor, sampledBgRgb, aiCutoutUrl]);

  const compositeCutoutOntoBackdrop = async (cutoutUrl: string) => {
    if (!sourceFile) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = cutoutUrl;
    await new Promise((resolve) => {
      img.onload = resolve;
    });

    const outCanvas = document.createElement('canvas');
    outCanvas.width = img.width;
    outCanvas.height = img.height;
    const outCtx = outCanvas.getContext('2d')!;
    if (backdropColor !== 'transparent') {
      outCtx.fillStyle = backdropColor;
      outCtx.fillRect(0, 0, img.width, img.height);
    }
    outCtx.drawImage(img, 0, 0);

    const outDataUrl = outCanvas.toDataURL('image/png');
    setResultUrl(outDataUrl);
    const baseName = sourceFile.name.replace(/\.[^/.]+$/, '');
    const outFile = await dataUrlToFile(outDataUrl, `${baseName}-ai-nobg.png`, 'image/png');
    setResultFile(outFile);
  };

  const runAiPrecisionRemoval = async () => {
    if (!sourceFile) return;
    setIsProcessing(true);
    setAiError('');
    setAiProgress(5);
    setAiStatus('Memuat model AI Neural Segmentation...');

    try {
      const { removeBackground } = await import('@imgly/background-removal');
      const blob = await removeBackground(sourceFile, {
        progress: (key: string, current: number, total: number) => {
          if (total > 0) {
            const pct = Math.min(98, Math.round((current / total) * 100));
            setAiProgress(pct);
            setAiStatus(
              key.includes('fetch')
                ? `Mengunduh model AI (${pct}%)...`
                : `Memotong subjek dengan AI (${pct}%)...`
            );
          }
        }
      });

      const url = URL.createObjectURL(blob);
      setAiCutoutUrl(url);
      await compositeCutoutOntoBackdrop(url);
      setAiProgress(100);
      setAiStatus('Selesai! Subjek terpotong presisi dengan AI.');
      onLogActivity('AI Precision Background Remover', sourceFile.name);
    } catch {
      setAiError(
        'Gagal memuat model AI (pastikan internet aktif saat pertama kali mengunduh model AI ke browser). Kamu tetap bisa memakai Mode Cepat secara offline.'
      );
      setAiStatus('');
    } finally {
      setIsProcessing(false);
    }
  };

  /**
   * Smart Border-Seeded Flood-Fill + Edge Alpha Feathering Matting
   * Fast instant mode for solid/studio backgrounds (works 100% offline).
   */
  const processBackgroundRemoval = async () => {
    if (!sourceUrl || !sourceFile) return;
    setIsProcessing(true);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = sourceUrl;
    await new Promise((resolve) => {
      img.onload = resolve;
    });

    const w = img.width;
    const h = img.height;
    const workCanvas = document.createElement('canvas');
    workCanvas.width = w;
    workCanvas.height = h;
    const ctx = workCanvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0);

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    let refR = 240,
      refG = 240,
      refB = 240;
    if (sampledBgRgb) {
      [refR, refG, refB] = sampledBgRgb;
    } else {
      const sampleCoords = [
        [2, 2],
        [w - 3, 2],
        [Math.floor(w / 2), 2],
        [2, Math.floor(h / 3)],
        [w - 3, Math.floor(h / 3)]
      ];
      let sumR = 0,
        sumG = 0,
        sumB = 0;
      for (const [sx, sy] of sampleCoords) {
        const idx = (Math.max(0, sy) * w + Math.max(0, sx)) * 4;
        sumR += data[idx];
        sumG += data[idx + 1];
        sumB += data[idx + 2];
      }
      refR = Math.round(sumR / sampleCoords.length);
      refG = Math.round(sumG / sampleCoords.length);
      refB = Math.round(sumB / sampleCoords.length);
    }

    const maxDist = (tolerance / 100) * 220;
    const maxDistSq = maxDist * maxDist;
    const softBandSq = Math.pow(maxDist + feather * 12, 2);

    const visited = new Uint8Array(w * h);
    const alphaMask = new Uint8Array(w * h);
    alphaMask.fill(255);

    const colorDistSq = (idx: number) => {
      const dr = data[idx] - refR;
      const dg = data[idx + 1] - refG;
      const db = data[idx + 2] - refB;
      return dr * dr + dg * dg + db * db;
    };

    const queue = new Int32Array(w * h);
    let head = 0;
    let tail = 0;

    const pushSeed = (x: number, y: number) => {
      const p = y * w + x;
      if (!visited[p] && colorDistSq(p * 4) <= maxDistSq) {
        visited[p] = 1;
        alphaMask[p] = 0;
        queue[tail++] = p;
      }
    };

    for (let x = 0; x < w; x++) {
      pushSeed(x, 0);
      pushSeed(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      pushSeed(0, y);
      pushSeed(w - 1, y);
    }

    while (head < tail) {
      const curr = queue[head++];
      const cx = curr % w;
      const cy = (curr - cx) / w;

      const neighbors = [
        cx > 0 ? curr - 1 : -1,
        cx < w - 1 ? curr + 1 : -1,
        cy > 0 ? curr - w : -1,
        cy < h - 1 ? curr + w : -1
      ];

      for (const np of neighbors) {
        if (np >= 0 && !visited[np]) {
          const dSq = colorDistSq(np * 4);
          if (dSq <= maxDistSq) {
            visited[np] = 1;
            alphaMask[np] = 0;
            queue[tail++] = np;
          } else if (dSq <= softBandSq) {
            visited[np] = 1;
            const ratio = (Math.sqrt(dSq) - maxDist) / Math.max(1, feather * 12);
            alphaMask[np] = Math.min(255, Math.max(0, Math.round(ratio * 255)));
          }
        }
      }
    }

    const outCanvas = document.createElement('canvas');
    outCanvas.width = w;
    outCanvas.height = h;
    const outCtx = outCanvas.getContext('2d')!;

    if (backdropColor !== 'transparent') {
      outCtx.fillStyle = backdropColor;
      outCtx.fillRect(0, 0, w, h);
    }

    for (let p = 0; p < w * h; p++) {
      data[p * 4 + 3] = Math.min(data[p * 4 + 3], alphaMask[p]);
    }
    ctx.putImageData(imgData, 0, 0);
    outCtx.drawImage(workCanvas, 0, 0);

    const outDataUrl = outCanvas.toDataURL('image/png');
    setResultUrl(outDataUrl);

    const baseName = sourceFile.name.replace(/\.[^/.]+$/, '');
    const outFile = await dataUrlToFile(outDataUrl, `${baseName}-nobg.png`, 'image/png');
    setResultFile(outFile);
    setIsProcessing(false);
    onLogActivity('Background Remover / Pas Foto', sourceFile.name);
  };

  const handleCanvasClickPickColor = async (e: React.MouseEvent<HTMLImageElement>) => {
    if (!isPickingColor || !sourceUrl || mode !== 'fast') return;
    const imgEl = e.currentTarget;
    const rect = imgEl.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const img = new Image();
    img.src = sourceUrl;
    await new Promise((r) => (img.onload = r));

    const scaleX = img.width / rect.width;
    const scaleY = img.height / rect.height;
    const px = Math.min(img.width - 1, Math.max(0, Math.floor(clickX * scaleX)));
    const py = Math.min(img.height - 1, Math.max(0, Math.floor(clickY * scaleY)));

    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const pixel = ctx.getImageData(px, py, 1, 1).data;
    setSampledBgRgb([pixel[0], pixel[1], pixel[2]]);
    setIsPickingColor(false);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left area: Preview */}
        <div className="lg:col-span-8">
          {!sourceUrl ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files?.[0]) handleLoadFile(e.dataTransfer.files[0]);
              }}
              className="group flex min-h-[360px] cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-300 bg-white/80 p-8 text-center transition-all hover:border-fuchsia-500 hover:bg-fuchsia-50/20 dark:border-slate-700 dark:bg-slate-900/60"
            >
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-500 to-pink-600 text-white shadow-lg shadow-pink-500/25 transition-transform group-hover:scale-105">
                <Eraser className="h-7 w-7" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Hapus Background & Ganti Latar Pas Foto Otomatis
              </h3>
              <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
                Mendukung Mode Cepat (latar polos / pas foto offline) & Mode AI Presisi (foto outdoor / ramai) dengan backdrop Merah `#DB1514` atau Biru `#0054A6`.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <span className="rounded-xl bg-fuchsia-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm">
                  Unggah Foto
                </span>
                <button
                  type="button"
                  onClick={async (e) => {
                    e.stopPropagation();
                    const sample = await createSampleImageFile('portrait');
                    handleLoadFile(sample);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:border-fuchsia-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Coba dengan Pas Foto Sampel
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-fuchsia-600" />
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    {sourceFile?.name}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {mode === 'fast' && (
                    <button
                      type="button"
                      onClick={() => setIsPickingColor(!isPickingColor)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                        isPickingColor
                          ? 'bg-fuchsia-600 text-white shadow-sm'
                          : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <Pipette className="h-3.5 w-3.5" />
                      <span>
                        {isPickingColor
                          ? 'Klik background foto...'
                          : 'Pilih Warna Manual'}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs font-semibold text-fuchsia-600 hover:underline dark:text-fuchsia-400"
                  >
                    Ganti Foto
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="flex flex-col items-center rounded-2xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/40">
                  <span className="mb-2 self-start rounded-md bg-slate-200/80 px-2 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    Foto Asli {isPickingColor && '(Klik warna latar)'}
                  </span>
                  <img
                    src={sourceUrl}
                    alt="Original"
                    onClick={handleCanvasClickPickColor}
                    className={`max-h-[360px] w-auto rounded-xl object-contain ${
                      isPickingColor ? 'cursor-crosshair ring-2 ring-fuchsia-500' : ''
                    }`}
                  />
                </div>

                <div className="flex flex-col items-center rounded-2xl border border-slate-100 bg-checkerboard p-3 dark:border-slate-800">
                  <span className="mb-2 self-start rounded-md bg-fuchsia-600 px-2 py-0.5 text-[11px] font-bold text-white">
                    {mode === 'ai' ? 'Hasil AI Presisi' : 'Hasil Cutout / Pas Foto'}
                  </span>
                  {resultUrl ? (
                    <img
                      src={resultUrl}
                      alt="Cutout Result"
                      className="max-h-[360px] w-auto rounded-xl object-contain shadow-sm"
                    />
                  ) : (
                    <p className="py-20 text-xs font-semibold text-slate-500">
                      {mode === 'ai'
                        ? 'Tekan "Proses dengan AI Presisi" di panel kanan.'
                        : 'Memproses...'}
                    </p>
                  )}
                </div>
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
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h3 className="flex items-center gap-2 border-b border-slate-100 pb-4 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
              <Sparkles className="h-4 w-4 text-fuchsia-600" />
              Studio Latar & Pas Foto
            </h3>

            <div className="mt-5 space-y-5">
              {/* Mode Switcher */}
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Mode Pemotongan
                </label>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMode('fast')}
                    className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition ${
                      mode === 'fast'
                        ? 'border-fuchsia-600 bg-fuchsia-50/70 text-fuchsia-800 dark:border-fuchsia-400 dark:bg-fuchsia-950/40 dark:text-fuchsia-200'
                        : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1 text-xs font-extrabold">
                      <Zap className="h-3.5 w-3.5" /> Cepat
                    </span>
                    <span className="text-[10px] opacity-75">Latar polos • Offline</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('ai')}
                    className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition ${
                      mode === 'ai'
                        ? 'border-indigo-600 bg-indigo-50/70 text-indigo-800 dark:border-indigo-400 dark:bg-indigo-950/40 dark:text-indigo-200'
                        : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1 text-xs font-extrabold">
                      <Cpu className="h-3.5 w-3.5" /> AI Presisi
                    </span>
                    <span className="text-[10px] opacity-75">Foto ramai / outdoor</span>
                  </button>
                </div>
              </div>

              {mode === 'ai' && sourceFile && (
                <div className="space-y-2.5 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-3.5 dark:border-indigo-500/30 dark:bg-indigo-950/30">
                  <button
                    type="button"
                    onClick={runAiPrecisionRemoval}
                    disabled={isProcessing}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <Cpu className="h-4 w-4" />
                    <span>
                      {isProcessing ? 'Memproses AI...' : aiCutoutUrl ? 'Proses Ulang AI' : 'Proses dengan AI Presisi'}
                    </span>
                  </button>
                  {aiStatus && (
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                        {aiStatus}
                      </p>
                      {aiProgress > 0 && aiProgress < 100 && (
                        <div className="h-1.5 overflow-hidden rounded-full bg-white/70 dark:bg-slate-800">
                          <div
                            className="h-full bg-indigo-600 transition-all"
                            style={{ width: `${aiProgress}%` }}
                          />
                        </div>
                      )}
                    </div>
                  )}
                  {aiError && (
                    <div className="flex items-start gap-2 rounded-xl bg-rose-50 p-2.5 text-[11px] font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{aiError}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Backdrop color presets */}
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Warna Latar Belakang (Backdrop)
                </label>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  {BACKDROP_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setBackdropColor(preset.color)}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                        backdropColor === preset.color
                          ? 'border-fuchsia-600 bg-fuchsia-50/70 text-fuchsia-700 dark:border-fuchsia-400 dark:bg-fuchsia-950/40 dark:text-fuchsia-300'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300'
                      }`}
                    >
                      <span
                        className={`h-4 w-4 shrink-0 rounded-full border border-slate-300 ${
                          preset.color === 'transparent' ? 'bg-checkerboard' : ''
                        }`}
                        style={
                          preset.color !== 'transparent'
                            ? { backgroundColor: preset.color }
                            : undefined
                        }
                      />
                      <span className="truncate">{preset.label}</span>
                    </button>
                  ))}
                </div>

                <div className="mt-2.5 flex items-center gap-2">
                  <input
                    type="color"
                    value={customColor}
                    onChange={(e) => {
                      setCustomColor(e.target.value);
                      setBackdropColor(e.target.value);
                    }}
                    className="h-8 w-10 cursor-pointer rounded-lg border border-slate-200 bg-transparent"
                  />
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Atau pilih warna kustom bebas
                  </span>
                </div>
              </div>

              {mode === 'fast' && (
                <>
                  <div>
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-slate-700 dark:text-slate-300">Toleransi Pemotongan</span>
                      <span className="font-mono text-fuchsia-600">{tolerance}%</span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={85}
                      value={tolerance}
                      onChange={(e) => setTolerance(Number(e.target.value))}
                      className="mt-2 h-1.5 w-full cursor-pointer accent-fuchsia-600"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-slate-700 dark:text-slate-300">Kehalusan Tepi (Feather)</span>
                      <span className="font-mono text-fuchsia-600">{feather} px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={8}
                      value={feather}
                      onChange={(e) => setFeather(Number(e.target.value))}
                      className="mt-2 h-1.5 w-full cursor-pointer accent-fuchsia-600"
                    />
                  </div>
                </>
              )}

              {resultUrl && resultFile && (
                <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-500/30 dark:bg-emerald-950/30">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Siap Diunduh (PNG High-Res)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadDataUrl(resultUrl, resultFile.name)}
                    disabled={isProcessing}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-pink-600 px-4 py-3 text-xs font-bold text-white shadow-md transition hover:opacity-95"
                  >
                    <Download className="h-4 w-4" />
                    <span>Unduh Hasil Pas Foto / PNG</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {resultFile && (
        <ChainWorkflowBar
          currentToolId="bg-remover"
          file={resultFile}
          kind="image"
          previewUrl={resultUrl}
          onContinueToTool={onContinueToTool}
        />
      )}
    </div>
  );
};
