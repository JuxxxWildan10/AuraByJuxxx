import React, { useEffect, useRef, useState } from 'react';
import { Film, Download, Sparkles } from 'lucide-react';
import { SharedFilePayload, ToolId } from '../../types';
import { downloadBlob, encodeGIF89a, formatBytes } from '../../utils/helpers';
import { ChainWorkflowBar } from '../../components/ChainWorkflowBar';

interface VideoToGifToolProps {
  sharedFile: SharedFilePayload | null;
  onContinueToTool: (targetToolId: ToolId, payload: SharedFilePayload) => void;
  onLogActivity: (action: string, fileName: string) => void;
}

export const VideoToGifTool: React.FC<VideoToGifToolProps> = ({
  sharedFile,
  onContinueToTool,
  onLogActivity
}) => {
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [gifUrl, setGifUrl] = useState<string>('');
  const [gifFile, setGifFile] = useState<File | null>(null);
  const [fps, setFps] = useState<number>(8);
  const [durationSec, setDurationSec] = useState<number>(2);
  const [caption, setCaption] = useState<string>('Aura By Juxxx');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (sharedFile && sharedFile.kind === 'video') {
      const url = URL.createObjectURL(sharedFile.file);
      setVideoFile(sharedFile.file);
      setVideoUrl(url);
    }
  }, [sharedFile]);

  /**
   * Builds an animated GIF directly from either the uploaded video or an instant synthetic animation
   */
  const generateGif = async (useSyntheticDemo = false) => {
    setIsProcessing(true);
    await new Promise((r) => setTimeout(r, 40));

    const width = 320;
    const height = 200;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;

    const totalFrames = Math.max(6, Math.min(28, Math.round(fps * durationSec)));
    const frames: ImageData[] = [];

    const vid = videoRef.current;

    for (let i = 0; i < totalFrames; i++) {
      const progress = i / totalFrames;

      if (!useSyntheticDemo && vid && videoUrl) {
        vid.currentTime = progress * Math.min(durationSec, vid.duration || durationSec);
        await new Promise((r) => {
          const onSeek = () => {
            vid.removeEventListener('seeked', onSeek);
            r(null);
          };
          vid.addEventListener('seeked', onSeek);
          setTimeout(() => r(null), 120);
        });
        ctx.drawImage(vid, 0, 0, width, height);
      } else {
        // Vibrant synthetic animated loop
        const grad = ctx.createLinearGradient(0, 0, width, height);
        grad.addColorStop(0, '#6366F1');
        grad.addColorStop(0.5, '#A855F7');
        grad.addColorStop(1, '#EC4899');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);

        // Orbiting glowing rings
        const cx = width / 2 + Math.cos(progress * Math.PI * 2) * 65;
        const cy = height / 2 + Math.sin(progress * Math.PI * 2) * 35;
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.arc(cx, cy, 28, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(width - cx, height - cy, 20, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw optional Meme / Caption text overlay
      if (caption.trim()) {
        ctx.save();
        ctx.font = 'bold 17px Plus Jakarta Sans, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.fillRect(0, height - 38, width, 38);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(caption, width / 2, height - 13);
        ctx.restore();
      }

      frames.push(ctx.getImageData(0, 0, width, height));
    }

    const gifBlob = encodeGIF89a(frames, Math.round(1000 / fps));
    const file = new File([gifBlob], 'AuraTools-Animated.gif', {
      type: 'image/gif'
    });
    setGifFile(file);
    setGifUrl(URL.createObjectURL(gifBlob));
    setIsProcessing(false);
    onLogActivity('Generate Animated GIF89a', file.name);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-5">
            <div
              onClick={() => fileInputRef.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/60 p-7 text-center transition hover:border-pink-500 dark:border-slate-700 dark:bg-slate-950/40"
            >
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-500 to-purple-600 text-white shadow-md">
                <Film className="h-6 w-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {videoFile ? videoFile.name : 'Unggah Video Pendek untuk Diubah Jadi Animasi GIF'}
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Dilengkapi encoder GIF89a LZW murni di browser + teks meme caption.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-3">
                <span className="rounded-xl bg-pink-600 px-4 py-2 text-xs font-semibold text-white">
                  Pilih Video
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    generateGif(true);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Generate Animasi GIF Sampel Instan
                </button>
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="video/*"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) {
                  const f = e.target.files[0];
                  setVideoFile(f);
                  setVideoUrl(URL.createObjectURL(f));
                }
              }}
            />

            {videoUrl && (
              <video
                ref={videoRef}
                src={videoUrl}
                controls
                muted
                className="max-h-56 w-full rounded-2xl bg-slate-950 object-contain"
              />
            )}

            {gifUrl && gifFile && (
              <div className="flex flex-col items-center rounded-2xl border border-pink-200 bg-pink-50/40 p-4 dark:border-pink-500/20 dark:bg-pink-950/20">
                <span className="mb-2 rounded-full bg-pink-600 px-3 py-0.5 text-[11px] font-bold text-white">
                  Hasil Animasi GIF89a ({formatBytes(gifFile.size)})
                </span>
                <img
                  src={gifUrl}
                  alt="Animated GIF output"
                  className="rounded-xl border border-slate-200 shadow-md"
                />
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-4">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <h3 className="border-b border-slate-100 pb-3 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
              Pengaturan Animasi GIF
            </h3>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Teks Caption / Meme di Bawah GIF
              </label>
              <input
                type="text"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Kosongkan jika tanpa teks"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-500">Frame Rate (FPS)</label>
                <select
                  value={fps}
                  onChange={(e) => setFps(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value={6}>6 FPS (Hemat)</option>
                  <option value={8}>8 FPS (Standar)</option>
                  <option value={12}>12 FPS (Halus)</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-500">Durasi Klip</label>
                <select
                  value={durationSec}
                  onChange={(e) => setDurationSec(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value={1.5}>1.5 Detik</option>
                  <option value={2}>2.0 Detik</option>
                  <option value={3}>3.0 Detik</option>
                </select>
              </div>
            </div>

            <button
              type="button"
              disabled={isProcessing}
              onClick={() => generateGif(!videoUrl)}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-600 to-purple-600 px-5 py-3.5 text-xs font-bold text-white shadow-lg hover:opacity-95"
            >
              <Sparkles className={`h-4 w-4 ${isProcessing ? 'animate-spin' : ''}`} />
              <span>
                {isProcessing ? 'Merender Frame GIF...' : 'Konversi ke Animasi GIF'}
              </span>
            </button>

            {gifFile && (
              <button
                type="button"
                onClick={() => downloadBlob(gifFile, gifFile.name)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-xs font-bold text-white shadow-sm hover:bg-emerald-500"
              >
                <Download className="h-4 w-4" />
                <span>Unduh File .GIF ({formatBytes(gifFile.size)})</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {gifFile && (
        <ChainWorkflowBar
          currentToolId="video-to-gif"
          file={gifFile}
          kind="image"
          previewUrl={gifUrl}
          onContinueToTool={onContinueToTool}
        />
      )}
    </div>
  );
};

