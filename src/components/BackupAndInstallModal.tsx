import React, { useRef, useState } from 'react';
import {
  X,
  Download,
  Upload,
  Smartphone,
  Wifi,
  WifiOff,
  CheckCircle2,
  AlertCircle,
  Sun,
  Moon,
  HardDrive,
  Footprints,
  ExternalLink
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import {
  exportAllPersonalData,
  getStorageUsageBytes,
  importAllPersonalData
} from '../utils/personalStorage';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface BackupAndInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
  isOnline: boolean;
  isStandalone: boolean;
  installPrompt: BeforeInstallPromptEvent | null;
  onInstallClick: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export const BackupAndInstallModal: React.FC<BackupAndInstallModalProps> = ({
  isOpen,
  onClose,
  isOnline,
  isStandalone,
  installPrompt,
  onInstallClick,
  darkMode,
  onToggleDarkMode
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  if (!isOpen) return null;

  const usageKb = (getStorageUsageBytes() / 1024).toFixed(1);

  const handleExport = () => {
    exportAllPersonalData();
    setFeedback({ ok: true, msg: 'File backup .json berhasil diunduh ke perangkatmu!' });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importAllPersonalData(text);
    setFeedback({ ok: res.ok, msg: res.message });
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-t-3xl border border-slate-200/80 bg-white shadow-2xl sm:rounded-3xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Aplikasi Personal & Backup Data
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Aura By Juxxx v2.6 • 28-in-1 Local-First App
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-5 overflow-y-auto p-6 pb-8 sm:pb-6">
          {/* Status Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/70 bg-slate-50/80 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="flex items-center gap-2 text-xs font-bold">
              {isOnline ? (
                <>
                  <Wifi className="h-4 w-4 text-emerald-500" />
                  <span className="text-emerald-700 dark:text-emerald-400">Online (Siap Cache Offline)</span>
                </>
              ) : (
                <>
                  <WifiOff className="h-4 w-4 text-amber-500" />
                  <span className="text-amber-700 dark:text-amber-400">Mode Offline Aktif</span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{darkMode ? 'Terang' : 'Gelap'}</span>
            </button>
          </div>

          {/* Install to Phone Section */}
          <div className="space-y-3 rounded-2xl border border-indigo-200/70 bg-indigo-50/50 p-4 dark:border-indigo-500/30 dark:bg-indigo-950/25">
            <div className="flex items-center gap-2 text-xs font-extrabold text-indigo-800 dark:text-indigo-300">
              <Smartphone className="h-4 w-4" />
              <span>Install ke HP (Seperti Aplikasi Native)</span>
            </div>

            {Capacitor.isNativePlatform() ? (
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                <span>Berjalan sebagai Aplikasi Android Native (APK)</span>
              </div>
            ) : isStandalone ? (
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                <span>Sudah terinstall & berjalan sebagai Aplikasi Standalone!</span>
              </div>
            ) : (
              <>
                {installPrompt ? (
                  <button
                    type="button"
                    onClick={onInstallClick}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-xs font-bold text-white shadow-sm hover:bg-indigo-700"
                  >
                    <Download className="h-4 w-4" />
                    <span>Install Aura (Web App)</span>
                  </button>
                ) : (
                  <div className="space-y-1.5 text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
                    <p>
                      <strong>Android (Chrome):</strong> Tap menu <strong>⋮</strong> →{' '}
                      <strong>Tambahkan ke layar utama</strong>.
                    </p>
                    <p>
                      <strong>iPhone (Safari):</strong> Tap <strong>Bagikan (Share)</strong> →{' '}
                      <strong>Tambah ke Layar Utama</strong>.
                    </p>
                  </div>
                )}

                <a
                  href="https://github.com/JuxxxWildan10/AuraByJuxxx/releases/tag/latest-apk"
                  target="_blank"
                  rel="noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-rose-600 py-3 text-xs font-extrabold text-white shadow-sm hover:opacity-95"
                >
                  <Footprints className="h-4 w-4" />
                  <span>Unduh APK Android (Native + GPS)</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </>
            )}
          </div>

          {/* Backup & Restore */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-extrabold text-slate-800 dark:text-slate-200">
                <HardDrive className="h-4 w-4 text-slate-500" />
                Backup & Restore Data Personal
              </span>
              <span className="font-mono text-[11px] text-slate-500">Terpakai: {usageKb} KB</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Data Vault, Uang Jajan, Fokus Timer, Habit & Pengingat tersimpan 100% di browser HP/laptop ini. Export JSON secara berkala agar aman saat pindah perangkat.
            </p>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleExport}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-3 text-xs font-bold text-white hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700"
              >
                <Download className="h-4 w-4" />
                <span>Export (.json)</span>
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white py-3 text-xs font-bold text-slate-800 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <Upload className="h-4 w-4" />
                <span>Restore (.json)</span>
              </button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleImportFile}
            />

            {feedback && (
              <div
                className={`flex items-start gap-2 rounded-xl p-3 text-xs font-semibold ${
                  feedback.ok
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                }`}
              >
                {feedback.ok ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{feedback.msg}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

