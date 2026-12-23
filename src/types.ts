export type ToolCategory = 'all' | 'personal' | 'image' | 'pdf' | 'media' | 'productivity';

export type FileKind = 'image' | 'pdf' | 'video' | 'audio' | 'text' | 'any';

export type ToolId =
  // Personal & Daily OS
  | 'run-tracker'
  | 'quick-vault'
  | 'expense-tracker'
  | 'focus-cockpit'
  | 'life-tracker'
  | 'dev-studio'
  // Image & AI Studio
  | 'upscaler'
  | 'bg-remover'
  | 'doc-redactor'
  | 'image-compressor'
  | 'image-converter'
  | 'image-editor'
  | 'ocr'
  // PDF Powerhouse
  | 'pdf-merge-split'
  | 'pdf-compress'
  | 'pdf-converter'
  | 'pdf-organize'
  | 'pdf-sign'
  | 'pdf-security'
  // Audio, Video & Media
  | 'media-converter'
  | 'video-trimmer'
  | 'video-to-gif'
  | 'screen-recorder'
  // Daily Productivity & Data
  | 'qr-studio'
  | 'text-studio'
  | 'data-converter'
  | 'unit-converter'
  | 'security-tools';

export interface ToolMetadata {
  id: ToolId;
  title: string;
  shortTitle: string;
  subtitle: string;
  category: Exclude<ToolCategory, 'all'>;
  badge?: string;
  iconName: string;
  accent: string; // Tailwind gradient or color key
  accepts: FileKind[];
  outputs: FileKind[];
  keywords: string[];
  popular?: boolean;
}

export interface SharedFilePayload {
  file: File;
  kind: FileKind;
  sourceToolId: ToolId;
  sourceToolTitle: string;
  previewUrl?: string;
  textData?: string;
  timestamp: number;
}

export interface ActivityLogItem {
  id: string;
  toolId: ToolId;
  toolTitle: string;
  action: string;
  fileName: string;
  timestamp: string;
}
