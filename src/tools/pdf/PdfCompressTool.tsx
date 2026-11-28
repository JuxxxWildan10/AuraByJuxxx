import React, { useEffect, useRef, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { FileDown, Download, CheckCircle2, Gauge } from 'lucide-react';
import { SharedFilePayload, ToolId } from '../../types';
import {
  createSamplePdfFile,
  downloadBlob,
  formatBytes
} from '../../utils/helpers';
import { renderPdfPagesToImages } from '../../utils/pdfRender';
import { ChainWorkflowBar } from '../../components/ChainWorkflowBar';

interface PdfCompressToolProps {
  sharedFile: SharedFilePayload | null;
  onContinueToTool: (targetToolId: ToolId, payload: SharedFilePayload) => void;
  onLogActivity: (action: string, fileName: string) => void;
}

type CompressLevel = 'extreme' | 'recommended' | 'high';

export const PdfCompressTool: React.FC<PdfCompressToolProps> = ({
  sharedFile,
  onContinueToTool,
  onLogActivity
}) => {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [compressedFile, setCompressedFile] = useState<File | null>(null);
  const [level, setLevel] = useState<CompressLevel>('recommended');
  const [pageCount, setPageCount] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (sharedFile && sharedFile.kind === 'pdf') {
      handleLoadFile(sharedFile.file);
    }
  }, [sharedFile]);

  const handleLoadFile = async (file: File) => {
    setSourceFile(file);
    setCompressedFile(null);
    try {
      const buf = await file.arrayBuffer();
      const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
      setPageCount(doc.getPageCount());
    } catch {
      setPageCount(1);
    }
  };

  const runCompress = async () => {
    if (!sourceFile) return;
    setIsProcessing(true);

    try {
      const buf = await sourceFile.arrayBuffer();
      const srcDoc = await PDFDocument.load(buf, { ignoreEncryption: true });

      // Strategy 1: Structural object stream optimization & metadata pruning
      const cleanDoc = await PDFDocument.create();
      const copied = await cleanDoc.copyPages(srcDoc, srcDoc.getPageIndices());
      copied.forEach((p) => cleanDoc.addPage(p));
      const structuralBytes = await cleanDoc.save({
        useObjectStreams: true,
        addDefaultPage: false
      });

      // Strategy 2: If extreme or image-heavy, also check rasterized Downsampled stream size
      let finalBytes = structuralBytes;

      if (level === 'extreme') {
        const rendered = await renderPdfPagesToImages(sourceFile, 0.95);
        if (rendered.length > 0) {
          const rasterDoc = await PDFDocument.create();
          for (const pg of rendered) {
            const jpgBytes = await fetch(pg.dataUrl).then((r) => r.arrayBuffer());
            const img = await rasterDoc.embedJpg(jpgBytes);
            const page = rasterDoc.addPage([pg.width, pg.height]);
            page.drawImage(img, {
              x: 0,
              y: 0,
              width: pg.width,
              height: pg.height
            });
          }
          const rBytes = await rasterDoc.save({ useObjectStreams: true });
          if (rBytes.byteLength < finalBytes.byteLength) {
            finalBytes = rBytes;
          }
        }
      }

      const outName = `${sourceFile.name.replace(/\.pdf$/i, '')}-compressed.pdf`;
      const outFile = new File([finalBytes as unknown as BlobPart], outName, { type: 'application/pdf' });
      setCompressedFile(outFile);
      onLogActivity(`Kompres PDF (${level})`, outFile.name);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {!sourceFile ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files?.[0]) handleLoadFile(e.dataTransfer.files[0]);
              }}
              className="flex min-h-[340px] cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-300 bg-white/80 p-8 text-center transition hover:border-orange-500 hover:bg-orange-50/20 dark:border-slate-700 dark:bg-slate-900/60"
            >
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-red-600 text-white shadow-lg">
                <FileDown className="h-7 w-7" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Kompres & Perkecil Ukuran File PDF
              </h3>
              <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
                Optimalkan struktur objek PDF & resolusi gambar internal agar memenuhi batas maksimal upload dokumen (misal maks 500 KB / 2 MB).
              </p>
              <div className="mt-5 flex gap-3">
                <span className="rounded-xl bg-orange-600 px-4 py-2.5 text-xs font-semibold text-white">
                  Pilih File PDF
                </span>
                <button
                  type="button"
                  onClick={async (e) => {
                    e.stopPropagation();
                    const sample = await createSamplePdfFile();
                    handleLoadFile(sample);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Coba PDF Sampel
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {sourceFile.name}
                  </h4>
                  <p className="text-xs text-slate-500">
                    {pageCount} Halaman • Ukuran Asli: {formatBytes(sourceFile.size)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs font-semibold text-orange-600 hover:underline"
                >
                  Ganti File
                </button>
              </div>

              {compressedFile && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 dark:border-emerald-500/30 dark:bg-emerald-950/30">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" /> PDF Berhasil Dioptimasi!
                      </span>
                      <p className="mt-1 text-sm font-extrabold text-slate-900 dark:text-white">
                        {formatBytes(sourceFile.size)} →{' '}
                        <span className="text-emerald-600 dark:text-emerald-400">
                          {formatBytes(compressedFile.size)}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => downloadBlob(compressedFile, compressedFile.name)}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-xs font-bold text-white shadow-sm hover:bg-emerald-500"
                    >
                      <Download className="h-4 w-4" />
                      <span>Unduh PDF Hasil Kompres</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.[0]) handleLoadFile(e.target.files[0]);
            }}
          />
        </div>

        <div className="lg:col-span-4">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <h3 className="flex items-center gap-2 border-b border-slate-100 pb-4 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
              <Gauge className="h-4 w-4 text-orange-600" />
              Level Kompresi PDF
            </h3>

            {(
              [
                {
                  id: 'extreme',
                  title: 'Kompresi Ekstrem',
                  desc: 'Ukuran terkecil untuk PDF hasil scan foto berat'
                },
                {
                  id: 'recommended',
                  title: 'Kompresi Standar (Disarankan)',
                  desc: 'Seimbang antara ketajaman teks vektor & ukuran file'
                },
                {
                  id: 'high',
                  title: 'Kualitas Tinggi (Lossless Stream)',
                  desc: 'Bersihkan metadata & struktur objek tanpa ubah gambar'
                }
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLevel(opt.id)}
                className={`w-full rounded-2xl border p-3.5 text-left transition ${
                  level === opt.id
                    ? 'border-orange-600 bg-orange-50/80 dark:border-orange-400 dark:bg-orange-950/40'
                    : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800'
                }`}
              >
                <p className="text-xs font-bold text-slate-900 dark:text-white">{opt.title}</p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{opt.desc}</p>
              </button>
            ))}

            <button
              type="button"
              disabled={!sourceFile || isProcessing}
              onClick={runCompress}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-orange-500 to-red-600 px-5 py-3.5 text-xs font-bold text-white shadow-lg shadow-orange-500/20 hover:opacity-95 disabled:opacity-50"
            >
              <FileDown className="h-4 w-4" />
              <span>{isProcessing ? 'Mengompres PDF...' : 'Kompres PDF Sekarang'}</span>
            </button>
          </div>
        </div>
      </div>

      {compressedFile && (
        <ChainWorkflowBar
          currentToolId="pdf-compress"
          file={compressedFile}
          kind="pdf"
          onContinueToTool={onContinueToTool}
        />
      )}
    </div>
  );
};

