import React, { useRef, useState } from 'react';
import {
  Video,
  Mic,
  Monitor,
  Square,
  Download,
  CircleDot
} from 'lucide-react';
import { SharedFilePayload, ToolId } from '../../types';
import { downloadBlob, formatBytes } from '../../utils/helpers';
import { ChainWorkflowBar } from '../../components/ChainWorkflowBar';

interface ScreenRecorderToolProps {
  onContinueToTool: (targetToolId: ToolId, payload: SharedFilePayload) => void;
  onLogActivity: (action: string, fileName: string) => void;
}

export const ScreenRecorderTool: React.FC<ScreenRecorderToolProps> = ({
  onContinueToTool,
  onLogActivity
}) => {
  const [mode, setMode] = useState<'screen' | 'voice'>('screen');
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordedFile, setRecordedFile] = useState<File | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string>('');
  const [seconds, setSeconds] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<number | null>(null);
  const liveVideoRef = useRef<HTMLVideoElement>(null);

  const startRecording = async () => {
    setErrorMsg('');
    setRecordedFile(null);
    setRecordedUrl('');
    try {
      let stream: MediaStream;
      if (mode === 'screen') {
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true
        });
      } else {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: false
        });
      }

      if (liveVideoRef.current && mode === 'screen') {
        liveVideoRef.current.srcObject = stream;
      }

      const mimeType = mode === 'screen' ? 'video/webm' : 'audio/webm';
      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) clearInterval(timerRef.current);
        const blob = new Blob(chunks, { type: mimeType });
        const ext = 'webm';
        const file = new File(
          [blob],
          `AuraTools-${mode === 'screen' ? 'ScreenRecord' : 'VoiceNote'}-${Date.now()}.${ext}`,
          { type: mimeType }
        );
        setRecordedFile(file);
        setRecordedUrl(URL.createObjectURL(blob));
        setIsRecording(false);
        onLogActivity(
          mode === 'screen' ? 'Rekam Layar Presentasi' : 'Rekam Voice Note',
          file.name
        );
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setSeconds(0);
      timerRef.current = window.setInterval(() => {
        setSeconds((s) => s + 1);
      }, 1000);
    } catch (err: any) {
      setErrorMsg(
        'Izin perekaman layar/mikrofon dibatalkan atau tidak didukung pada jendela ini.'
      );
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60)
      .toString()
      .padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="flex gap-2">
            <button
              type="button"
              disabled={isRecording}
              onClick={() => setMode('screen')}
              className={`flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition ${
                mode === 'screen'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              <Monitor className="h-4 w-4" />
              <span>Rekam Layar + Audio (Screen Recorder)</span>
            </button>
            <button
              type="button"
              disabled={isRecording}
              onClick={() => setMode('voice')}
              className={`flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition ${
                mode === 'voice'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              <Mic className="h-4 w-4" />
              <span>Rekam Suara / Voice Note</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            {isRecording && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-3 py-1 font-mono text-xs font-extrabold text-red-600 dark:bg-red-950 dark:text-red-400">
                <CircleDot className="h-3.5 w-3.5 animate-ping" />
                REC {formatTimer(seconds)}
              </span>
            )}

            {!isRecording ? (
              <button
                type="button"
                onClick={startRecording}
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-red-600 to-orange-600 px-6 py-3 text-xs font-bold text-white shadow-lg shadow-red-500/20 hover:opacity-95"
              >
                <Video className="h-4 w-4" />
                <span>Mulai Rekam Sekarang</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex items-center gap-2 rounded-2xl bg-slate-900 px-6 py-3 text-xs font-bold text-white shadow-lg hover:bg-red-700 dark:bg-white dark:text-slate-900"
              >
                <Square className="h-4 w-4 fill-current" />
                <span>Hentikan & Simpan Rekaman</span>
              </button>
            )}
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-300">
            {errorMsg}
          </div>
        )}

        {/* Preview box */}
        <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl bg-slate-950 p-4 text-center text-white">
          {isRecording && mode === 'screen' && (
            <video
              ref={liveVideoRef}
              autoPlay
              muted
              className="max-h-[320px] w-full rounded-xl object-contain"
            />
          )}

          {!isRecording && !recordedUrl && (
            <div className="space-y-2 py-12">
              <Monitor className="mx-auto h-10 w-10 text-slate-500" />
              <p className="text-sm font-bold text-slate-300">
                Studio Perekam Layar & Mikrofon Tanpa Watermark
              </p>
              <p className="text-xs text-slate-500">
                Klik tombol "Mulai Rekam Sekarang" di atas untuk memilih tab, aplikasi, atau seluruh layar monitor Anda.
              </p>
            </div>
          )}

          {recordedUrl && recordedFile && (
            <div className="w-full space-y-4">
              {mode === 'screen' ? (
                <video
                  src={recordedUrl}
                  controls
                  className="mx-auto max-h-[340px] rounded-xl"
                />
              ) : (
                <audio src={recordedUrl} controls className="mx-auto w-full max-w-md" />
              )}
              <div className="flex items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={() => downloadBlob(recordedFile, recordedFile.name)}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-md hover:bg-emerald-500"
                >
                  <Download className="h-4 w-4" />
                  <span>
                    Unduh Hasil Rekaman ({formatBytes(recordedFile.size)})
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {recordedFile && (
        <ChainWorkflowBar
          currentToolId="screen-recorder"
          file={recordedFile}
          kind={mode === 'screen' ? 'video' : 'audio'}
          onContinueToTool={onContinueToTool}
        />
      )}
    </div>
  );
};

