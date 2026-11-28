import React, { useEffect, useMemo, useState } from 'react';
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
  Check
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

// Image & AI Studio Tools
import { ImageUpscalerTool } from './tools/image/ImageUpscalerTool';
import { BgRemoverTool } from './tools/image/BgRemoverTool';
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
  'upscaler',
  'bg-remover',
  'pdf-merge-split',
  'pdf-compress'
];

export function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('auratools-theme') === 'dark';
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
  const [copiedShareUrl, setCopiedShareUrl] = useState<boolean>(false);

  const [pinnedIds, setPinnedIds] = useState<ToolId[]>(() => {
    try {
      const saved = localStorage.getItem('auratools-pinned');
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
      localStorage.setItem('auratools-theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('auratools-theme', 'light');
    }
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem('auratools-pinned', JSON.stringify(pinnedIds));
  }, [pinnedIds]);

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

  // Sync URL query parameter (?tool=...) and document title for SEO / sharing on Vercel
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
      document.title = 'Aura By Juxxx — All-in-One AI Image Upscaler, PDF Powerhouse & Productivity Suite';
      if (url.searchParams.has('tool')) {
        url.searchParams.delete('tool');
        window.history.pushState({}, '', url.toString());
      }
    }
    setCopiedShareUrl(false);
  }, [activeToolId]);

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
      // 1. Image & AI Studio
      case 'upscaler':
        return <ImageUpscalerTool {...commonProps} />;
      case 'bg-remover':
        return <BgRemoverTool {...commonProps} />;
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

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 transition-colors duration-200 dark:bg-[#090D16] dark:text-slate-100">
      {/* Subtle Ambient Top Mesh Glow */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-0 h-80 bg-gradient-to-b from-indigo-500/8 via-violet-500/4 to-transparent dark:from-indigo-500/12 dark:via-fuchsia-500/5" />

      {/* Top Glass Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur-xl dark:border-slate-800/80 dark:bg-[#090D16]/80">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => {
              setActiveToolId(null);
              setSharedFile(null);
            }}
            className="group flex items-center gap-3 text-left"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-md shadow-indigo-500/20 transition-transform group-hover:scale-105">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                  Aura <span className="bg-gradient-to-r from-indigo-600 to-fuchsia-600 bg-clip-text text-transparent dark:from-indigo-400 dark:to-fuchsia-400">By Juxxx</span>
                </span>
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-600 dark:bg-indigo-950/80 dark:text-indigo-300">
                  21-in-1 Studio
                </span>
              </div>
              <p className="hidden text-[11px] font-medium text-slate-500 sm:block dark:text-slate-400">
                AI Image Upscaler • PDF Powerhouse • Media & Productivity
              </p>
            </div>
          </button>

          {/* Center Quick Search Button (Ctrl + K) */}
          <div className="flex flex-1 justify-center max-w-md">
            <button
              type="button"
              onClick={() => setIsCmdOpen(true)}
              className="flex w-full items-center justify-between rounded-2xl border border-slate-200/90 bg-slate-100/70 px-4 py-2 text-xs font-medium text-slate-500 transition hover:border-indigo-400 hover:bg-white dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-400 dark:hover:border-indigo-500"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                <span className="truncate">Cari 21+ fitur instan (Upscale, PDF, Pas Foto, QR)...</span>
              </span>
              <kbd className="ml-2 hidden shrink-0 items-center gap-0.5 rounded-lg border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-slate-500 sm:inline-flex dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <Command className="h-2.5 w-2.5" /> K
              </kbd>
            </button>
          </div>

          {/* Right Status & Theme Controls */}
          <div className="flex items-center gap-2.5">
            <div className="hidden items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/90 px-3 py-1.5 text-[11px] font-bold text-emerald-700 md:inline-flex dark:border-emerald-500/25 dark:bg-emerald-950/40 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>100% Privasi Lokal</span>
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
      <main className="relative z-10 mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {!activeTool ? (
          /* ==================== DASHBOARD HOME VIEW ==================== */
          <div className="space-y-10">
            {/* Hero Section */}
            <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white/90 p-7 shadow-xs backdrop-blur-md sm:p-10 dark:border-slate-800/90 dark:bg-slate-900/80">
              <div className="max-w-3xl space-y-4">
                <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50/80 px-3.5 py-1 text-xs font-bold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-950/60 dark:text-indigo-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Aura By Juxxx • All-in-One Super App • Tanpa Antrean Server</span>
                </div>
                <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
                  Satu Workspace Bersih untuk{' '}
                  <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent dark:from-indigo-400 dark:via-violet-400 dark:to-fuchsia-400">
                    AI Image, PDF, Media & Produktivitas
                  </span>
                </h1>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Perbesar foto buram hingga 4K, hapus background pas foto merah/biru, gabung & tanda tangani dokumen PDF, ekstrak audio video, hingga konversi data JSON ke Excel—semuanya diproses langsung di browser Anda.
                </p>

                {/* Quick Filter & Search Input */}
                <div className="pt-2 flex flex-col gap-3 sm:flex-row">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter cepat fitur di bawah ini... (misal: upscale, pas foto, merge pdf, tanda tangan)"
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50/80 py-3 pl-10 pr-4 text-xs font-semibold text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Category Pill Tabs */}
              <div className="mt-7 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-5 dark:border-slate-800/80">
                {(
                  [
                    { id: 'all', label: 'Semua Fitur (21)' },
                    { id: 'image', label: 'Image & AI Studio (6)' },
                    { id: 'pdf', label: 'PDF Powerhouse (6)' },
                    { id: 'media', label: 'Audio, Video & GIF (4)' },
                    { id: 'productivity', label: 'Productivity & Data (5)' }
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className={`rounded-2xl px-4 py-2 text-xs font-bold transition-all ${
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
                    <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      Fitur Disematkan (Akses Cepat)
                    </h2>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    Klik ikon pin pada kartu mana saja untuk menyematkan ke atas
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {pinnedTools.map((tool) => (
                    <div
                      key={tool.id}
                      onClick={() => handleOpenTool(tool.id)}
                      className="group relative flex cursor-pointer flex-col justify-between rounded-3xl border border-indigo-200/70 bg-gradient-to-b from-white to-indigo-50/30 p-5 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-md dark:border-indigo-500/25 dark:from-slate-900 dark:to-indigo-950/20"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div
                            className={`flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br ${tool.accent} text-white shadow-sm`}
                          >
                            <ToolIcon name={tool.iconName} className="h-5 w-5" />
                          </div>
                          <button
                            type="button"
                            onClick={(e) => togglePin(tool.id, e)}
                            className="rounded-xl p-1.5 text-indigo-600 hover:bg-indigo-100/70 dark:text-indigo-400 dark:hover:bg-slate-800"
                            title="Lepas sematan"
                          >
                            <Pin className="h-3.5 w-3.5 fill-current" />
                          </button>
                        </div>
                        <h3 className="mt-3.5 text-sm font-extrabold text-slate-900 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
                          {tool.shortTitle}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                          {tool.subtitle}
                        </p>
                      </div>
                      <div className="mt-4 flex items-center justify-between text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                        <span>Buka Studio</span>
                        <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </div>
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
                <span className="rounded-xl bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {filteredTools.length} Fitur Tersedia
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredTools.map((tool) => {
                  const isPinned = pinnedIds.includes(tool.id);
                  return (
                    <div
                      key={tool.id}
                      onClick={() => handleOpenTool(tool.id)}
                      className="group relative flex cursor-pointer flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-lg hover:shadow-indigo-500/5 dark:border-slate-800/90 dark:bg-slate-900/90 dark:hover:border-indigo-500/60"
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
                                  : 'text-slate-300 opacity-0 group-hover:opacity-100 hover:bg-slate-100 hover:text-slate-600 dark:text-slate-600 dark:hover:bg-slate-800'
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
                          Gunakan <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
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
          <div className="space-y-6 animate-in fade-in duration-150">
            {/* Top Workspace Bar & Sibling Switcher */}
            <div className="flex flex-col gap-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveToolId(null);
                      setSharedFile(null);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-indigo-400 hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Kembali ke Dashboard</span>
                  </button>

                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${activeTool.accent} text-white shadow-sm`}
                    >
                      <ToolIcon name={activeTool.iconName} className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h1 className="text-base font-extrabold text-slate-900 sm:text-lg dark:text-white">
                          {activeTool.title}
                        </h1>
                        <span className="hidden rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600 sm:inline-block dark:bg-slate-800 dark:text-slate-300">
                          {CATEGORY_INFO[activeTool.category].label}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {activeTool.subtitle}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Shared File Chain Workflow Indicator & Share Link Button */}
                <div className="flex flex-wrap items-center gap-2">
                  {sharedFile && (
                    <div className="inline-flex items-center gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/80 px-3.5 py-2 text-xs font-bold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-950/60 dark:text-indigo-300">
                      <Workflow className="h-4 w-4" />
                      <span>
                        File diteruskan otomatis dari{' '}
                        <strong className="underline">{sharedFile.sourceToolTitle}</strong> (
                        {sharedFile.file.name})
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
                        <span className="text-emerald-600 dark:text-emerald-400">Link Tersalin!</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="h-3.5 w-3.5" />
                        <span>Bagikan Link</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Quick Sibling Switcher Pills */}
              <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                <span className="mr-1 text-[11px] font-bold text-slate-400">
                  Satu Kategori:
                </span>
                {siblingTools.map((sib) => (
                  <button
                    key={sib.id}
                    type="button"
                    onClick={() => handleOpenTool(sib.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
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

      {/* Footer */}
      <footer className="mt-16 border-t border-slate-200/70 bg-white/60 py-6 text-center text-xs text-slate-500 dark:border-slate-800/80 dark:bg-slate-900/40 dark:text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 sm:flex-row sm:px-6 lg:px-8">
          <p className="font-semibold">
            <strong className="text-slate-800 dark:text-slate-200">Aura By Juxxx</strong> — All-in-One Web Multiguna (AI Image, PDF Powerhouse, Media & Productivity)
          </p>
          <p>
            Tekan <kbd className="rounded border px-1.5 py-0.5 font-mono text-[10px]">Ctrl + K</kbd> untuk membuka Command Palette kapan saja
          </p>
        </div>
      </footer>

      {/* Global Command Palette Modal */}
      <CommandPalette
        isOpen={isCmdOpen}
        onClose={() => setIsCmdOpen(false)}
        onSelectTool={(id) => handleOpenTool(id)}
      />
    </div>
  );
}

