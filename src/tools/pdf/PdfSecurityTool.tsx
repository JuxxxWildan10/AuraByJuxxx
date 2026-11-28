import React, { useEffect, useRef, useState } from 'react';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import { ShieldCheck, Download, Lock } from 'lucide-react';
import { SharedFilePayload, ToolId } from '../../types';
import { createSamplePdfFile, downloadBlob } from '../../utils/helpers';
import { ChainWorkflowBar } from '../../components/ChainWorkflowBar';

interface PdfSecurityToolProps {
  sharedFile: SharedFilePayload | null;
  onContinueToTool: (targetToolId: ToolId, payload: SharedFilePayload) => void;
  onLogActivity: (action: string, fileName: string) => void;
}

export const PdfSecurityTool: React.FC<PdfSecurityToolProps> = ({
  sharedFile,
  onContinueToTool,
  onLogActivity
}) => {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [title, setTitle] = useState<string>('');
  const [author, setAuthor] = useState<string>('');
  const [subject, setSubject] = useState<string>('');
  const [stampText, setStampText] = useState<string>('CONFIDENTIAL • DOKUMEN RAHASIA');
  const [enableStamp, setEnableStamp] = useState<boolean>(true);
  const [outputFile, setOutputFile] = useState<File | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (sharedFile && sharedFile.kind === 'pdf') {
      handleLoadFile(sharedFile.file);
    }
  }, [sharedFile]);

  const handleLoadFile = async (file: File) => {
    setSourceFile(file);
    setOutputFile(null);
    const buf = await file.arrayBuffer();
    const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
    setTitle(doc.getTitle() || file.name.replace(/\.pdf$/i, ''));
    setAuthor(doc.getAuthor() || 'AuraTools Security Suite');
    setSubject(doc.getSubject() || 'Dokumen Terverifikasi');
  };

  const applyProtectionAndSave = async () => {
    let activeFile = sourceFile;
    if (!activeFile) {
      activeFile = await createSamplePdfFile();
      setSourceFile(activeFile);
    }

    const buf = await activeFile.arrayBuffer();
    const pdfDoc = await PDFDocument.load(buf, { ignoreEncryption: true });

    pdfDoc.setTitle(title);
    pdfDoc.setAuthor(author);
    pdfDoc.setSubject(subject);
    pdfDoc.setProducer('AuraTools All-in-One Suite');

    if (enableStamp && stampText.trim()) {
      const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      for (const page of pdfDoc.getPages()) {
        const { width, height } = page.getSize();
        page.drawText(stampText, {
          x: width * 0.16,
          y: height * 0.35,
          size: 26,
          font,
          color: rgb(0.85, 0.15, 0.15),
          opacity: 0.18,
          rotate: degrees(35)
        });
      }
    }

    const bytes = await pdfDoc.save();
    const out = new File(
      [bytes as unknown as BlobPart],
      `${activeFile.name.replace(/\.pdf$/i, '')}-Protected.pdf`,
      { type: 'application/pdf' }
    );
    setOutputFile(out);
    downloadBlob(out, out.name);
    onLogActivity('Proteksi Watermark & Metadata PDF', out.name);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <div
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-[300px] cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-300 bg-white/80 p-8 text-center transition hover:border-slate-600 dark:border-slate-700 dark:bg-slate-900/60"
          >
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-800 text-white shadow-md">
              <ShieldCheck className="h-7 w-7" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {sourceFile ? sourceFile.name : 'Unggah Dokumen PDF untuk Diproteksi / Edit Metadata'}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Pasang watermark keamanan diagonal anti-salin, perbarui metadata resmi PDF, atau bersihkan pembatasan dokumen.
            </p>
            <div className="mt-4 flex gap-3">
              <span className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white dark:bg-indigo-600">
                Pilih File PDF
              </span>
              {!sourceFile && (
                <button
                  type="button"
                  onClick={async (e) => {
                    e.stopPropagation();
                    const sample = await createSamplePdfFile();
                    handleLoadFile(sample);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Coba PDF Sampel
                </button>
              )}
            </div>
          </div>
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

        <div className="lg:col-span-6">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <h3 className="flex items-center gap-2 border-b border-slate-100 pb-3 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
              <Lock className="h-4 w-4 text-indigo-600" />
              Konfigurasi Metadata & Stempel Keamanan PDF
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-[11px] font-bold text-slate-500">Judul Dokumen (Title)</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Proposal Proyek"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-500">Penulis / Instansi (Author)</label>
                <input
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="Nama Perusahaan"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-500">Subjek / Klasifikasi</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/40 space-y-2.5">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={enableStamp}
                  onChange={(e) => setEnableStamp(e.target.checked)}
                  className="h-4 w-4 accent-indigo-600"
                />
                <span>Pasang Watermark Diagonal Pengaman di Semua Halaman</span>
              </label>
              {enableStamp && (
                <input
                  type="text"
                  value={stampText}
                  onChange={(e) => setStampText(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-rose-600 dark:border-slate-700 dark:bg-slate-800"
                />
              )}
            </div>

            <button
              type="button"
              onClick={applyProtectionAndSave}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-5 py-3.5 text-xs font-bold text-white shadow-md hover:bg-indigo-600 dark:bg-indigo-600"
            >
              <Download className="h-4 w-4" />
              <span>Terapkan Proteksi & Unduh PDF</span>
            </button>
          </div>
        </div>
      </div>

      {outputFile && (
        <ChainWorkflowBar
          currentToolId="pdf-security"
          file={outputFile}
          kind="pdf"
          onContinueToTool={onContinueToTool}
        />
      )}
    </div>
  );
};

