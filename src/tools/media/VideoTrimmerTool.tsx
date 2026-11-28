import React, { useEffect, useRef, useState } from 'react';
import { Scissors, Download, CheckCircle2 } from 'lucide-react';
import { SharedFilePayload, ToolId } from '../../types';
import { downloadBlob, formatBytes } from '../../utils/helpers';
import { ChainWorkflowBar } from '../../components/ChainWorkflowBar';

interface VideoTrimmerToolProps {
  sharedFile: SharedFilePayload | null;
  onContinueToTool: (targetToolId: ToolId, payload: SharedFilePayload) => void;
  onLogActivity: (action: string, fileName: string) => void;
}

export const VideoTrimmerTool: React.FC<VideoTrimmerToolProps> = ({
  sharedFile,
  onContinueToTool,
  onLogActivity
}) => {
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [duration, setDuration] = useState<number>(5);
  const [startTime, setStartTime] = useState<number>(0);
  const [endTime, setEndTime] = useState<number>(3);
  const [targetScale, setTargetScale] = useState<number>(0.75);
  const [outputFile, setOutputFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (sharedFile && sharedFile.kind === 'video') {
      handleLoadVideo(sharedFile.file);
    }
  }, [sharedFile]);

  const handleLoadVideo = (file: File) => {
    setVideoFile(file);
    setOutputFile(null);
    const url = URL.createObjectURL(file);
    setVideoUrl(url);
  };

  /**
   * Generates a 3-second animated canvas video file for instant testing
   */
  const generateSampleVideo = async () => {
    setIsProcessing(true);
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 270;
    const ctx = canvas.getContext('2d')!;

    const stream = canvas.captureStream(25);
    const recorder = new MediaRecorder(stream, {
      mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm'
    });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    recorder.start();
    const totalFrames = 60;
    for (let f = 0; f < totalFrames; f++) {
      const p = f / totalFrames;
      const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      grad.addColorStop(0, '#4F46E5');
      grad.addColorStop(1, '#EC4899');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Animated bouncing circle
      const cx = 80 + p * 320;
      const cy = 135 + Math.sin(p * Math.PI * 4) * 55;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(cx, cy, 32, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 20px Plus Jakarta Sans, sans-serif';
      ctx.fillText(`AuraTools Sample Video • ${(p * 2.4).toFixed(1)}s`, 24, 42);
      await new Promise((r) => setTimeout(r, 30));
    }
    recorder.stop();
    await new Promise((r) => (recorder.onstop = r));

    const blob = new Blob(chunks, { type: 'video/webm' });
    const file = new File([blob], 'Sampel-Klip-AuraTools.webm', {
      type: 'video/webm'
    });
    setIsProcessing(false);
    handleLoadVideo(file);
  };

  const runTrimAndCompress = async () => {
    const vid = videoRef.current;
    if (!vid || !videoFile) return;
    setIsProcessing(true);

    const outW = Math.max(160, Math.round((vid.videoWidth || 480) * targetScale));
    const outH = Math.max(120, Math.round((vid.videoHeight || 270) * targetScale));

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d')!;

    const stream = canvas.captureStream(24);
    const recorder = new MediaRecorder(stream, {
      mimeType: 'video/webm',
      videoBitsPerSecond: 600_000
    });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    vid.currentTime = startTime;
    await new Promise((r) => {
      vid.onseeked = r;
    });

    recorder.start();
    vid.play();

    await new Promise<void>((resolve) => {
      const renderLoop = () => {
        if (vid.paused || vid.ended || vid.currentTime >= endTime) {
          vid.pause();
          resolve();
          return;
        }
        ctx.drawImage(vid, 0, 0, outW, outH);
        requestAnimationFrame(renderLoop);
      };
      renderLoop();
    });

    recorder.stop();
    await new Promise((r) => (recorder.onstop = r));

    const blob = new Blob(chunks, { type: 'video/webm' });
    const outFile = new File(
      [blob],
      `${videoFile.name.replace(/\.[^/.]+$/, '')}-trimmed.webm`,
      { type: 'video/webm' }
    );
    setOutputFile(outFile);
    setIsProcessing(false);
    downloadBlob(outFile, outFile.name);
    onLogActivity('Trim & Kompres Video', outFile.name);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {!videoUrl ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-[340px] cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-300 bg-white/80 p-8 text-center transition hover:border-blue-500 hover:bg-blue-50/20 dark:border-slate-700 dark:bg-slate-900/60"
            >
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg">
                <Scissors className="h-7 w-7" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Potong Durasi & Kompres Ukuran Video (WhatsApp / Discord Ready)
              </h3>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                Pangkas bagian awal/akhir video dan perkecil resolusi agar hemat kuota saat dibagikan.
              </p>
              <div className="mt-5 flex gap-3">
                <span className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white">
                  Pilih File Video
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    generateSampleVideo();
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {isProcessing ? 'Membuat Video Sampel...' : 'Buat Video Sampel Otomatis'}
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {videoFile?.name} ({formatBytes(videoFile?.size || 0)})
                </span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  Ganti Video
                </button>
              </div>
              <video
                ref={videoRef}
                src={videoUrl}
                controls
                onLoadedMetadata={(e) => {
                  const d = e.currentTarget.duration || 3;
                  const cleanD = isFinite(d) && d > 0 ? d : 3;
                  setDuration(cleanD);
                  setStartTime(0);
                  setEndTime(Number(cleanD.toFixed(1)));
                }}
                className="max-h-[360px] w-full rounded-2xl bg-slate-950 object-contain"
              />
            </div>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.[0]) handleLoadVideo(e.target.files[0]);
            }}
          />
        </div>

        <div className="lg:col-span-4">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-5">
            <h3 className="border-b border-slate-100 pb-3 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
              Pengaturan Trim & Resolusi
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-500">Mulai (Detik)</label>
                <input
                  type="number"
                  step={0.5}
                  min={0}
                  max={Math.max(0, endTime - 0.5)}
                  value={startTime}
                  onChange={(e) => setStartTime(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-500">Selesai (Detik)</label>
                <input
                  type="number"
                  step={0.5}
                  min={startTime + 0.5}
                  max={duration}
                  value={endTime}
                  onChange={(e) => setEndTime(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Skala Kompresi Resolusi
              </label>
              <select
                value={targetScale}
                onChange={(e) => setTargetScale(Number(e.target.value))}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
              >
                <option value={1}>100% — Resolusi Asli</option>
                <option value={0.75}>75% — HD Hemat Ukuran (Disarankan)</option>
                <option value={0.5}>50% — Kompresi WhatsApp / Discord</option>
              </select>
            </div>

            <button
              type="button"
              disabled={!videoUrl || isProcessing}
              onClick={runTrimAndCompress}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-3.5 text-xs font-bold text-white shadow-lg hover:opacity-95 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              <span>
                {isProcessing ? 'Memproses Video...' : 'Potong, Kompres & Unduh Video'}
              </span>
            </button>

            {outputFile && (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                <span>Selesai: {formatBytes(outputFile.size)}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {outputFile && (
        <ChainWorkflowBar
          currentToolId="video-trimmer"
          file={outputFile}
          kind="video"
          onContinueToTool={onContinueToTool}
        />
      )}
    </div>
  );
};

