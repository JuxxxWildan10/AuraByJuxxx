import React, { useEffect, useRef, useState } from 'react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import JSZip from 'jszip';
import {
  FileSpreadsheet,
  Download,
  Image as ImageIcon,
  FileText,
  Archive
} from 'lucide-react';
import { SharedFilePayload, ToolId } from '../../types';
import {
  createSampleImageFile,
  createSamplePdfFile,
  downloadBlob,
  downloadDataUrl
} from '../../utils/helpers';
import { renderPdfPagesToImages, RenderedPdfPage } from '../../utils/pdfRender';
import { ChainWorkflowBar } from '../../components/ChainWorkflowBar';

interface PdfConverterToolProps {
  sharedFile: SharedFilePayload | null;
  onContinueToTool: (targetToolId: ToolId, payload: SharedFilePayload) => void;
  onLogActivity: (action: string, fileName: string) => void;
}

type ConvertTab = 'img-to-pdf' | 'pdf-to-img' | 'text-to-pdf' | 'pdf-to-word';

export const PdfConverterTool: React.FC<PdfConverterToolProps> = ({
  sharedFile,
  onContinueToTool,
  onLogActivity
}) => {
  const [tab, setTab] = useState<ConvertTab>('img-to-pdf');
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [renderedPages, setRenderedPages] = useState<RenderedPdfPage[]>([]);
  const [docTitle, setDocTitle] = useState<string>('Dokumen Resmi Aura By Juxxx');
  const [docText, setDocText] = useState<string>(
    'SURAT PERNYATAAN & LAPORAN\n\nBerikut adalah isi dokumen yang dikonversi secara instan menjadi file PDF standar A4.\n\n1. Seluruh proses berjalan 100% di perangkat Anda.\n2. Format teks rapi dan siap dicetak.\n3. Mendukung ekspor dua arah antara PDF, Gambar JPG/PNG, dan Word (.doc).'
  );
  const [outputPdfFile, setOutputPdfFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  const imgInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!sharedFile) return;
    if (sharedFile.kind === 'image') {
      setTab('img-to-pdf');
      setImageFiles([sharedFile.file]);
    } else if (sharedFile.kind === 'pdf') {
      setTab('pdf-to-img');
      handleLoadPdf(sharedFile.file);
    } else if (sharedFile.kind === 'text' && sharedFile.textData) {
      setTab('text-to-pdf');
      setDocText(sharedFile.textData);
    }
  }, [sharedFile]);

  const handleLoadPdf = async (file: File) => {
    setPdfFile(file);
    setIsProcessing(true);
    const pages = await renderPdfPagesToImages(file, 1.5);
    setRenderedPages(pages);
    setIsProcessing(false);
    onLogActivity('Ekstrak Halaman PDF ke Gambar/Teks', file.name);
  };

  const convertImagesToPdf = async () => {
    if (imageFiles.length === 0) return;
    setIsProcessing(true);
    const pdfDoc = await PDFDocument.create();

    for (const file of imageFiles) {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.src = url;
      await new Promise((r) => (img.onload = r));

      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0);

      const jpgDataUrl = c.toDataURL('image/jpeg', 0.92);
      const jpgBytes = await fetch(jpgDataUrl).then((r) => r.arrayBuffer());
      const embedded = await pdfDoc.embedJpg(jpgBytes);

      // Fit nicely on A4 portrait or landscape
      const isLandscape = img.width > img.height;
      const pageW = isLandscape ? 841.89 : 595.28;
      const pageH = isLandscape ? 595.28 : 841.89;
      const page = pdfDoc.addPage([pageW, pageH]);

      const margin = 28;
      const maxW = pageW - margin * 2;
      const maxH = pageH - margin * 2;
      const ratio = Math.min(maxW / img.width, maxH / img.height);
      const drawW = img.width * ratio;
      const drawH = img.height * ratio;

      page.drawImage(embedded, {
        x: (pageW - drawW) / 2,
        y: (pageH - drawH) / 2,
        width: drawW,
        height: drawH
      });
    }

    const bytes = await pdfDoc.save();
    const outFile = new File([bytes as unknown as BlobPart], 'AuraTools-Images-to-PDF.pdf', {
      type: 'application/pdf'
    });
    setOutputPdfFile(outFile);
    setIsProcessing(false);
    downloadBlob(outFile, outFile.name);
    onLogActivity(`Konversi ${imageFiles.length} Gambar ke PDF`, outFile.name);
  };

  const convertTextToPdf = async () => {
    setIsProcessing(true);
    const pdfDoc = await PDFDocument.create();
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

    let page = pdfDoc.addPage([595.28, 841.89]);
    let y = 780;

    page.drawText(docTitle || 'Dokumen PDF', {
      x: 50,
      y,
      size: 16,
      font: fontBold,
      color: rgb(0.1, 0.12, 0.35)
    });
    y -= 32;

    const lines = docText.split('\n');
    for (const rawLine of lines) {
      // Word wrap at ~80 chars
      const words = rawLine.split(' ');
      let currentLine = '';
      for (const w of words) {
        if ((currentLine + ' ' + w).trim().length > 78) {
          if (y < 60) {
            page = pdfDoc.addPage([595.28, 841.89]);
            y = 780;
          }
          page.drawText(currentLine.trim(), {
            x: 50,
            y,
            size: 11,
            font: fontRegular,
            color: rgb(0.15, 0.15, 0.2)
          });
          y -= 18;
          currentLine = w;
        } else {
          currentLine = (currentLine + ' ' + w).trim();
        }
      }
      if (y < 60) {
        page = pdfDoc.addPage([595.28, 841.89]);
        y = 780;
      }
      page.drawText(currentLine, {
        x: 50,
        y,
        size: 11,
        font: fontRegular,
        color: rgb(0.15, 0.15, 0.2)
      });
      y -= 18;
    }

    const bytes = await pdfDoc.save();
    const outFile = new File([bytes as unknown as BlobPart], 'AuraTools-Dokumen-Teks.pdf', {
      type: 'application/pdf'
    });
    setOutputPdfFile(outFile);
    setIsProcessing(false);
    downloadBlob(outFile, outFile.name);
    onLogActivity('Konversi Teks/Word ke PDF', outFile.name);
  };

  const downloadPdfAsWordDoc = () => {
    const combinedText = renderedPages
      .map(
        (p) =>
          `<h3>Halaman ${p.pageNumber}</h3><p>${
            p.extractedText || '(Halaman berbasis gambar/scan)'
          }</p>`
      )
      .join('<hr/>');

    const htmlDoc = `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
<head><meta charset='utf-8'><title>Export Word</title></head>
<body style="font-family: Arial, sans-serif; line-height: 1.6;">
<h1>${pdfFile?.name || 'Dokumen PDF'}</h1>
${combinedText}
</body></html>`;

    const blob = new Blob([htmlDoc], { type: 'application/msword' });
    downloadBlob(blob, `${(pdfFile?.name || 'dokumen').replace(/\.pdf$/i, '')}.doc`);
  };

  const downloadAllPagesZip = async () => {
    const zip = new JSZip();
    for (const p of renderedPages) {
      const b = await fetch(p.dataUrl).then((r) => r.blob());
      zip.file(`Halaman-${p.pageNumber}.jpg`, b);
    }
    const content = await zip.generateAsync({ type: 'blob' });
    downloadBlob(content, 'PDF-to-JPG-Pages.zip');
  };

  return (
    <div className="space-y-6">
      {/* 4 Conversion Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'img-to-pdf', label: 'Gambar (JPG/PNG) → PDF' },
          { id: 'pdf-to-img', label: 'PDF → Gambar (JPG/PNG)' },
          { id: 'pdf-to-word', label: 'PDF → Word (.DOC) & Teks' },
          { id: 'text-to-pdf', label: 'Teks / Dokumen → PDF' }
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as ConvertTab)}
            className={`rounded-2xl px-4 py-2.5 text-xs font-bold transition ${
              tab === t.id
                ? 'bg-red-600 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'img-to-pdf' && (
        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-5">
          <div
            onClick={() => imgInputRef.current?.click()}
            className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 p-8 text-center hover:border-red-500 dark:border-slate-700"
          >
            <ImageIcon className="mb-2 h-10 w-10 text-red-500" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Unggah Foto / Gambar untuk Dijadikan 1 File PDF Rapi
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Setiap foto akan disusun proporsional pada halaman A4.
            </p>
            <div className="mt-4 flex gap-3">
              <span className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white">
                Pilih Gambar
              </span>
              <button
                type="button"
                onClick={async (e) => {
                  e.stopPropagation();
                  const s1 = await createSampleImageFile('portrait');
                  const s2 = await createSampleImageFile('document');
                  setImageFiles([s1, s2]);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Muat 2 Gambar Sampel
              </button>
            </div>
          </div>

          <input
            ref={imgInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) setImageFiles(Array.from(e.target.files));
            }}
          />

          {imageFiles.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4 dark:border-slate-800">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {imageFiles.length} Gambar Terpilih ({imageFiles.map((f) => f.name).join(', ')})
              </span>
              <button
                type="button"
                onClick={convertImagesToPdf}
                disabled={isProcessing}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-red-500"
              >
                <Download className="h-4 w-4" />
                <span>Buat & Unduh PDF Sekarang</span>
              </button>
            </div>
          )}
        </div>
      )}

      {(tab === 'pdf-to-img' || tab === 'pdf-to-word') && (
        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-5">
          <div
            onClick={() => pdfInputRef.current?.click()}
            className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 p-7 text-center hover:border-red-500 dark:border-slate-700"
          >
            <FileSpreadsheet className="mb-2 h-10 w-10 text-red-500" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {tab === 'pdf-to-img'
                ? 'Unggah PDF untuk Diekstrak Menjadi Gambar JPG per Halaman'
                : 'Unggah PDF untuk Diekstrak Menjadi Dokumen Word (.DOC) & Teks'}
            </h3>
            <div className="mt-4 flex gap-3">
              <span className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white">
                Pilih File PDF
              </span>
              <button
                type="button"
                onClick={async (e) => {
                  e.stopPropagation();
                  const s = await createSamplePdfFile();
                  handleLoadPdf(s);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Coba PDF Sampel (3 Halaman)
              </button>
            </div>
          </div>

          <input
            ref={pdfInputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.[0]) handleLoadPdf(e.target.files[0]);
            }}
          />

          {renderedPages.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  Berhasil Membaca {renderedPages.length} Halaman PDF
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={downloadPdfAsWordDoc}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white"
                  >
                    <FileText className="h-3.5 w-3.5" /> Unduh Word (.DOC)
                  </button>
                  <button
                    type="button"
                    onClick={downloadAllPagesZip}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white"
                  >
                    <Archive className="h-3.5 w-3.5" /> Unduh Semua JPG (.ZIP)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {renderedPages.map((pg) => (
                  <div
                    key={pg.pageNumber}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/50"
                  >
                    <div>
                      <img
                        src={pg.dataUrl}
                        alt={`Page ${pg.pageNumber}`}
                        className="mx-auto max-h-52 rounded-lg border border-slate-200 object-contain shadow-2xs"
                      />
                      <p className="mt-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                        Halaman {pg.pageNumber}
                      </p>
                      {pg.extractedText && (
                        <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">
                          {pg.extractedText}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        downloadDataUrl(pg.dataUrl, `Halaman-${pg.pageNumber}.jpg`)
                      }
                      className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-red-600 dark:bg-slate-800"
                    >
                      <Download className="h-3.5 w-3.5" /> Unduh JPG
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'text-to-pdf' && (
        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Judul Dokumen PDF
            </label>
            <input
              type="text"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Isi Dokumen
            </label>
            <textarea
              rows={8}
              value={docText}
              onChange={(e) => setDocText(e.target.value)}
              className="mt-1 w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <button
            type="button"
            onClick={convertTextToPdf}
            className="inline-flex items-center gap-2 rounded-2xl bg-red-600 px-6 py-3 text-xs font-bold text-white shadow-md hover:bg-red-500"
          >
            <Download className="h-4 w-4" />
            <span>Generate & Unduh File PDF</span>
          </button>
        </div>
      )}

      {outputPdfFile && (
        <ChainWorkflowBar
          currentToolId="pdf-converter"
          file={outputPdfFile}
          kind="pdf"
          onContinueToTool={onContinueToTool}
        />
      )}
    </div>
  );
};

