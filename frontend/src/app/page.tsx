'use client';

import {
  IconBarcode,
  IconBrandWhatsapp,
  IconFileSpreadsheet,
  IconPlus,
  IconWallet,
} from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppShell } from '@/components/AppShell';
import { ErrorState, LoadingState } from '@/components/StateViews';
import { WhatsappModal } from '@/components/WhatsappModal';
import { apiFetch, downloadExcelReport } from '@/lib/api';
import { formatRupiah } from '@/lib/format';

interface DashboardSummary {
  totalBalance: number;
  drawerBalance: number;
  accounts: Array<{
    id: string;
    code: string;
    name: string;
    type: string;
    balance: number;
  }>;
  agentStats: {
    today: {
      omzet: number;
      grossRevenue: number;
      adminBank: number;
      netProfit: number;
      unpaidDebt: number;
      txCount: number;
    };
    month: {
      omzet: number;
      grossRevenue: number;
      adminBank: number;
      netProfit: number;
      unpaidDebt: number;
      txCount: number;
    };
  };
  physicalStats: {
    today: {
      grossRevenue: number;
      netProfit: number;
      unpaidDebt: number;
      txCount: number;
    };
    month: {
      grossRevenue: number;
      netProfit: number;
      unpaidDebt: number;
      txCount: number;
    };
  };
  operationalExpense?: { today: number; month: number };
  dailyChart: Array<{
    date: string;
    agentProfit: number;
    physicalProfit: number;
    omzet: number;
  }>;
}

export default function DashboardPage() {
  const [waOpen, setWaOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const summaryQuery = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: () => apiFetch<DashboardSummary>('/dashboard/summary'),
  });

  const handleExport = async () => {
    setExporting(true);
    try {
      await downloadExcelReport();
    } finally {
      setExporting(false);
    }
  };

  const data = summaryQuery.data;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header & Quick Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Dashboard Operasional
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Ringkasan posisi saldo rekening, transaksi agen BRILink, dan kasir fisik.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/transaksi-agen?new=1"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0F4C81] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0c3d68] dark:bg-blue-600 dark:hover:bg-blue-700"
            >
              <IconPlus className="h-4 w-4" />
              <span>Transaksi Agen</span>
            </Link>
            <Link
              href="/kasir-fisik"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <IconBarcode className="h-4 w-4" />
              <span>Kasir Fisik</span>
            </Link>
            <button
              type="button"
              onClick={handleExport}
              disabled={exporting}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <IconFileSpreadsheet className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              <span>{exporting ? 'Mengunduh...' : 'Export Excel'}</span>
            </button>
            <button
              type="button"
              onClick={() => setWaOpen(true)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#15803D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#166534]"
            >
              <IconBrandWhatsapp className="h-4 w-4" />
              <span>Laporan WA</span>
            </button>
          </div>
        </div>

        {summaryQuery.isLoading && <LoadingState label="Memuat dashboard toko..." />}

        {summaryQuery.isError && (
          <ErrorState
            message={
              summaryQuery.error instanceof Error
                ? summaryQuery.error.message
                : 'Gagal memuat ringkasan dashboard'
            }
            onRetry={() => summaryQuery.refetch()}
          />
        )}

        {data && (
          <>
            {/* Section 1: Saldo Semua Akun (Widescreen Grid without awkward horizontal scroll) */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Saldo Akun & Laci Kas
                </h2>
                <Link
                  href="/akun-kas"
                  className="text-xs font-semibold text-[#0F4C81] hover:underline dark:text-blue-400"
                >
                  Kelola & Pindah Saldo
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
                <div className="col-span-2 rounded-xl border border-[#0F4C81]/30 bg-[#0F4C81] p-4 text-white sm:col-span-1 dark:border-blue-500/40 dark:bg-blue-700">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-blue-100">
                      Total Semua Akun
                    </span>
                    <IconWallet className="h-4 w-4 text-blue-200" />
                  </div>
                  <div className="money-val mt-2 text-xl font-bold">
                    {formatRupiah(data.totalBalance)}
                  </div>
                  <div className="mt-1 text-xs text-blue-100">
                    {data.accounts.length} akun aktif
                  </div>
                </div>

                {data.accounts.map((acc) => (
                  <div
                    key={acc.id}
                    className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
                        {acc.name}
                      </span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                        {acc.type}
                      </span>
                    </div>
                    <div className="money-val mt-2 text-base font-bold text-slate-900 dark:text-slate-100">
                      {formatRupiah(acc.balance)}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Section 2: Pendapatan Agen */}
            <section className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Pendapatan Agen (BRILink & PPOB)
              </h2>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                <KpiPairCard
                  label="Omzet"
                  today={formatRupiah(data.agentStats.today.omzet)}
                  month={formatRupiah(data.agentStats.month.omzet)}
                />
                <KpiPairCard
                  label="Pendapatan Kotor"
                  today={formatRupiah(data.agentStats.today.grossRevenue)}
                  month={formatRupiah(data.agentStats.month.grossRevenue)}
                />
                <KpiPairCard
                  label="Admin Bank / Provider"
                  today={formatRupiah(data.agentStats.today.adminBank)}
                  month={formatRupiah(data.agentStats.month.adminBank)}
                />
                <KpiPairCard
                  label="Pendapatan Bersih"
                  today={formatRupiah(data.agentStats.today.netProfit)}
                  month={formatRupiah(data.agentStats.month.netProfit)}
                  tone="profit"
                />
                <KpiPairCard
                  label="Hutang Belum Lunas"
                  today={formatRupiah(data.agentStats.today.unpaidDebt)}
                  month={formatRupiah(data.agentStats.month.unpaidDebt)}
                  tone="danger"
                />
                <KpiPairCard
                  label="Jumlah Transaksi"
                  today={`${data.agentStats.today.txCount} trx`}
                  month={`${data.agentStats.month.txCount} trx`}
                />
              </div>
            </section>

            {/* Section 3: Pendapatan Fisik */}
            <section className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Pendapatan Kasir Fisik (Barang Konter)
              </h2>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <KpiPairCard
                  label="Pendapatan Kotor"
                  today={formatRupiah(data.physicalStats.today.grossRevenue)}
                  month={formatRupiah(data.physicalStats.month.grossRevenue)}
                />
                <KpiPairCard
                  label="Keuntungan Bersih"
                  today={formatRupiah(data.physicalStats.today.netProfit)}
                  month={formatRupiah(data.physicalStats.month.netProfit)}
                  tone="profit"
                />
                <KpiPairCard
                  label="Hutang Belum Lunas"
                  today={formatRupiah(data.physicalStats.today.unpaidDebt)}
                  month={formatRupiah(data.physicalStats.month.unpaidDebt)}
                  tone="danger"
                />
                <KpiPairCard
                  label="Nota Penjualan"
                  today={`${data.physicalStats.today.txCount} nota`}
                  month={`${data.physicalStats.month.txCount} nota`}
                />
              </div>
            </section>

            {data.operationalExpense && (
              <section className="space-y-3">
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Profit Toko Setelah Biaya Operasional
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <KpiPairCard
                    label="Total Profit (Agen + Barang)"
                    today={formatRupiah(data.agentStats.today.netProfit + data.physicalStats.today.netProfit)}
                    month={formatRupiah(data.agentStats.month.netProfit + data.physicalStats.month.netProfit)}
                  />
                  <KpiPairCard
                    label="Biaya Operasional"
                    today={formatRupiah(data.operationalExpense.today)}
                    month={formatRupiah(data.operationalExpense.month)}
                    tone="danger"
                  />
                  <KpiPairCard
                    label="Profit Bersih Toko"
                    today={formatRupiah(data.agentStats.today.netProfit + data.physicalStats.today.netProfit - data.operationalExpense.today)}
                    month={formatRupiah(data.agentStats.month.netProfit + data.physicalStats.month.netProfit - data.operationalExpense.month)}
                    tone="profit"
                  />
                </div>
              </section>
            )}

            {/* Section 4: Grafik Arus Kas & Profit 14 Hari */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Grafik Keuntungan Harian (14 Hari Terakhir)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Perbandingan profit bersih Transaksi Agen dan Kasir Fisik
                  </p>
                </div>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.dailyChart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.25} />
                    <XAxis
                      dataKey="date"
                      tickFormatter={(val: string) => val.slice(5)}
                      tick={{ fontSize: 12 }}
                    />
                    <YAxis
                      tickFormatter={(val: number) =>
                        val >= 1000 ? `${Math.round(val / 1000)}rb` : String(val)
                      }
                      tick={{ fontSize: 12 }}
                      width={55}
                    />
                    <Tooltip
                      formatter={(val: unknown) => formatRupiah(Number(val ?? 0))}
                      labelFormatter={(label) => `Tanggal ${String(label)}`}
                    />
                    <Legend />
                    <Bar
                      dataKey="agentProfit"
                      name="Profit Agen"
                      fill="#0F4C81"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="physicalProfit"
                      name="Profit Kasir Fisik"
                      fill="#15803D"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </>
        )}
      </div>

      <WhatsappModal open={waOpen} onClose={() => setWaOpen(false)} />
    </AppShell>
  );
}

function KpiPairCard({
  label,
  today,
  month,
  tone = 'default',
}: {
  label: string;
  today: string;
  month: string;
  tone?: 'default' | 'profit' | 'danger';
}) {
  const valueClass =
    tone === 'profit'
      ? 'text-[#15803D] dark:text-emerald-400'
      : tone === 'danger'
        ? 'text-[#B91C1C] dark:text-red-400'
        : 'text-slate-900 dark:text-slate-100';

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
        {label}
      </div>
      <div className="mt-2.5 space-y-2">
        <div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Hari ini
          </div>
          <div className={`money-val text-base font-bold ${valueClass}`}>
            {today}
          </div>
        </div>
        <div className="border-t border-slate-100 pt-2 dark:border-slate-800">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Bulan ini
          </div>
          <div className={`money-val text-sm font-semibold ${valueClass}`}>
            {month}
          </div>
        </div>
      </div>
    </div>
  );
}
