import React, { useState } from 'react';
import { Calculator, Clock, Banknote } from 'lucide-react';

const CURRENCY_RATES_TO_IDR: Record<string, { label: string; rate: number }> = {
  IDR: { label: 'IDR — Rupiah Indonesia', rate: 1 },
  USD: { label: 'USD — Dolar Amerika Serikat', rate: 15850 },
  EUR: { label: 'EUR — Euro Eropa', rate: 17100 },
  SGD: { label: 'SGD — Dolar Singapura', rate: 11850 },
  MYR: { label: 'MYR — Ringgit Malaysia', rate: 3580 },
  JPY: { label: 'JPY — Yen Jepang', rate: 105 },
  SAR: { label: 'SAR — Riyal Arab Saudi', rate: 4225 }
};

const WORLD_ZONES = [
  { city: 'Jakarta (WIB)', offset: 7 },
  { city: 'Bali / Makassar (WITA)', offset: 8 },
  { city: 'Jayapura (WIT)', offset: 9 },
  { city: 'Singapura / Kuala Lumpur', offset: 8 },
  { city: 'Tokyo (JST)', offset: 9 },
  { city: 'London / UTC', offset: 0 },
  { city: 'New York (EST)', offset: -5 }
];

export const UnitConverterTool: React.FC = () => {
  // Currency state
  const [amount, setAmount] = useState<number>(100);
  const [fromCurr, setFromCurr] = useState<string>('USD');
  const [toCurr, setToCurr] = useState<string>('IDR');

  // Unit state (Data storage MB/GB/TB & Length)
  const [unitCategory, setUnitCategory] = useState<'data' | 'length' | 'weight'>('data');
  const [unitVal, setUnitVal] = useState<number>(1);

  // Timezone slider (WIB hour 0..23)
  const [wibHour, setWibHour] = useState<number>(14);

  const convertedCurrency =
    (amount * CURRENCY_RATES_TO_IDR[fromCurr].rate) /
    CURRENCY_RATES_TO_IDR[toCurr].rate;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* 1. Currency Calculator */}
      <div className="lg:col-span-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <Banknote className="h-5 w-5 text-amber-500" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Kalkulator Kurs Mata Uang Instan
          </h3>
        </div>

        <div>
          <label className="text-xs font-bold text-slate-500">Nominal</label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] font-bold text-slate-500">Dari Mata Uang</label>
            <select
              value={fromCurr}
              onChange={(e) => setFromCurr(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
            >
              {Object.entries(CURRENCY_RATES_TO_IDR).map(([code, info]) => (
                <option key={code} value={code}>
                  {info.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-500">Ke Mata Uang</label>
            <select
              value={toCurr}
              onChange={(e) => setToCurr(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
            >
              {Object.entries(CURRENCY_RATES_TO_IDR).map(([code, info]) => (
                <option key={code} value={code}>
                  {info.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="rounded-2xl bg-gradient-to-r from-amber-500/10 to-yellow-500/10 border border-amber-200/70 p-4 dark:border-amber-500/20">
          <p className="text-xs text-slate-500">Hasil Konversi:</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-600 dark:text-amber-400">
            {convertedCurrency.toLocaleString('id-ID', {
              maximumFractionDigits: 2
            })}{' '}
            {toCurr}
          </p>
        </div>
      </div>

      {/* 2. Digital & Physical Unit Converter */}
      <div className="lg:col-span-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Calculator className="h-5 w-5 text-indigo-500" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Konversi Satuan Digital & Fisik
            </h3>
          </div>
          <div className="flex gap-1">
            {[
              { id: 'data', label: 'Data (GB/MB)' },
              { id: 'length', label: 'Panjang (m/km)' },
              { id: 'weight', label: 'Berat (kg/gr)' }
            ].map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setUnitCategory(c.id as any)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                  unitCategory === c.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs font-bold text-slate-500">
            Nilai Dasar ({unitCategory === 'data' ? 'Gigabyte / GB' : unitCategory === 'length' ? 'Meter / m' : 'Kilogram / kg'})
          </label>
          <input
            type="number"
            value={unitVal}
            onChange={(e) => setUnitVal(Number(e.target.value))}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {unitCategory === 'data' &&
            [
              { label: 'Kilobyte (KB)', val: unitVal * 1024 * 1024 },
              { label: 'Megabyte (MB)', val: unitVal * 1024 },
              { label: 'Terabyte (TB)', val: unitVal / 1024 }
            ].map((u) => (
              <div
                key={u.label}
                className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/50"
              >
                <p className="text-[11px] text-slate-500">{u.label}</p>
                <p className="mt-0.5 font-mono text-sm font-bold text-slate-900 dark:text-white">
                  {u.val.toLocaleString('id-ID', { maximumFractionDigits: 4 })}
                </p>
              </div>
            ))}

          {unitCategory === 'length' &&
            [
              { label: 'Sentimeter (cm)', val: unitVal * 100 },
              { label: 'Kilometer (km)', val: unitVal / 1000 },
              { label: 'Inci (inch)', val: unitVal * 39.3701 }
            ].map((u) => (
              <div
                key={u.label}
                className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/50"
              >
                <p className="text-[11px] text-slate-500">{u.label}</p>
                <p className="mt-0.5 font-mono text-sm font-bold text-slate-900 dark:text-white">
                  {u.val.toLocaleString('id-ID', { maximumFractionDigits: 3 })}
                </p>
              </div>
            ))}

          {unitCategory === 'weight' &&
            [
              { label: 'Gram (g)', val: unitVal * 1000 },
              { label: 'Miligram (mg)', val: unitVal * 1_000_000 },
              { label: 'Pound (lbs)', val: unitVal * 2.20462 }
            ].map((u) => (
              <div
                key={u.label}
                className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/50"
              >
                <p className="text-[11px] text-slate-500">{u.label}</p>
                <p className="mt-0.5 font-mono text-sm font-bold text-slate-900 dark:text-white">
                  {u.val.toLocaleString('id-ID', { maximumFractionDigits: 2 })}
                </p>
              </div>
            ))}
        </div>
      </div>

      {/* 3. World Timezone Meeting Planner */}
      <div className="lg:col-span-12 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Pencocok Jam Rapat Lintas Zona Waktu (WIB / WITA / WIT / Global)
            </h3>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-slate-500">
              Geser Jam Patokan WIB: <strong className="text-emerald-600">{wibHour.toString().padStart(2, '0')}:00 WIB</strong>
            </span>
            <input
              type="range"
              min={0}
              max={23}
              value={wibHour}
              onChange={(e) => setWibHour(Number(e.target.value))}
              className="w-40 accent-emerald-600"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {WORLD_ZONES.map((z) => {
            const utcHour = (wibHour - 7 + 24) % 24;
            const localHour = (utcHour + z.offset + 24) % 24;
            const isWorkHour = localHour >= 8 && localHour <= 18;
            return (
              <div
                key={z.city}
                className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/40"
              >
                <p className="truncate text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {z.city}
                </p>
                <p className="mt-1 font-mono text-xl font-extrabold text-slate-900 dark:text-white">
                  {localHour.toString().padStart(2, '0')}:00
                </p>
                <span
                  className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    isWorkHour
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {isWorkHour ? 'Jam Kerja' : 'Malam / Istirahat'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

