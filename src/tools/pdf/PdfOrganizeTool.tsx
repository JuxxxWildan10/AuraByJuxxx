import React, { useEffect, useRef, useState } from 'react';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import {
  LayoutGrid,
  RotateCw,
  Trash2,
  Download,
  Hash
} from 'lucide-react';
import { SharedFilePayload, ToolId } from '../../types';
import { createSamplePdfFile, downloadBlob } from '../../utils/helpers';
import { renderPdfPagesToImages } from '../../utils/pdfRender';
import { ChainWorkflowBar } from '../../components/ChainWorkflowBar';

interface PageState {
  originalIndex: number;
  rotation: number;
  previewUrl: string;
}

interface PdfOrganizeToolProps {
  sharedFile: SharedFilePayload | null;
  onContinueToTool: (targetToolId: ToolId, payload: SharedFilePayload) => void;
  onLogActivity: (action: string, fileName: string) => void;
}

export const PdfOrganizeTool: React.FC<PdfOrganizeToolProps> = ({
  sharedFile,
  onContinueToTool,
  onLogActivity
}) => {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [pages, setPages] = useState<PageState[]>([]);
  const [addPageNumbers, setAddPageNumbers] = useState<boolean>(true);
  const [numberFormat, setNumberFormat] = useState<'id' | 'simple'>('id');
  const [outputFile, setOutputFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (sharedFile && sharedFile.kind === 'pdf') {
      handleLoadFile(sharedFile.file);
    }
  }, [sharedFile]);

  const handleLoadFile = async (file: File) => {
    setSourceFile(file);
    setOutputFile(null);
    setIsProcessing(true);

    const rendered = await renderPdfPagesToImages(file, 0.9);
    if (rendered.length > 0) {
      setPages(
        rendered.map((r, idx) => ({
          originalIndex: idx,
          rotation: 0,
          previewUrl: r.dataUrl
        }))
      );
    } else {
      const buf = await file.arrayBuffer();
      const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
      setPages(
        doc.getPageIndices().map((idx) => ({
          originalIndex: idx,
          rotation: 0,
          previewUrl: ''
        }))
      );
    }
    setIsProcessing(false);
  };

  const rotatePage = (idx: number) => {
    setPages((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, rotation: (p.rotation + 90) % 360 } : p))
    );
  };

  const removePage = (idx: number) => {
    if (pages.length <= 1) return;
    setPages((prev) => prev.filter((_, i) => i !== idx));
  };

  const saveOrganizedPdf = async () => {
    if (!sourceFile || pages.length === 0) return;
    setIsProcessing(true);

    const buf = await sourceFile.arrayBuffer();
    const srcDoc = await PDFDocument.load(buf, { ignoreEncryption: true });
    const outDoc = await PDFDocument.create();
    const font = await outDoc.embedFont(StandardFonts.HelveticaBold);

    for (let i = 0; i < pages.length; i++) {
      const item = pages[i];
      const [copied] = await outDoc.copyPages(srcDoc, [item.originalIndex]);
      if (item.rotation !== 0) {
        const currentRot = copied.getRotation().angle;
        copied.setRotation(degrees((currentRot + item.rotation) % 360));
      }

      if (addPageNumbers) {
        const { width } = copied.getSize();
        const label =
          numberFormat === 'id'
            ? `Halaman ${i + 1} dari ${pages.length}`
            : `${i + 1} / ${pages.length}`;
        copied.drawText(label, {
          x: width / 2 - 35,
          y: 22,
          size: 9.5,
          font,
          color: rgb(0.3, 0.35, 0.45)
        });
      }

      outDoc.addPage(copied);
    }

    const bytes = await outDoc.save();
    const out = new File(
      [bytes as unknown as BlobPart],
      `${sourceFile.name.replace(/\.pdf$/i, '')}-organized.pdf`,
      { type: 'application/pdf' }
    );
    setOutputFile(out);
    setIsProcessing(false);
    downloadBlob(out, out.name);
    onLogActivity('Organize & Nomor Halaman PDF', out.name);
  };

  return (
    <div className="space-y-6">
      {!sourceFile ? (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="flex min-h-[340px] cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-300 bg-white/80 p-8 text-center transition hover:border-pink-500 hover:bg-pink-50/20 dark:border-slate-700 dark:bg-slate-900/60"
        >
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-500 to-rose-600 text-white shadow-lg">
            <LayoutGrid className="h-7 w-7" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            Atur Urutan, Putar Halaman (Rotate) & Beri Nomor Halaman PDF
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            Lihat pratinjau setiap halaman PDF, putar halaman yang terbalik, hapus halaman kosong, dan cetak nomor halaman otomatis.
          </p>
          <div className="mt-5 flex gap-3">
            <span className="rounded-xl bg-pink-600 px-4 py-2.5 text-xs font-semibold text-white">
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
              Coba PDF Sampel (3 Halaman)
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={addPageNumbers}
                  onChange={(e) => setAddPageNumbers(e.target.checked)}
                  className="h-4 w-4 accent-pink-600"
                />
                <Hash className="h-3.5 w-3.5 text-pink-600" />
                <span>Tambah Nomor Halaman di Footer</span>
              </label>

              {addPageNumbers && (
                <select
                  value={numberFormat}
                  onChange={(e) => setNumberFormat(e.target.value as any)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="id">Format: "Halaman 1 dari N"</option>
                  <option value="simple">Format: "1 / N"</option>
                </select>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  setPages((prev) =>
                    prev.map((p) => ({ ...p, rotation: (p.rotation + 90) % 360 }))
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
              >
                <RotateCw className="h-3.5 w-3.5" /> Putar Semua 90°
              </button>
              <button
                type="button"
                onClick={saveOrganizedPdf}
                disabled={isProcessing}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-pink-600 to-rose-600 px-5 py-2.5 text-xs font-bold text-white shadow-md"
              >
                <Download className="h-4 w-4" />
                <span>Simpan & Unduh PDF</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {pages.map((p, idx) => (
              <div
                key={`${p.originalIndex}-${idx}`}
                className="group relative flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50"
              >
                <span className="mb-2 self-start rounded-lg bg-pink-600 px-2 py-0.5 text-[10px] font-bold text-white">
                  Hal {idx + 1} (Asli #{p.originalIndex + 1})
                </span>
                <div className="flex h-44 w-full items-center justify-center overflow-hidden rounded-xl bg-white p-2 dark:bg-slate-900">
                  {p.previewUrl ? (
                    <img
                      src={p.previewUrl}
                      alt={`Hal ${idx + 1}`}
                      style={{ transform: `rotate(${p.rotation}deg)` }}
                      className="max-h-40 w-auto object-contain transition-transform duration-200"
                    />
                  ) : (
                    <span className="text-xs font-bold text-slate-400">
                      Halaman {p.originalIndex + 1} ({p.rotation}°)
                    </span>
                  )}
                </div>
                <div className="mt-3 flex w-full justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => rotatePage(idx)}
                    className="flex flex-1 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white py-1.5 text-[11px] font-semibold text-slate-700 hover:border-pink-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <RotateCw className="h-3 w-3" /> {p.rotation}°
                  </button>
                  <button
                    type="button"
                    disabled={pages.length <= 1}
                    onClick={() => removePage(idx)}
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-rose-600 hover:bg-rose-50 disabled:opacity-30 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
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

      {outputFile && (
        <ChainWorkflowBar
          currentToolId="pdf-organize"
          file={outputFile}
          kind="pdf"
          onContinueToTool={onContinueToTool}
        />
      )}
    </div>
  );
};

