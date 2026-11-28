import React, { useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  Minimize2,
  Upload,
  Download,
  Archive,
  Trash2,
  CheckCircle2
} from 'lucide-react';
import { SharedFilePayload, ToolId } from '../../types';
import {
  createSampleImageFile,
  downloadBlob,
  formatBytes
} from '../../utils/helpers';
import { ChainWorkflowBar } from '../../components/ChainWorkflowBar';

interface CompressedItem {
  id: string;
  originalFile: File;
  compressedBlob: Blob;
  compressedFile: File;
  previewUrl: string;
  originalSize: number;
  compressedSize: number;
  width: number;
  height: number;
}

interface ImageCompressorToolProps {
  sharedFile: SharedFilePayload | null;
  onContinueToTool: (targetToolId: ToolId, payload: SharedFilePayload) => void;
  onLogActivity: (action: string, fileName: string) => void;
}

export const ImageCompressorTool: React.FC<ImageCompressorToolProps> = ({
  sharedFile,
  onContinueToTool,
  onLogActivity
}) => {
  const [rawFiles, setRawFiles] = useState<File[]>([]);
  const [items, setItems] = useState<CompressedItem[]>([]);
  const [quality, setQuality] = useState<number>(72);
  const [maxWidth, setMaxWidth] = useState<number>(0); // 0 = original
  const [outputMime, setOutputMime] = useState<'image/webp' | 'image/jpeg'>('image/webp');

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (sharedFile && sharedFile.kind === 'image') {
      setRawFiles([sharedFile.file]);
    }
  }, [sharedFile]);

  useEffect(() => {
    if (rawFiles.length > 0) {
      compressAll();
    } else {
      setItems([]);
    }
  }, [rawFiles, quality, maxWidth, outputMime]);

  const compressAll = async () => {
    const results: CompressedItem[] = [];

    for (const file of rawFiles) {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.src = url;
      await new Promise((r) => (img.onload = r));

      let targetW = img.width;
      let targetH = img.height;
      if (maxWidth > 0 && img.width > maxWidth) {
        const ratio = maxWidth / img.width;
        targetW = maxWidth;
        targetH = Math.round(img.height * ratio);
      }

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d')!;
      if (outputMime === 'image/jpeg') {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetW, targetH);
      }
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const blob = await new Promise<Blob>((resolve) => {
        canvas.toBlob(
          (b) => resolve(b || file),
          outputMime,
          quality / 100
        );
      });

      const ext = outputMime === 'image/webp' ? 'webp' : 'jpg';
      const baseName = file.name.replace(/\.[^/.]+$/, '');
      const outName = `${baseName}-compressed.${ext}`;
      const compressedFile = new File([blob], outName, { type: outputMime });

      results.push({
        id: `${file.name}-${file.size}`,
        originalFile: file,
        compressedBlob: blob,
        compressedFile,
        previewUrl: URL.createObjectURL(blob),
        originalSize: file.size,
        compressedSize: blob.size,
        width: targetW,
        height: targetH
      });
    }

    setItems(results);
    if (results.length > 0) {
      onLogActivity(`Kompres ${results.length} Gambar`, results[0].originalFile.name);
    }
  };

  const handleDownloadZip = async () => {
    const zip = new JSZip();
    items.forEach((item) => {
      zip.file(item.compressedFile.name, item.compressedBlob);
    });
    const content = await zip.generateAsync({ type: 'blob' });
    downloadBlob(content, 'AuraTools-Compressed-Images.zip');
  };

  const totalOriginal = items.reduce((acc, i) => acc + i.originalSize, 0);
  const totalCompressed = items.reduce((acc, i) => acc + i.compressedSize, 0);
  const totalSavedPercent =
    totalOriginal > 0
      ? Math.max(0, Math.round(((totalOriginal - totalCompressed) / totalOriginal) * 100))
      : 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Dropzone & List */}
        <div className="lg:col-span-8 space-y-4">
          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (e.dataTransfer.files?.length) {
                setRawFiles((prev) => [...prev, ...Array.from(e.dataTransfer.files)]);
              }
            }}
            className="group flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-300 bg-white/80 p-7 text-center transition hover:border-emerald-500 hover:bg-emerald-50/20 dark:border-slate-700 dark:bg-slate-900/60"
          >
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md">
              <Upload className="h-6 w-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Tambah / Drop Banyak Gambar Sekaligus (Batch Compression)
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Mendukung JPG, PNG, WebP. Hemat ukuran hingga 85% untuk syarat unggah dokumen.
            </p>
            <div className="mt-4 flex gap-2.5">
              <span className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white">
                Pilih Gambar
              </span>
              {rawFiles.length === 0 && (
                <button
                  type="button"
                  onClick={async (e) => {
                    e.stopPropagation();
                    const s1 = await createSampleImageFile('portrait');
                    const s2 = await createSampleImageFile('document');
                    setRawFiles([s1, s2]);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Muat 2 Gambar Sampel
                </button>
              )}
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                setRawFiles((prev) => [...prev, ...Array.from(e.target.files!)]);
              }
            }}
          />

          {/* Results List */}
          {items.length > 0 && (
            <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Hasil Kompresi ({items.length} File)
                  </h4>
                  <p className="text-xs text-slate-500">
                    Total: {formatBytes(totalOriginal)} →{' '}
                    <strong className="text-emerald-600 dark:text-emerald-400">
                      {formatBytes(totalCompressed)} (Hemat {totalSavedPercent}%)
                    </strong>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setRawFiles([])}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-rose-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Bersihkan
                  </button>
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={handleDownloadZip}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-500"
                    >
                      <Archive className="h-3.5 w-3.5" /> Unduh Semua (.ZIP)
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                {items.map((item) => {
                  const savedPct = Math.max(
                    0,
                    Math.round(
                      ((item.originalSize - item.compressedSize) / item.originalSize) * 100
                    )
                  );
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-3 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-950/40"
                    >
                      <div className="flex items-center gap-3">
                        <img
                          src={item.previewUrl}
                          alt={item.compressedFile.name}
                          className="h-14 w-14 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
                        />
                        <div>
                          <p className="text-xs font-bold text-slate-900 dark:text-white">
                            {item.compressedFile.name}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                            <span>Asli: {formatBytes(item.originalSize)}</span>
                            <span>→</span>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">
                              {formatBytes(item.compressedSize)}
                            </span>
                            <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                              -{savedPct}%
                            </span>
                            <span className="font-mono">
                              ({item.width}×{item.height})
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          downloadBlob(item.compressedBlob, item.compressedFile.name)
                        }
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-600 dark:bg-slate-800 dark:hover:bg-emerald-600"
                      >
                        <Download className="h-3.5 w-3.5" /> Unduh
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: Compression Options */}
        <div className="lg:col-span-4">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h3 className="flex items-center gap-2 border-b border-slate-100 pb-4 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
              <Minimize2 className="h-4 w-4 text-emerald-600" />
              Pengaturan Kompresi Pintar
            </h3>

            <div className="mt-5 space-y-5">
              <div>
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-700 dark:text-slate-300">Target Kualitas Visual</span>
                  <span className="font-mono text-emerald-600">{quality}%</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={95}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="mt-2 h-1.5 w-full cursor-pointer accent-emerald-600"
                />
                <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                  <span>Ukuran Terkecil (Ekstrem)</span>
                  <span>Kualitas Tinggi</span>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Format Output Optimal
                </label>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {[
                    { id: 'image/webp', label: 'WebP Modern (Paling Hemat)' },
                    { id: 'image/jpeg', label: 'JPG Standar (Universal)' }
                  ].map((fmt) => (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => setOutputMime(fmt.id as 'image/webp' | 'image/jpeg')}
                      className={`rounded-xl border p-2.5 text-xs font-semibold transition ${
                        outputMime === fmt.id
                          ? 'border-emerald-600 bg-emerald-50/70 text-emerald-700 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : 'border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {fmt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Batas Lebar Maksimum (Opsional)
                </label>
                <select
                  value={maxWidth}
                  onChange={(e) => setMaxWidth(Number(e.target.value))}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <option value={0}>Pertahankan Resolusi Asli</option>
                  <option value={1920}>Full HD (Maks 1920px)</option>
                  <option value={1280}>HD Web (Maks 1280px)</option>
                  <option value={800}>Dokumen / Lampiran (Maks 800px)</option>
                </select>
              </div>

              {items.length > 0 && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5 text-xs text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-950/30 dark:text-emerald-300">
                  <div className="flex items-center gap-1.5 font-bold">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Penghematan Ruang: {totalSavedPercent}%</span>
                  </div>
                  <p className="mt-1 text-[11px] opacity-90">
                    Seluruh gambar dikompresi secara instan di memori browser tanpa antrean server.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {items[0] && (
        <ChainWorkflowBar
          currentToolId="image-compressor"
          file={items[0].compressedFile}
          kind="image"
          previewUrl={items[0].previewUrl}
          onContinueToTool={onContinueToTool}
        />
      )}
    </div>
  );
};

