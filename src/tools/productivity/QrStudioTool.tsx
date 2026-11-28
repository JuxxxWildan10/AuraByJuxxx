import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Wifi, Globe, MessageCircle } from 'lucide-react';
import { SharedFilePayload, ToolId } from '../../types';
import { dataUrlToFile, downloadDataUrl } from '../../utils/helpers';
import { ChainWorkflowBar } from '../../components/ChainWorkflowBar';

interface QrStudioToolProps {
  sharedFile: SharedFilePayload | null;
  onContinueToTool: (targetToolId: ToolId, payload: SharedFilePayload) => void;
  onLogActivity: (action: string, fileName: string) => void;
}

type QrPresetType = 'url' | 'wifi' | 'whatsapp';

export const QrStudioTool: React.FC<QrStudioToolProps> = ({
  sharedFile,
  onContinueToTool,
  onLogActivity
}) => {
  const [qrType, setQrType] = useState<QrPresetType>('url');
  const [urlText, setUrlText] = useState<string>('https://aura-by-juxxx.vercel.app');
  const [wifiSsid, setWifiSsid] = useState<string>('Studio_AuraByJuxxx_5G');
  const [wifiPass, setWifiPass] = useState<string>('Produktif2026!');
  const [waNumber, setWaNumber] = useState<string>('6281234567890');
  const [waMsg, setWaMsg] = useState<string>('Halo, saya ingin bertanya mengenai layanan Anda.');

  const [fgColor, setFgColor] = useState<string>('#0F172A');
  const [bgColor, setBgColor] = useState<string>('#FFFFFF');
  const [centerLabel, setCenterLabel] = useState<string>('JUXXX');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrFile, setQrFile] = useState<File | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (sharedFile && sharedFile.kind === 'text' && sharedFile.textData) {
      setQrType('url');
      setUrlText(sharedFile.textData.slice(0, 500));
    }
  }, [sharedFile]);

  const finalPayload =
    qrType === 'url'
      ? urlText || 'https://auratools.studio'
      : qrType === 'wifi'
      ? `WIFI:T:WPA;S:${wifiSsid};P:${wifiPass};;`
      : `https://wa.me/${waNumber.replace(/\D/g, '')}?text=${encodeURIComponent(waMsg)}`;

  useEffect(() => {
    renderQrCode();
  }, [finalPayload, fgColor, bgColor, centerLabel]);

  const renderQrCode = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    await QRCode.toCanvas(canvas, finalPayload, {
      width: 360,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: {
        dark: fgColor,
        light: bgColor
      }
    });

    const ctx = canvas.getContext('2d')!;
    if (centerLabel.trim()) {
      const size = 76;
      const cx = (canvas.width - size) / 2;
      const cy = (canvas.height - size) / 2;

      ctx.fillStyle = bgColor;
      ctx.beginPath();
      ctx.roundRect(cx - 4, cy - 4, size + 8, size + 8, 16);
      ctx.fill();

      ctx.fillStyle = fgColor;
      ctx.beginPath();
      ctx.roundRect(cx, cy, size, size, 12);
      ctx.fill();

      ctx.fillStyle = bgColor;
      ctx.font = '800 17px Plus Jakarta Sans, Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(centerLabel.slice(0, 5).toUpperCase(), canvas.width / 2, canvas.height / 2);
    }

    const dataUrl = canvas.toDataURL('image/png');
    setQrDataUrl(dataUrl);
    const f = await dataUrlToFile(dataUrl, 'AuraTools-QRCode.png', 'image/png');
    setQrFile(f);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Configuration */}
        <div className="lg:col-span-7">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-5">
            <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
              {[
                { id: 'url', label: 'Tautan URL / Teks', icon: Globe },
                { id: 'wifi', label: 'Wi-Fi Otomatis Konek', icon: Wifi },
                { id: 'whatsapp', label: 'WhatsApp Direct Chat', icon: MessageCircle }
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setQrType(item.id as QrPresetType)}
                    className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                      qrType === item.id
                        ? 'bg-teal-600 text-white shadow-xs'
                        : 'border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {qrType === 'url' && (
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Alamat Website (URL) atau Teks Bebas
                </label>
                <input
                  type="text"
                  value={urlText}
                  onChange={(e) => setUrlText(e.target.value)}
                  placeholder="https://..."
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            )}

            {qrType === 'wifi' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Nama Wi-Fi (SSID)
                  </label>
                  <input
                    type="text"
                    value={wifiSsid}
                    onChange={(e) => setWifiSsid(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Password Wi-Fi (WPA/WPA2)
                  </label>
                  <input
                    type="text"
                    value={wifiPass}
                    onChange={(e) => setWifiPass(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>
            )}

            {qrType === 'whatsapp' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Nomor WhatsApp (Kode Negara 62)
                  </label>
                  <input
                    type="text"
                    value={waNumber}
                    onChange={(e) => setWaNumber(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Pesan Pembuka Otomatis
                  </label>
                  <input
                    type="text"
                    value={waMsg}
                    onChange={(e) => setWaMsg(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>
            )}

            {/* Styling & Logo Badge */}
            <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3 dark:border-slate-800">
              <div>
                <label className="text-[11px] font-bold text-slate-500">Warna QR</label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    value={fgColor}
                    onChange={(e) => setFgColor(e.target.value)}
                    className="h-9 w-12 cursor-pointer rounded-lg border border-slate-200"
                  />
                  <span className="font-mono text-xs">{fgColor}</span>
                </div>
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-500">Warna Latar</label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    className="h-9 w-12 cursor-pointer rounded-lg border border-slate-200"
                  />
                  <span className="font-mono text-xs">{bgColor}</span>
                </div>
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-500">
                  Inisial / Badge Tengah
                </label>
                <input
                  type="text"
                  maxLength={5}
                  value={centerLabel}
                  onChange={(e) => setCenterLabel(e.target.value)}
                  placeholder="Kosongkan jika tanpa logo"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right: QR Preview & Download */}
        <div className="lg:col-span-5">
          <div className="flex flex-col items-center rounded-3xl border border-slate-200/80 bg-white p-6 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="rounded-3xl border border-slate-200/80 bg-slate-50 p-4 shadow-inner dark:border-slate-800 dark:bg-slate-950">
              <canvas ref={canvasRef} className="mx-auto rounded-2xl shadow-sm" />
            </div>

            <button
              type="button"
              onClick={() => {
                downloadDataUrl(qrDataUrl, 'AuraTools-QRCode-HD.png');
                onLogActivity('Generate Custom QR Code', 'AuraTools-QRCode-HD.png');
              }}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 px-5 py-3.5 text-xs font-bold text-white shadow-lg shadow-teal-500/20 hover:opacity-95"
            >
              <Download className="h-4 w-4" />
              <span>Unduh QR Code High-Resolution (.PNG)</span>
            </button>
          </div>
        </div>
      </div>

      {qrFile && (
        <ChainWorkflowBar
          currentToolId="qr-studio"
          file={qrFile}
          kind="image"
          previewUrl={qrDataUrl}
          onContinueToTool={onContinueToTool}
        />
      )}
    </div>
  );
};

