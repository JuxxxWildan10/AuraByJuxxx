import React, { useEffect, useRef, useState } from 'react';
import { createWorker } from 'tesseract.js';
import {
  ScanText,
  Copy,
  Download,
  Check,
  Sparkles,
  FileText
} from 'lucide-react';
import { SharedFilePayload, ToolId } from '../../types';
import { createSampleImageFile, downloadBlob } from '../../utils/helpers';
import { ChainWorkflowBar } from '../../components/ChainWorkflowBar';

interface OcrToolProps {
  sharedFile: SharedFilePayload | null;
  onContinueToTool: (targetToolId: ToolId, payload: SharedFilePayload) => void;
  onLogActivity: (action: string, fileName: string) => void;
}

export const OcrTool: React.FC<OcrToolProps> = ({
  sharedFile,
  onContinueToTool,
  onLogActivity
}) => {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string>('');
  const [lang, setLang] = useState<'eng+ind' | 'ind' | 'eng'>('eng+ind');
  const [extractedText, setExtractedText] = useState<string>('');
  const [progress, setProgress] = useState<number>(0);
  const [statusText, setStatusText] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (sharedFile && sharedFile.kind === 'image') {
      handleLoadFile(sharedFile.file);
    }
  }, [sharedFile]);

  const handleLoadFile = (file: File) => {
    setSourceFile(file);
    setSourceUrl(URL.createObjectURL(file));
    setExtractedText('');
    setProgress(0);
  };

  const runOcr = async () => {
    if (!sourceUrl || !sourceFile) return;
    setIsProcessing(true);
    setProgress(10);
    setStatusText('Memuat mesin AI OCR Tesseract...');

    try {
      const worker = await createWorker(lang === 'eng+ind' ? ['eng', 'ind'] : [lang], 1, {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            setProgress(Math.round(m.progress * 100));
            setStatusText(`Membaca teks dokumen (${Math.round(m.progress * 100)}%)...`);
          }
        }
      });

      const ret = await worker.recognize(sourceUrl);
      setExtractedText(ret.data.text.trim() || '(Tidak ada teks yang terdeteksi pada gambar)');
      await worker.terminate();
      onLogActivity('OCR Ekstrak Teks Gambar', sourceFile.name);
    } catch (err) {
      setExtractedText(
        'Gagal memuat worker OCR dari jaringan. Pastikan koneksi internet aktif saat pertama kali mengunduh kamus bahasa Tesseract.'
      );
    } finally {
      setIsProcessing(false);
      setProgress(100);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(extractedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const textFile = extractedText
    ? new File([extractedText], 'ocr-extracted.txt', { type: 'text/plain' })
    : null;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Image Input */}
        <div className="lg:col-span-6">
          {!sourceUrl ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-[340px] cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-300 bg-white/80 p-8 text-center transition hover:border-cyan-500 hover:bg-cyan-50/20 dark:border-slate-700 dark:bg-slate-900/60"
            >
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-lg">
                <ScanText className="h-7 w-7" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Unggah Foto Dokumen, Struk, atau Screenshot
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Ekstrak tulisan dari gambar menjadi teks yang bisa di-copy atau diedit (Mendukung Bahasa Indonesia & Inggris).
              </p>
              <div className="mt-5 flex gap-3">
                <span className="rounded-xl bg-cyan-600 px-4 py-2.5 text-xs font-semibold text-white">
                  Pilih Gambar
                </span>
                <button
                  type="button"
                  onClick={async (e) => {
                    e.stopPropagation();
                    const sample = await createSampleImageFile('document');
                    handleLoadFile(sample);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Coba Struk Invoice Sampel
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {sourceFile?.name}
                </span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs font-semibold text-cyan-600 hover:underline"
                >
                  Ganti Gambar
                </button>
              </div>
              <div className="flex max-h-[300px] items-center justify-center overflow-hidden rounded-2xl bg-slate-100 p-2 dark:bg-slate-950">
                <img
                  src={sourceUrl}
                  alt="OCR target"
                  className="max-h-[280px] w-auto object-contain rounded-lg"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={lang}
                  onChange={(e) => setLang(e.target.value as any)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <option value="eng+ind">Indonesia + Inggris (Otomatis)</option>
                  <option value="ind">Bahasa Indonesia</option>
                  <option value="eng">Bahasa Inggris</option>
                </select>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={runOcr}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:opacity-95 disabled:opacity-50"
                >
                  <Sparkles className={`h-4 w-4 ${isProcessing ? 'animate-spin' : ''}`} />
                  <span>{isProcessing ? statusText : 'Mulai Ekstrak Teks (OCR)'}</span>
                </button>
              </div>

              {isProcessing && (
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full bg-cyan-600 transition-all duration-200"
                    style={{ width: `${progress}%` }}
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

        {/* Right: Extracted Text Area */}
        <div className="lg:col-span-6">
          <div className="flex h-full min-h-[340px] flex-col rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-cyan-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Hasil Ekstraksi Teks
                </h3>
              </div>
              {extractedText && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'Tersalin' : 'Salin'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadBlob(
                        new Blob([extractedText], { type: 'text/plain' }),
                        'hasil-ocr.txt'
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-xl bg-cyan-600 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    <Download className="h-3.5 w-3.5" /> .TXT
                  </button>
                </div>
              )}
            </div>

            <textarea
              value={extractedText}
              onChange={(e) => setExtractedText(e.target.value)}
              placeholder="Hasil pembacaan teks OCR akan muncul di sini dan dapat Anda sunting langsung..."
              className="w-full flex-1 resize-none rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 font-mono text-xs leading-relaxed text-slate-800 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-200"
            />
          </div>
        </div>
      </div>

      {textFile && (
        <ChainWorkflowBar
          currentToolId="ocr"
          file={textFile}
          kind="text"
          textData={extractedText}
          onContinueToTool={onContinueToTool}
        />
      )}
    </div>
  );
};

