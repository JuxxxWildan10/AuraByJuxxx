export const STORAGE_KEYS = {
  VAULT: 'aura-v2-vault',
  EXPENSES: 'aura-v2-expenses',
  FOCUS: 'aura-v2-focus',
  LIFE: 'aura-v2-life',
  RUNS: 'aura-v2-runs',
  RUN_ACTIVE: 'aura-v2-run-active',
  PINNED: 'auratools-pinned',
  THEME: 'auratools-theme'
} as const;

export const PERSONAL_DATA_EVENT = 'aura-personal-data-changed';

export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthKey(date = new Date()): string {
  return getTodayKey(date).slice(0, 7);
}

export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent(PERSONAL_DATA_EVENT, { detail: { key } }));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function formatRupiah(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const formatted = new Intl.NumberFormat('id-ID').format(abs);
  return amount < 0 ? `-Rp${formatted}` : `Rp${formatted}`;
}

export interface BackupPayload {
  app: string;
  version: string;
  exportedAt: string;
  data: Record<string, string | null>;
}

export function getStorageUsageBytes(): number {
  let total = 0;
  Object.values(STORAGE_KEYS).forEach((key) => {
    const val = localStorage.getItem(key);
    if (val) {
      total += (key.length + val.length) * 2;
    }
  });
  return total;
}

export function exportAllPersonalData(): BackupPayload {
  const data: Record<string, string | null> = {};
  Object.values(STORAGE_KEYS).forEach((key) => {
    data[key] = localStorage.getItem(key);
  });

  const payload: BackupPayload = {
    app: 'Aura By Juxxx',
    version: '2.0',
    exportedAt: new Date().toISOString(),
    data
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `aura-backup-${getTodayKey()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  return payload;
}

export function importAllPersonalData(jsonText: string): {
  ok: boolean;
  message: string;
  restoredKeys: number;
} {
  try {
    const parsed = JSON.parse(jsonText) as Partial<BackupPayload>;
    if (!parsed || typeof parsed !== 'object' || !parsed.data || typeof parsed.data !== 'object') {
      return {
        ok: false,
        message: 'Format file backup tidak valid. Pastikan memakai file .json hasil Export dari Aura.',
        restoredKeys: 0
      };
    }

    const allowedKeys = new Set<string>(Object.values(STORAGE_KEYS));
    let restoredKeys = 0;

    Object.entries(parsed.data).forEach(([key, value]) => {
      if (allowedKeys.has(key) && typeof value === 'string') {
        localStorage.setItem(key, value);
        restoredKeys += 1;
      }
    });

    window.dispatchEvent(new CustomEvent(PERSONAL_DATA_EVENT, { detail: { restored: true } }));

    if (restoredKeys === 0) {
      return {
        ok: false,
        message: 'File backup valid, tetapi tidak ada data personal yang cocok untuk dipulihkan.',
        restoredKeys: 0
      };
    }

    return {
      ok: true,
      message: `Berhasil memulihkan ${restoredKeys} modul data personal!`,
      restoredKeys
    };
  } catch {
    return {
      ok: false,
      message: 'Gagal membaca file JSON. Periksa apakah file tidak rusak.',
      restoredKeys: 0
    };
  }
}

export interface PersonalSummary {
  safeDailyBudget: number | null;
  monthSpent: number;
  monthlyBudget: number;
  tasksDone: number;
  tasksTotal: number;
  focusMinutesToday: number;
  habitsDoneToday: number;
  habitsTotal: number;
  overdueMaintCount: number;
  vaultCount: number;
  weeklyRunKm: number;
  totalRuns: number;
}

export function getPersonalSummary(): PersonalSummary {
  const today = getTodayKey();
  const monthKey = getCurrentMonthKey();

  // Vault
  const vault = readStorage<Array<{ id: string }>>(STORAGE_KEYS.VAULT, []);
  const vaultCount = Array.isArray(vault) ? vault.length : 0;

  // Expenses
  const expenseData = readStorage<{
    monthlyBudget?: number;
    transactions?: Array<{ type: 'expense' | 'income'; amount: number; date: string }>;
  }>(STORAGE_KEYS.EXPENSES, {});
  const monthlyBudget = typeof expenseData.monthlyBudget === 'number' ? expenseData.monthlyBudget : 1500000;
  const transactions = Array.isArray(expenseData.transactions) ? expenseData.transactions : [];
  const monthSpent = transactions
    .filter((t) => t.type === 'expense' && typeof t.date === 'string' && t.date.startsWith(monthKey))
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const remainingDays = Math.max(1, daysInMonth - now.getDate() + 1);
  const safeDailyBudget = monthlyBudget > 0 ? Math.floor((monthlyBudget - monthSpent) / remainingDays) : null;

  // Focus
  const focusData = readStorage<{
    tasks?: Array<{ done: boolean; date: string }>;
    sessions?: Record<string, number>;
  }>(STORAGE_KEYS.FOCUS, {});
  const todayTasks = Array.isArray(focusData.tasks)
    ? focusData.tasks.filter((t) => t.date === today)
    : [];
  const tasksTotal = todayTasks.length;
  const tasksDone = todayTasks.filter((t) => t.done).length;
  const focusMinutesToday = focusData.sessions?.[today] || 0;

  // Life Tracker
  const lifeData = readStorage<{
    habits?: Array<{ completedDates: string[] }>;
    maintenance?: Array<{ lastDoneDate: string; intervalDays: number }>;
  }>(STORAGE_KEYS.LIFE, {});
  const habits = Array.isArray(lifeData.habits) ? lifeData.habits : [];
  const habitsTotal = habits.length;
  const habitsDoneToday = habits.filter(
    (h) => Array.isArray(h.completedDates) && h.completedDates.includes(today)
  ).length;

  const maintenance = Array.isArray(lifeData.maintenance) ? lifeData.maintenance : [];
  const nowMs = new Date(`${today}T00:00:00`).getTime();
  const overdueMaintCount = maintenance.filter((m) => {
    const lastMs = new Date(`${m.lastDoneDate}T00:00:00`).getTime();
    if (Number.isNaN(lastMs)) return false;
    const elapsedDays = Math.floor((nowMs - lastMs) / 86400000);
    return elapsedDays >= m.intervalDays;
  }).length;

  // Runs (Aura Run)
  const runData = readStorage<{
    activities?: Array<{ startedAt: string; distanceMeters: number }>;
  }>(STORAGE_KEYS.RUNS, {});
  const activities = Array.isArray(runData.activities) ? runData.activities : [];
  const totalRuns = activities.length;
  const sevenDaysAgoMs = Date.now() - 7 * 86400000;
  const weeklyRunKm = activities
    .filter((a) => {
      const ts = new Date(a.startedAt).getTime();
      return !Number.isNaN(ts) && ts >= sevenDaysAgoMs;
    })
    .reduce((sum, a) => sum + (Number(a.distanceMeters) || 0) / 1000, 0);

  return {
    safeDailyBudget,
    monthSpent,
    monthlyBudget,
    tasksDone,
    tasksTotal,
    focusMinutesToday,
    habitsDoneToday,
    habitsTotal,
    overdueMaintCount,
    vaultCount,
    weeklyRunKm,
    totalRuns
  };
}

