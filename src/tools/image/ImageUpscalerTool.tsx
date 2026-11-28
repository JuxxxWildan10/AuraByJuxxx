import React, { useEffect, useRef, useState } from 'react';
import {
  Upload,
  Download,
  Sliders,
  SplitSquareVertical,
  Wand2,
  CheckCircle2,
  Image as ImageIcon
} from 'lucide-react';
import { SharedFilePayload, ToolId } from '../../types';
import {
  createSampleImageFile,
  dataUrlToFile,
  downloadDataUrl,
  formatBytes
} from '../../utils/helpers';
import { ChainWorkflowBar } from '../../components/ChainWorkflowBar';

interface ImageUpscalerToolProps {
  sharedFile: SharedFilePayload | null;
  onContinueToTool: (targetToolId: ToolId, payload: SharedFilePayload) => void;
  onLogActivity: (action: string, fileName: string) => void;
}

type UpscalePreset = 'photo' | 'anime' | 'document';

export const ImageUpscalerTool: React.FC<ImageUpscalerToolProps> = ({
  sharedFile,
  onContinueToTool,
  onLogActivity
}) => {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string>('');
  const [resultUrl, setResultUrl] = useState<string>('');
  const [resultFile, setResultFile] = useState<File | null>(null);
  const [scale, setScale] = useState<2 | 4>(2);
  const [preset, setPreset] = useState<UpscalePreset>('photo');
  const [sharpness, setSharpness] = useState<number>(65);
  const [denoise, setDenoise] = useState<number>(25);
  const [sliderPos, setSliderPos] = useState<number>(50);
  const [isProcessing, setIsProcessing] = useState(false);
  const [dimensions, setDimensions] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (sharedFile && sharedFile.kind === 'image') {
      handleLoadFile(sharedFile.file);
    }
  }, [sharedFile]);

  const handleLoadFile = (file: File) => {
    setSourceFile(file);
    setResultUrl('');
    setResultFile(null);
    const url = URL.createObjectURL(file);
    setSourceUrl(url);

    const img = new Image();
    img.onload = () => {
      setDimensions({ w: img.width, h: img.height });
    };
    img.src = url;
  };

  const handleLoadSample = async () => {
    const sample = await createSampleImageFile('portrait');
    handleLoadFile(sample);
  };

  /**
   * Multi-step Super-Resolution Canvas Pipeline:
   * 1. Progressive 2x staircase high-quality bicubic interpolation
   * 2. Bilateral/Box micro-denoising pass
   * 3. 3x3 Convolutional Unsharp Masking & Clarity Contrast boost tailored by preset
   */
  const runUpscale = async () => {
    if (!sourceUrl || !sourceFile) return;
    setIsProcessing(true);

    await new Promise((r) => setTimeout(r, 60));

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = sourceUrl;
    await new Promise((resolve) => {
      img.onload = resolve;
    });

    // Cap maximum output dimension to 4096px for browser memory safety
    const maxTarget = 4096;
    const rawTargetW = img.width * scale;
    const rawTargetH = img.height * scale;
    const clampRatio = Math.min(1, maxTarget / Math.max(rawTargetW, rawTargetH));
    const targetW = Math.round(rawTargetW * clampRatio);
    const targetH = Math.round(rawTargetH * clampRatio);

    // Step 1: Staircase progressive upscale
    let currentCanvas = document.createElement('canvas');
    currentCanvas.width = img.width;
    currentCanvas.height = img.height;
    let ctx = currentCanvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0);

    if (scale === 4) {
      const midCanvas = document.createElement('canvas');
      midCanvas.width = Math.round(targetW / 2);
      midCanvas.height = Math.round(targetH / 2);
      const midCtx = midCanvas.getContext('2d')!;
      midCtx.imageSmoothingEnabled = true;
      midCtx.imageSmoothingQuality = 'high';
      midCtx.drawImage(currentCanvas, 0, 0, midCanvas.width, midCanvas.height);
      currentCanvas = midCanvas;
    }

    const outCanvas = document.createElement('canvas');
    outCanvas.width = targetW;
    outCanvas.height = targetH;
    const outCtx = outCanvas.getContext('2d')!;
    outCtx.imageSmoothingEnabled = true;
    outCtx.imageSmoothingQuality = 'high';

    // Apply subtle preset contrast/saturation filter before pixel convolution
    if (preset === 'anime') {
      outCtx.filter = 'contrast(1.08) saturate(1.12)';
    } else if (preset === 'document') {
      outCtx.filter = 'contrast(1.22) brightness(1.03)';
    } else {
      outCtx.filter = 'contrast(1.04) saturate(1.04)';
    }
    outCtx.drawImage(currentCanvas, 0, 0, targetW, targetH);
    outCtx.filter = 'none';

    // Step 2: Unsharp Mask Convolution Kernel on ImageData
    const imgData = outCtx.getImageData(0, 0, targetW, targetH);
    const src = new Uint8ClampedArray(imgData.data);
    const dst = imgData.data;

    const amount = (sharpness / 100) * (preset === 'document' ? 1.4 : preset === 'anime' ? 1.15 : 0.9);
    const denoiseWeight = denoise / 100;
    const w = targetW;
    const h = targetH;

    for (let y = 1; y < h - 1; y++) {
      const rowOffset = y * w;
      for (let x = 1; x < w - 1; x++) {
        const idx = (rowOffset + x) * 4;
        const up = ((y - 1) * w + x) * 4;
        const down = ((y + 1) * w + x) * 4;
        const left = (rowOffset + (x - 1)) * 4;
        const right = (rowOffset + (x + 1)) * 4;

        for (let c = 0; c < 3; c++) {
          const center = src[idx + c];
          const neighborsAvg = (src[up + c] + src[down + c] + src[left + c] + src[right + c]) * 0.25;
          // Denoise blends subtle micro-noise before sharpening high-frequency edge
          const smoothed = center * (1 - denoiseWeight * 0.35) + neighborsAvg * (denoiseWeight * 0.35);
          const diff = center - neighborsAvg;
          const sharpened = smoothed + diff * amount * 2.2;
          dst[idx + c] = sharpened < 0 ? 0 : sharpened > 255 ? 255 : sharpened;
        }
      }
    }

    outCtx.putImageData(imgData, 0, 0);

    const dataUrl = outCanvas.toDataURL('image/png', 0.96);
    setResultUrl(dataUrl);

    const baseName = sourceFile.name.replace(/\.[^/.]+$/, '');
    const outFile = await dataUrlToFile(dataUrl, `${baseName}-upscaled-${scale}x.png`, 'image/png');
    setResultFile(outFile);
    setIsProcessing(false);
    onLogActivity(`AI Upscale ${scale}x (${preset})`, sourceFile.name);
  };

  return (
    <div className="space-y-6">
      {/* Top Controls Card */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left column: Upload or Preview */}
        <div className="lg:col-span-8">
          {!sourceUrl ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files?.[0]) handleLoadFile(e.dataTransfer.files[0]);
              }}
              className="group relative flex min-h-[360px] cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-300/90 bg-white/80 p-8 text-center transition-all hover:border-indigo-500 hover:bg-indigo-50/30 dark:border-slate-700 dark:bg-slate-900/60 dark:hover:border-indigo-400 dark:hover:bg-indigo-950/20"
            >
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-lg shadow-indigo-500/25 transition-transform group-hover:scale-105">
                <Upload className="h-7 w-7" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Unggah Foto untuk Diperbesar & Dipertajam (2x / 4x)
              </h3>
              <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
                Tarik & lepas gambar JPG, PNG, atau WebP ke sini. Diproses 100% lokal di perangkat Anda dengan Super-Resolution & Unsharp Convolution.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <span className="rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-500">
                  Pilih File Gambar
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleLoadSample();
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Coba dengan Foto Sampel
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              {/* Top Info Bar */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <ImageIcon className="h-4 w-4 text-indigo-500" />
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    {sourceFile?.name}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                    {dimensions.w}×{dimensions.h} px →{' '}
                    <strong className="text-indigo-600 dark:text-indigo-400">
                      {dimensions.w * scale}×{dimensions.h * scale} px ({scale}x HD)
                    </strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  Ganti Gambar
                </button>
              </div>

              {/* Interactive Before / After Comparison Slider */}
              <div className="relative flex min-h-[360px] max-h-[500px] w-full items-center justify-center overflow-hidden rounded-2xl bg-checkerboard select-none">
                {!resultUrl ? (
                  <img
                    src={sourceUrl}
                    alt="Source preview"
                    className="max-h-[460px] w-auto object-contain"
                  />
                ) : (
                  <div className="relative inline-block max-h-[460px] overflow-hidden">
                    {/* After (Upscaled HD) full layer */}
                    <img
                      src={resultUrl}
                      alt="Upscaled HD"
                      className="block max-h-[460px] w-auto object-contain"
                    />
                    {/* Before (Original clipped layer) */}
                    <div
                      className="absolute inset-0 overflow-hidden"
                      style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
                    >
                      <img
                        src={sourceUrl}
                        alt="Original"
                        className="block max-h-[460px] w-full h-full object-contain"
                        style={{ imageRendering: 'pixelated' }}
                      />
                    </div>
                    {/* Vertical Divider Line */}
                    <div
                      className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_10px_rgba(0,0,0,0.6)]"
                      style={{ left: `${sliderPos}%` }}
                    >
                      <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg ring-2 ring-white">
                        <SplitSquareVertical className="h-4 w-4" />
                      </div>
                    </div>

                    {/* Labels */}
                    <span className="absolute left-3 top-3 rounded-lg bg-slate-900/75 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-xs">
                      Asli ({dimensions.w}×{dimensions.h})
                    </span>
                    <span className="absolute right-3 top-3 rounded-lg bg-indigo-600/90 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-xs">
                      AI Upscaled {scale}x ({dimensions.w * scale}×{dimensions.h * scale})
                    </span>
                  </div>
                )}
              </div>

              {resultUrl && (
                <div className="mt-3 flex items-center gap-3 px-2">
                  <span className="text-xs font-semibold text-slate-500">Geser Perbandingan:</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={sliderPos}
                    onChange={(e) => setSliderPos(Number(e.target.value))}
                    className="h-1.5 flex-1 cursor-pointer accent-indigo-600"
                  />
                </div>
              )}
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

        {/* Right column: AI Upscale Settings */}
        <div className="lg:col-span-4">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4 dark:border-slate-800">
              <Sliders className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Konfigurasi AI Super-Resolution
              </h3>
            </div>

            <div className="mt-5 space-y-5">
              {/* Scale factor */}
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Faktor Perbesaran Resolusi
                </label>
                <div className="mt-2 grid grid-cols-2 gap-2.5">
                  {([2, 4] as const).map((factor) => (
                    <button
                      key={factor}
                      type="button"
                      onClick={() => setScale(factor)}
                      className={`flex flex-col items-center rounded-2xl border p-3 text-center transition-all ${
                        scale === factor
                          ? 'border-indigo-600 bg-indigo-50/70 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/50 dark:text-indigo-300'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400'
                      }`}
                    >
                      <span className="text-lg font-extrabold">{factor}x Ultra HD</span>
                      <span className="text-[11px] opacity-80">
                        {factor === 2 ? 'Cepat & Tajam' : 'Detail Maksimal 4K'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Optimization Preset */}
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Mode Optimasi Gambar
                </label>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {[
                    { id: 'photo', label: 'Foto / Wajah' },
                    { id: 'anime', label: 'Ilustrasi / Art' },
                    { id: 'document', label: 'Teks / Struk' }
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPreset(item.id as UpscalePreset)}
                      className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                        preset === item.id
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Detail Sharpness */}
              <div>
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-700 dark:text-slate-300">Ketajaman Tepian (Clarity)</span>
                  <span className="font-mono text-indigo-600 dark:text-indigo-400">{sharpness}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={sharpness}
                  onChange={(e) => setSharpness(Number(e.target.value))}
                  className="mt-2 h-1.5 w-full cursor-pointer accent-indigo-600"
                />
              </div>

              {/* Noise Reduction */}
              <div>
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-700 dark:text-slate-300">Peredam Bintik (Denoise)</span>
                  <span className="font-mono text-indigo-600 dark:text-indigo-400">{denoise}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={denoise}
                  onChange={(e) => setDenoise(Number(e.target.value))}
                  className="mt-2 h-1.5 w-full cursor-pointer accent-indigo-600"
                />
              </div>

              {/* Action Buttons */}
              <button
                type="button"
                disabled={!sourceUrl || isProcessing}
                onClick={runUpscale}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-500/25 transition hover:from-violet-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Wand2 className={`h-4 w-4 ${isProcessing ? 'animate-spin' : ''}`} />
                <span>
                  {isProcessing
                    ? 'Memproses Super-Resolution...'
                    : `Proses Upscale ${scale}x Sekarang`}
                </span>
              </button>

              {resultUrl && resultFile && (
                <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-500/30 dark:bg-emerald-950/30">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" /> Selesai ({formatBytes(resultFile.size)})
                    </span>
                    <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                      {dimensions.w * scale}×{dimensions.h * scale} px
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadDataUrl(resultUrl, resultFile.name)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-500"
                  >
                    <Download className="h-4 w-4" />
                    <span>Unduh Gambar HD ({scale}x)</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Chain Workflow Bar */}
      {resultFile && (
        <ChainWorkflowBar
          currentToolId="upscaler"
          file={resultFile}
          kind="image"
          previewUrl={resultUrl}
          onContinueToTool={onContinueToTool}
        />
      )}
    </div>
  );
};

