import React, { useEffect, useMemo, useState } from 'react';
import { Table, Download, Code, FileSpreadsheet, AlertCircle } from 'lucide-react';
import { SharedFilePayload, ToolId } from '../../types';
import { downloadBlob } from '../../utils/helpers';

interface DataConverterToolProps {
  sharedFile: SharedFilePayload | null;
  onContinueToTool: (targetToolId: ToolId, payload: SharedFilePayload) => void;
  onLogActivity: (action: string, fileName: string) => void;
}

const SAMPLE_JSON = `[
  { "id": "AURA-01", "produk": "AI Image Upscaler 4K", "kategori": "Image Studio", "pengguna": 18420, "status": "Aktif" },
  { "id": "AURA-02", "produk": "AI Background Remover", "kategori": "Image Studio", "pengguna": 24150, "status": "Aktif" },
  { "id": "AURA-03", "produk": "Merge & Split PDF", "kategori": "PDF Powerhouse", "pengguna": 31900, "status": "Aktif" },
  { "id": "AURA-04", "produk": "E-Sign Digital PDF", "kategori": "PDF Powerhouse", "pengguna": 14800, "status": "Aktif" }
]`;

export const DataConverterTool: React.FC<DataConverterToolProps> = ({
  sharedFile,
  onLogActivity
}) => {
  const [rawInput, setRawInput] = useState<string>(SAMPLE_JSON);
  const [errorMsg, setErrorMsg] = useState<string>('');

  useEffect(() => {
    if (sharedFile && sharedFile.kind === 'text' && sharedFile.textData) {
      setRawInput(sharedFile.textData);
    }
  }, [sharedFile]);

  const parsedRows = useMemo<Record<string, any>[]>(() => {
    setErrorMsg('');
    const trimmed = rawInput.trim();
    if (!trimmed) return [];

    // Try JSON first
    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed);
        return Array.isArray(parsed) ? parsed : [parsed];
      } catch (e: any) {
        setErrorMsg(`Format JSON belum valid: ${e.message}`);
        return [];
      }
    }

    // Parse CSV fallback
    const lines = trimmed.split('\n').filter((l) => l.trim().length > 0);
    if (lines.length < 2) return [];
    const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
    return lines.slice(1).map((line) => {
      const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      const obj: Record<string, any> = {};
      headers.forEach((h, i) => {
        obj[h] = cols[i] ?? '';
      });
      return obj;
    });
  }, [rawInput]);

  const headers = useMemo(() => {
    if (parsedRows.length === 0) return [];
    return Object.keys(parsedRows[0]);
  }, [parsedRows]);

  const toCsvString = () => {
    if (parsedRows.length === 0) return '';
    const head = headers.join(',');
    const body = parsedRows
      .map((row) =>
        headers
          .map((h) => `"${String(row[h] ?? '').replace(/"/g, '""')}"`)
          .join(',')
      )
      .join('\n');
    return `${head}\n${body}`;
  };

  const handleExportCsv = () => {
    const csv = toCsvString();
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'AuraTools-Data.csv');
    onLogActivity('Export Data ke CSV', 'AuraTools-Data.csv');
  };

  const handleExportExcel = () => {
    if (parsedRows.length === 0) return;
    const ths = headers
      .map(
        (h) =>
          `<th style="background:#4F46E5;color:#ffffff;padding:8px;border:1px solid #cbd5e1;">${h}</th>`
      )
      .join('');
    const trs = parsedRows
      .map(
        (r) =>
          `<tr>${headers
            .map(
              (h) =>
                `<td style="padding:8px;border:1px solid #cbd5e1;">${String(
                  r[h] ?? ''
                )}</td>`
            )
            .join('')}</tr>`
      )
      .join('');

    const excelHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
<head><meta charset="UTF-8"></head>
<body><table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></body></html>`;

    downloadBlob(
      new Blob([excelHtml], { type: 'application/vnd.ms-excel' }),
      'AuraTools-Spreadsheet.xls'
    );
    onLogActivity('Export Data ke Excel (.XLS)', 'AuraTools-Spreadsheet.xls');
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Raw JSON/CSV Input */}
        <div className="lg:col-span-5">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                <Code className="h-4 w-4 text-emerald-600" />
                Input Data (JSON atau CSV)
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (parsedRows.length > 0) {
                      setRawInput(JSON.stringify(parsedRows, null, 2));
                    }
                  }}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                >
                  Ke JSON Rapi
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (parsedRows.length > 0) {
                      setRawInput(toCsvString());
                    }
                  }}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                >
                  Ke CSV
                </button>
              </div>
            </div>

            <textarea
              rows={12}
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs leading-relaxed dark:border-slate-700 dark:bg-slate-950/60"
            />

            {errorMsg && (
              <div className="flex items-center gap-2 rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-600 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right: Interactive Table Preview & Excel Export */}
        <div className="lg:col-span-7">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Table className="h-4 w-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Pratinjau Tabel ({parsedRows.length} Baris)
                </h3>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={parsedRows.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  <Download className="h-3.5 w-3.5" /> Unduh .CSV
                </button>
                <button
                  type="button"
                  onClick={handleExportExcel}
                  disabled={parsedRows.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-500"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Unduh Tabel Excel (.XLS)
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100/80 text-slate-700 uppercase dark:bg-slate-800 dark:text-slate-300">
                  <tr>
                    {headers.map((h) => (
                      <th key={h} className="px-4 py-3 font-bold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {parsedRows.map((row, idx) => (
                    <tr
                      key={idx}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      {headers.map((h) => (
                        <td key={h} className="px-4 py-2.5 font-medium text-slate-700 dark:text-slate-300">
                          {String(row[h] ?? '')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

