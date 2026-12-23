import React from 'react';
import {
  Sparkles,
  Eraser,
  Minimize2,
  RefreshCw,
  Crop,
  ScanText,
  Files,
  FileDown,
  FileSpreadsheet,
  LayoutGrid,
  PenTool,
  ShieldCheck,
  Music,
  Scissors,
  Film,
  Video,
  QrCode,
  FileText,
  Table,
  Globe,
  KeyRound,
  NotebookPen,
  Wallet,
  Timer,
  CalendarCheck2,
  Code2,
  EyeOff,
  Footprints,
  Wrench
} from 'lucide-react';

interface ToolIconProps {
  name: string;
  className?: string;
}

export const ToolIcon: React.FC<ToolIconProps> = ({ name, className = 'w-5 h-5' }) => {
  switch (name) {
    case 'NotebookPen':
      return <NotebookPen className={className} />;
    case 'Wallet':
      return <Wallet className={className} />;
    case 'Timer':
      return <Timer className={className} />;
    case 'CalendarCheck2':
      return <CalendarCheck2 className={className} />;
    case 'Code2':
      return <Code2 className={className} />;
    case 'Footprints':
      return <Footprints className={className} />;
    case 'EyeOff':
      return <EyeOff className={className} />;
    case 'Sparkles':
      return <Sparkles className={className} />;
    case 'Eraser':
      return <Eraser className={className} />;
    case 'Minimize2':
      return <Minimize2 className={className} />;
    case 'RefreshCw':
      return <RefreshCw className={className} />;
    case 'Crop':
      return <Crop className={className} />;
    case 'ScanText':
      return <ScanText className={className} />;
    case 'Files':
      return <Files className={className} />;
    case 'FileDown':
      return <FileDown className={className} />;
    case 'FileSpreadsheet':
      return <FileSpreadsheet className={className} />;
    case 'LayoutGrid':
      return <LayoutGrid className={className} />;
    case 'PenTool':
      return <PenTool className={className} />;
    case 'ShieldCheck':
      return <ShieldCheck className={className} />;
    case 'Music':
      return <Music className={className} />;
    case 'Scissors':
      return <Scissors className={className} />;
    case 'Film':
      return <Film className={className} />;
    case 'Video':
      return <Video className={className} />;
    case 'QrCode':
      return <QrCode className={className} />;
    case 'FileText':
      return <FileText className={className} />;
    case 'Table':
      return <Table className={className} />;
    case 'Globe':
      return <Globe className={className} />;
    case 'KeyRound':
      return <KeyRound className={className} />;
    default:
      return <Wrench className={className} />;
  }
};
