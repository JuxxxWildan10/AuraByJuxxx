import React, { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  Copy,
  Check,
  GitCompare,
  Trash2
} from 'lucide-react';
import { SharedFilePayload, ToolId } from '../../types';
import { ChainWorkflowBar } from '../../components/ChainWorkflowBar';

interface TextStudioToolProps {
  sharedFile: SharedFilePayload | null;
  onContinueToTool: (targetToolId: ToolId, payload: SharedFilePayload) => void;
  onLogActivity: (action: string, fileName: string) => void;
}

export const TextStudioTool: React.FC<TextStudioToolProps> = ({
  sharedFile,
  onContinueToTool,
  onLogActivity
}) => {
  const [mode, setMode] = useState<'analyzer' | 'diff'>('analyzer');
  const [text, setText] = useState<string>(
    'Aura By Juxxx adalah platform web multiguna dengan desain clean dan aesthetic.\nSeluruh pemrosesan gambar AI, dokumen PDF, konversi data, dan utilitas produktivitas berjalan 100% secara lokal di browser Anda.'
  );
  const [compareA, setCompareA] = useState<string>(
    'Versi 1.0:\n- Fitur Image Upscaler 2x\n- Fitur Merge PDF\n- Fitur QR Code Generator'
  );
  const [compareB, setCompareB] = useState<string>(
    'Versi 2.0:\n- Fitur Image Upscaler 2x & 4x Ultra HD\n- Fitur Merge & Split PDF\n- Fitur QR Code Studio dengan Logo\n- Fitur Chain Workflow Antar Tool'
  );
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    if (sharedFile && sharedFile.kind === 'text' && sharedFile.textData) {
      setText(sharedFile.textData);
    }
  }, [sharedFile]);

  const stats = useMemo(() => {
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const chars = text.length;
    const charsNoSpace = text.replace(/\s/g, '').length;
    const lines = text ? text.split('\n').length : 0;
    const sentences = trimmed
      ? trimmed.split(/[.!?]+/).filter((s) => s.trim().length > 0).length
      : 0;
    const readMin = Math.max(1, Math.ceil(words / 200));
    return { words, chars, charsNoSpace, lines, sentences, readMin };
  }, [text]);

  const applyTransform = (type: string) => {
    let next = text;
    if (type === 'upper') next = text.toUpperCase();
    else if (type === 'lower') next = text.toLowerCase();
    else if (type === 'title') {
      next = text.replace(
        /\w\S*/g,
        (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
      );
    } else if (type === 'dedup') {
      next = Array.from(new Set(text.split('\n'))).join('\n');
    } else if (type === 'sort') {
      next = text.split('\n').sort().join('\n');
    } else if (type === 'slug') {
      next = text
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
    }
    setText(next);
    onLogActivity(`Transformasi Teks (${type})`, 'text-studio.txt');
  };

  // Line-by-line Diff calculation
  const diffLines = useMemo(() => {
    const linesA = compareA.split('\n');
    const linesB = compareB.split('\n');
    const maxLen = Math.max(linesA.length, linesB.length);
    const out: { type: 'same' | 'removed' | 'added'; text: string }[] = [];

    for (let i = 0; i < maxLen; i++) {
      const a = linesA[i];
      const b = linesB[i];
      if (a === b && a !== undefined) {
        out.push({ type: 'same', text: `  ${a}` });
      } else {
        if (a !== undefined) out.push({ type: 'removed', text: `- ${a}` });
        if (b !== undefined) out.push({ type: 'added', text: `+ ${b}` });
      }
    }
    return out;
  }, [compareA, compareB]);

  const textFile = new File([text], 'dokumen-teks.txt', { type: 'text/plain' });

  return (
    <div className="space-y-6">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setMode('analyzer')}
          className={`flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition ${
            mode === 'analyzer'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          <FileText className="h-4 w-4" />
          <span>Word Counter & Case Converter</span>
        </button>
        <button
          type="button"
          onClick={() => setMode('diff')}
          className={`flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition ${
            mode === 'diff'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          <GitCompare className="h-4 w-4" />
          <span>Text Diff Checker (Bandingkan 2 Teks)</span>
        </button>
      </div>

      {mode === 'analyzer' ? (
        <div className="space-y-5">
          {/* Metric Pills */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Jumlah Kata', val: stats.words },
              { label: 'Karakter', val: stats.chars },
              { label: 'Tanpa Spasi', val: stats.charsNoSpace },
              { label: 'Kalimat', val: stats.sentences },
              { label: 'Baris', val: stats.lines },
              { label: 'Waktu Baca', val: `~${stats.readMin} mnt` }
            ].map((m) => (
              <div
                key={m.label}
                className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
              >
                <p className="text-[11px] font-semibold text-slate-400">{m.label}</p>
                <p className="mt-1 text-xl font-extrabold text-indigo-600 dark:text-indigo-400">
                  {m.val}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'upper', label: 'UPPERCASE' },
                  { id: 'lower', label: 'lowercase' },
                  { id: 'title', label: 'Title Case' },
                  { id: 'slug', label: 'slug-url' },
                  { id: 'dedup', label: 'Hapus Baris Duplikat' },
                  { id: 'sort', label: 'Urutkan Baris A-Z' }
                ].map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => applyTransform(btn.id)}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-400 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {btn.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(text);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1800);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? 'Tersalin' : 'Salin Teks'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setText('')}
                  className="rounded-xl border border-slate-200 p-1.5 text-slate-500 hover:text-rose-600 dark:border-slate-700"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <textarea
              rows={9}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Ketik atau tempel teks Anda di sini..."
              className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-sm leading-relaxed text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-100"
            />
          </div>
        </div>
      ) : (
        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Teks A (Versi Lama)
              </label>
              <textarea
                rows={6}
                value={compareA}
                onChange={(e) => setCompareA(e.target.value)}
                className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Teks B (Versi Baru)
              </label>
              <textarea
                rows={6}
                value={compareB}
                onChange={(e) => setCompareB(e.target.value)}
                className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Hasil Perbandingan Baris (Diff Output):
            </p>
            <div className="space-y-1">
              {diffLines.map((line, idx) => (
                <div
                  key={idx}
                  className={`rounded px-2.5 py-1 ${
                    line.type === 'added'
                      ? 'bg-emerald-950/90 text-emerald-300'
                      : line.type === 'removed'
                      ? 'bg-rose-950/90 text-rose-300'
                      : 'text-slate-300'
                  }`}
                >
                  {line.text}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <ChainWorkflowBar
        currentToolId="text-studio"
        file={textFile}
        kind="text"
        textData={text}
        onContinueToTool={onContinueToTool}
      />
    </div>
  );
};

