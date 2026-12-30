'use client';

import {
  IconAdjustments,
  IconArrowsLeftRight,
  IconBrandWhatsapp,
  IconCashBanknote,
  IconPlus,
  IconTrash,
} from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FormEvent, useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { Modal } from '@/components/Modal';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';
import { WhatsappModal } from '@/components/WhatsappModal';
import { apiFetch, getStoredUser, userCan } from '@/lib/api';
import { formatDateTimeWib, formatRupiah } from '@/lib/format';

interface CashAccount {
  id: string;
  code: string;
  name: string;
  type: string;
  balance: number;
}

interface AccountMutation {
  id: string;
  direction: 'IN' | 'OUT';
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  mutationType: string;
  description: string;
  mutatedAt: string;
  cashAccount?: { id: string; name: string };
  creator?: { name: string };
}

const MUTATION_LABELS: Record<string, string> = {
  OPERATIONAL_EXPENSE: 'BIAYA OPERASIONAL',
  OPERATIONAL_OUT: 'BELANJA TOKO',
  OPERATIONAL_IN: 'TAMBAH MODAL',
};

export default function AkunKasPage() {
  const queryClient = useQueryClient();
  const user = getStoredUser();

  const [accountFilter, setAccountFilter] = useState('');
  const [waOpen, setWaOpen] = useState(false);

  // Transfer modal
  const [transferOpen, setTransferOpen] = useState(false);
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [transferAmt, setTransferAmt] = useState('');
  const [transferFee, setTransferFee] = useState('0');
  const [transferDesc, setTransferDesc] = useState('');
  const [transferErr, setTransferErr] = useState<string | null>(null);

  // Operational modal
  const [opOpen, setOpOpen] = useState(false);
  const [opAccountId, setOpAccountId] = useState('');
  const [opType, setOpType] = useState<'OPERATIONAL_EXPENSE' | 'OPERATIONAL_OUT' | 'OPERATIONAL_IN'>('OPERATIONAL_OUT');
  const [opAmount, setOpAmount] = useState('');
  const [opDesc, setOpDesc] = useState('');
  const [opErr, setOpErr] = useState<string | null>(null);

  // Adjust initial balance modal
  const [adjustTarget, setAdjustTarget] = useState<CashAccount | null>(null);
  const [adjustVal, setAdjustVal] = useState('');
  const [adjustDesc, setAdjustDesc] = useState('');

  // Delete account modal
  const [deleteTarget, setDeleteTarget] = useState<CashAccount | null>(null);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);

  // Create new cash account modal
  const [newAccOpen, setNewAccOpen] = useState(false);
  const [newAccCode, setNewAccCode] = useState('');
  const [newAccName, setNewAccName] = useState('');
  const [newAccType, setNewAccType] = useState<'BANK' | 'EWALLET' | 'PROVIDER' | 'CASH'>('BANK');
  const [newAccBalance, setNewAccBalance] = useState('0');
  const [newAccErr, setNewAccErr] = useState<string | null>(null);

  const canEditBalance = userCan(user, 'canEditBalance');

  const accountsQuery = useQuery({
    queryKey: ['cash-accounts'],
    queryFn: () => apiFetch<CashAccount[]>('/cash-accounts'),
  });

  const mutationsQuery = useQuery({
    queryKey: ['account-mutations', accountFilter],
    queryFn: () =>
      apiFetch<AccountMutation[]>(
        `/cash-accounts/mutations${accountFilter ? `?cashAccountId=${accountFilter}` : ''}`,
      ),
  });

  useEffect(() => {
    if (accountsQuery.data?.length) {
      if (!fromId) setFromId(accountsQuery.data[0].id);
      if (!toId && accountsQuery.data[1]) setToId(accountsQuery.data[1].id);
      if (!opAccountId) setOpAccountId(accountsQuery.data[0].id);
    }
  }, [accountsQuery.data, fromId, toId, opAccountId]);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['cash-accounts'] });
    queryClient.invalidateQueries({ queryKey: ['account-mutations'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
  };

  const transferMutation = useMutation({
    mutationFn: () =>
      apiFetch('/cash-accounts/transfer', {
        method: 'POST',
        body: JSON.stringify({
          fromAccountId: fromId,
          toAccountId: toId,
          amount: parseInt(transferAmt || '0', 10),
          transferFee: parseInt(transferFee || '0', 10),
          description: transferDesc.trim() || undefined,
        }),
      }),
    onSuccess: () => {
      invalidateAll();
      setTransferOpen(false);
      setTransferAmt('');
      setTransferFee('0');
      setTransferDesc('');
      setTransferErr(null);
    },
    onError: (err: unknown) => {
      setTransferErr(err instanceof Error ? err.message : 'Gagal pindah saldo');
    },
  });

  const opMutation = useMutation({
    mutationFn: () =>
      apiFetch('/cash-accounts/operational', {
        method: 'POST',
        body: JSON.stringify({
          cashAccountId: opAccountId,
          type: opType,
          amount: parseInt(opAmount || '0', 10),
          description: opDesc.trim(),
        }),
      }),
    onSuccess: () => {
      invalidateAll();
      setOpOpen(false);
      setOpAmount('');
      setOpDesc('');
      setOpErr(null);
    },
    onError: (err: unknown) => {
      setOpErr(err instanceof Error ? err.message : 'Gagal mencatat operasional');
    },
  });

  const adjustMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/cash-accounts/${adjustTarget!.id}/adjust-initial`, {
        method: 'POST',
        body: JSON.stringify({
          newBalance: parseInt(adjustVal || '0', 10),
          description: adjustDesc.trim() || undefined,
        }),
      }),
    onSuccess: () => {
      invalidateAll();
      setAdjustTarget(null);
    },
  });

  const deleteAccMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/cash-accounts/${id}`, { method: 'DELETE' }),
    onSuccess: async (_res, id) => {
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: ['account-mutations'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      // Tunggu daftar terbaru dulu supaya pilihan form tidak terisi akun yang baru dihapus.
      await queryClient.invalidateQueries({ queryKey: ['cash-accounts'] });
      const clear = (current: string) => (current === id ? '' : current);
      setFromId(clear);
      setToId(clear);
      setOpAccountId(clear);
      setAccountFilter(clear);
    },
    onError: (err: unknown) => {
      setDeleteErr(err instanceof Error ? err.message : 'Gagal menghapus akun');
    },
  });

  const createAccMutation = useMutation({
    mutationFn: () =>
      apiFetch('/cash-accounts', {
        method: 'POST',
        body: JSON.stringify({
          code: newAccCode.trim(),
          name: newAccName.trim(),
          type: newAccType,
          initialBalance: parseInt(newAccBalance || '0', 10),
        }),
      }),
    onSuccess: () => {
      invalidateAll();
      setNewAccOpen(false);
      setNewAccCode('');
      setNewAccName('');
      setNewAccBalance('0');
      setNewAccErr(null);
    },
    onError: (err: unknown) => {
      setNewAccErr(err instanceof Error ? err.message : 'Gagal menambah akun kas');
    },
  });

  const handleTransfer = (e: FormEvent) => {
    e.preventDefault();
    setTransferErr(null);
    transferMutation.mutate();
  };

  const handleOp = (e: FormEvent) => {
    e.preventDefault();
    setOpErr(null);
    opMutation.mutate();
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Saldo Akun, Pindah Saldo & Operasional
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Pantau saldo tiap bank/e-wallet, pindah saldo antar rekening, dan catat belanja toko.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canEditBalance && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setNewAccErr(null);
                    setNewAccOpen(true);
                  }}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  <IconPlus className="h-4 w-4" />
                  <span>Akun Baru</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTransferErr(null);
                    setTransferOpen(true);
                  }}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0F4C81] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0c3d68] dark:bg-blue-600"
                >
                  <IconArrowsLeftRight className="h-4 w-4" />
                  <span>Pindah Saldo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpErr(null);
                    setOpOpen(true);
                  }}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  <IconCashBanknote className="h-4 w-4" />
                  <span>Operasional / Belanja</span>
                </button>
              </>
            )}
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

        {!canEditBalance && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
            Mode lihat saldo: penyesuaian saldo, pindah saldo, dan pencatatan operasional dikhususkan bagi role dengan izin <strong>Edit Saldo</strong> (Admin Saldo / Owner).
          </div>
        )}

        {accountsQuery.isLoading && <LoadingState label="Memuat akun kas..." />}
        {accountsQuery.isError && (
          <ErrorState message="Gagal memuat daftar akun" onRetry={() => accountsQuery.refetch()} />
        )}

        {accountsQuery.data && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
            {accountsQuery.data.map((acc) => (
              <div
                key={acc.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {acc.name}
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                      {acc.type}
                    </span>
                  </div>
                  <div className="money-val mt-2 text-lg font-bold text-[#0F4C81] dark:text-blue-400">
                    {formatRupiah(acc.balance)}
                  </div>
                </div>
                {canEditBalance && (
                  <div className="mt-3 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAdjustTarget(acc);
                      setAdjustVal(String(acc.balance));
                      setAdjustDesc('');
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-[#0F4C81] dark:text-slate-400 dark:hover:text-blue-400"
                  >
                    <IconAdjustments className="h-3.5 w-3.5" />
                    <span>Edit Saldo</span>
                  </button>
                  {acc.code !== 'LACI_CASH' && (
                    <button
                      type="button"
                      aria-label={`Hapus akun ${acc.name}`}
                      onClick={() => {
                        setDeleteErr(null);
                        setDeleteTarget(acc);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-[#B91C1C] dark:text-slate-400 dark:hover:text-red-400"
                    >
                      <IconTrash className="h-3.5 w-3.5" />
                      <span>Hapus</span>
                    </button>
                  )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Ledger Mutations */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Buku Besar Arus Kas (Mutasi Saldo)
            </h2>
            <select
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">Semua Akun</option>
              {(accountsQuery.data || []).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          {mutationsQuery.isLoading && <LoadingState label="Memuat mutasi saldo..." />}
          {mutationsQuery.data && mutationsQuery.data.length === 0 && (
            <EmptyState
              title="Belum ada mutasi saldo"
              description="Mutasi otomatis masuk ketika ada transaksi agen, kasir fisik, pindah saldo, atau operasional."
            />
          )}
          {mutationsQuery.data && mutationsQuery.data.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-3">Waktu</th>
                    <th className="px-4 py-3">Akun</th>
                    <th className="px-4 py-3">Jenis</th>
                    <th className="px-4 py-3 text-right">Nominal</th>
                    <th className="px-4 py-3 text-right">Saldo Sebelum</th>
                    <th className="px-4 py-3 text-right">Saldo Sesudah</th>
                    <th className="px-4 py-3">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {mutationsQuery.data.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {formatDateTimeWib(m.mutatedAt)}
                      </td>
                      <td className="px-4 py-3 font-medium">
                        {m.cashAccount?.name || '-'}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold dark:bg-slate-800">
                          {MUTATION_LABELS[m.mutationType] ?? m.mutationType}
                        </span>
                      </td>
                      <td
                        className={`money-val px-4 py-3 text-right font-bold ${
                          m.direction === 'IN'
                            ? 'text-[#15803D] dark:text-emerald-400'
                            : 'text-[#B91C1C] dark:text-red-400'
                        }`}
                      >
                        {m.direction === 'IN' ? '+' : '-'} {formatRupiah(m.amount)}
                      </td>
                      <td className="money-val px-4 py-3 text-right text-xs text-slate-500">
                        {formatRupiah(m.balanceBefore)}
                      </td>
                      <td className="money-val px-4 py-3 text-right font-semibold">
                        {formatRupiah(m.balanceAfter)}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                        {m.description}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Transfer Modal */}
      <Modal
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        title="Pindah Saldo Antar Rekening / Laci"
        subtitle="Misal memindahkan saldo dari BRI ke BNI atau setor uang laci ke bank."
      >
        <form onSubmit={handleTransfer} className="space-y-4">
          {transferErr && (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
              {transferErr}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Dari Akun</label>
              <select
                value={fromId}
                onChange={(e) => setFromId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                {(accountsQuery.data || []).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({formatRupiah(a.balance)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Ke Akun Tujuan</label>
              <select
                value={toId}
                onChange={(e) => setToId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                {(accountsQuery.data || []).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({formatRupiah(a.balance)})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Nominal Pindah (Rp)</label>
              <input
                type="number"
                required
                min={1}
                value={transferAmt}
                onChange={(e) => setTransferAmt(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Biaya Transfer Bank (Rp)</label>
              <input
                type="number"
                min={0}
                value={transferFee}
                onChange={(e) => setTransferFee(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>
          <input
            type="text"
            value={transferDesc}
            onChange={(e) => setTransferDesc(e.target.value)}
            placeholder="Keterangan (opsional)"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setTransferOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={transferMutation.isPending}
              className="rounded-lg bg-[#0F4C81] px-4 py-2 text-sm font-semibold text-white dark:bg-blue-600"
            >
              Proses Pindah Saldo
            </button>
          </div>
        </form>
      </Modal>

      {/* Operational Modal */}
      <Modal
        open={opOpen}
        onClose={() => setOpOpen(false)}
        title="Catat Operasional / Belanja Toko"
        subtitle="Belanja Toko = beli barang jualan. Biaya Operasional = listrik, makan, gaji, kertas struk, dll."
      >
        <form onSubmit={handleOp} className="space-y-4">
          {opErr && (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
              {opErr}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Jenis</label>
              <select
                value={opType}
                onChange={(e) => setOpType(e.target.value as typeof opType)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="OPERATIONAL_OUT">Belanja Toko (profit tetap)</option>
                <option value="OPERATIONAL_EXPENSE">Biaya Operasional (kurangi profit)</option>
                <option value="OPERATIONAL_IN">Uang Masuk (Tambah Modal)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Akun Kas / Bank</label>
              <select
                value={opAccountId}
                onChange={(e) => setOpAccountId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                {(accountsQuery.data || []).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Nominal (Rp)</label>
            <input
              type="number"
              required
              min={1}
              value={opAmount}
              onChange={(e) => setOpAmount(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Keterangan</label>
            <input
              type="text"
              required
              value={opDesc}
              onChange={(e) => setOpDesc(e.target.value)}
              placeholder="Contoh: Beli kertas thermal EDC 10 roll"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={opMutation.isPending}
              className="rounded-lg bg-[#0F4C81] px-4 py-2 text-sm font-semibold text-white dark:bg-blue-600"
            >
              Simpan Catatan
            </button>
          </div>
        </form>
      </Modal>

      {/* Adjust Initial Balance Modal */}
      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title={`Set Saldo: ${adjustTarget?.name || ''}`}
        subtitle="Sesuaikan saldo awal / saldo riil akun ini."
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            adjustMutation.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold">Saldo Baru (Rp)</label>
            <input
              type="number"
              min={0}
              required
              autoFocus
              value={adjustVal}
              onChange={(e) => setAdjustVal(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <input
            type="text"
            value={adjustDesc}
            onChange={(e) => setAdjustDesc(e.target.value)}
            placeholder="Catatan penyesuaian (opsional)"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAdjustTarget(null)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0F4C81] px-4 py-2 text-sm font-semibold text-white dark:bg-blue-600"
            >
              Simpan Saldo
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Account Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={`Hapus Akun: ${deleteTarget?.name || ''}`}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          {deleteErr && (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
              {deleteErr}
            </div>
          )}
          <p className="text-sm text-slate-700 dark:text-slate-200">
            {deleteTarget && Number(deleteTarget.balance) !== 0 ? (
              <>
                Akun ini masih punya saldo <strong>{formatRupiah(deleteTarget.balance)}</strong>. Pindahkan
                lewat Pindah Saldo, atau ubah jadi 0 lewat Edit Saldo kalau salah input, lalu hapus.
              </>
            ) : (
              'Akun hilang dari daftar dan pilihan transaksi. Riwayat transaksi lamanya tetap tersimpan.'
            )}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
            >
              Batal
            </button>
            {deleteTarget && Number(deleteTarget.balance) === 0 && (
              <button
                type="button"
                disabled={deleteAccMutation.isPending}
                onClick={() => {
                  setDeleteErr(null);
                  deleteAccMutation.mutate(deleteTarget.id);
                }}
                className="rounded-lg bg-[#B91C1C] px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60"
              >
                Hapus Akun
              </button>
            )}
          </div>
        </div>
      </Modal>

      {/* Create New Cash Account Modal */}
      <Modal
        open={newAccOpen}
        onClose={() => setNewAccOpen(false)}
        title="Tambah Akun Kas / Bank / Provider"
        subtitle="Tambahkan rekening bank, e-wallet, atau aplikasi saldo PPOB baru."
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setNewAccErr(null);
            createAccMutation.mutate();
          }}
          className="space-y-3"
        >
          {newAccErr && (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:bg-red-950/40 dark:text-red-300">
              {newAccErr}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Kode Akun</label>
              <input
                type="text"
                required
                value={newAccCode}
                onChange={(e) => setNewAccCode(e.target.value)}
                placeholder="Contoh: BCA"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm uppercase dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Tipe</label>
              <select
                value={newAccType}
                onChange={(e) => setNewAccType(e.target.value as typeof newAccType)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="BANK">BANK</option>
                <option value="EWALLET">EWALLET</option>
                <option value="PROVIDER">PROVIDER</option>
                <option value="CASH">CASH</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Nama Akun</label>
            <input
              type="text"
              required
              value={newAccName}
              onChange={(e) => setNewAccName(e.target.value)}
              placeholder="Contoh: BCA Operasional"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Saldo Awal (Rp)</label>
            <input
              type="number"
              min={0}
              value={newAccBalance}
              onChange={(e) => setNewAccBalance(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setNewAccOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={createAccMutation.isPending}
              className="rounded-lg bg-[#0F4C81] px-4 py-2 text-sm font-semibold text-white dark:bg-blue-600"
            >
              Simpan Akun
            </button>
          </div>
        </form>
      </Modal>

      <WhatsappModal open={waOpen} onClose={() => setWaOpen(false)} />
    </AppShell>
  );
}
