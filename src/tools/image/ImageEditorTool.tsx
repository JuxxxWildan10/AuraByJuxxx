import React, { useEffect, useRef, useState } from 'react';
import {
  Crop,
  Download,
  RotateCw,
  FlipHorizontal,
  Stamp
} from 'lucide-react';
import { SharedFilePayload, ToolId } from '../../types';
import {
  createSampleImageFile,
  dataUrlToFile,
  downloadDataUrl
} from '../../utils/helpers';
import { ChainWorkflowBar } from '../../components/ChainWorkflowBar';

interface ImageEditorToolProps {
  sharedFile: SharedFilePayload | null;
  onContinueToTool: (targetToolId: ToolId, payload: SharedFilePayload) => void;
  onLogActivity: (action: string, fileName: string) => void;
}

const SIZE_PRESETS = [
  { id: 'original', label: 'Ukuran Asli', w: 0, h: 0 },
  { id: 'pas3x4', label: 'Pas Foto 3×4 cm (300 DPI)', w: 354, h: 472 },
  { id: 'pas4x6', label: 'Pas Foto 4×6 cm (300 DPI)', w: 472, h: 709 },
  { id: 'ig-square', label: 'Instagram Feed (1:1)', w: 1080, h: 1080 },
  { id: 'ig-portrait', label: 'Instagram Portrait (4:5)', w: 1080, h: 1350 },
  { id: 'yt-thumb', label: 'YouTube Thumbnail (16:9)', w: 1280, h: 720 }
];

export const ImageEditorTool: React.FC<ImageEditorToolProps> = ({
  sharedFile,
  onContinueToTool,
  onLogActivity
}) => {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string>('');
  const [resultUrl, setResultUrl] = useState<string>('');
  const [resultFile, setResultFile] = useState<File | null>(null);

  const [presetId, setPresetId] = useState<string>('original');
  const [customW, setCustomW] = useState<number>(800);
  const [customH, setCustomH] = useState<number>(600);
  const [rotation, setRotation] = useState<number>(0);
  const [flipH, setFlipH] = useState<boolean>(false);

  // Watermark settings
  const [watermarkText, setWatermarkText] = useState<string>('');
  const [watermarkPos, setWatermarkPos] = useState<'center' | 'bottom-right' | 'tiled'>('bottom-right');
  const [watermarkOpacity, setWatermarkOpacity] = useState<number>(60);
  const [watermarkColor, setWatermarkColor] = useState<string>('#FFFFFF');

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (sharedFile && sharedFile.kind === 'image') {
      handleLoadFile(sharedFile.file);
    }
  }, [sharedFile]);

  const handleLoadFile = (file: File) => {
    setSourceFile(file);
    const url = URL.createObjectURL(file);
    setSourceUrl(url);
    const img = new Image();
    img.onload = () => {
      setCustomW(img.width);
      setCustomH(img.height);
    };
    img.src = url;
  };

  useEffect(() => {
    if (sourceUrl) {
      renderEditedImage();
    }
  }, [
    sourceUrl,
    presetId,
    customW,
    customH,
    rotation,
    flipH,
    watermarkText,
    watermarkPos,
    watermarkOpacity,
    watermarkColor
  ]);

  const renderEditedImage = async () => {
    if (!sourceUrl || !sourceFile) return;
    const img = new Image();
    img.src = sourceUrl;
    await new Promise((r) => (img.onload = r));

    const preset = SIZE_PRESETS.find((p) => p.id === presetId);
    const targetW =
      preset && preset.w > 0 ? preset.w : Math.max(16, customW || img.width);
    const targetH =
      preset && preset.h > 0 ? preset.h : Math.max(16, customH || img.height);

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d')!;

    ctx.save();
    ctx.translate(targetW / 2, targetH / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(flipH ? -1 : 1, 1);

    // Center-crop cover fit
    const scale = Math.max(targetW / img.width, targetH / img.height);
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    // Draw Watermark if provided
    if (watermarkText.trim()) {
      ctx.save();
      ctx.globalAlpha = watermarkOpacity / 100;
      const fontSize = Math.max(16, Math.round(Math.min(targetW, targetH) * 0.055));
      ctx.font = `bold ${fontSize}px Plus Jakarta Sans, Inter, sans-serif`;
      ctx.fillStyle = watermarkColor;
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 6;

      if (watermarkPos === 'center') {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(watermarkText, targetW / 2, targetH / 2);
      } else if (watermarkPos === 'bottom-right') {
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.fillText(watermarkText, targetW - 24, targetH - 20);
      } else if (watermarkPos === 'tiled') {
        ctx.translate(targetW / 2, targetH / 2);
        ctx.rotate(-Math.PI / 6);
        ctx.textAlign = 'center';
        const stepX = fontSize * (watermarkText.length * 0.75 + 3);
        const stepY = fontSize * 3.5;
        for (let y = -targetH; y < targetH; y += stepY) {
          for (let x = -targetW; x < targetW; x += stepX) {
            ctx.fillText(watermarkText, x, y);
          }
        }
      }
      ctx.restore();
    }

    const outUrl = canvas.toDataURL('image/png');
    setResultUrl(outUrl);
    const baseName = sourceFile.name.replace(/\.[^/.]+$/, '');
    const outFile = await dataUrlToFile(
      outUrl,
      `${baseName}-${targetW}x${targetH}.png`,
      'image/png'
    );
    setResultFile(outFile);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {!sourceUrl ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-[360px] cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-300 bg-white/80 p-8 text-center transition hover:border-amber-500 hover:bg-amber-50/20 dark:border-slate-700 dark:bg-slate-900/60"
            >
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg">
                <Crop className="h-7 w-7" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Resize Pas Foto, Crop Sosmed & Watermark Otomatis
              </h3>
              <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
                Ubah ukuran ke Pas Foto 3×4, 4×6, Instagram, Thumbnail YouTube, putar gambar, dan tambahkan watermark pelindung hak cipta.
              </p>
              <div className="mt-5 flex gap-3">
                <span className="rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white">
                  Pilih Gambar
                </span>
                <button
                  type="button"
                  onClick={async (e) => {
                    e.stopPropagation();
                    const sample = await createSampleImageFile('portrait');
                    handleLoadFile(sample);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Coba Gambar Sampel
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Live Canvas Preview ({customW}×{customH} px)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setRotation((r) => (r + 90) % 360)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                  >
                    <RotateCw className="h-3.5 w-3.5" /> Putar 90°
                  </button>
                  <button
                    type="button"
                    onClick={() => setFlipH(!flipH)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                  >
                    <FlipHorizontal className="h-3.5 w-3.5" /> Mirror
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs font-semibold text-amber-600 hover:underline"
                  >
                    Ganti
                  </button>
                </div>
              </div>
              <div className="flex min-h-[360px] items-center justify-center rounded-2xl bg-checkerboard p-4">
                {resultUrl && (
                  <img
                    src={resultUrl}
                    alt="Edited result"
                    className="max-h-[420px] w-auto rounded-lg object-contain shadow-md"
                  />
                )}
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

        <div className="lg:col-span-4">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-5">
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Preset Ukuran & Pas Foto
              </label>
              <div className="mt-2 grid grid-cols-1 gap-1.5">
                {SIZE_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setPresetId(p.id);
                      if (p.w > 0) {
                        setCustomW(p.w);
                        setCustomH(p.h);
                      }
                    }}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      presetId === p.id
                        ? 'border-amber-600 bg-amber-50/80 text-amber-800 dark:border-amber-400 dark:bg-amber-950/40 dark:text-amber-300'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <span>{p.label}</span>
                    {p.w > 0 && (
                      <span className="font-mono text-[10px] opacity-75">
                        {p.w}×{p.h}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom W x H */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-semibold text-slate-500">Lebar (px)</label>
                <input
                  type="number"
                  value={customW}
                  onChange={(e) => {
                    setPresetId('original');
                    setCustomW(Number(e.target.value));
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-500">Tinggi (px)</label>
                <input
                  type="number"
                  value={customH}
                  onChange={(e) => {
                    setPresetId('original');
                    setCustomH(Number(e.target.value));
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            {/* Watermark Section */}
            <div className="border-t border-slate-100 pt-4 dark:border-slate-800 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                <Stamp className="h-4 w-4 text-amber-600" />
                <span>Tambah Watermark Teks</span>
              </div>
              <input
                type="text"
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                placeholder="Contoh: © Dokumen Milik Pribadi"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
              />
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'bottom-right', label: 'Pojok' },
                  { id: 'center', label: 'Tengah' },
                  { id: 'tiled', label: 'Penuh (Tile)' }
                ].map((pos) => (
                  <button
                    key={pos.id}
                    type="button"
                    onClick={() => setWatermarkPos(pos.id as any)}
                    className={`rounded-lg border py-1.5 text-[11px] font-semibold ${
                      watermarkPos === pos.id
                        ? 'border-amber-600 bg-amber-600 text-white'
                        : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {pos.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={watermarkColor}
                  onChange={(e) => setWatermarkColor(e.target.value)}
                  className="h-7 w-9 cursor-pointer rounded border border-slate-200"
                />
                <input
                  type="range"
                  min={15}
                  max={100}
                  value={watermarkOpacity}
                  onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
                  className="h-1.5 flex-1 accent-amber-600"
                />
                <span className="font-mono text-[11px] text-slate-500">{watermarkOpacity}%</span>
              </div>
            </div>

            {resultUrl && resultFile && (
              <button
                type="button"
                onClick={() => {
                  downloadDataUrl(resultUrl, resultFile.name);
                  onLogActivity('Resize & Watermark', resultFile.name);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 px-4 py-3 text-xs font-bold text-white shadow-md hover:opacity-95"
              >
                <Download className="h-4 w-4" />
                <span>Unduh Gambar Hasil Edit</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {resultFile && (
        <ChainWorkflowBar
          currentToolId="image-editor"
          file={resultFile}
          kind="image"
          previewUrl={resultUrl}
          onContinueToTool={onContinueToTool}
        />
      )}
    </div>
  );
};

