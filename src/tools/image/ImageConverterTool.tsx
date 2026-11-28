import React, { useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import { RefreshCw, Download, Archive, CheckCircle2 } from 'lucide-react';
import { SharedFilePayload, ToolId } from '../../types';
import { createSampleImageFile, downloadBlob, formatBytes } from '../../utils/helpers';
import { ChainWorkflowBar } from '../../components/ChainWorkflowBar';

type TargetFormat = 'png' | 'jpg' | 'webp' | 'ico' | 'svg';

interface ConvertedItem {
  originalName: string;
  outFile: File;
  outBlob: Blob;
  previewUrl: string;
}

interface ImageConverterToolProps {
  sharedFile: SharedFilePayload | null;
  onContinueToTool: (targetToolId: ToolId, payload: SharedFilePayload) => void;
  onLogActivity: (action: string, fileName: string) => void;
}

export const ImageConverterTool: React.FC<ImageConverterToolProps> = ({
  sharedFile,
  onContinueToTool,
  onLogActivity
}) => {
  const [files, setFiles] = useState<File[]>([]);
  const [targetFormat, setTargetFormat] = useState<TargetFormat>('png');
  const [converted, setConverted] = useState<ConvertedItem[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (sharedFile && sharedFile.kind === 'image') {
      setFiles([sharedFile.file]);
    }
  }, [sharedFile]);

  useEffect(() => {
    if (files.length > 0) {
      runConversion();
    } else {
      setConverted([]);
    }
  }, [files, targetFormat]);

  const runConversion = async () => {
    const out: ConvertedItem[] = [];

    for (const file of files) {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.src = url;
      await new Promise((r) => (img.onload = r));

      const baseName = file.name.replace(/\.[^/.]+$/, '');
      let blob: Blob;
      let mime = 'image/png';

      if (targetFormat === 'svg') {
        // Embed clean high-res raster inside scalable SVG document
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        c.getContext('2d')!.drawImage(img, 0, 0);
        const pngData = c.toDataURL('image/png');
        const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${img.width} ${img.height}" width="${img.width}" height="${img.height}">
  <image href="${pngData}" width="${img.width}" height="${img.height}" />
</svg>`;
        mime = 'image/svg+xml';
        blob = new Blob([svgContent], { type: mime });
      } else {
        const c = document.createElement('canvas');
        c.width = targetFormat === 'ico' ? 128 : img.width;
        c.height = targetFormat === 'ico' ? 128 : img.height;
        const ctx = c.getContext('2d')!;
        if (targetFormat === 'jpg') {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, c.width, c.height);
        }
        ctx.drawImage(img, 0, 0, c.width, c.height);

        mime =
          targetFormat === 'jpg'
            ? 'image/jpeg'
            : targetFormat === 'webp'
            ? 'image/webp'
            : 'image/png';

        blob = await new Promise<Blob>((r) =>
          c.toBlob((b) => r(b || file), mime, 0.92)
        );
      }

      const outName = `${baseName}.${targetFormat}`;
      const outFile = new File([blob], outName, { type: mime });
      out.push({
        originalName: file.name,
        outFile,
        outBlob: blob,
        previewUrl: URL.createObjectURL(blob)
      });
    }

    setConverted(out);
    if (out.length > 0) {
      onLogActivity(`Konversi ke ${targetFormat.toUpperCase()}`, out[0].outFile.name);
    }
  };

  const downloadAllZip = async () => {
    const zip = new JSZip();
    converted.forEach((item) => zip.file(item.outFile.name, item.outBlob));
    const blob = await zip.generateAsync({ type: 'blob' });
    downloadBlob(blob, `AuraTools-Converted-${targetFormat.toUpperCase()}.zip`);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-4">
          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (e.dataTransfer.files?.length) {
                setFiles(Array.from(e.dataTransfer.files));
              }
            }}
            className="flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-300 bg-white/80 p-8 text-center transition hover:border-sky-500 hover:bg-sky-50/20 dark:border-slate-700 dark:bg-slate-900/60"
          >
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-md">
              <RefreshCw className="h-6 w-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Konversi Format Gambar Massal (PNG, JPG, WebP, ICO, SVG)
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Unggah satu atau banyak gambar sekaligus untuk diubah formatnya dalam sekejap.
            </p>
            <div className="mt-4 flex gap-3">
              <span className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white">
                Pilih File Gambar
              </span>
              {files.length === 0 && (
                <button
                  type="button"
                  onClick={async (e) => {
                    e.stopPropagation();
                    const sample = await createSampleImageFile('portrait');
                    setFiles([sample]);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Muat Gambar Sampel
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
              if (e.target.files?.length) setFiles(Array.from(e.target.files));
            }}
          />

          {converted.length > 0 && (
            <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  File Siap Unduh ({converted.length})
                </span>
                {converted.length > 1 && (
                  <button
                    type="button"
                    onClick={downloadAllZip}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-1.5 text-xs font-bold text-white"
                  >
                    <Archive className="h-3.5 w-3.5" /> Unduh ZIP
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                {converted.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/40"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={item.previewUrl}
                        alt={item.outFile.name}
                        className="h-12 w-12 rounded-xl object-cover"
                      />
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {item.outFile.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Dari: {item.originalName} • Ukuran: {formatBytes(item.outBlob.size)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => downloadBlob(item.outBlob, item.outFile.name)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-500"
                    >
                      <Download className="h-3.5 w-3.5" /> Unduh
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-4">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h3 className="border-b border-slate-100 pb-4 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
              Pilih Format Tujuan
            </h3>
            <div className="mt-4 grid grid-cols-1 gap-2.5">
              {(
                [
                  { id: 'png', label: 'PNG — Transparan & Lossless' },
                  { id: 'jpg', label: 'JPG — Foto Standar Kompatibel' },
                  { id: 'webp', label: 'WebP — Ukuran Web Super Ringan' },
                  { id: 'ico', label: 'ICO — Favicon Website (128×128)' },
                  { id: 'svg', label: 'SVG — Scalable Vector Wrapper' }
                ] as const
              ).map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => setTargetFormat(fmt.id)}
                  className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-left text-xs font-bold transition ${
                    targetFormat === fmt.id
                      ? 'border-sky-600 bg-sky-50/80 text-sky-700 dark:border-sky-400 dark:bg-sky-950/40 dark:text-sky-300'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300'
                  }`}
                >
                  <span>{fmt.label}</span>
                  {targetFormat === fmt.id && <CheckCircle2 className="h-4 w-4 text-sky-600" />}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {converted[0] && (
        <ChainWorkflowBar
          currentToolId="image-converter"
          file={converted[0].outFile}
          kind="image"
          previewUrl={converted[0].previewUrl}
          onContinueToTool={onContinueToTool}
        />
      )}
    </div>
  );
};

