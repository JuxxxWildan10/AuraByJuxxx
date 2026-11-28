import React, { useEffect, useRef, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import {
  Files,
  Download,
  ArrowUp,
  ArrowDown,
  Trash2,
  Scissors,
  Combine,
  FileText
} from 'lucide-react';
import { SharedFilePayload, ToolId } from '../../types';
import {
  createSamplePdfFile,
  downloadBlob,
  formatBytes
} from '../../utils/helpers';
import { ChainWorkflowBar } from '../../components/ChainWorkflowBar';

interface PdfItem {
  id: string;
  file: File;
  pageCount: number;
}

interface PdfMergeSplitToolProps {
  sharedFile: SharedFilePayload | null;
  onContinueToTool: (targetToolId: ToolId, payload: SharedFilePayload) => void;
  onLogActivity: (action: string, fileName: string) => void;
}

export const PdfMergeSplitTool: React.FC<PdfMergeSplitToolProps> = ({
  sharedFile,
  onContinueToTool,
  onLogActivity
}) => {
  const [mode, setMode] = useState<'merge' | 'split'>('merge');
  const [pdfItems, setPdfItems] = useState<PdfItem[]>([]);
  const [splitRange, setSplitRange] = useState<string>('1-2');
  const [splitAllZip, setSplitAllZip] = useState<boolean>(false);
  const [outputFile, setOutputFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (sharedFile && sharedFile.kind === 'pdf') {
      addFiles([sharedFile.file]);
    }
  }, [sharedFile]);

  const addFiles = async (files: File[]) => {
    const newItems: PdfItem[] = [];
    for (const f of files) {
      try {
        const buf = await f.arrayBuffer();
        const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
        newItems.push({
          id: `${f.name}-${Date.now()}-${Math.random()}`,
          file: f,
          pageCount: doc.getPageCount()
        });
      } catch {
        // ignore invalid file
      }
    }
    setPdfItems((prev) => [...prev, ...newItems]);
    setOutputFile(null);
  };

  const moveItem = (index: number, dir: -1 | 1) => {
    const next = [...pdfItems];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setPdfItems(next);
  };

  const runMerge = async () => {
    if (pdfItems.length === 0) return;
    setIsProcessing(true);

    const mergedPdf = await PDFDocument.create();
    for (const item of pdfItems) {
      const buf = await item.file.arrayBuffer();
      const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
      const copiedPages = await mergedPdf.copyPages(doc, doc.getPageIndices());
      copiedPages.forEach((p) => mergedPdf.addPage(p));
    }

    const bytes = await mergedPdf.save();
    const file = new File([bytes as unknown as BlobPart], 'AuraTools-Merged-Document.pdf', {
      type: 'application/pdf'
    });
    setOutputFile(file);
    setIsProcessing(false);
    downloadBlob(file, file.name);
    onLogActivity(`Merge ${pdfItems.length} PDF`, file.name);
  };

  const runSplit = async () => {
    const targetItem = pdfItems[0];
    if (!targetItem) return;
    setIsProcessing(true);

    const buf = await targetItem.file.arrayBuffer();
    const srcDoc = await PDFDocument.load(buf, { ignoreEncryption: true });
    const total = srcDoc.getPageCount();

    if (splitAllZip) {
      const zip = new JSZip();
      for (let i = 0; i < total; i++) {
        const singleDoc = await PDFDocument.create();
        const [p] = await singleDoc.copyPages(srcDoc, [i]);
        singleDoc.addPage(p);
        const bytes = await singleDoc.save();
        zip.file(`Halaman-${i + 1}.pdf`, bytes);
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(zipBlob, `${targetItem.file.name.replace(/\.pdf$/i, '')}-Split-Pages.zip`);
      setIsProcessing(false);
      onLogActivity('Split Semua Halaman PDF (.ZIP)', targetItem.file.name);
      return;
    }

    // Parse range string like "1-2, 3"
    const indices = new Set<number>();
    splitRange.split(',').forEach((part) => {
      const trimmed = part.trim();
      if (trimmed.includes('-')) {
        const [s, e] = trimmed.split('-').map((n) => parseInt(n.trim(), 10));
        if (!isNaN(s) && !isNaN(e)) {
          for (let p = Math.min(s, e); p <= Math.max(s, e); p++) {
            if (p >= 1 && p <= total) indices.add(p - 1);
          }
        }
      } else {
        const p = parseInt(trimmed, 10);
        if (!isNaN(p) && p >= 1 && p <= total) indices.add(p - 1);
      }
    });

    const pageList = Array.from(indices).sort((a, b) => a - b);
    if (pageList.length === 0) pageList.push(0);

    const outDoc = await PDFDocument.create();
    const copied = await outDoc.copyPages(srcDoc, pageList);
    copied.forEach((p) => outDoc.addPage(p));
    const bytes = await outDoc.save();
    const outFile = new File(
      [bytes as unknown as BlobPart],
      `${targetItem.file.name.replace(/\.pdf$/i, '')}-Halaman-${splitRange.replace(/\s+/g, '')}.pdf`,
      { type: 'application/pdf' }
    );
    setOutputFile(outFile);
    setIsProcessing(false);
    downloadBlob(outFile, outFile.name);
    onLogActivity(`Split PDF (Hal ${splitRange})`, outFile.name);
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher */}
      <div className="inline-flex rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setMode('merge')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            mode === 'merge'
              ? 'bg-rose-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
          }`}
        >
          <Combine className="h-4 w-4" />
          <span>Merge PDF (Gabungkan Banyak PDF)</span>
        </button>
        <button
          type="button"
          onClick={() => setMode('split')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            mode === 'split'
              ? 'bg-rose-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
          }`}
        >
          <Scissors className="h-4 w-4" />
          <span>Split PDF (Pisah & Ekstrak Halaman)</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-4">
          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (e.dataTransfer.files?.length) {
                addFiles(Array.from(e.dataTransfer.files));
              }
            }}
            className="flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-300 bg-white/80 p-8 text-center transition hover:border-rose-500 hover:bg-rose-50/20 dark:border-slate-700 dark:bg-slate-900/60"
          >
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-md">
              <Files className="h-6 w-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {mode === 'merge'
                ? 'Unggah File PDF yang Ingin Digabungkan'
                : 'Unggah File PDF yang Ingin Dipisahkan Halamannya'}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Urutan dokumen dapat diatur bebas sebelum digabung menjadi 1 file PDF utuh.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              <span className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white">
                Pilih File PDF
              </span>
              {pdfItems.length === 0 && (
                <button
                  type="button"
                  onClick={async (e) => {
                    e.stopPropagation();
                    const s1 = await createSamplePdfFile('Dokumen-Bagian-1.pdf');
                    const s2 = await createSamplePdfFile('Dokumen-Bagian-2.pdf');
                    addFiles([s1, s2]);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Muat 2 PDF Sampel (3 Halaman)
                </button>
              )}
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) addFiles(Array.from(e.target.files));
            }}
          />

          {/* Queue list */}
          {pdfItems.length > 0 && (
            <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  Daftar Dokumen PDF ({pdfItems.length} File • Total{' '}
                  {pdfItems.reduce((a, b) => a + b.pageCount, 0)} Halaman)
                </span>
                <button
                  type="button"
                  onClick={() => setPdfItems([])}
                  className="text-xs font-semibold text-rose-600 hover:underline"
                >
                  Kosongkan Semua
                </button>
              </div>

              <div className="space-y-2.5">
                {pdfItems.map((item, idx) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-950/40"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-100 text-xs font-extrabold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                        {idx + 1}
                      </span>
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {item.file.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {item.pageCount} Halaman • {formatBytes(item.file.size)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => moveItem(idx, -1)}
                        disabled={idx === 0}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-white disabled:opacity-30 dark:border-slate-700 dark:text-slate-300"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveItem(idx, 1)}
                        disabled={idx === pdfItems.length - 1}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-white disabled:opacity-30 dark:border-slate-700 dark:text-slate-300"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPdfItems((prev) => prev.filter((p) => p.id !== item.id))
                        }
                        className="rounded-lg border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-slate-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Action panel */}
        <div className="lg:col-span-4">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-5">
            <h3 className="flex items-center gap-2 border-b border-slate-100 pb-4 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
              <FileText className="h-4 w-4 text-rose-600" />
              {mode === 'merge' ? 'Pengaturan Gabung PDF' : 'Pengaturan Pisah PDF'}
            </h3>

            {mode === 'merge' ? (
              <div className="space-y-4">
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Seluruh halaman dari {pdfItems.length} dokumen PDF di samping akan digabung sesuai nomor urut di daftar.
                </p>
                <button
                  type="button"
                  disabled={pdfItems.length === 0 || isProcessing}
                  onClick={runMerge}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-600 to-red-600 px-5 py-3.5 text-xs font-bold text-white shadow-lg shadow-rose-500/20 hover:opacity-95 disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  <span>
                    {isProcessing ? 'Menggabungkan PDF...' : 'Gabungkan & Unduh PDF'}
                  </span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Rentang Halaman yang Diambil
                  </label>
                  <input
                    type="text"
                    disabled={splitAllZip}
                    value={splitRange}
                    onChange={(e) => setSplitRange(e.target.value)}
                    placeholder="Contoh: 1-2, 3"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
                  />
                  <p className="mt-1 text-[11px] text-slate-400">
                    Gunakan tanda hubung (-) untuk rentang atau koma (,) untuk halaman tertentu.
                  </p>
                </div>

                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 p-3 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={splitAllZip}
                    onChange={(e) => setSplitAllZip(e.target.checked)}
                    className="h-4 w-4 accent-rose-600"
                  />
                  <span>Pisahkan setiap halaman menjadi file PDF terpisah (.ZIP)</span>
                </label>

                <button
                  type="button"
                  disabled={pdfItems.length === 0 || isProcessing}
                  onClick={runSplit}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-600 to-red-600 px-5 py-3.5 text-xs font-bold text-white shadow-lg shadow-rose-500/20 hover:opacity-95 disabled:opacity-50"
                >
                  <Scissors className="h-4 w-4" />
                  <span>
                    {isProcessing ? 'Memisahkan Halaman...' : 'Ekstrak & Unduh PDF'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {outputFile && (
        <ChainWorkflowBar
          currentToolId="pdf-merge-split"
          file={outputFile}
          kind="pdf"
          onContinueToTool={onContinueToTool}
        />
      )}
    </div>
  );
};

