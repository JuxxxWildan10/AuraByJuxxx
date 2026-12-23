import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, CornerDownLeft, Sparkles } from 'lucide-react';
import { TOOLS, CATEGORY_INFO } from '../data/tools';
import { ToolId } from '../types';
import { ToolIcon } from './ToolIcon';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTool: (id: ToolId) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onSelectTool
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  const filteredTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return TOOLS;
    return TOOLS.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.shortTitle.toLowerCase().includes(q) ||
        t.subtitle.toLowerCase().includes(q) ||
        t.keywords.some((k) => k.toLowerCase().includes(q))
    );
  }, [query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filteredTools.length > 0 ? (prev + 1) % filteredTools.length : 0
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filteredTools.length > 0
            ? (prev - 1 + filteredTools.length) % filteredTools.length
            : 0
        );
      } else if (e.key === 'Enter' && filteredTools[selectedIndex]) {
        e.preventDefault();
        onSelectTool(filteredTools[selectedIndex].id);
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filteredTools, selectedIndex, onSelectTool, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 p-3 pt-6 backdrop-blur-xs animate-in fade-in duration-150 sm:p-4 sm:pt-20"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-3xl border border-slate-200/80 bg-white/95 shadow-2xl backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/95"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <Search className="h-5 w-5 text-indigo-500" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ketik 28+ fitur... (misal: strava, catatan, jajan, fokus, habit, sensor ktp, pdf, dev)"
            className="w-full bg-transparent text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder-slate-500"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <kbd className="hidden rounded-lg border border-slate-200 bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-500 sm:inline-block dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
            ESC
          </kbd>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 sm:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            Tutup
          </button>
        </div>

        {/* Quick suggestions chips */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 bg-slate-50/60 px-5 py-2.5 dark:border-slate-800/80 dark:bg-slate-950/30">
          <span className="text-[11px] font-semibold text-slate-400 mr-1 flex items-center gap-1">
            <Sparkles className="h-3 w-3 text-indigo-500" /> Cepat:
          </span>
          {['strava', 'catatan', 'jajan', 'fokus', 'habit', 'sensor ktp', 'pas foto', 'gabung pdf'].map(
            (chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setQuery(chip)}
                className="rounded-full border border-slate-200/80 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600 transition hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                {chip}
              </button>
            )
          )}
        </div>

        {/* Results list */}
        <div className="max-h-[55vh] overflow-y-auto p-3 sm:max-h-[380px]">
          {filteredTools.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Tidak ditemukan fitur untuk "{query}"
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Coba kata kunci seperti "pdf", "upscale", "kompres", "gif", atau "excel".
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {filteredTools.map((tool, index) => {
                const isSelected = index === selectedIndex;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onMouseEnter={() => setSelectedIndex(index)}
                    onClick={() => {
                      onSelectTool(tool.id);
                      onClose();
                    }}
                    className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-3 text-left transition-all ${
                      isSelected
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                        : 'text-slate-700 hover:bg-slate-100/80 dark:text-slate-200 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${tool.accent} text-white shadow-xs`}
                      >
                        <ToolIcon name={tool.iconName} className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-bold">
                            {tool.title}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              isSelected
                                ? 'bg-white/20 text-white'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            {CATEGORY_INFO[tool.category].label}
                          </span>
                        </div>
                        <p
                          className={`truncate text-xs mt-0.5 ${
                            isSelected
                              ? 'text-indigo-100'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {tool.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="ml-3 flex shrink-0 items-center gap-1 text-xs opacity-80">
                      <CornerDownLeft className="h-4 w-4" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/80 px-5 py-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span>
              <strong className="font-semibold">↑↓</strong> Navigasi
            </span>
            <span>
              <strong className="font-semibold">Enter</strong> Buka Fitur
            </span>
          </div>
          <span>100% Diproses Lokal di Browser</span>
        </div>
      </div>
    </div>
  );
};

