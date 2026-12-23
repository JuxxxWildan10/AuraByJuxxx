import React, { useEffect, useMemo, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import {
  Search,
  ShieldCheck,
  Sun,
  Moon,
  Pin,
  ArrowLeft,
  Sparkles,
  Layers,
  Workflow,
  Clock,
  ChevronRight,
  Command,
  Share2,
  Check,
  Smartphone,
  Wallet,
  Timer,
  CalendarCheck2,
  NotebookPen,
  WifiOff,
  HardDrive,
  Footprints
} from 'lucide-react';
import {
  ActivityLogItem,
  SharedFilePayload,
  ToolCategory,
  ToolId
} from './types';
import { CATEGORY_INFO, TOOLS } from './data/tools';
import { ToolIcon } from './components/ToolIcon';
import { CommandPalette } from './components/CommandPalette';
import { MobileBottomNav } from './components/MobileBottomNav';
import {
  BackupAndInstallModal,
  BeforeInstallPromptEvent
} from './components/BackupAndInstallModal';
import {
  PERSONAL_DATA_EVENT,
  STORAGE_KEYS,
  formatRupiah,
  getPersonalSummary
} from './utils/personalStorage';
import { isNativeAndroid, syncNativeStatusBar } from './utils/nativeBridge';

// Personal & Daily OS Tools
import { RunTrackerTool } from './tools/personal/RunTrackerTool';
import { QuickVaultTool } from './tools/personal/QuickVaultTool';
import { ExpenseTrackerTool } from './tools/personal/ExpenseTrackerTool';
import { FocusCockpitTool } from './tools/personal/FocusCockpitTool';
import { LifeTrackerTool } from './tools/personal/LifeTrackerTool';
import { DevStudioTool } from './tools/personal/DevStudioTool';

// Image & AI Studio Tools
import { ImageUpscalerTool } from './tools/image/ImageUpscalerTool';
import { BgRemoverTool } from './tools/image/BgRemoverTool';
import { DocRedactorTool } from './tools/image/DocRedactorTool';
import { ImageCompressorTool } from './tools/image/ImageCompressorTool';
import { ImageConverterTool } from './tools/image/ImageConverterTool';
import { ImageEditorTool } from './tools/image/ImageEditorTool';
import { OcrTool } from './tools/image/OcrTool';

// PDF Powerhouse Tools
import { PdfMergeSplitTool } from './tools/pdf/PdfMergeSplitTool';
import { PdfCompressTool } from './tools/pdf/PdfCompressTool';
import { PdfConverterTool } from './tools/pdf/PdfConverterTool';
import { PdfOrganizeTool } from './tools/pdf/PdfOrganizeTool';
import { PdfSignTool } from './tools/pdf/PdfSignTool';
import { PdfSecurityTool } from './tools/pdf/PdfSecurityTool';

// Audio, Video & Media Tools
import { MediaConverterTool } from './tools/media/MediaConverterTool';
import { VideoTrimmerTool } from './tools/media/VideoTrimmerTool';
import { VideoToGifTool } from './tools/media/VideoToGifTool';
import { ScreenRecorderTool } from './tools/media/ScreenRecorderTool';

// Productivity & Data Tools
import { QrStudioTool } from './tools/productivity/QrStudioTool';
import { TextStudioTool } from './tools/productivity/TextStudioTool';
import { DataConverterTool } from './tools/productivity/DataConverterTool';
import { UnitConverterTool } from './tools/productivity/UnitConverterTool';
import { SecurityTools } from './tools/productivity/SecurityTools';

const DEFAULT_PINNED: ToolId[] = [
  'run-tracker',
  'quick-vault',
  'expense-tracker',
  'focus-cockpit',
  'bg-remover',
  'doc-redactor'
];

export function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem(STORAGE_KEYS.THEME) === 'dark';
  });
  const [activeCategory, setActiveCategory] = useState<ToolCategory>('all');
  const [activeToolId, setActiveToolId] = useState<ToolId | null>(() => {
    const param = new URLSearchParams(window.location.search).get('tool');
    if (param && TOOLS.some((t) => t.id === param)) {
      return param as ToolId;
    }
    return null;
  });
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isCmdOpen, setIsCmdOpen] = useState<boolean>(false);
  const [isAppModalOpen, setIsAppModalOpen] = useState<boolean>(false);
  const [copiedShareUrl, setCopiedShareUrl] = useState<boolean>(false);
  const [exitToast, setExitToast] = useState<boolean>(false);

  const isCmdOpenRef = useRef(isCmdOpen);
  const isAppModalOpenRef = useRef(isAppModalOpen);
  const activeToolIdRef = useRef(activeToolId);
  const lastBackPressRef = useRef<number>(0);

  isCmdOpenRef.current = isCmdOpen;
  isAppModalOpenRef.current = isAppModalOpen;
  activeToolIdRef.current = activeToolId;

  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true
    );
  });

  const [summary, setSummary] = useState(() => getPersonalSummary());

  const [pinnedIds, setPinnedIds] = useState<ToolId[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.PINNED);
      return saved ? JSON.parse(saved) : DEFAULT_PINNED;
    } catch {
      return DEFAULT_PINNED;
    }
  });

  const [sharedFile, setSharedFile] = useState<SharedFilePayload | null>(null);
  const [activityLogs, setActivityLogs] = useState<ActivityLogItem[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem(STORAGE_KEYS.THEME, 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem(STORAGE_KEYS.THEME, 'light');
    }
    void syncNativeStatusBar(darkMode);
  }, [darkMode]);

  // Native Android hardware Back button handling
  useEffect(() => {
    if (!isNativeAndroid()) return;
    let removeListener: (() => void) | undefined;

    CapApp.addListener('backButton', () => {
      if (isCmdOpenRef.current) {
        setIsCmdOpen(false);
        return;
      }
      if (isAppModalOpenRef.current) {
        setIsAppModalOpen(false);
        return;
      }
      if (activeToolIdRef.current) {
        setActiveToolId(null);
        setSharedFile(null);
        return;
      }
      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        void CapApp.exitApp();
      } else {
        lastBackPressRef.current = now;
        setExitToast(true);
        setTimeout(() => setExitToast(false), 2000);
      }
    }).then((handle) => {
      removeListener = () => {
        void handle.remove();
      };
    });

    return () => {
      removeListener?.();
    };
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.PINNED, JSON.stringify(pinnedIds));
  }, [pinnedIds]);

  // Listen to PWA install prompt, online/offline status, and live personal data changes
  useEffect(() => {
    const refreshSummary = () => setSummary(getPersonalSummary());
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setInstallPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener(PERSONAL_DATA_EVENT, refreshSummary);
    window.addEventListener('storage', refreshSummary);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener(PERSONAL_DATA_EVENT, refreshSummary);
      window.removeEventListener('storage', refreshSummary);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  // Global Keyboard Shortcut Ctrl+K / Cmd+K & Browser Back/Forward Navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCmdOpen((prev) => !prev);
      }
    };
    const handlePopState = () => {
      const param = new URLSearchParams(window.location.search).get('tool');
      if (param && TOOLS.some((t) => t.id === param)) {
        setActiveToolId(param as ToolId);
      } else {
        setActiveToolId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  // Sync URL query parameter (?tool=...) and document title
  useEffect(() => {
    const url = new URL(window.location.href);
    if (activeToolId) {
      const tool = TOOLS.find((t) => t.id === activeToolId);
      document.title = `${tool?.title || 'Fitur'} — Aura By Juxxx`;
      if (url.searchParams.get('tool') !== activeToolId) {
        url.searchParams.set('tool', activeToolId);
        window.history.pushState({}, '', url.toString());
      }
    } else {
      document.title = 'Aura By Juxxx — 28-in-1 Personal Super App & Studio';
      if (url.searchParams.has('tool')) {
        url.searchParams.delete('tool');
        window.history.pushState({}, '', url.toString());
      }
    }
    setCopiedShareUrl(false);
  }, [activeToolId]);

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
      setIsStandalone(true);
    }
  };

  const handleCopyShareLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedShareUrl(true);
    setTimeout(() => setCopiedShareUrl(false), 2000);
  };

  const togglePin = (id: ToolId, e: React.MouseEvent) => {
    e.stopPropagation();
    setPinnedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleOpenTool = (id: ToolId, keepSharedFile = false) => {
    if (!keepSharedFile) {
      setSharedFile(null);
    }
    setActiveToolId(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleContinueToTool = (targetToolId: ToolId, payload: SharedFilePayload) => {
    setSharedFile(payload);
    setActiveToolId(targetToolId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogActivity = (action: string, fileName: string) => {
    if (!activeToolId) return;
    const tool = TOOLS.find((t) => t.id === activeToolId);
    const timeStr = new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit'
    });
    setActivityLogs((prev) => [
      {
        id: `${Date.now()}-${Math.random()}`,
        toolId: activeToolId,
        toolTitle: tool?.shortTitle || activeToolId,
        action,
        fileName,
        timestamp: timeStr
      },
      ...prev.slice(0, 7)
    ]);
  };

  const activeTool = useMemo(
    () => TOOLS.find((t) => t.id === activeToolId) || null,
    [activeToolId]
  );

  const filteredTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return TOOLS.filter((tool) => {
      const matchCat =
        activeCategory === 'all' || tool.category === activeCategory;
      if (!matchCat) return false;
      if (!q) return true;
      return (
        tool.title.toLowerCase().includes(q) ||
        tool.shortTitle.toLowerCase().includes(q) ||
        tool.subtitle.toLowerCase().includes(q) ||
        tool.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [activeCategory, searchQuery]);

  const pinnedTools = useMemo(
    () => TOOLS.filter((t) => pinnedIds.includes(t.id)),
    [pinnedIds]
  );

  const siblingTools = useMemo(() => {
    if (!activeTool) return [];
    return TOOLS.filter((t) => t.category === activeTool.category);
  }, [activeTool]);

  const renderActiveToolComponent = () => {
    if (!activeToolId) return null;
    const commonProps = {
      sharedFile,
      onContinueToTool: handleContinueToTool,
      onLogActivity: handleLogActivity
    };

    switch (activeToolId) {
      // 0. Personal & Daily OS
      case 'run-tracker':
        return (
          <RunTrackerTool
            onContinueToTool={handleContinueToTool}
            onLogActivity={handleLogActivity}
          />
        );
      case 'quick-vault':
        return <QuickVaultTool />;
      case 'expense-tracker':
        return <ExpenseTrackerTool />;
      case 'focus-cockpit':
        return <FocusCockpitTool />;
      case 'life-tracker':
        return <LifeTrackerTool />;
      case 'dev-studio':
        return <DevStudioTool />;
      // 1. Image & AI Studio
      case 'upscaler':
        return <ImageUpscalerTool {...commonProps} />;
      case 'bg-remover':
        return <BgRemoverTool {...commonProps} />;
      case 'doc-redactor':
        return <DocRedactorTool {...commonProps} />;
      case 'image-compressor':
        return <ImageCompressorTool {...commonProps} />;
      case 'image-converter':
        return <ImageConverterTool {...commonProps} />;
      case 'image-editor':
        return <ImageEditorTool {...commonProps} />;
      case 'ocr':
        return <OcrTool {...commonProps} />;
      // 2. PDF Powerhouse
      case 'pdf-merge-split':
        return <PdfMergeSplitTool {...commonProps} />;
      case 'pdf-compress':
        return <PdfCompressTool {...commonProps} />;
      case 'pdf-converter':
        return <PdfConverterTool {...commonProps} />;
      case 'pdf-organize':
        return <PdfOrganizeTool {...commonProps} />;
      case 'pdf-sign':
        return <PdfSignTool {...commonProps} />;
      case 'pdf-security':
        return <PdfSecurityTool {...commonProps} />;
      // 3. Audio, Video & Media
      case 'media-converter':
        return <MediaConverterTool {...commonProps} />;
      case 'video-trimmer':
        return <VideoTrimmerTool {...commonProps} />;
      case 'video-to-gif':
        return <VideoToGifTool {...commonProps} />;
      case 'screen-recorder':
        return (
          <ScreenRecorderTool
            onContinueToTool={handleContinueToTool}
            onLogActivity={handleLogActivity}
          />
        );
      // 4. Daily Productivity & Data
      case 'qr-studio':
        return <QrStudioTool {...commonProps} />;
      case 'text-studio':
        return <TextStudioTool {...commonProps} />;
      case 'data-converter':
        return <DataConverterTool {...commonProps} />;
      case 'unit-converter':
        return <UnitConverterTool />;
      case 'security-tools':
        return <SecurityTools />;
      default:
        return null;
    }
  };

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { all: TOOLS.length };
    TOOLS.forEach((t) => {
      map[t.category] = (map[t.category] || 0) + 1;
    });
    return map;
  }, []);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 transition-colors duration-200 dark:bg-[#090D16] dark:text-slate-100">
      {/* Subtle Ambient Top Mesh Glow */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-0 h-80 bg-gradient-to-b from-indigo-500/8 via-violet-500/4 to-transparent dark:from-indigo-500/12 dark:via-fuchsia-500/5" />

      {/* Top Glass Header */}
      <header className="pt-safe sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-xl dark:border-slate-800/80 dark:bg-[#090D16]/85">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => {
              setActiveToolId(null);
              setSharedFile(null);
            }}
            className="group flex shrink-0 items-center gap-2.5 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-md shadow-indigo-500/20 transition-transform group-hover:scale-105 sm:h-10 sm:w-10">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-extrabold tracking-tight text-slate-900 sm:text-base dark:text-white">
                  Aura <span className="bg-gradient-to-r from-indigo-600 to-fuchsia-600 bg-clip-text text-transparent dark:from-indigo-400 dark:to-fuchsia-400">By Juxxx</span>
                </span>
                <span className="hidden rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-600 sm:inline-block dark:bg-indigo-950/80 dark:text-indigo-300">
                  28-in-1 App
                </span>
              </div>
              <p className="hidden text-[11px] font-medium text-slate-500 sm:block dark:text-slate-400">
                Personal Daily OS • AI Image • PDF & Dev Studio
              </p>
            </div>
          </button>

          {/* Center Quick Search Button (Ctrl + K) */}
          <div className="hidden flex-1 justify-center max-w-md md:flex">
            <button
              type="button"
              onClick={() => setIsCmdOpen(true)}
              className="flex w-full items-center justify-between rounded-2xl border border-slate-200/90 bg-slate-100/70 px-4 py-2 text-xs font-medium text-slate-500 transition hover:border-indigo-400 hover:bg-white dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-400 dark:hover:border-indigo-500"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                <span className="truncate">Cari 28+ fitur (Strava, Vault, Jajan, Fokus, KTP)...</span>
              </span>
              <kbd className="ml-2 hidden shrink-0 items-center gap-0.5 rounded-lg border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-slate-500 sm:inline-flex dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <Command className="h-2.5 w-2.5" /> K
              </kbd>
            </button>
          </div>

          {/* Right Status, Install/Backup & Theme Controls */}
          <div className="flex items-center gap-2">
            {!isOnline && (
              <div className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                <WifiOff className="h-3 w-3" />
                <span>Offline</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setIsAppModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200/90 bg-indigo-50/80 px-3 py-2 text-[11px] font-bold text-indigo-700 transition hover:border-indigo-400 dark:border-indigo-500/30 dark:bg-indigo-950/50 dark:text-indigo-300"
              title="Install ke HP & Backup Data"
            >
              {installPrompt ? <Smartphone className="h-3.5 w-3.5" /> : <HardDrive className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">
                {installPrompt ? 'Install App' : 'Backup & App'}
              </span>
            </button>

            <div className="hidden items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/90 px-3 py-1.5 text-[11px] font-bold text-emerald-700 lg:inline-flex dark:border-emerald-500/25 dark:bg-emerald-950/40 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>100% Lokal</span>
            </div>

            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-700 shadow-2xs transition hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              title="Ubah Tema Terang / Gelap"
            >
              {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="relative z-10 mx-auto max-w-7xl px-4 py-6 pb-28 sm:px-6 sm:py-8 md:pb-12 lg:px-8">
        {!activeTool ? (
          /* ==================== DASHBOARD HOME VIEW ==================== */
          <div className="space-y-8">
            {/* Personal Daily Cockpit Strip */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Cockpit Harian Personal
                  </h2>
                </div>
                <span className="text-[11px] font-semibold text-slate-400">
                  {new Date().toLocaleDateString('id-ID', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'short'
                  })}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <button
                  type="button"
                  onClick={() => handleOpenTool('expense-tracker')}
                  className="flex min-w-0 flex-col items-start rounded-3xl border border-emerald-200/70 bg-white p-4 text-left shadow-2xs transition hover:-translate-y-0.5 hover:border-emerald-400 dark:border-emerald-500/25 dark:bg-slate-900"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                    <Wallet className="h-4 w-4" />
                  </div>
                  <span className="mt-3 w-full truncate text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    Jatah Aman Hari Ini
                  </span>
                  <span className="mt-0.5 w-full truncate text-sm font-extrabold text-slate-900 sm:text-lg dark:text-white">
                    {summary.safeDailyBudget !== null
                      ? formatRupiah(Math.max(0, summary.safeDailyBudget))
                      : 'Atur Budget'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenTool('focus-cockpit')}
                  className="flex min-w-0 flex-col items-start rounded-3xl border border-indigo-200/70 bg-white p-4 text-left shadow-2xs transition hover:-translate-y-0.5 hover:border-indigo-400 dark:border-indigo-500/25 dark:bg-slate-900"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                    <Timer className="h-4 w-4" />
                  </div>
                  <span className="mt-3 w-full truncate text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    Fokus & Target
                  </span>
                  <span className="mt-0.5 w-full truncate text-sm font-extrabold text-slate-900 sm:text-lg dark:text-white">
                    {summary.focusMinutesToday}m • {summary.tasksDone}/{summary.tasksTotal}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenTool('life-tracker')}
                  className="flex min-w-0 flex-col items-start rounded-3xl border border-amber-200/70 bg-white p-4 text-left shadow-2xs transition hover:-translate-y-0.5 hover:border-amber-400 dark:border-amber-500/25 dark:bg-slate-900"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
                    <CalendarCheck2 className="h-4 w-4" />
                  </div>
                  <span className="mt-3 w-full truncate text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    Habit Hari Ini
                  </span>
                  <span className="mt-0.5 w-full truncate text-sm font-extrabold text-slate-900 sm:text-lg dark:text-white">
                    {summary.habitsDoneToday}/{summary.habitsTotal}
                    {summary.overdueMaintCount > 0 && (
                      <span className="ml-1.5 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-600 dark:bg-rose-950 dark:text-rose-300">
                        {summary.overdueMaintCount} lewat
                      </span>
                    )}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenTool('quick-vault')}
                  className="flex min-w-0 flex-col items-start rounded-3xl border border-violet-200/70 bg-white p-4 text-left shadow-2xs transition hover:-translate-y-0.5 hover:border-violet-400 dark:border-violet-500/25 dark:bg-slate-900"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400">
                    <NotebookPen className="h-4 w-4" />
                  </div>
                  <span className="mt-3 w-full truncate text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    Quick Vault
                  </span>
                  <span className="mt-0.5 w-full truncate text-sm font-extrabold text-slate-900 sm:text-lg dark:text-white">
                    {summary.vaultCount} catatan
                  </span>
                </button>
              </div>
              {/* Aura Run Quick Banner */}
              <button
                type="button"
                onClick={() => handleOpenTool('run-tracker')}
                className="flex w-full items-center justify-between gap-3 rounded-3xl bg-gradient-to-r from-orange-500 via-rose-500 to-pink-600 p-4 text-left text-white shadow-md transition hover:opacity-95 sm:px-6"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm">
                    <Footprints className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold">
                      Aura Run & Ride (GPS ala Strava)
                    </p>
                    <p className="truncate text-xs text-orange-100">
                      7 hari terakhir: <strong>{summary.weeklyRunKm.toFixed(2)} km</strong> • {summary.totalRuns} sesi tersimpan
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-xl bg-white px-3.5 py-2 text-xs font-extrabold text-rose-600 shadow-xs">
                  Mulai
                </span>
              </button>
            </section>

            {/* Hero & Category Filter Section */}
            <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white/90 p-6 shadow-xs backdrop-blur-md sm:p-8 dark:border-slate-800/90 dark:bg-slate-900/80">
              <div className="max-w-3xl space-y-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50/80 px-3 py-1 text-[11px] font-bold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-950/60 dark:text-indigo-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Aura By Juxxx v2.6 • 28-in-1 Android APK & Offline App</span>
                </div>
                <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                  Satu Aplikasi Personal untuk{' '}
                  <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent dark:from-indigo-400 dark:via-violet-400 dark:to-fuchsia-400">
                    Keseharian, AI Image, PDF & Dev Studio
                  </span>
                </h1>
                <p className="text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-300">
                  Simpan catatan cepat, catat jajan 1-baris, timer fokus + suara hujan offline, hapus background AI, sensor dokumen KTP otomatis, hingga kelola PDF — siap dipasang di HP & 100% lokal.
                </p>

                {/* Quick Filter Input */}
                <div className="pt-1">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter cepat... (catatan, jajan, fokus, ktp, pas foto, pdf, dev)"
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50/80 py-3 pl-10 pr-4 text-xs font-semibold text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Scrollable Category Pill Tabs on Mobile */}
              <div className="no-scrollbar mt-6 flex gap-2 overflow-x-auto border-t border-slate-100 pt-4 pb-1 dark:border-slate-800/80">
                {(
                  [
                    { id: 'all', label: `Semua (${categoryCounts.all})` },
                    { id: 'personal', label: `Personal & Daily OS (${categoryCounts.personal})` },
                    { id: 'image', label: `Image & AI (${categoryCounts.image})` },
                    { id: 'pdf', label: `PDF (${categoryCounts.pdf})` },
                    { id: 'media', label: `Media & GIF (${categoryCounts.media})` },
                    { id: 'productivity', label: `Productivity (${categoryCounts.productivity})` }
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className={`shrink-0 rounded-2xl px-4 py-2 text-xs font-bold transition-all ${
                      activeCategory === cat.id
                        ? 'bg-slate-900 text-white shadow-sm dark:bg-indigo-600'
                        : 'border border-slate-200/80 bg-slate-50/70 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </section>

            {/* Pinned / Favorite Tools Shelf */}
            {pinnedTools.length > 0 && activeCategory === 'all' && !searchQuery && (
              <section className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Pin className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                    <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 sm:text-sm dark:text-slate-300">
                      Fitur Disematkan (Akses Cepat)
                    </h2>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                  {pinnedTools.map((tool) => (
                    <div
                      key={tool.id}
                      onClick={() => handleOpenTool(tool.id)}
                      className="group relative flex cursor-pointer items-center justify-between gap-3 rounded-3xl border border-indigo-200/70 bg-gradient-to-r from-white to-indigo-50/40 p-4 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-md dark:border-indigo-500/25 dark:from-slate-900 dark:to-indigo-950/20"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${tool.accent} text-white shadow-sm`}
                        >
                          <ToolIcon name={tool.iconName} className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-extrabold text-slate-900 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
                            {tool.shortTitle}
                          </h3>
                          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {CATEGORY_INFO[tool.category].label}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => togglePin(tool.id, e)}
                        className="shrink-0 rounded-xl p-1.5 text-indigo-600 hover:bg-indigo-100/70 dark:text-indigo-400 dark:hover:bg-slate-800"
                        title="Lepas sematan"
                      >
                        <Pin className="h-3.5 w-3.5 fill-current" />
                      </button>
                    </div>
                  ))}
                </div>
            </section>
            )}

            {/* Main Tool Catalog Bento Grid */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                    {CATEGORY_INFO[activeCategory].label}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {CATEGORY_INFO[activeCategory].description}
                  </p>
                </div>
                <span className="shrink-0 rounded-xl bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {filteredTools.length} Fitur
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredTools.map((tool) => {
                  const isPinned = pinnedIds.includes(tool.id);
                  return (
                    <div
                      key={tool.id}
                      onClick={() => handleOpenTool(tool.id)}
                      className="group relative flex cursor-pointer flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-lg hover:shadow-indigo-500/5 sm:p-6 dark:border-slate-800/90 dark:bg-slate-900/90 dark:hover:border-indigo-500/60"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div
                            className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${tool.accent} text-white shadow-md transition-transform group-hover:scale-105`}
                          >
                            <ToolIcon name={tool.iconName} className="h-6 w-6" />
                          </div>

                          <div className="flex items-center gap-1.5">
                            {tool.badge && (
                              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                {tool.badge}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={(e) => togglePin(tool.id, e)}
                              className={`rounded-xl p-1.5 transition ${
                                isPinned
                                  ? 'text-indigo-600 dark:text-indigo-400'
                                  : 'text-slate-300 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 hover:bg-slate-100 hover:text-slate-600 dark:text-slate-600 dark:hover:bg-slate-800'
                              }`}
                              title={isPinned ? 'Lepas Pin' : 'Sematkan ke Atas'}
                            >
                              <Pin className={`h-3.5 w-3.5 ${isPinned ? 'fill-current' : ''}`} />
                            </button>
                          </div>
                        </div>

                        <h3 className="mt-4 text-base font-extrabold text-slate-900 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
                          {tool.title}
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                          {tool.subtitle}
                        </p>
                      </div>

                      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs font-bold text-slate-600 group-hover:text-indigo-600 dark:border-slate-800/80 dark:text-slate-400 dark:group-hover:text-indigo-400">
                        <span>{CATEGORY_INFO[tool.category].label}</span>
                        <span className="inline-flex items-center gap-1">
                          Buka <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Recent Session Activity Log (if any) */}
            {activityLogs.length > 0 && (
              <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  <Clock className="h-4 w-4 text-indigo-500" />
                  <span>Riwayat Pemrosesan Sesi Ini (Lokal)</span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {activityLogs.map((log) => (
                    <div
                      key={log.id}
                      onClick={() => handleOpenTool(log.toolId)}
                      className="flex cursor-pointer items-center justify-between rounded-2xl border border-slate-100 bg-slate-50/80 px-3.5 py-2.5 text-xs hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-950/40"
                    >
                      <div className="truncate pr-2">
                        <p className="font-bold text-slate-800 dark:text-slate-200">
                          {log.action}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">{log.fileName}</p>
                      </div>
                      <span className="shrink-0 font-mono text-[10px] text-slate-400">
                        {log.timestamp}
                      </span>
                    </div>
                  ))}
                </div>
            </section>
            )}
          </div>
        ) : (
          /* ==================== ACTIVE TOOL WORKSPACE VIEW ==================== */
          <div className="space-y-6">
            {/* Top Workspace Bar & Sibling Switcher */}
            <div className="flex flex-col gap-4 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-2xs sm:p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveToolId(null);
                      setSharedFile(null);
                    }}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-indigo-400 hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Kembali</span>
                  </button>

                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${activeTool.accent} text-white shadow-sm sm:h-11 sm:w-11`}
                    >
                      <ToolIcon name={activeTool.iconName} className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h1 className="text-sm font-extrabold text-slate-900 sm:text-lg dark:text-white">
                          {activeTool.title}
                        </h1>
                        <span className="hidden rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600 sm:inline-block dark:bg-slate-800 dark:text-slate-300">
                          {CATEGORY_INFO[activeTool.category].label}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 sm:text-xs dark:text-slate-400">
                        {activeTool.subtitle}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Shared File Chain Workflow Indicator & Share Link Button */}
                <div className="flex flex-wrap items-center gap-2">
                  {sharedFile && (
                    <div className="inline-flex items-center gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/80 px-3 py-1.5 text-[11px] font-bold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-950/60 dark:text-indigo-300">
                      <Workflow className="h-3.5 w-3.5" />
                      <span>
                        Dari <strong>{sharedFile.sourceToolTitle}</strong> ({sharedFile.file.name})
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    title="Salin link langsung ke fitur ini"
                  >
                    {copiedShareUrl ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        <span className="text-emerald-600 dark:text-emerald-400">Tersalin!</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Bagikan Link</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Quick Sibling Switcher Pills */}
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-slate-100 pt-3 pb-0.5 dark:border-slate-800">
                <span className="mr-1 shrink-0 text-[11px] font-bold text-slate-400">
                  Satu Kategori:
                </span>
                {siblingTools.map((sib) => (
                  <button
                    key={sib.id}
                    type="button"
                    onClick={() => handleOpenTool(sib.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      sib.id === activeTool.id
                        ? 'bg-indigo-600 text-white shadow-2xs'
                        : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <ToolIcon name={sib.iconName} className="h-3.5 w-3.5" />
                    <span>{sib.shortTitle}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Active Tool Workspace Body */}
            <div>{renderActiveToolComponent()}</div>
          </div>
        )}
      </main>

      {/* Footer (hidden on small mobile where bottom nav sits) */}
      <footer className="hidden border-t border-slate-200/70 bg-white/60 py-6 text-center text-xs text-slate-500 md:block dark:border-slate-800/80 dark:bg-slate-900/40 dark:text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 sm:flex-row sm:px-6 lg:px-8">
          <p className="font-semibold">
            <strong className="text-slate-800 dark:text-slate-200">Aura By Juxxx v2.6</strong> — 28-in-1 Personal Super App (Android APK & Offline)
          </p>
          <p>
            Tekan <kbd className="rounded border px-1.5 py-0.5 font-mono text-[10px]">Ctrl + K</kbd> untuk membuka Command Palette kapan saja
          </p>
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <MobileBottomNav
        activeCategory={activeCategory}
        hasActiveTool={Boolean(activeTool)}
        onGoHome={() => {
          setActiveToolId(null);
          setSharedFile(null);
          setActiveCategory('all');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onGoPersonal={() => {
          setActiveToolId(null);
          setSharedFile(null);
          setActiveCategory('personal');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onGoStudio={() => {
          setActiveToolId(null);
          setSharedFile(null);
          setActiveCategory('image');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenSearch={() => setIsCmdOpen(true)}
        onOpenAppModal={() => setIsAppModalOpen(true)}
      />

      {/* Global Command Palette Modal */}
      <CommandPalette
        isOpen={isCmdOpen}
        onClose={() => setIsCmdOpen(false)}
        onSelectTool={(id) => handleOpenTool(id)}
      />

      {/* Android Exit Confirmation Toast */}
      {exitToast && (
        <div className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900/95 px-4 py-2 text-xs font-bold text-white shadow-lg backdrop-blur-sm">
          Tekan sekali lagi untuk keluar
        </div>
      )}

      {/* Backup & Install PWA Modal */}
      <BackupAndInstallModal
        isOpen={isAppModalOpen}
        onClose={() => setIsAppModalOpen(false)}
        isOnline={isOnline}
        isStandalone={isStandalone}
        installPrompt={installPrompt}
        onInstallClick={handleInstallClick}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
      />
    </div>
  );
}
