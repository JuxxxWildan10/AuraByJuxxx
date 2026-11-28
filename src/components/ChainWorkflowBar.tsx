import React from 'react';
import { ArrowRight, Workflow } from 'lucide-react';
import { FileKind, SharedFilePayload, ToolId } from '../types';
import { TOOLS } from '../data/tools';
import { ToolIcon } from './ToolIcon';

interface ChainWorkflowBarProps {
  currentToolId: ToolId;
  file: File | null;
  kind: FileKind;
  previewUrl?: string;
  textData?: string;
  onContinueToTool: (targetToolId: ToolId, payload: SharedFilePayload) => void;
}

export const ChainWorkflowBar: React.FC<ChainWorkflowBarProps> = ({
  currentToolId,
  file,
  kind,
  previewUrl,
  textData,
  onContinueToTool
}) => {
  if (!file && !textData) return null;

  const currentTool = TOOLS.find((t) => t.id === currentToolId);
  const compatibleTools = TOOLS.filter(
    (t) => t.id !== currentToolId && t.accepts.includes(kind)
  ).slice(0, 5);

  if (compatibleTools.length === 0) return null;

  const handleSelect = (targetToolId: ToolId) => {
    const activeFile =
      file ||
      new File([textData || ''], 'extracted-text.txt', {
        type: 'text/plain'
      });

    onContinueToTool(targetToolId, {
      file: activeFile,
      kind,
      sourceToolId: currentToolId,
      sourceToolTitle: currentTool?.shortTitle || 'Tool Sebelumnya',
      previewUrl,
      textData,
      timestamp: Date.now()
    });
  };

  return (
    <div className="mt-4 rounded-2xl border border-indigo-200/70 bg-gradient-to-r from-indigo-50/90 via-violet-50/70 to-sky-50/80 p-4 dark:border-indigo-500/25 dark:from-indigo-950/40 dark:via-violet-950/30 dark:to-slate-900/60">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <Workflow className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Chain Workflow — Tanpa Upload Ulang
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Lanjutkan hasil file ini langsung ke fitur berikutnya dalam 1 klik:
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {compatibleTools.map((tool) => (
            <button
              key={tool.id}
              type="button"
              onClick={() => handleSelect(tool.id)}
              className="group inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition-all hover:border-indigo-400 hover:bg-indigo-600 hover:text-white dark:border-slate-700/80 dark:bg-slate-800/90 dark:text-slate-200 dark:hover:border-indigo-500 dark:hover:bg-indigo-600"
            >
              <ToolIcon name={tool.iconName} className="h-3.5 w-3.5 text-indigo-500 transition-colors group-hover:text-white dark:text-indigo-400" />
              <span>{tool.shortTitle}</span>
              <ArrowRight className="h-3 w-3 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

