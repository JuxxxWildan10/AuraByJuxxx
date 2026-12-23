import React, { useEffect, useMemo, useState } from 'react';
import {
  Wallet,
  Plus,
  Trash2,
  Download,
  RefreshCw,
  Users,
  Copy,
  Check,
  TrendingDown,
  TrendingUp,
  CalendarClock,
  Pencil
} from 'lucide-react';
import {
  STORAGE_KEYS,
  formatRupiah,
  getCurrentMonthKey,
  getTodayKey,
  readStorage,
  writeStorage
} from '../../utils/personalStorage';

interface Transaction {
  id: string;
  title: string;
  amount: number;
  type: 'expense' | 'income';
  category: string;
  method: string;
  date: string;
  createdAt: string;
}

interface Subscription {
  id: string;
  name: string;
  amount: number;
  dueDay: number;
}

interface ExpenseStore {
  monthlyBudget: number;
  transactions: Transaction[];
  subscriptions: Subscription[];
}

interface ParsedInput {
  title: string;
  amount: number;
  type: 'expense' | 'income';
  category: string;
  method: string;
}

const DEFAULT_STORE: ExpenseStore = {
  monthlyBudget: 1500000,
  transactions: [],
  subscriptions: [
    { id: 'sub-1', name: 'Paket Data / Wi-Fi', amount: 100000, dueDay: 1 },
    { id: 'sub-2', name: 'Langganan Musik / Cloud', amount: 55000, dueDay: 15 }
  ]
};

function parseNaturalEntry(raw: string): ParsedInput | null {
  const input = raw.trim();
  if (!input) return null;

  // Find amount tokens: e.g. +3jt, 22k, 18.5rb, 35000, 1.500.000
  const amountRegex = /(\+)?\s*(\d+(?:[.,]\d+)?)\s*(jt|juta|rb|ribu|k)?\b/i;
  const matches = [...input.matchAll(new RegExp(amountRegex.source, 'gi'))];
  if (matches.length === 0) return null;

  // Prefer match with suffix or largest numeric value
  const best = matches.reduce((chosen, m) => {
    const chosenHasUnit = Boolean(chosen[3]);
    const currHasUnit = Boolean(m[3]);
    if (currHasUnit && !chosenHasUnit) return m;
    if (chosenHasUnit && !currHasUnit) return chosen;
    const valA = parseFloat(chosen[2].replace(/\./g, '').replace(',', '.')) || 0;
    const valB = parseFloat(m[2].replace(/\./g, '').replace(',', '.')) || 0;
    return valB > valA ? m : chosen;
  }, matches[0]);

  const hasPlus = best[1] === '+';
  let numStr = best[2];
  const unit = (best[3] || '').toLowerCase();

  let amount = 0;
  if (unit === 'jt' || unit === 'juta') {
    amount = parseFloat(numStr.replace(',', '.')) * 1_000_000;
  } else if (unit === 'rb' || unit === 'ribu' || unit === 'k') {
    amount = parseFloat(numStr.replace(',', '.')) * 1_000;
  } else {
    // Plain number, treat "." as thousands separator if 3 digits after dot
    if (/^\d{1,3}(\.\d{3})+$/.test(numStr)) {
      numStr = numStr.replace(/\./g, '');
    } else {
      numStr = numStr.replace(',', '.');
    }
    amount = parseFloat(numStr);
  }

  amount = Math.round(amount);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const lower = input.toLowerCase();

  // Detect payment method
  let method = 'Cash';
  const methodPatterns: Array<[RegExp, string]> = [
    [/\bqris\b/i, 'QRIS'],
    [/\b(cash|tunai)\b/i, 'Cash'],
    [/\b(gopay|go-pay)\b/i, 'GoPay'],
    [/\bovo\b/i, 'OVO'],
    [/\bdana\b/i, 'DANA'],
    [/\b(shopeepay|spay)\b/i, 'ShopeePay'],
    [/\b(bca|bri|bni|mandiri|seabank|jago|transfer|tf)\b/i, 'Transfer']
  ];
  for (const [re, label] of methodPatterns) {
    if (re.test(lower)) {
      method = label;
      break;
    }
  }

  // Detect income vs expense
  const incomeRegex = /\b(gaji|bonus|masuk|uang saku|kiriman|refund|freelance|profit|pendapatan)\b/i;
  const isIncome = hasPlus || incomeRegex.test(lower);
  const type: 'expense' | 'income' = isIncome ? 'income' : 'expense';

  // Auto-categorize
  let category = type === 'income' ? 'Pemasukan' : 'Lainnya';
  if (type === 'expense') {
    if (/\b(kopi|coffee|makan|nasi|bakso|mie|teh|minum|ayam|sate|warteg|jajan|snack|boba|roti|sarapan|siang|malam|kafe)\b/i.test(lower)) {
      category = 'Makan & Minum';
    } else if (/\b(bensin|pertalite|pertamax|parkir|ojol|gojek|grab|maxim|tol|kereta|bus|angku|servis|oli)\b/i.test(lower)) {
      category = 'Transport';
    } else if (/\b(kos|kontrakan|listrik|pln|air|wifi|internet|kuota|paket|pulsa|token|langganan|spotify|netflix|chatgpt|cloud)\b/i.test(lower)) {
      category = 'Tagihan & Kos';
    } else if (/\b(beli|baju|sepatu|shopee|tokped|tokopedia|lazada|belanja|sabun|skincare|buku)\b/i.test(lower)) {
      category = 'Belanja';
    } else if (/\b(nonton|bioskop|game|topup|steam|main|liburan|nongkrong)\b/i.test(lower)) {
      category = 'Hiburan';
    } else if (/\b(obat|apotek|dokter|klinik|vitamin|kesehatan|gym)\b/i.test(lower)) {
      category = 'Kesehatan';
    }
  }

  // Clean title by removing amount token and method keywords
  let cleanTitle = input
    .replace(best[0], '')
    .replace(/\b(qris|cash|tunai|gopay|go-pay|ovo|dana|shopeepay|spay|transfer|tf|bca|bri|bni|mandiri|seabank|jago)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleanTitle) cleanTitle = category;
  cleanTitle = cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1);

  return { title: cleanTitle, amount, type, category, method };
}

type SubTab = 'tracker' | 'subs' | 'split';

export const ExpenseTrackerTool: React.FC = () => {
  const [store, setStore] = useState<ExpenseStore>(() => {
    const raw = localStorage.getItem(STORAGE_KEYS.EXPENSES);
    if (!raw) return DEFAULT_STORE;
    const parsed = readStorage<Partial<ExpenseStore>>(STORAGE_KEYS.EXPENSES, DEFAULT_STORE);
    return {
      monthlyBudget: typeof parsed.monthlyBudget === 'number' ? parsed.monthlyBudget : 1500000,
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      subscriptions: Array.isArray(parsed.subscriptions) ? parsed.subscriptions : []
    };
  });

  const [tab, setTab] = useState<SubTab>('tracker');
  const [quickInput, setQuickInput] = useState('');
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState(String(store.monthlyBudget));

  // Subscriptions state
  const [subName, setSubName] = useState('');
  const [subAmount, setSubAmount] = useState('');
  const [subDueDay, setSubDueDay] = useState('1');

  // Split bill state
  const [billTotal, setBillTotal] = useState('150000');
  const [billTaxPct, setBillTaxPct] = useState('10');
  const [billPeopleText, setBillPeopleText] = useState('Aku, Budi, Sari');
  const [billCopied, setBillCopied] = useState(false);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.EXPENSES, store);
  }, [store]);

  const parsedPreview = useMemo(() => parseNaturalEntry(quickInput), [quickInput]);

  const today = getTodayKey();
  const monthKey = getCurrentMonthKey();

  const metrics = useMemo(() => {
    const monthTx = store.transactions.filter((t) => t.date.startsWith(monthKey));
    const monthExpense = monthTx
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
    const monthIncome = monthTx
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const todayExpense = store.transactions
      .filter((t) => t.type === 'expense' && t.date === today)
      .reduce((s, t) => s + t.amount, 0);

    const now = new Date();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const remainingDays = Math.max(1, daysInMonth - now.getDate() + 1);
    const remainingBudget = store.monthlyBudget - monthExpense;
    const safeDaily = Math.floor(remainingBudget / remainingDays);
    const budgetPct = store.monthlyBudget > 0 ? Math.min(100, Math.round((monthExpense / store.monthlyBudget) * 100)) : 0;

    const byCategory = new Map<string, number>();
    monthTx
      .filter((t) => t.type === 'expense')
      .forEach((t) => byCategory.set(t.category, (byCategory.get(t.category) || 0) + t.amount));

    const categoryStats = [...byCategory.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name, total]) => ({
        name,
        total,
        pct: monthExpense > 0 ? Math.round((total / monthExpense) * 100) : 0
      }));

    return {
      monthExpense,
      monthIncome,
      todayExpense,
      remainingBudget,
      remainingDays,
      safeDaily,
      budgetPct,
      categoryStats
    };
  }, [store, monthKey, today]);

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsedPreview) return;

    const newTx: Transaction = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...parsedPreview,
      date: today,
      createdAt: new Date().toISOString()
    };

    setStore((prev) => ({
      ...prev,
      transactions: [newTx, ...prev.transactions]
    }));
    setQuickInput('');
  };

  const handleDeleteTx = (id: string) => {
    setStore((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id)
    }));
  };

  const handleSaveBudget = () => {
    const val = Math.max(0, Math.round(Number(budgetDraft.replace(/\D/g, '')) || 0));
    setStore((prev) => ({ ...prev, monthlyBudget: val }));
    setIsEditingBudget(false);
  };

  const handleExportCsv = () => {
    const header = 'Tanggal,Jenis,Judul,Kategori,Metode,Nominal\n';
    const rows = store.transactions
      .map(
        (t) =>
          `${t.date},${t.type},"${t.title.replace(/"/g, '""')}",${t.category},${t.method},${t.amount}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aura-keuangan-${monthKey}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddSub = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.round(Number(subAmount.replace(/\D/g, '')) || 0);
    const day = Math.min(31, Math.max(1, Number(subDueDay) || 1));
    if (!subName.trim() || amt <= 0) return;

    setStore((prev) => ({
      ...prev,
      subscriptions: [
        ...prev.subscriptions,
        {
          id: `${Date.now()}`,
          name: subName.trim(),
          amount: amt,
          dueDay: day
        }
      ]
    }));
    setSubName('');
    setSubAmount('');
  };

  const handleDeleteSub = (id: string) => {
    setStore((prev) => ({
      ...prev,
      subscriptions: prev.subscriptions.filter((s) => s.id !== id)
    }));
  };

  const totalSubs = store.subscriptions.reduce((s, x) => s + x.amount, 0);

  const getDaysUntilDue = (dueDay: number) => {
    const now = new Date();
    const currentDay = now.getDate();
    if (dueDay >= currentDay) return dueDay - currentDay;
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    return daysInMonth - currentDay + dueDay;
  };

  // Split bill calculation
  const splitCalc = useMemo(() => {
    const base = Math.max(0, Number(billTotal.replace(/\D/g, '')) || 0);
    const taxPct = Math.max(0, Number(billTaxPct) || 0);
    const tax = Math.round((base * taxPct) / 100);
    const grandTotal = base + tax;
    const people = billPeopleText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const count = Math.max(1, people.length);
    const perPerson = Math.ceil(grandTotal / count);
    return { base, tax, grandTotal, people, count, perPerson };
  }, [billTotal, billTaxPct, billPeopleText]);

  const handleCopySplitWa = () => {
    const text = [
      '*Patungan / Split Bill*',
      `Subtotal: ${formatRupiah(splitCalc.base)}`,
      splitCalc.tax > 0 ? `Pajak/Service (${billTaxPct}%): ${formatRupiah(splitCalc.tax)}` : null,
      `*Total: ${formatRupiah(splitCalc.grandTotal)}*`,
      `Dibagi ${splitCalc.count} orang:`,
      ...(splitCalc.people.length > 0
        ? splitCalc.people.map((p) => `- ${p}: *${formatRupiah(splitCalc.perPerson)}*`)
        : [`- Per orang: *${formatRupiah(splitCalc.perPerson)}*`])
    ]
      .filter(Boolean)
      .join('\n');
    navigator.clipboard.writeText(text);
    setBillCopied(true);
    setTimeout(() => setBillCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      {/* Sub Tabs */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'tracker', label: 'Transaksi & Budget', icon: <Wallet className="h-4 w-4" /> },
            { id: 'subs', label: `Langganan (${store.subscriptions.length})`, icon: <RefreshCw className="h-4 w-4" /> },
            { id: 'split', label: 'Split Bill WA', icon: <Users className="h-4 w-4" /> }
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex shrink-0 items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition ${
              tab === item.id
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {tab === 'tracker' && (
        <>
          {/* Hero Safe Daily Budget Card */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="relative min-w-0 overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-700 p-5 text-white shadow-md sm:p-6 lg:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-100">
                    Jatah Aman Hari Ini
                  </p>
                  <p className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
                    {formatRupiah(Math.max(0, metrics.safeDaily))}
                  </p>
                  <p className="mt-1 text-xs text-emerald-100">
                    Sisa {formatRupiah(metrics.remainingBudget)} dibagi {metrics.remainingDays} hari tersisa bulan ini
                    {metrics.safeDaily < 0 ? ' (⚠️ Melebihi budget)' : ''}
                  </p>
                </div>

                {!isEditingBudget ? (
                  <button
                    type="button"
                    onClick={() => {
                      setBudgetDraft(String(store.monthlyBudget));
                      setIsEditingBudget(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-sm hover:bg-white/25"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Budget: {formatRupiah(store.monthlyBudget)}
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={budgetDraft}
                      onChange={(e) => setBudgetDraft(e.target.value)}
                      className="w-32 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-slate-900 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSaveBudget}
                      className="rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white"
                    >
                      OK
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-5">
                <div className="mb-1.5 flex justify-between text-[11px] font-bold text-emerald-100">
                  <span>Terpakai bulan ini ({metrics.budgetPct}%)</span>
                  <span>{formatRupiah(metrics.monthExpense)}</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/20">
                  <div
                    className={`h-full rounded-full transition-all ${
                      metrics.budgetPct >= 90 ? 'bg-rose-400' : 'bg-white'
                    }`}
                    style={{ width: `${metrics.budgetPct}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-1">
              <div className="min-w-0 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-600 dark:text-rose-400">
                  <TrendingDown className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Keluar Hari Ini</span>
                </div>
                <p className="mt-1.5 truncate text-lg font-extrabold text-slate-900 sm:text-xl dark:text-white">
                  {formatRupiah(metrics.todayExpense)}
                </p>
              </div>
              <div className="min-w-0 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                  <TrendingUp className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Masuk Bulan Ini</span>
                </div>
                <p className="mt-1.5 truncate text-lg font-extrabold text-slate-900 sm:text-xl dark:text-white">
                  {formatRupiah(metrics.monthIncome)}
                </p>
              </div>
            </div>
          </div>

          {/* Smart 1-Line Natural Input */}
          <form
            onSubmit={handleQuickSubmit}
            className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
          >
            <label className="mb-2 block text-xs font-extrabold text-slate-800 dark:text-slate-200">
              Catat Cepat 1 Baris (Natural)
            </label>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <input
                type="text"
                value={quickInput}
                onChange={(e) => setQuickInput(e.target.value)}
                placeholder='Contoh: "kopi 22k qris" atau "makan siang 18rb cash" atau "gaji +3jt tf"'
                className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
              />
              <button
                type="submit"
                disabled={!parsedPreview}
                className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 px-5 py-3 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                <span>Catat</span>
              </button>
            </div>

            {parsedPreview ? (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-slate-400">Terbaca:</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-extrabold ${
                    parsedPreview.type === 'income'
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                      : 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                  }`}
                >
                  {parsedPreview.type === 'income' ? '+' : '-'}
                  {formatRupiah(parsedPreview.amount)}
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {parsedPreview.title}
                </span>
                <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-bold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                  {parsedPreview.category}
                </span>
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-bold text-amber-700 dark:bg-amber-950/70 dark:text-amber-300">
                  {parsedPreview.method}
                </span>
              </div>
            ) : (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {['kopi 22k qris', 'makan siang 18rb cash', 'bensin 35k', 'uang saku +500k tf'].map(
                  (sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setQuickInput(sample)}
                      className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-emerald-400 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      {sample}
                    </button>
                  )
                )}
              </div>
            )}
          </form>

          {/* Breakdown + Transaction List */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="min-w-0 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
              <h3 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Breakdown Kategori Bulan Ini
              </h3>
              {metrics.categoryStats.length === 0 ? (
                <p className="text-xs text-slate-400">Belum ada pengeluaran bulan ini.</p>
              ) : (
                <div className="space-y-3">
                  {metrics.categoryStats.map((cat) => (
                    <div key={cat.name}>
                      <div className="mb-1 flex justify-between text-xs font-bold">
                        <span className="text-slate-700 dark:text-slate-300">{cat.name}</span>
                        <span className="text-slate-500">
                          {formatRupiah(cat.total)} ({cat.pct}%)
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500"
                          style={{ width: `${cat.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="min-w-0 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-2xs lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Riwayat Transaksi ({store.transactions.length})
                </h3>
                {store.transactions.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:border-emerald-400 dark:border-slate-700 dark:text-slate-200"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export CSV
                  </button>
                )}
              </div>

              {store.transactions.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  Ketik transaksi pertamamu di kolom 1-baris di atas.
                </p>
              ) : (
                <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                  {store.transactions.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                          {t.title}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {t.date} • {t.category} • {t.method}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={`text-sm font-extrabold ${
                            t.type === 'income'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {t.type === 'income' ? '+' : '-'}
                          {formatRupiah(t.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteTx(t.id)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                          title="Hapus"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {tab === 'subs' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <form
            onSubmit={handleAddSub}
            className="space-y-3 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Tambah Langganan / Tagihan Rutin
            </h3>
            <input
              type="text"
              value={subName}
              onChange={(e) => setSubName(e.target.value)}
              placeholder="Nama (misal: Kos, Spotify, Cloud)"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                inputMode="numeric"
                value={subAmount}
                onChange={(e) => setSubAmount(e.target.value)}
                placeholder="Nominal (Rp)"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <input
                type="number"
                min={1}
                max={31}
                value={subDueDay}
                onChange={(e) => setSubDueDay(e.target.value)}
                placeholder="Tgl (1-31)"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" /> Tambah Langganan
            </button>
          </form>

          <div className="min-w-0 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-2xs lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Daftar Tagihan Bulanan
              </h3>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                Total: {formatRupiah(totalSubs)} / bln
              </span>
            </div>

            <div className="space-y-2.5">
              {store.subscriptions.map((sub) => {
                const daysLeft = getDaysUntilDue(sub.dueDay);
                return (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400">
                        <CalendarClock className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                          {sub.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Tiap tanggal {sub.dueDay} •{' '}
                          <span
                            className={
                              daysLeft <= 3
                                ? 'font-bold text-rose-600 dark:text-rose-400'
                                : 'font-semibold text-emerald-600 dark:text-emerald-400'
                            }
                          >
                            {daysLeft === 0 ? 'Jatuh tempo hari ini!' : `${daysLeft} hari lagi`}
                          </span>
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                        {formatRupiah(sub.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteSub(sub.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === 'split' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Kalkulator Split Bill Cepat
            </h3>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-400">
                  Total Tagihan (Sebelum Pajak/Service)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={billTotal}
                  onChange={(e) => setBillTotal(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-400">
                  Pajak / Service Charge (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={billTaxPct}
                  onChange={(e) => setBillTaxPct(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-400">
                  Nama Peserta (pisahkan dengan koma)
                </label>
                <input
                  type="text"
                  value={billPeopleText}
                  onChange={(e) => setBillPeopleText(e.target.value)}
                  placeholder="Aku, Budi, Sari"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-3xl border border-emerald-200/80 bg-emerald-50/40 p-6 dark:border-emerald-500/30 dark:bg-emerald-950/20">
            <div className="space-y-3">
              <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                Hasil Patungan ({splitCalc.count} Orang)
              </p>
              <div className="text-3xl font-extrabold text-slate-900 dark:text-white">
                {formatRupiah(splitCalc.perPerson)}
                <span className="ml-1 text-sm font-semibold text-slate-500">/ orang</span>
              </div>
              <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                <p>Subtotal: {formatRupiah(splitCalc.base)}</p>
                <p>Pajak/Service ({billTaxPct}%): {formatRupiah(splitCalc.tax)}</p>
                <p className="font-bold text-slate-900 dark:text-white">
                  Grand Total: {formatRupiah(splitCalc.grandTotal)}
                </p>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {splitCalc.people.map((name) => (
                  <span
                    key={name}
                    className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-700 shadow-2xs dark:bg-slate-900 dark:text-slate-200"
                  >
                    {name}: {formatRupiah(splitCalc.perPerson)}
                  </span>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleCopySplitWa}
              className="mt-6 inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
            >
              {billCopied ? (
                <>
                  <Check className="h-4 w-4" /> Ringkasan WA Tersalin!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" /> Salin Ringkasan untuk WhatsApp
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

