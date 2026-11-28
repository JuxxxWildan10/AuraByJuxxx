import React, { useEffect, useRef, useState } from 'react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  PenTool,
  Download,
  Eraser,
  CheckCircle2,
  FileSignature
} from 'lucide-react';
import { SharedFilePayload, ToolId } from '../../types';
import { createSamplePdfFile, downloadBlob } from '../../utils/helpers';
import { ChainWorkflowBar } from '../../components/ChainWorkflowBar';

interface PdfSignToolProps {
  sharedFile: SharedFilePayload | null;
  onContinueToTool: (targetToolId: ToolId, payload: SharedFilePayload) => void;
  onLogActivity: (action: string, fileName: string) => void;
}

export const PdfSignTool: React.FC<PdfSignToolProps> = ({
  sharedFile,
  onContinueToTool,
  onLogActivity
}) => {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState<number>(1);
  const [targetPage, setTargetPage] = useState<number>(1);
  const [signerName, setSignerName] = useState<string>('Budi Santoso, S.Kom.');
  const [includeDate, setIncludeDate] = useState<boolean>(true);
  const [penColor, setPenColor] = useState<string>('#0F172A');
  const [posX, setPosX] = useState<number>(65); // percentage from left
  const [posY, setPosY] = useState<number>(18); // percentage from bottom
  const [signedFile, setSignedFile] = useState<File | null>(null);
  const [isDrawing, setIsDrawing] = useState<boolean>(false);

  const sigCanvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    initSignaturePad();
  }, []);

  useEffect(() => {
    if (sharedFile && sharedFile.kind === 'pdf') {
      handleLoadPdf(sharedFile.file);
    }
  }, [sharedFile]);

  const initSignaturePad = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw a default clean sample signature stroke so user can test immediately
    ctx.strokeStyle = penColor;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(45, 95);
    ctx.bezierCurveTo(75, 30, 120, 125, 165, 55);
    ctx.bezierCurveTo(190, 25, 210, 105, 265, 70);
    ctx.stroke();
  };

  const clearSignature = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    canvas.getContext('2d')!.clearRect(0, 0, canvas.width, canvas.height);
  };

  const handleLoadPdf = async (file: File) => {
    setPdfFile(file);
    setSignedFile(null);
    const buf = await file.arrayBuffer();
    const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
    const count = doc.getPageCount();
    setPageCount(count);
    setTargetPage(count); // Default to last page
  };

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height
    };
  };

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const { x, y } = getPointerPos(e);
    ctx.strokeStyle = penColor;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = sigCanvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const { x, y } = getPointerPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const endDraw = () => {
    setIsDrawing(false);
  };

  const applySignatureToPdf = async () => {
    let activePdf = pdfFile;
    if (!activePdf) {
      activePdf = await createSamplePdfFile();
      setPdfFile(activePdf);
    }

    const sigCanvas = sigCanvasRef.current!;
    const sigDataUrl = sigCanvas.toDataURL('image/png');
    const sigBytes = await fetch(sigDataUrl).then((r) => r.arrayBuffer());

    const buf = await activePdf.arrayBuffer();
    const pdfDoc = await PDFDocument.load(buf, { ignoreEncryption: true });
    const pngImage = await pdfDoc.embedPng(sigBytes);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

    const pages = pdfDoc.getPages();
    const pageIndex = Math.min(pages.length - 1, Math.max(0, targetPage - 1));
    const page = pages[pageIndex];
    const { width, height } = page.getSize();

    const sigW = 150;
    const sigH = 65;
    const drawX = (posX / 100) * (width - sigW);
    const drawY = (posY / 100) * (height - sigH - 30) + 30;

    page.drawImage(pngImage, {
      x: drawX,
      y: drawY,
      width: sigW,
      height: sigH
    });

    if (signerName.trim()) {
      page.drawText(signerName, {
        x: drawX,
        y: drawY - 12,
        size: 10,
        font: fontBold,
        color: rgb(0.1, 0.12, 0.2)
      });
    }

    if (includeDate) {
      const dateStr = new Date().toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'long',
        year: 'numeric'
      });
      page.drawText(`Ditandatangani: ${dateStr}`, {
        x: drawX,
        y: drawY - 24,
        size: 8.5,
        font: fontRegular,
        color: rgb(0.35, 0.4, 0.5)
      });
    }

    const outBytes = await pdfDoc.save();
    const outFile = new File(
      [outBytes as unknown as BlobPart],
      `${activePdf.name.replace(/\.pdf$/i, '')}-Signed.pdf`,
      { type: 'application/pdf' }
    );
    setSignedFile(outFile);
    downloadBlob(outFile, outFile.name);
    onLogActivity('E-Sign Tanda Tangan PDF', outFile.name);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Interactive Signature Pad */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <PenTool className="h-4 w-4 text-indigo-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Kanvas Tanda Tangan Digital (Gunakan Mouse / Layar Sentuh)
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {[
                  { color: '#0F172A', label: 'Hitam' },
                  { color: '#1D4ED8', label: 'Biru Pena' },
                  { color: '#DC2626', label: 'Merah' }
                ].map((c) => (
                  <button
                    key={c.color}
                    type="button"
                    onClick={() => setPenColor(c.color)}
                    className={`h-6 w-6 rounded-full border-2 ${
                      penColor === c.color ? 'scale-110 ring-2 ring-indigo-500' : 'border-white'
                    }`}
                    style={{ backgroundColor: c.color }}
                    title={c.label}
                  />
                ))}
                <button
                  type="button"
                  onClick={clearSignature}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                >
                  <Eraser className="h-3.5 w-3.5" /> Bersihkan
                </button>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border-2 border-dashed border-indigo-200 bg-checkerboard dark:border-indigo-500/30">
              <canvas
                ref={sigCanvasRef}
                width={520}
                height={180}
                onPointerDown={startDraw}
                onPointerMove={moveDraw}
                onPointerUp={endDraw}
                onPointerLeave={endDraw}
                className="w-full cursor-crosshair touch-none"
              />
            </div>
            <p className="mt-2 text-[11px] text-slate-400">
              Tanda tangan memiliki latar transparan sehingga menyatu rapi di atas garis tanda tangan PDF.
            </p>
          </div>
        </div>

        {/* Right: Target PDF & Placement */}
        <div className="lg:col-span-5">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <h3 className="flex items-center gap-2 border-b border-slate-100 pb-3 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
              <FileSignature className="h-4 w-4 text-indigo-600" />
              Dokumen PDF & Posisi Stempel
            </h3>

            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
              <div className="truncate pr-2">
                <p className="truncate text-xs font-bold text-slate-800 dark:text-slate-200">
                  {pdfFile ? pdfFile.name : 'Belum ada PDF (Otomatis pakai PDF Sampel)'}
                </p>
                <p className="text-[11px] text-slate-500">{pageCount} Halaman</p>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="shrink-0 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white"
              >
                Pilih PDF
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) handleLoadPdf(e.target.files[0]);
              }}
            />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-500">
                  Halaman Tujuan (1 - {pageCount})
                </label>
                <input
                  type="number"
                  min={1}
                  max={pageCount}
                  value={targetPage}
                  onChange={(e) => setTargetPage(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-500">Nama Penandatangan</label>
                <input
                  type="text"
                  value={signerName}
                  onChange={(e) => setSignerName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between text-[11px] font-semibold">
                  <span>Posisi Horizontal (X)</span>
                  <span>{posX}%</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={90}
                  value={posX}
                  onChange={(e) => setPosX(Number(e.target.value))}
                  className="mt-1 h-1.5 w-full accent-indigo-600"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px] font-semibold">
                  <span>Posisi Vertikal (Y)</span>
                  <span>{posY}%</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={90}
                  value={posY}
                  onChange={(e) => setPosY(Number(e.target.value))}
                  className="mt-1 h-1.5 w-full accent-indigo-600"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={includeDate}
                onChange={(e) => setIncludeDate(e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
              <span>Sertakan Tanggal Pengesahan Otomatis</span>
            </label>

            <button
              type="button"
              onClick={applySignatureToPdf}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3.5 text-xs font-bold text-white shadow-lg shadow-indigo-500/20 hover:opacity-95"
            >
              <Download className="h-4 w-4" />
              <span>Bubuhkan Tanda Tangan & Unduh PDF</span>
            </button>

            {signedFile && (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Tanda tangan berhasil ditanamkan ke {signedFile.name}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {signedFile && (
        <ChainWorkflowBar
          currentToolId="pdf-sign"
          file={signedFile}
          kind="pdf"
          onContinueToTool={onContinueToTool}
        />
      )}
    </div>
  );
};

