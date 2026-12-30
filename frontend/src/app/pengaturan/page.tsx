'use client';

import { IconPlus, IconTrash } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FormEvent, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { Modal } from '@/components/Modal';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';
import { apiFetch, getStoredUser, userCan } from '@/lib/api';
import { formatRupiah } from '@/lib/format';

interface AdminFeeTier {
  id: string;
  serviceCatalogId: string;
  minAmount: number;
  maxAmount: number;
  adminBank: number;
  adminAgent: number;
}

interface ServiceCatalog {
  id: string;
  code: string;
  name: string;
  category: string;
  defaultAdminBank: number;
  defaultAdminAgent: number;
  tiers: AdminFeeTier[];
}

export default function PengaturanTarifPage() {
  const queryClient = useQueryClient();
  const user = getStoredUser();
  const canManageTariffs = userCan(user, 'canManageTariffs');

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [minAmount, setMinAmount] = useState('10000');
  const [maxAmount, setMaxAmount] = useState('500000');
  const [adminBank, setAdminBank] = useState('1000');
  const [adminAgent, setAdminAgent] = useState('4000');

  const catalogsQuery = useQuery({
    queryKey: ['service-catalogs'],
    queryFn: () => apiFetch<ServiceCatalog[]>('/service-catalogs'),
    // Fee & jasa transfer nominalnya bebas, tidak punya tarif.
    select: (list) => list.filter((c) => c.category !== 'FEE'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/admin-fee-tiers', {
        method: 'POST',
        body: JSON.stringify({
          serviceCatalogId: selectedServiceId,
          minAmount: parseInt(minAmount || '0', 10),
          maxAmount: parseInt(maxAmount || '0', 10),
          adminBank: parseInt(adminBank || '0', 10),
          adminAgent: parseInt(adminAgent || '0', 10),
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['service-catalogs'] });
      setModalOpen(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/admin-fee-tiers/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['service-catalogs'] });
    },
  });

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate();
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Pengaturan Tarif Admin Otomatis
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Range nominal menentukan biaya Admin Bank dan Admin Agen otomatis saat kasir input transaksi.
            </p>
          </div>
          {canManageTariffs && catalogsQuery.data?.length ? (
            <button
              type="button"
              onClick={() => {
                setSelectedServiceId(catalogsQuery.data![0].id);
                setModalOpen(true);
              }}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0F4C81] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0c3d68] dark:bg-blue-600"
            >
              <IconPlus className="h-4 w-4" />
              <span>Tambah Tier Tarif</span>
            </button>
          ) : null}
        </div>

        {user && !canManageTariffs && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm font-medium text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            Halaman perubahan tier tarif hanya dapat diubah oleh role dengan izin Kelola Tarif (mode lihat saja).
          </div>
        )}

        {catalogsQuery.isLoading && <LoadingState label="Memuat tabel tarif..." />}
        {catalogsQuery.isError && (
          <ErrorState
            message="Gagal memuat katalog layanan"
            onRetry={() => catalogsQuery.refetch()}
          />
        )}

        {catalogsQuery.data && catalogsQuery.data.length === 0 && (
          <EmptyState title="Belum ada layanan" description="Jalankan seeder untuk memuat katalog layanan." />
        )}

        <div className="space-y-4">
          {(catalogsQuery.data || []).map((cat) => (
            <section
              key={cat.id}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/60">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {cat.name}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Default jika di luar range: Admin Bank{' '}
                    <span className="money-val font-semibold">
                      {formatRupiah(cat.defaultAdminBank)}
                    </span>{' '}
                    | Admin Agen{' '}
                    <span className="money-val font-semibold">
                      {formatRupiah(cat.defaultAdminAgent)}
                    </span>
                  </p>
                </div>
                {canManageTariffs && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedServiceId(cat.id);
                      setModalOpen(true);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
                  >
                    + Tier Baru
                  </button>
                )}
              </div>

              {cat.tiers.length === 0 ? (
                <div className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                  Menggunakan tarif default ({formatRupiah(cat.defaultAdminBank)} bank /{' '}
                  {formatRupiah(cat.defaultAdminAgent)} agen).
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead className="border-b border-slate-100 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-2">Nominal Minimal</th>
                        <th className="px-4 py-2">Nominal Maksimal</th>
                        <th className="px-4 py-2 text-right">Admin Bank</th>
                        <th className="px-4 py-2 text-right">Admin Agen (Profit)</th>
                        <th className="px-4 py-2 text-right">Total Biaya Admin</th>
                        {canManageTariffs && <th className="px-4 py-2 text-right">Hapus</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {cat.tiers.map((tier) => (
                        <tr key={tier.id}>
                          <td className="money-val px-4 py-2.5 font-medium">
                            {formatRupiah(tier.minAmount)}
                          </td>
                          <td className="money-val px-4 py-2.5 font-medium">
                            {formatRupiah(tier.maxAmount)}
                          </td>
                          <td className="money-val px-4 py-2.5 text-right text-slate-600 dark:text-slate-300">
                            {formatRupiah(tier.adminBank)}
                          </td>
                          <td className="money-val px-4 py-2.5 text-right font-semibold text-[#15803D] dark:text-emerald-400">
                            {formatRupiah(tier.adminAgent)}
                          </td>
                          <td className="money-val px-4 py-2.5 text-right font-semibold">
                            {formatRupiah(tier.adminBank + tier.adminAgent)}
                          </td>
                          {canManageTariffs && (
                            <td className="px-4 py-2.5 text-right">
                              <button
                                type="button"
                                aria-label="Hapus tier"
                                onClick={() => deleteMutation.mutate(tier.id)}
                                className="rounded p-1.5 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                              >
                                <IconTrash className="h-4 w-4" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ))}
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Tambah Range Tarif Admin"
      >
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold">Layanan</label>
            <select
              value={selectedServiceId}
              onChange={(e) => setSelectedServiceId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {(catalogsQuery.data || []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Nominal Minimal (Rp)</label>
              <input
                type="number"
                required
                min={0}
                value={minAmount}
                onChange={(e) => setMinAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Nominal Maksimal (Rp)</label>
              <input
                type="number"
                required
                min={0}
                value={maxAmount}
                onChange={(e) => setMaxAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Admin Bank (Rp)</label>
              <input
                type="number"
                required
                min={0}
                value={adminBank}
                onChange={(e) => setAdminBank(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Admin Agen (Rp)</label>
              <input
                type="number"
                required
                min={0}
                value={adminAgent}
                onChange={(e) => setAdminAgent(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="rounded-lg bg-[#0F4C81] px-4 py-2 text-sm font-semibold text-white dark:bg-blue-600"
            >
              Simpan Tier
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
