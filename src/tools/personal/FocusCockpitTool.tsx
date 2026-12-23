import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Plus,
  Trash2,
  CheckCircle2,
  Circle,
  Volume2,
  VolumeX,
  Flame
} from 'lucide-react';
import {
  STORAGE_KEYS,
  getTodayKey,
  readStorage,
  writeStorage
} from '../../utils/personalStorage';

interface FocusTask {
  id: string;
  text: string;
  done: boolean;
  date: string;
}

interface FocusStore {
  tasks: FocusTask[];
  sessions: Record<string, number>; // date -> minutes
}

type PresetId = '25' | '50' | '15' | 'break';

const PRESETS: Array<{ id: PresetId; label: string; minutes: number; isBreak?: boolean }> = [
  { id: '25', label: '25/5 Fokus', minutes: 25 },
  { id: '50', label: '50/10 Deep Work', minutes: 50 },
  { id: '15', label: '15m Sprint', minutes: 15 },
  { id: 'break', label: 'Break 5m', minutes: 5, isBreak: true }
];

type AmbientKey = 'rain' | 'brown' | 'cafe' | 'binaural';

const AMBIENT_META: Array<{ key: AmbientKey; label: string; desc: string }> = [
  { key: 'rain', label: 'Hujan Lembut', desc: 'Filtered noise halus' },
  { key: 'brown', label: 'Brown Noise', desc: 'Hangat & dalam' },
  { key: 'cafe', label: 'Suasana Kafe', desc: 'Low hum ruangan' },
  { key: 'binaural', label: 'Focus 40Hz', desc: '200/240Hz (Headphone)' }
];

interface SoundNodes {
  gain: GainNode;
  stop: () => void;
}

function createNoiseBuffer(ctx: AudioContext, type: 'white' | 'brown'): AudioBuffer {
  const length = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let lastOut = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    if (type === 'brown') {
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 3.2;
    } else {
      data[i] = white * 0.45;
    }
  }
  return buffer;
}

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + idx * 0.14 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.14 + 0.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.14);
      osc.stop(ctx.currentTime + idx * 0.14 + 1.0);
    });
    setTimeout(() => ctx.close().catch(() => {}), 2200);
  } catch {
    // Audio unavailable
  }
}

export const FocusCockpitTool: React.FC = () => {
  const [store, setStore] = useState<FocusStore>(() =>
    readStorage<FocusStore>(STORAGE_KEYS.FOCUS, { tasks: [], sessions: {} })
  );
  const [taskInput, setTaskInput] = useState('');

  const [preset, setPreset] = useState<PresetId>('25');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);

  const [volumes, setVolumes] = useState<Record<AmbientKey, number>>({
    rain: 0,
    brown: 0,
    cafe: 0,
    binaural: 0
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const nodesRef = useRef<Partial<Record<AmbientKey, SoundNodes>>>({});

  const today = getTodayKey();
  const activePreset = PRESETS.find((p) => p.id === preset) || PRESETS[0];
  const totalSeconds = activePreset.minutes * 60;

  useEffect(() => {
    writeStorage(STORAGE_KEYS.FOCUS, store);
  }, [store]);

  // Countdown Timer
  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setIsRunning(false);
          playGentleChime();
          if (!activePreset.isBreak) {
            setStore((s) => ({
              ...s,
              sessions: {
                ...s.sessions,
                [today]: (s.sessions[today] || 0) + activePreset.minutes
              }
            }));
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning, activePreset, today]);

  // Ambient Web Audio cleanup on unmount
  useEffect(() => {
    return () => {
      Object.values(nodesRef.current).forEach((n) => n?.stop());
      nodesRef.current = {};
      audioCtxRef.current?.close().catch(() => {});
      audioCtxRef.current = null;
    };
  }, []);

  const ensureAudioCtx = () => {
    if (!audioCtxRef.current) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  };

  const setLayerVolume = (key: AmbientKey, value: number) => {
    const clamped = Math.max(0, Math.min(100, value));
    setVolumes((prev) => ({ ...prev, [key]: clamped }));

    if (clamped === 0) {
      nodesRef.current[key]?.stop();
      delete nodesRef.current[key];
      return;
    }

    const ctx = ensureAudioCtx();
    if (nodesRef.current[key]) {
      nodesRef.current[key]!.gain.gain.setTargetAtTime((clamped / 100) * 0.35, ctx.currentTime, 0.08);
      return;
    }

    const gain = ctx.createGain();
    gain.gain.value = (clamped / 100) * 0.35;
    gain.connect(ctx.destination);

    if (key === 'rain') {
      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuffer(ctx, 'white');
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1200;
      filter.Q.value = 0.6;
      src.connect(filter);
      filter.connect(gain);
      src.start();
      nodesRef.current[key] = { gain, stop: () => { try { src.stop(); src.disconnect(); } catch {} } };
    } else if (key === 'brown') {
      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuffer(ctx, 'brown');
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      src.connect(filter);
      filter.connect(gain);
      src.start();
      nodesRef.current[key] = { gain, stop: () => { try { src.stop(); src.disconnect(); } catch {} } };
    } else if (key === 'cafe') {
      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuffer(ctx, 'brown');
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 600;
      filter.Q.value = 1.4;
      src.connect(filter);
      filter.connect(gain);
      src.start();
      nodesRef.current[key] = { gain, stop: () => { try { src.stop(); src.disconnect(); } catch {} } };
    } else if (key === 'binaural') {
      const oscL = ctx.createOscillator();
      const oscR = ctx.createOscillator();
      const panL = ctx.createStereoPanner();
      const panR = ctx.createStereoPanner();
      oscL.type = 'sine';
      oscR.type = 'sine';
      oscL.frequency.value = 200;
      oscR.frequency.value = 240;
      panL.pan.value = -0.85;
      panR.pan.value = 0.85;
      gain.gain.value = (clamped / 100) * 0.1;
      oscL.connect(panL);
      panL.connect(gain);
      oscR.connect(panR);
      panR.connect(gain);
      oscL.start();
      oscR.start();
      nodesRef.current[key] = {
        gain,
        stop: () => {
          try {
            oscL.stop();
            oscR.stop();
            oscL.disconnect();
            oscR.disconnect();
          } catch {}
        }
      };
    }
  };

  const stopAllSounds = () => {
    (Object.keys(volumes) as AmbientKey[]).forEach((k) => {
      nodesRef.current[k]?.stop();
      delete nodesRef.current[k];
    });
    setVolumes({ rain: 0, brown: 0, cafe: 0, binaural: 0 });
  };

  const anySoundActive = Object.values(volumes).some((v) => v > 0);

  const selectPreset = (id: PresetId) => {
    const p = PRESETS.find((x) => x.id === id) || PRESETS[0];
    setIsRunning(false);
    setPreset(id);
    setSecondsLeft(p.minutes * 60);
  };

  const todayTasks = useMemo(
    () => store.tasks.filter((t) => t.date === today),
    [store.tasks, today]
  );

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskInput.trim() || todayTasks.length >= 3) return;
    setStore((prev) => ({
      ...prev,
      tasks: [
        ...prev.tasks,
        { id: `${Date.now()}`, text: taskInput.trim(), done: false, date: today }
      ]
    }));
    setTaskInput('');
  };

  const toggleTask = (id: string) => {
    setStore((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
    }));
  };

  const deleteTask = (id: string) => {
    setStore((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id)
    }));
  };

  const last7Days = useMemo(() => {
    const arr: Array<{ key: string; label: string; minutes: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = getTodayKey(d);
      arr.push({
        key,
        label: d.toLocaleDateString('id-ID', { weekday: 'short' }),
        minutes: store.sessions[key] || 0
      });
    }
    return arr;
  }, [store.sessions]);

  const maxMinutes = Math.max(30, ...last7Days.map((d) => d.minutes));
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const progress = totalSeconds > 0 ? 1 - secondsLeft / totalSeconds : 0;
  const radius = 92;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
      {/* Left: Pomodoro Timer */}
      <div className="flex min-w-0 flex-col items-center justify-between rounded-3xl border border-slate-200/80 bg-white p-5 shadow-2xs sm:p-6 lg:col-span-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap justify-center gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => selectPreset(p.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                preset === p.id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Circular SVG Ring */}
        <div className="relative my-8 flex items-center justify-center">
          <svg className="h-56 w-56 -rotate-90" viewBox="0 0 220 220">
            <circle
              cx="110"
              cy="110"
              r={radius}
              stroke="currentColor"
              strokeWidth="12"
              fill="none"
              className="text-slate-100 dark:text-slate-800"
            />
            <circle
              cx="110"
              cy="110"
              r={radius}
              stroke={activePreset.isBreak ? '#10b981' : '#6366f1'}
              strokeWidth="12"
              strokeLinecap="round"
              fill="none"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - progress)}
              className="transition-all duration-500"
            />
          </svg>
          <div className="absolute flex flex-col items-center">
            <span className="font-mono text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {mm}:{ss}
            </span>
            <span className="mt-1 text-xs font-bold text-slate-500">
              {activePreset.isBreak ? 'Waktunya Istirahat' : isRunning ? 'Sesi Fokus Berjalan' : 'Siap Mulai'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setIsRunning((r) => !r)}
            className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-7 py-3 text-sm font-bold text-white shadow-md shadow-indigo-500/20 hover:bg-indigo-700"
          >
            {isRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>{isRunning ? 'Jeda' : 'Mulai'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsRunning(false);
              setSecondsLeft(totalSeconds);
            }}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <RotateCcw className="h-4 w-4" /> Reset
          </button>
        </div>

        {/* 7-day History Bar */}
        <div className="mt-8 w-full border-t border-slate-100 pt-5 dark:border-slate-800">
          <div className="mb-3 flex items-center justify-between text-xs">
            <span className="font-bold text-slate-500">Fokus 7 Hari Terakhir</span>
            <span className="inline-flex items-center gap-1 font-extrabold text-indigo-600 dark:text-indigo-400">
              <Flame className="h-3.5 w-3.5" /> Hari ini: {store.sessions[today] || 0} menit
            </span>
          </div>
          <div className="grid grid-cols-7 gap-2 items-end h-20">
            {last7Days.map((d) => {
              const pct = Math.max(8, Math.round((d.minutes / maxMinutes) * 100));
              const isToday = d.key === today;
              return (
                <div key={d.key} className="flex flex-col items-center gap-1 h-full justify-end">
                  <div
                    className={`w-full max-w-[32px] rounded-t-lg transition-all ${
                      isToday
                        ? 'bg-indigo-600'
                        : d.minutes > 0
                        ? 'bg-indigo-300 dark:bg-indigo-800'
                        : 'bg-slate-100 dark:bg-slate-800'
                    }`}
                    style={{ height: `${pct}%` }}
                    title={`${d.minutes} menit`}
                  />
                  <span className={`text-[10px] font-bold ${isToday ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'}`}>
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Column: Top 3 Priorities + Ambient Sound */}
      <div className="min-w-0 space-y-6 lg:col-span-2">
        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Top 3 Target Hari Ini
            </h3>
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
              {todayTasks.filter((t) => t.done).length}/{todayTasks.length}
            </span>
          </div>

          <form onSubmit={handleAddTask} className="mb-3 flex gap-2">
            <input
              type="text"
              value={taskInput}
              onChange={(e) => setTaskInput(e.target.value)}
              disabled={todayTasks.length >= 3}
              placeholder={todayTasks.length >= 3 ? 'Maksimal 3 target utama!' : 'Tambah 1 target penting...'}
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium focus:border-indigo-500 focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="submit"
              disabled={todayTasks.length >= 3 || !taskInput.trim()}
              className="rounded-xl bg-indigo-600 px-3 py-2 text-white disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
            </button>
          </form>

          <div className="space-y-2">
            {todayTasks.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-400">
                Batasi 3 target agar fokus tidak pecah.
              </p>
            ) : (
              todayTasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <button
                    type="button"
                    onClick={() => toggleTask(task.id)}
                    className="flex flex-1 items-center gap-2.5 text-left"
                  >
                    {task.done ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0 text-slate-400" />
                    )}
                    <span
                      className={`text-xs font-semibold ${
                        task.done
                          ? 'text-slate-400 line-through'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {task.text}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteTask(task.id)}
                    className="rounded-lg p-1 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Offline Ambient Mixer */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Volume2 className="h-4 w-4 text-indigo-500" />
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Ambient Mixer Offline
              </h3>
            </div>
            {anySoundActive && (
              <button
                type="button"
                onClick={stopAllSounds}
                className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-600 dark:bg-rose-950/50 dark:text-rose-300"
              >
                <VolumeX className="h-3.5 w-3.5" /> Stop
              </button>
            )}
          </div>

          <div className="space-y-3.5">
            {AMBIENT_META.map((layer) => {
              const val = volumes[layer.key];
              return (
                <div key={layer.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {layer.label}
                      </span>
                      <span className="ml-1.5 text-[10px] text-slate-400">{layer.desc}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLayerVolume(layer.key, val > 0 ? 0 : 45)}
                      className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                        val > 0
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                      }`}
                    >
                      {val > 0 ? `${val}%` : 'OFF'}
                    </button>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={val}
                    onChange={(e) => setLayerVolume(layer.key, Number(e.target.value))}
                    className="h-1.5 w-full cursor-pointer accent-indigo-600"
                  />
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-[10px] text-slate-400">
            Disintesis real-time dengan Web Audio API — berjalan 100% tanpa kuota / koneksi internet.
          </p>
        </div>
      </div>
    </div>
  );
};

