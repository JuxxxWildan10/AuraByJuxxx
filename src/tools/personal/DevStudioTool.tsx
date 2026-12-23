import React, { useMemo, useState } from 'react';
import {
  Shield,
  Regex as RegexIcon,
  Palette,
  FileCode2,
  Copy,
  Check,
  Printer
} from 'lucide-react';

type DevTab = 'jwt' | 'regex' | 'color' | 'markdown';

function decodeBase64Url(segment: string): string {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
    }
    h /= 6;
  }
  return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
}

function luminance(r: number, g: number, b: number): number {
  const a = [r, g, b].map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
}

function contrastRatio(c1: [number, number, number], c2: [number, number, number]): number {
  const l1 = luminance(...c1);
  const l2 = luminance(...c2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderSafeMarkdown(md: string): string {
  const codeBlocks: string[] = [];
  let out = md.replace(/```([\s\S]*?)```/g, (_, code: string) => {
    const idx = codeBlocks.length;
    codeBlocks.push(`<pre class="md-pre"><code>${escapeHtml(code.trim())}</code></pre>`);
    return `@@CODEBLOCK_${idx}@@`;
  });

  out = escapeHtml(out);
  out = out
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    .replace(/^&gt; (.+)$/gm, '<blockquote>$1</blockquote>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code class="md-inline">$1</code>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>')
    .replace(/^- (.+)$/gm, '<li>$1</li>');

  out = out.replace(/(<li>.*<\/li>\n?)+/g, (m) => `<ul>${m}</ul>`);
  out = out.replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br/>');
  out = `<p>${out}</p>`;
  out = out.replace(/@@CODEBLOCK_(\d+)@@/g, (_, idx) => codeBlocks[Number(idx)] || '');
  return out;
}

const REGEX_PRESETS = [
  { label: 'Email', pattern: '[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}' },
  { label: 'No HP ID', pattern: '(?:\\+62|62|0)8[1-9][0-9]{7,11}' },
  { label: 'NIK 16 Digit', pattern: '\\b\\d{16}\\b' },
  { label: 'URL', pattern: 'https?:\\/\\/[^\\s]+' },
  { label: 'Hex Color', pattern: '#(?:[0-9a-fA-F]{3}){1,2}\\b' }
];

const SAMPLE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6Imp1eHh4Iiwicm9sZSI6ImRldmVsb3BlciIsImlhdCI6MTczNTYwMDAwMCwiZXhwIjoxOTAwMDAwMDAwfQ.signature_demo_only';

export const DevStudioTool: React.FC = () => {
  const [tab, setTab] = useState<DevTab>('jwt');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // JWT
  const [jwtInput, setJwtInput] = useState(SAMPLE_JWT);

  // Regex
  const [pattern, setPattern] = useState(REGEX_PRESETS[1].pattern);
  const [flags, setFlags] = useState('g');
  const [testText, setTestText] = useState(
    'Hubungi 081234567890 atau +6285712345678. Email: juxx@example.com, NIK: 3201234567890001'
  );

  // Color
  const [hexColor, setHexColor] = useState('#4F46E5');

  // Markdown
  const [mdText, setMdText] = useState(
    '# Catatan Rapat Aura v2.0\n\nIni adalah **Markdown Preview** offline dengan *export print PDF*.\n\n- Target 1: Install PWA di HP\n- Target 2: Backup JSON rutin\n\n> Semua data tersimpan 100% lokal.\n\n```ts\nconsole.log("Halo dari Aura Dev Studio!");\n```'
  );

  const copy = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
  };

  const decodedJwt = useMemo(() => {
    const parts = jwtInput.trim().split('.');
    if (parts.length < 2) {
      return { error: 'Format JWT harus terdiri dari minimal 2 bagian dipisahkan titik (header.payload.signature).' };
    }
    try {
      const header = JSON.parse(decodeBase64Url(parts[0]));
      const payload = JSON.parse(decodeBase64Url(parts[1]));
      const exp = typeof payload.exp === 'number' ? payload.exp * 1000 : null;
      const iat = typeof payload.iat === 'number' ? payload.iat * 1000 : null;
      return { header, payload, exp, iat, isExpired: exp ? Date.now() > exp : false };
    } catch {
      return { error: 'Gagal decode JWT. Pastikan format Base64URL valid.' };
    }
  }, [jwtInput]);

  const regexResult = useMemo(() => {
    if (!pattern) return { error: '', matches: [] as RegExpExecArray[] };
    try {
      const safeFlags = flags.includes('g') ? flags : `${flags}g`;
      const re = new RegExp(pattern, safeFlags);
      const matches: RegExpExecArray[] = [];
      let m: RegExpExecArray | null;
      let guard = 0;
      while ((m = re.exec(testText)) !== null && guard < 100) {
        matches.push(m);
        if (m[0].length === 0) re.lastIndex++;
        guard++;
      }
      return { error: '', matches };
    } catch (e) {
      return { error: (e as Error).message, matches: [] };
    }
  }, [pattern, flags, testText]);

  const colorInfo = useMemo(() => {
    const rgb = hexToRgb(hexColor);
    const hsl = rgbToHsl(...rgb);
    const onWhite = contrastRatio(rgb, [255, 255, 255]).toFixed(2);
    const onDark = contrastRatio(rgb, [15, 23, 42]).toFixed(2);

    const mix = (target: [number, number, number], factor: number) =>
      rgbToHex(
        rgb[0] + (target[0] - rgb[0]) * factor,
        rgb[1] + (target[1] - rgb[1]) * factor,
        rgb[2] + (target[2] - rgb[2]) * factor
      );

    const shades = [
      { step: 50, hex: mix([255, 255, 255], 0.92) },
      { step: 100, hex: mix([255, 255, 255], 0.82) },
      { step: 200, hex: mix([255, 255, 255], 0.65) },
      { step: 300, hex: mix([255, 255, 255], 0.45) },
      { step: 400, hex: mix([255, 255, 255], 0.22) },
      { step: 500, hex: hexColor.toUpperCase() },
      { step: 600, hex: mix([0, 0, 0], 0.16) },
      { step: 700, hex: mix([0, 0, 0], 0.32) },
      { step: 800, hex: mix([0, 0, 0], 0.48) },
      { step: 900, hex: mix([0, 0, 0], 0.64) },
      { step: 950, hex: mix([0, 0, 0], 0.78) }
    ];

    return { rgb, hsl, onWhite, onDark, shades };
  }, [hexColor]);

  const mdHtml = useMemo(() => renderSafeMarkdown(mdText), [mdText]);

  const handlePrintMarkdown = () => {
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(`<!doctype html><html><head><title>Export Markdown PDF</title><style>
      body{font-family:system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;line-height:1.65;color:#0f172a}
      pre{background:#0f172a;color:#e2e8f0;padding:14px;border-radius:10px;overflow-x:auto}
      code.md-inline{background:#f1f5f9;padding:2px 6px;border-radius:5px;font-size:.9em}
      blockquote{border-left:4px solid #6366f1;margin:12px 0;padding:4px 14px;color:#475569;background:#f8fafc}
      h1,h2,h3{line-height:1.25;margin-top:1.4em}
    </style></head><body>${mdHtml}</body></html>`);
    win.document.close();
    win.print();
  };

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'jwt', label: 'JWT Decoder', icon: <Shield className="h-4 w-4" /> },
            { id: 'regex', label: 'Regex Tester', icon: <RegexIcon className="h-4 w-4" /> },
            { id: 'color', label: 'Color & Tailwind', icon: <Palette className="h-4 w-4" /> },
            { id: 'markdown', label: 'Markdown → PDF', icon: <FileCode2 className="h-4 w-4" /> }
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex shrink-0 items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition ${
              tab === t.id
                ? 'bg-slate-900 text-white shadow-sm dark:bg-indigo-600'
                : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {tab === 'jwt' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="min-w-0 rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <label className="mb-2 block text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Tempel JWT Token (Aman — 100% Lokal)
            </label>
            <textarea
              value={jwtInput}
              onChange={(e) => setJwtInput(e.target.value)}
              rows={9}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs break-all focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            />
          </div>
          <div className="min-w-0 space-y-4">
            {'error' in decodedJwt ? (
              <div className="rounded-3xl border border-rose-200 bg-rose-50 p-5 text-xs font-bold text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-300">
                {decodedJwt.error}
              </div>
            ) : (
              <>
                <div className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-extrabold text-slate-500">HEADER</span>
                    <button
                      type="button"
                      onClick={() => copy('jwt-h', JSON.stringify(decodedJwt.header, null, 2))}
                      className="text-xs font-bold text-indigo-600"
                    >
                      {copiedKey === 'jwt-h' ? 'Tersalin!' : 'Salin'}
                    </button>
                  </div>
                  <pre className="overflow-auto rounded-xl bg-slate-900 p-3 font-mono text-xs text-sky-300">
                    {JSON.stringify(decodedJwt.header, null, 2)}
                  </pre>
                </div>
                <div className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-500">PAYLOAD</span>
                    {decodedJwt.exp && (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                          decodedJwt.isExpired
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                        }`}
                      >
                        {decodedJwt.isExpired ? 'Expired' : 'Belum Expired'}
                      </span>
                    )}
                  </div>
                  <pre className="overflow-auto rounded-xl bg-slate-900 p-3 font-mono text-xs text-emerald-300">
                    {JSON.stringify(decodedJwt.payload, null, 2)}
                  </pre>
                  {(decodedJwt.iat || decodedJwt.exp) && (
                    <div className="mt-2.5 space-y-1 text-[11px] text-slate-500">
                      {decodedJwt.iat && (
                        <p>Issued (iat): {new Date(decodedJwt.iat).toLocaleString('id-ID')}</p>
                      )}
                      {decodedJwt.exp && (
                        <p>Expires (exp): {new Date(decodedJwt.exp).toLocaleString('id-ID')}</p>
                      )}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {tab === 'regex' && (
        <div className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap gap-1.5">
            {REGEX_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setPattern(p.pattern)}
                className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-700 hover:bg-indigo-100 hover:text-indigo-700 dark:bg-slate-800 dark:text-slate-300"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              placeholder="Regex pattern"
              className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            <input
              type="text"
              value={flags}
              onChange={(e) => setFlags(e.target.value)}
              className="w-16 shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-center font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              title="Flags (g, i, m)"
            />
          </div>

          {regexResult.error && (
            <p className="text-xs font-bold text-rose-600">{regexResult.error}</p>
          )}

          <textarea
            value={testText}
            onChange={(e) => setTestText(e.target.value)}
            rows={4}
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />

          <div>
            <p className="mb-2 text-xs font-extrabold text-slate-500">
              Ditemukan {regexResult.matches.length} Kecocokan
            </p>
            <div className="flex flex-wrap gap-2">
              {regexResult.matches.map((m, idx) => (
                <span
                  key={`${m.index}-${idx}`}
                  className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1 font-mono text-xs font-bold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-950/50 dark:text-indigo-300"
                >
                  {m[0]}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'color' && (
        <div className="space-y-5 rounded-3xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-4">
            <input
              type="color"
              value={hexColor}
              onChange={(e) => setHexColor(e.target.value)}
              className="h-16 w-20 cursor-pointer rounded-2xl border-0 bg-transparent"
            />
            <div className="flex flex-wrap gap-2">
              {[
                { key: 'hex', label: 'HEX', val: hexColor.toUpperCase() },
                { key: 'rgb', label: 'RGB', val: `rgb(${colorInfo.rgb.join(', ')})` },
                { key: 'hsl', label: 'HSL', val: `hsl(${colorInfo.hsl[0]}, ${colorInfo.hsl[1]}%, ${colorInfo.hsl[2]}%)` }
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => copy(item.key, item.val)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <span className="text-slate-400">{item.label}:</span>
                  <span className="font-mono">{item.val}</span>
                  {copiedKey === item.key ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-slate-400" />
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:max-w-md">
            <div
              className="rounded-2xl p-4 text-center text-xs font-bold shadow-xs"
              style={{ backgroundColor: '#FFFFFF', color: hexColor }}
            >
              Di atas Putih: {colorInfo.onWhite}:1
              <div className="text-[10px] opacity-75">
                {Number(colorInfo.onWhite) >= 4.5 ? 'WCAG AA ✓' : 'Kontras rendah'}
              </div>
            </div>
            <div
              className="rounded-2xl p-4 text-center text-xs font-bold shadow-xs"
              style={{ backgroundColor: '#0F172A', color: hexColor }}
            >
              Di atas Gelap: {colorInfo.onDark}:1
              <div className="text-[10px] opacity-75">
                {Number(colorInfo.onDark) >= 4.5 ? 'WCAG AA ✓' : 'Kontras rendah'}
              </div>
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Tailwind Shade Ramp (Klik untuk salin)
            </p>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-11">
              {colorInfo.shades.map((s) => (
                <button
                  key={s.step}
                  type="button"
                  onClick={() => copy(`sh-${s.step}`, s.hex)}
                  className="group flex flex-col items-center gap-1"
                >
                  <div
                    className="h-14 w-full rounded-xl border border-black/5 shadow-2xs transition group-hover:scale-105"
                    style={{ backgroundColor: s.hex }}
                  />
                  <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                    {s.step}
                  </span>
                  <span className="font-mono text-[9px] text-slate-400">
                    {copiedKey === `sh-${s.step}` ? 'Copied!' : s.hex}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'markdown' && (
        <div className="space-y-3">
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => copy('md-html', mdHtml)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {copiedKey === 'md-html' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              Salin HTML
            </button>
            <button
              type="button"
              onClick={handlePrintMarkdown}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
            >
              <Printer className="h-3.5 w-3.5" /> Cetak / Export PDF
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <textarea
              value={mdText}
              onChange={(e) => setMdText(e.target.value)}
              rows={14}
              className="min-w-0 w-full rounded-3xl border border-slate-200 bg-white p-5 font-mono text-xs leading-relaxed focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
            />
            <div
              className="prose prose-sm min-w-0 max-w-none overflow-x-auto rounded-3xl border border-slate-200 bg-white p-5 text-sm leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 [&_h1]:text-xl [&_h1]:font-extrabold [&_h2]:text-lg [&_h2]:font-bold [&_pre]:my-3 [&_pre]:overflow-auto [&_pre]:rounded-xl [&_pre]:bg-slate-950 [&_pre]:p-3 [&_pre]:text-xs [&_pre]:text-emerald-300 [&_ul]:list-disc [&_ul]:pl-5 [&_blockquote]:border-l-4 [&_blockquote]:border-indigo-500 [&_blockquote]:pl-3 [&_blockquote]:italic [&_a]:text-indigo-600 [&_a]:underline"
              dangerouslySetInnerHTML={{ __html: mdHtml }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

