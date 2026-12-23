import React, { useEffect, useMemo, useState } from 'react';
import {
  Flame,
  Plus,
  Trash2,
  Check,
  RotateCcw,
  Wrench,
  CalendarCheck2
} from 'lucide-react';
import {
  STORAGE_KEYS,
  getTodayKey,
  readStorage,
  writeStorage
} from '../../utils/personalStorage';

interface HabitItem {
  id: string;
  name: string;
  emoji: string;
  completedDates: string[];
}

interface MaintenanceItem {
  id: string;
  name: string;
  intervalDays: number;
  lastDoneDate: string;
  note?: string;
}

interface LifeStore {
  habits: HabitItem[];
  maintenance: MaintenanceItem[];
}

const DEFAULT_LIFE: LifeStore = {
  habits: [
    { id: 'h-1', name: 'Minum Air 2L', emoji: '💧', completedDates: [] },
    { id: 'h-2', name: 'Olahraga / Jalan 20m', emoji: '🏃', completedDates: [] },
    { id: 'h-3', name: 'Ngoding / Belajar 1 Jam', emoji: '💻', completedDates: [] }
  ],
  maintenance: [
    {
      id: 'm-1',
      name: 'Ganti Oli Motor',
      intervalDays: 60,
      lastDoneDate: getTodayKey(),
      note: 'Setiap ~2.000 km'
    },
    {
      id: 'm-2',
      name: 'Bayar Kos / Wi-Fi',
      intervalDays: 30,
      lastDoneDate: getTodayKey(),
      note: 'Rutin bulanan'
    },
    {
      id: 'm-3',
      name: 'Bersihkan Kipas Laptop',
      intervalDays: 90,
      lastDoneDate: getTodayKey(),
      note: 'Cek debu & thermal'
    }
  ]
};

function calcStreak(dates: string[]): number {
  const set = new Set(dates);
  let streak = 0;
  const d = new Date();
  if (!set.has(getTodayKey(d))) {
    d.setDate(d.getDate() - 1);
  }
  while (set.has(getTodayKey(d))) {
    streak += 1;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

export const LifeTrackerTool: React.FC = () => {
  const [store, setStore] = useState<LifeStore>(() => {
    const raw = localStorage.getItem(STORAGE_KEYS.LIFE);
    if (!raw) return DEFAULT_LIFE;
    const parsed = readStorage<Partial<LifeStore>>(STORAGE_KEYS.LIFE, DEFAULT_LIFE);
    return {
      habits: Array.isArray(parsed.habits) ? parsed.habits : [],
      maintenance: Array.isArray(parsed.maintenance) ? parsed.maintenance : []
    };
  });

  const [tab, setTab] = useState<'habits' | 'maint'>('habits');
  const [habitName, setHabitName] = useState('');
  const [habitEmoji, setHabitEmoji] = useState('✨');

  const [maintName, setMaintName] = useState('');
  const [maintDays, setMaintDays] = useState('30');
  const [maintNote, setMaintNote] = useState('');

  const today = getTodayKey();

  useEffect(() => {
    writeStorage(STORAGE_KEYS.LIFE, store);
  }, [store]);

  const last7 = useMemo(() => {
    const arr: Array<{ key: string; day: string; num: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      arr.push({
        key: getTodayKey(d),
        day: d.toLocaleDateString('id-ID', { weekday: 'narrow' }),
        num: d.getDate()
      });
    }
    return arr;
  }, []);

  const toggleHabitDate = (id: string, dateKey: string) => {
    setStore((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => {
        if (h.id !== id) return h;
        const exists = h.completedDates.includes(dateKey);
        return {
          ...h,
          completedDates: exists
            ? h.completedDates.filter((d) => d !== dateKey)
            : [...h.completedDates, dateKey]
        };
      })
    }));
  };

  const addHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!habitName.trim()) return;
    setStore((prev) => ({
      ...prev,
      habits: [
        ...prev.habits,
        {
          id: `${Date.now()}`,
          name: habitName.trim(),
          emoji: habitEmoji || '✨',
          completedDates: []
        }
      ]
    }));
    setHabitName('');
  };

  const deleteHabit = (id: string) => {
    setStore((prev) => ({
      ...prev,
      habits: prev.habits.filter((h) => h.id !== id)
    }));
  };

  const addMaint = (e: React.FormEvent) => {
    e.preventDefault();
    if (!maintName.trim()) return;
    const days = Math.max(1, Number(maintDays) || 30);
    setStore((prev) => ({
      ...prev,
      maintenance: [
        {
          id: `${Date.now()}`,
          name: maintName.trim(),
          intervalDays: days,
          lastDoneDate: today,
          note: maintNote.trim() || undefined
        },
        ...prev.maintenance
      ]
    }));
    setMaintName('');
    setMaintNote('');
  };

  const markMaintDoneToday = (id: string) => {
    setStore((prev) => ({
      ...prev,
      maintenance: prev.maintenance.map((m) =>
        m.id === id ? { ...m, lastDoneDate: today } : m
      )
    }));
  };

  const deleteMaint = (id: string) => {
    setStore((prev) => ({
      ...prev,
      maintenance: prev.maintenance.filter((m) => m.id !== id)
    }));
  };

  const todayDone = store.habits.filter((h) => h.completedDates.includes(today)).length;
  const pct = store.habits.length > 0 ? Math.round((todayDone / store.habits.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setTab('habits')}
          className={`inline-flex shrink-0 items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition ${
            tab === 'habits'
              ? 'bg-amber-500 text-white shadow-sm'
              : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          <CalendarCheck2 className="h-4 w-4" />
          <span>Habit Streak ({todayDone}/{store.habits.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('maint')}
          className={`inline-flex shrink-0 items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition ${
            tab === 'maint'
              ? 'bg-amber-500 text-white shadow-sm'
              : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          <Wrench className="h-4 w-4" />
          <span>Kapan Terakhir...? ({store.maintenance.length})</span>
        </button>
      </div>

      {tab === 'habits' && (
        <div className="space-y-5">
          {/* Progress Bar */}
          <div className="rounded-3xl border border-amber-200/80 bg-gradient-to-r from-amber-50 to-orange-50 p-5 dark:border-amber-500/30 dark:from-amber-950/30 dark:to-orange-950/20">
            <div className="mb-2 flex items-center justify-between text-xs font-extrabold text-amber-800 dark:text-amber-300">
              <span>Progres Habit Hari Ini</span>
              <span>{todayDone} dari {store.habits.length} selesai ({pct}%)</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-white/80 dark:bg-slate-900/70">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {/* Add Habit */}
          <form
            onSubmit={addHabit}
            className="flex flex-wrap gap-2 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
          >
            <select
              value={habitEmoji}
              onChange={(e) => setHabitEmoji(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-base dark:border-slate-700 dark:bg-slate-800"
            >
              {['✨', '💧', '🏃', '💻', '📚', '🧘', '🛌', '🥗'].map((em) => (
                <option key={em} value={em}>
                  {em}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={habitName}
              onChange={(e) => setHabitName(e.target.value)}
              placeholder="Tambah kebiasaan baru..."
              className="flex-1 min-w-[160px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-white hover:bg-amber-600"
            >
              <Plus className="h-4 w-4" /> Tambah
            </button>
          </form>

          {/* 7-day Habit Cards */}
          <div className="space-y-3">
            {store.habits.map((h) => {
              const streak = calcStreak(h.completedDates);
              return (
                <div
                  key={h.id}
                  className="flex flex-col gap-3 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between sm:justify-start gap-3">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{h.emoji}</span>
                      <div>
                        <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                          {h.name}
                        </p>
                        <p className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                          <Flame className="h-3.5 w-3.5" /> Streak: {streak} hari
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteHabit(h.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:text-rose-500 sm:hidden"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex w-full items-center justify-between gap-2 sm:w-auto">
                    <div className="grid w-full grid-cols-7 gap-1 sm:w-auto sm:gap-1.5">
                      {last7.map((d) => {
                        const checked = h.completedDates.includes(d.key);
                        const isToday = d.key === today;
                        return (
                          <button
                            key={d.key}
                            type="button"
                            onClick={() => toggleHabitDate(h.id, d.key)}
                            className={`flex h-11 w-full flex-col items-center justify-center rounded-xl text-[10px] font-bold transition sm:w-9 ${
                              checked
                                ? 'bg-amber-500 text-white shadow-2xs'
                                : isToday
                                ? 'border-2 border-amber-400 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            <span>{d.day}</span>
                            {checked ? <Check className="h-3 w-3" /> : <span>{d.num}</span>}
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteHabit(h.id)}
                      className="hidden rounded-lg p-1.5 text-slate-400 hover:text-rose-500 sm:inline-flex"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'maint' && (
        <div className="space-y-5">
          <form
            onSubmit={addMaint}
            className="grid grid-cols-1 gap-2.5 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-2xs sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <input
              type="text"
              value={maintName}
              onChange={(e) => setMaintName(e.target.value)}
              placeholder="Kegiatan (misal: Ganti sikat gigi, oli)"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium sm:col-span-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <input
              type="number"
              min={1}
              value={maintDays}
              onChange={(e) => setMaintDays(e.target.value)}
              placeholder="Interval (hari)"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-600"
            >
              <Plus className="h-4 w-4" /> Tambah
            </button>
            <input
              type="text"
              value={maintNote}
              onChange={(e) => setMaintNote(e.target.value)}
              placeholder="Catatan opsional (misal: pinjamkan charger ke Budi / merek oli)"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs sm:col-span-4 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </form>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {store.maintenance.map((m) => {
              const nowMs = new Date(`${today}T00:00:00`).getTime();
              const lastMs = new Date(`${m.lastDoneDate}T00:00:00`).getTime();
              const elapsed = Number.isNaN(lastMs) ? 0 : Math.max(0, Math.floor((nowMs - lastMs) / 86400000));
              const remaining = m.intervalDays - elapsed;
              const status =
                remaining <= 0
                  ? { label: `Lewat ${Math.abs(remaining)} hari`, cls: 'border-rose-300 bg-rose-50/70 text-rose-700 dark:border-rose-500/40 dark:bg-rose-950/30 dark:text-rose-300' }
                  : remaining <= 5
                  ? { label: `Segera (${remaining} hari lagi)`, cls: 'border-amber-300 bg-amber-50/70 text-amber-700 dark:border-amber-500/40 dark:bg-amber-950/30 dark:text-amber-300' }
                  : { label: `Aman (${remaining} hari lagi)`, cls: 'border-emerald-200 bg-emerald-50/50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/20 dark:text-emerald-300' };

              const barPct = Math.min(100, Math.round((elapsed / m.intervalDays) * 100));

              return (
                <div
                  key={m.id}
                  className={`flex flex-col justify-between rounded-3xl border p-5 shadow-2xs ${status.cls}`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[10px] font-extrabold dark:bg-slate-900/70">
                        {status.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteMaint(m.id)}
                        className="rounded-lg p-1 opacity-60 hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <h4 className="mt-3 text-base font-extrabold text-slate-900 dark:text-white">
                      {m.name}
                    </h4>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                      Terakhir: <strong>{elapsed === 0 ? 'Hari ini' : `${elapsed} hari lalu`}</strong> ({m.lastDoneDate}) • Tiap {m.intervalDays} hari
                    </p>
                    {m.note && (
                      <p className="mt-1.5 text-[11px] italic text-slate-500 dark:text-slate-400">
                        {m.note}
                      </p>
                    )}

                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/70 dark:bg-slate-900/60">
                      <div
                        className={`h-full rounded-full ${
                          remaining <= 0 ? 'bg-rose-500' : remaining <= 5 ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => markMaintDoneToday(m.id)}
                    className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Baru Dilakukan (Reset)
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

