'use client';

import { IconRotate } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { formatRupiah } from '@/lib/format';

interface CashAccount {
  id: string;
  code: string;
  name: string;
  balance: number;
}

const DENOMINATIONS = [
  100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100,
];

export default function KalkulatorPage() {
  const [counts, setCounts] = useState<Record<number, number>>({});

  const accountsQuery = useQuery({
    queryKey: ['cash-accounts'],
    queryFn: () => apiFetch<CashAccount[]>('/cash-accounts'),
  });

  const laci = accountsQuery.data?.find((a) => a.code === 'LACI_CASH');
  const systemBalance = laci ? Number(laci.balance) : 0;

  const updateCount = (denom: number, delta: number) => {
    setCounts((prev) => ({
      ...prev,
      [denom]: Math.max(0, (prev[denom] ?? 0) + delta),
    }));
  };

  const setDirectCount = (denom: number, val: string) => {
    const n = parseInt(val.replace(/\D/g, '') || '0', 10);
    setCounts((prev) => ({ ...prev, [denom]: Math.max(0, n) }));
  };

  const totalFisik = DENOMINATIONS.reduce(
    (sum, d) => sum + d * (counts[d] ?? 0),
    0,
  );
  const diff = totalFisik - systemBalance;

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Kalkulator Tunai Laci Kas
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Hitung pecahan uang kertas & koin fisik lalu cocokkan langsung dengan saldo Laci Kas sistem.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCounts({})}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#B91C1C] px-4 py-2 text-sm font-semibold text-white hover:bg-red-800"
          >
            <IconRotate className="h-4 w-4" />
            <span>Reset Hitungan</span>
          </button>
        </div>

        {/* Summary Comparison Strip */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Saldo Laci Kas (Sistem)
            </div>
            <div className="money-val mt-1.5 text-xl font-bold text-[#0F4C81] dark:text-blue-400">
              {formatRupiah(systemBalance)}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Total Uang Fisik Dihitung
            </div>
            <div className="money-val mt-1.5 text-xl font-bold text-slate-900 dark:text-slate-100">
              {formatRupiah(totalFisik)}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Selisih (Fisik vs Sistem)
            </div>
            <div
              className={`money-val mt-1.5 text-xl font-bold ${
                diff === 0
                  ? 'text-[#15803D] dark:text-emerald-400'
                  : 'text-[#B91C1C] dark:text-red-400'
              }`}
            >
              {diff === 0
                ? 'Pas / Klop (Rp 0)'
                : `${diff > 0 ? 'Lebih ' : 'Kurang '}${formatRupiah(Math.abs(diff))}`}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:col-span-8">
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {DENOMINATIONS.map((denom) => {
                const qty = counts[denom] ?? 0;
                const subtotal = denom * qty;
                return (
                  <div
                    key={denom}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="money-val w-28 text-sm font-bold text-slate-900 dark:text-slate-100">
                      {formatRupiah(denom)}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateCount(denom, -1)}
                        className="min-h-[36px] rounded border border-slate-300 px-2.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                      >
                        -1
                      </button>
                      <button
                        type="button"
                        onClick={() => updateCount(denom, 1)}
                        className="min-h-[36px] rounded border border-slate-300 px-2.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                      >
                        +1
                      </button>
                      <button
                        type="button"
                        onClick={() => updateCount(denom, 5)}
                        className="min-h-[36px] rounded border border-slate-300 px-2.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                      >
                        +5
                      </button>
                      <button
                        type="button"
                        onClick={() => updateCount(denom, 10)}
                        className="min-h-[36px] rounded border border-slate-300 px-2.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                      >
                        +10
                      </button>
                      <input
                        type="number"
                        min={0}
                        aria-label={`Jumlah lembar ${formatRupiah(denom)}`}
                        value={qty}
                        onChange={(e) => setDirectCount(denom, e.target.value)}
                        className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-center text-sm font-semibold dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>

                    <div className="money-val min-w-[120px] text-right text-sm font-semibold text-slate-700 dark:text-slate-300">
                      {formatRupiah(subtotal)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Rincian Pecahan Terisi
            </h2>
            <div className="mt-3 space-y-2 text-sm">
              {DENOMINATIONS.filter((d) => (counts[d] ?? 0) > 0).length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Belum ada pecahan dimasukkan.
                </p>
              ) : (
                DENOMINATIONS.filter((d) => (counts[d] ?? 0) > 0).map((d) => (
                  <div key={d} className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-300">
                      {formatRupiah(d)} x {counts[d]}
                    </span>
                    <span className="money-val font-semibold">
                      {formatRupiah(d * (counts[d] ?? 0))}
                    </span>
                  </div>
                ))
              )}
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-4 dark:border-slate-800">
              <span className="font-bold">Total Fisik</span>
              <span className="money-val text-lg font-bold text-[#0F4C81] dark:text-blue-400">
                {formatRupiah(totalFisik)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
