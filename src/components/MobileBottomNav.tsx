import React from 'react';
import { Home, Sparkles, Search, Layers, Settings2 } from 'lucide-react';
import { ToolCategory } from '../types';

interface MobileBottomNavProps {
  activeCategory: ToolCategory;
  hasActiveTool: boolean;
  onGoHome: () => void;
  onGoPersonal: () => void;
  onGoStudio: () => void;
  onOpenSearch: () => void;
  onOpenAppModal: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeCategory,
  hasActiveTool,
  onGoHome,
  onGoPersonal,
  onGoStudio,
  onOpenSearch,
  onOpenAppModal
}) => {
  const homeActive = !hasActiveTool && activeCategory === 'all';
  const personalActive = !hasActiveTool && activeCategory === 'personal';
  const studioActive = !hasActiveTool && (activeCategory === 'image' || activeCategory === 'pdf' || activeCategory === 'media' || activeCategory === 'productivity');

  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/90 backdrop-blur-xl md:hidden dark:border-slate-800/80 dark:bg-[#090D16]/90">
      <div className="mx-auto grid max-w-md grid-cols-5 items-center px-2 py-1.5">
        <button
          type="button"
          onClick={onGoHome}
          className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition ${
            homeActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Home className="h-5 w-5" />
          <span>Beranda</span>
        </button>

        <button
          type="button"
          onClick={onGoPersonal}
          className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition ${
            personalActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Sparkles className="h-5 w-5" />
          <span>Harian</span>
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          className="flex flex-col items-center justify-center"
          aria-label="Cari fitur"
        >
          <div className="-mt-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-lg shadow-indigo-500/30">
            <Search className="h-5 w-5" />
          </div>
          <span className="mt-0.5 text-[10px] font-bold text-slate-500 dark:text-slate-400">
            Cari
          </span>
        </button>

        <button
          type="button"
          onClick={onGoStudio}
          className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition ${
            studioActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Layers className="h-5 w-5" />
          <span>Studio</span>
        </button>

        <button
          type="button"
          onClick={onOpenAppModal}
          className="flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold text-slate-500 transition dark:text-slate-400"
        >
          <Settings2 className="h-5 w-5" />
          <span>App</span>
        </button>
      </div>
    </nav>
  );
};

