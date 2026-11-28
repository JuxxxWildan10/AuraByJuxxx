import React, { useEffect, useState } from 'react';
import { KeyRound, Copy, Check, RefreshCw, Hash } from 'lucide-react';

export const SecurityTools: React.FC = () => {
  const [length, setLength] = useState<number>(18);
  const [useUpper, setUseUpper] = useState<boolean>(true);
  const [useNumbers, setUseNumbers] = useState<boolean>(true);
  const [useSymbols, setUseSymbols] = useState<boolean>(true);
  const [password, setPassword] = useState<string>('');
  const [uuids, setUuids] = useState<string[]>([]);
  const [inputText, setInputText] = useState<string>('AuraTools2026');
  const [sha256Hex, setSha256Hex] = useState<string>('');
  const [base64Out, setBase64Out] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string>('');

  const generatePassword = () => {
    let chars = 'abcdefghijklmnopqrstuvwxyz';
    if (useUpper) chars += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    if (useNumbers) chars += '0123456789';
    if (useSymbols) chars += '!@#$%^&*()_+-=[]{}|;:,.<>?';

    const array = new Uint32Array(length);
    crypto.getRandomValues(array);
    let out = '';
    for (let i = 0; i < length; i++) {
      out += chars[array[i] % chars.length];
    }
    setPassword(out);
  };

  const generateUuids = () => {
    const list: string[] = [];
    for (let i = 0; i < 5; i++) {
      list.push(crypto.randomUUID());
    }
    setUuids(list);
  };

  useEffect(() => {
    generatePassword();
    generateUuids();
  }, [length, useUpper, useNumbers, useSymbols]);

  useEffect(() => {
    computeHashes();
  }, [inputText]);

  const computeHashes = async () => {
    try {
      setBase64Out(btoa(unescape(encodeURIComponent(inputText))));
    } catch {
      setBase64Out('');
    }
    const enc = new TextEncoder().encode(inputText);
    const hashBuf = await crypto.subtle.digest('SHA-256', enc);
    const hex = Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    setSha256Hex(hex);
  };

  const copyText = (val: string, key: string) => {
    navigator.clipboard.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1800);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Password Generator */}
      <div className="lg:col-span-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Cryptographic Password Generator
            </h3>
          </div>
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            Sangat Kuat
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/50 p-3.5 dark:border-indigo-500/30 dark:bg-indigo-950/30">
          <code className="truncate font-mono text-sm font-bold text-slate-900 dark:text-white">
            {password}
          </code>
          <div className="flex shrink-0 gap-1.5">
            <button
              type="button"
              onClick={generatePassword}
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => copyText(password, 'pwd')}
              className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white"
            >
              {copiedKey === 'pwd' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedKey === 'pwd' ? 'Disalin' : 'Salin'}</span>
            </button>
          </div>
        </div>

        <div>
          <div className="flex justify-between text-xs font-semibold">
            <span>Panjang Karakter Password</span>
            <span className="font-mono text-indigo-600">{length} Karakter</span>
          </div>
          <input
            type="range"
            min={8}
            max={48}
            value={length}
            onChange={(e) => setLength(Number(e.target.value))}
            className="mt-2 h-1.5 w-full accent-indigo-600"
          />
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[
            { label: 'Huruf Besar (A-Z)', val: useUpper, set: setUseUpper },
            { label: 'Angka (0-9)', val: useNumbers, set: setUseNumbers },
            { label: 'Simbol (!@#$)', val: useSymbols, set: setUseSymbols }
          ].map((opt) => (
            <label
              key={opt.label}
              className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 p-2.5 text-xs font-semibold dark:border-slate-700"
            >
              <input
                type="checkbox"
                checked={opt.val}
                onChange={(e) => opt.set(e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>

        {/* Bulk UUID v4 */}
        <div className="border-t border-slate-100 pt-4 dark:border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
              UUID v4 Generator (5 ID Unik)
            </span>
            <button
              type="button"
              onClick={generateUuids}
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              Acak Ulang
            </button>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300 space-y-1">
            {uuids.map((id) => (
              <div key={id} className="flex items-center justify-between">
                <span>{id}</span>
                <button
                  type="button"
                  onClick={() => copyText(id, id)}
                  className="text-indigo-600 hover:underline"
                >
                  {copiedKey === id ? 'Tersalin' : 'Salin'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* SHA-256 & Base64 Encoder */}
      <div className="lg:col-span-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <Hash className="h-5 w-5 text-indigo-600" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            SHA-256 Hash & Base64 Encoder
          </h3>
        </div>

        <div>
          <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
            Teks Input
          </label>
          <textarea
            rows={3}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
          />
        </div>

        <div className="space-y-3">
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>SHA-256 Digest (Web Crypto API)</span>
              <button
                type="button"
                onClick={() => copyText(sha256Hex, 'sha')}
                className="text-indigo-600 hover:underline"
              >
                {copiedKey === 'sha' ? 'Tersalin' : 'Salin Hash'}
              </button>
            </div>
            <p className="mt-1 break-all font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
              {sha256Hex}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>Base64 Encoded</span>
              <button
                type="button"
                onClick={() => copyText(base64Out, 'b64')}
                className="text-indigo-600 hover:underline"
              >
                {copiedKey === 'b64' ? 'Tersalin' : 'Salin Base64'}
              </button>
            </div>
            <p className="mt-1 break-all font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
              {base64Out}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

