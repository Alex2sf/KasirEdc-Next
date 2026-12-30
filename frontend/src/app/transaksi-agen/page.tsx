'use client';

import {
  IconCheck,
  IconFileSpreadsheet,
  IconLockOpen,
  IconPlus,
  IconReceiptOff,
} from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { Modal } from '@/components/Modal';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';
import { apiFetch, downloadExcelReport, getStoredUser, userCan } from '@/lib/api';
import { formatDateTimeWib, formatRupiah, todayWibInput } from '@/lib/format';

interface CashAccount {
  id: string;
  code: string;
  name: string;
  type: string;
  balance: number;
}

interface ServiceCatalog {
  id: string;
  code: string;
  name: string;
  category: 'TRANSFER_SETOR' | 'TARIK_TUNAI' | 'PPOB' | 'FEE';
  defaultAdminBank: number;
  defaultAdminAgent: number;
}

interface AgentTransaction {
  id: string;
  invoiceNo: string;
  serviceCategory: 'TRANSFER_SETOR' | 'TARIK_TUNAI' | 'PPOB' | 'FEE';
  nominal: number;
  adminBank: number;
  adminAgent: number;
  grossFee: number;
  netProfit: number;
  customerTotal: number;
  withdrawFeeMode: 'SEPARATE_CASH' | 'DEDUCT_FROM_CASH' | null;
  isCustomFee: boolean;
  isDebt: boolean;
  debtPaid: boolean;
  cashPending: boolean;
  customerName: string | null;
  referenceNo: string | null;
  notes: string | null;
  status: 'COMPLETED' | 'VOID';
  voidReason: string | null;
  transactedAt: string;
  serviceCatalog?: { id: string; code: string; name: string; category: string };
  sourceAccount?: { id: string; name: string; type: string };
  paymentAccount?: { id: string; name: string; type: string } | null;
  creator?: { id: string; name: string };
}

function TransaksiAgenContent() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const user = getStoredUser();

  const [fromDate, setFromDate] = useState(todayWibInput());
  const [toDate, setToDate] = useState(todayWibInput());
  const [categoryFilter, setCategoryFilter] = useState('');
  const [debtOnly, setDebtOnly] = useState(false);
  const [cashPendingOnly, setCashPendingOnly] = useState(false);
  const [accountFilter, setAccountFilter] = useState('');

  const [newOpen, setNewOpen] = useState(false);
  const [voidTarget, setVoidTarget] = useState<AgentTransaction | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [voidPin, setVoidPin] = useState('');
  const [voidError, setVoidError] = useState<string | null>(null);
  const canDirectVoid = userCan(user, 'canVoidTransactions');
  const canDirectCustomFee =
    userCan(user, 'canManageTariffs') || userCan(user, 'canEditBalance');
  const [settleTarget, setSettleTarget] = useState<AgentTransaction | null>(null);
  const [settleAccountId, setSettleAccountId] = useState('');

  // Form states for New Transaction
  const [serviceId, setServiceId] = useState('');
  const [sourceAccountId, setSourceAccountId] = useState('');
  const [paymentAccountId, setPaymentAccountId] = useState('');
  const [nominalStr, setNominalStr] = useState('');
  const [totalBayarStr, setTotalBayarStr] = useState('');
  const [adminBankStr, setAdminBankStr] = useState('0');
  const [adminAgentStr, setAdminAgentStr] = useState('0');
  const [feeUnlocked, setFeeUnlocked] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [ownerPin, setOwnerPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [withdrawFeeMode, setWithdrawFeeMode] = useState<
    'DEDUCT_FROM_CASH' | 'SEPARATE_CASH'
  >('DEDUCT_FROM_CASH');
  const [isDebt, setIsDebt] = useState(false);
  const [cashPending, setCashPending] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setNewOpen(true);
    }
  }, [searchParams]);

  const accountsQuery = useQuery({
    queryKey: ['cash-accounts'],
    queryFn: () => apiFetch<CashAccount[]>('/cash-accounts'),
  });

  const catalogsQuery = useQuery({
    queryKey: ['service-catalogs'],
    queryFn: () => apiFetch<ServiceCatalog[]>('/service-catalogs'),
  });

  const txQuery = useQuery({
    queryKey: ['agent-transactions', fromDate, toDate, categoryFilter, debtOnly, cashPendingOnly],
    queryFn: () => {
      const params = new URLSearchParams();
      // Cash yang belum diambil ditampilkan dari semua tanggal.
      if (cashPendingOnly) params.set('cashPendingOnly', 'true');
      if (fromDate && !cashPendingOnly) params.set('from', fromDate);
      if (toDate && !cashPendingOnly) params.set('to', toDate);
      // E-Wallet bukan kategori di server, disaring di sini.
      if (categoryFilter && categoryFilter !== 'EWALLET') params.set('category', categoryFilter);
      if (debtOnly) params.set('debtOnly', 'true');
      return apiFetch<AgentTransaction[]>(`/agent-transactions?${params.toString()}`);
    },
  });

  // Set default selections when catalogs/accounts load
  useEffect(() => {
    if (catalogsQuery.data?.length && !serviceId) {
      setServiceId(catalogsQuery.data[0].id);
    }
  }, [catalogsQuery.data, serviceId]);

  useEffect(() => {
    if (accountsQuery.data?.length) {
      const laci = accountsQuery.data.find((a) => a.code === 'LACI_CASH');
      const bri = accountsQuery.data.find((a) => a.code === 'EDC_BRI') || accountsQuery.data[0];
      if (!sourceAccountId && bri) setSourceAccountId(bri.id);
      if (!paymentAccountId && laci) setPaymentAccountId(laci.id);
      if (!settleAccountId && laci) setSettleAccountId(laci.id);
    }
  }, [accountsQuery.data, sourceAccountId, paymentAccountId, settleAccountId]);

  // Auto-calculate Admin Tier whenever serviceId or nominal changes
  const parsedNominal = parseInt(nominalStr.replace(/\D/g, '') || '0', 10);

  useEffect(() => {
    if (!newOpen || !serviceId) return;
    // PPOB memakai input modal & total bayar, tidak ada tarif admin otomatis.
    const category = catalogsQuery.data?.find((c) => c.id === serviceId)?.category;
    if (category === 'PPOB' || category === 'FEE') return;
    if (parsedNominal <= 0) {
      const cat = catalogsQuery.data?.find((c) => c.id === serviceId);
      if (cat && !feeUnlocked) {
        setAdminBankStr(String(cat.defaultAdminBank));
        setAdminAgentStr(String(cat.defaultAdminAgent));
      }
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch<{ adminBank: number; adminAgent: number }>(
          `/admin-fee-tiers/calculate?serviceCatalogId=${encodeURIComponent(serviceId)}&nominal=${parsedNominal}`,
        );
        if (!cancelled && !feeUnlocked) {
          setAdminBankStr(String(res.adminBank));
          setAdminAgentStr(String(res.adminAgent));
        }
      } catch {
        // ignore transient lookup error
      }
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [newOpen, serviceId, parsedNominal, catalogsQuery.data, feeUnlocked]);

  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiFetch<AgentTransaction>('/agent-transactions', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agent-transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['cash-accounts'] });
      setNewOpen(false);
      setNominalStr('');
      setTotalBayarStr('');
      setCustomerName('');
      setReferenceNo('');
      setNotes('');
      setIsDebt(false);
      setCashPending(false);
      setFeeUnlocked(false);
      setOwnerPin('');
      setFormError(null);
    },
    onError: (err: unknown) => {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan transaksi');
    },
  });

  const voidMutation = useMutation({
    mutationFn: ({ id, reason, pin }: { id: string; reason: string; pin?: string }) =>
      apiFetch(`/agent-transactions/${id}/void`, {
        method: 'POST',
        body: JSON.stringify({
          reason,
          ownerPin: !canDirectVoid ? pin : undefined,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agent-transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['cash-accounts'] });
      setVoidTarget(null);
      setVoidReason('');
      setVoidPin('');
      setVoidError(null);
    },
    onError: (err: unknown) => {
      setVoidError(err instanceof Error ? err.message : 'Gagal memproses void');
    },
  });

  const settleMutation = useMutation({
    mutationFn: ({ id, accountId }: { id: string; accountId: string }) =>
      apiFetch(`/agent-transactions/${id}/settle-debt`, {
        method: 'POST',
        body: JSON.stringify({ paymentAccountId: accountId }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agent-transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['cash-accounts'] });
      setSettleTarget(null);
    },
  });

  const handOverMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/agent-transactions/${id}/hand-over-cash`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agent-transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['cash-accounts'] });
    },
    onError: (err: unknown) => {
      window.alert(err instanceof Error ? err.message : 'Gagal menandai cash diambil');
    },
  });

  const selectedCatalog = catalogsQuery.data?.find((c) => c.id === serviceId);
  const adminBank = parseInt(adminBankStr || '0', 10) || 0;
  const adminAgent = parseInt(adminAgentStr || '0', 10) || 0;
  const isTarik = selectedCatalog?.category === 'TARIK_TUNAI';
  const isPpob = selectedCatalog?.category === 'PPOB';
  // Fee BRILink / Jasa Transfer: hanya nominal, akun penerima, dan keterangan.
  const isFee = selectedCatalog?.category === 'FEE';
  // Hanya Setor/Transfer/Top Up E-Wallet yang punya admin bank; admin bank dipotong dari profit.
  const usesBankAdmin = !isTarik && !isPpob && !isFee;
  const totalBayar = parseInt(totalBayarStr.replace(/\D/g, '') || '0', 10);
  const customerPreview = isFee
    ? parsedNominal
    : isTarik
    ? withdrawFeeMode === 'DEDUCT_FROM_CASH'
      ? Math.max(0, parsedNominal - adminAgent)
      : parsedNominal
    : isPpob
      ? totalBayar
      : parsedNominal + adminAgent;
  const profitPreview = isFee
    ? parsedNominal
    : isPpob
    ? totalBayar - parsedNominal
    : usesBankAdmin
      ? adminAgent - adminBank
      : adminAgent;

  const canEditFee = canDirectCustomFee || feeUnlocked;

  const handleSubmitNew = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (isFee) {
      if (parsedNominal <= 0) {
        setFormError('Nominal wajib diisi.');
        return;
      }
      createMutation.mutate({
        serviceCatalogId: serviceId,
        paymentAccountId: paymentAccountId || undefined,
        nominal: parsedNominal,
        notes: notes.trim() || undefined,
      });
      return;
    }
    if (!serviceId || !sourceAccountId || parsedNominal <= 0) {
      setFormError(
        isPpob
          ? 'Layanan, akun sumber, dan modal wajib diisi.'
          : 'Layanan, akun sumber, dan nominal wajib diisi.',
      );
      return;
    }
    if (isPpob && totalBayar < parsedNominal) {
      setFormError('Total bayar tidak boleh lebih kecil dari modal.');
      return;
    }
    if (isTarik && cashPending && !customerName.trim()) {
      setFormError('Nama pelanggan wajib diisi jika cash belum diambil.');
      return;
    }
    if (isDebt && !customerName.trim()) {
      setFormError('Nama pelanggan wajib diisi untuk transaksi Hutang.');
      return;
    }

    createMutation.mutate({
      serviceCatalogId: serviceId,
      sourceAccountId,
      paymentAccountId: paymentAccountId || undefined,
      nominal: parsedNominal,
      adminBank: usesBankAdmin ? adminBank : 0,
      // PPOB: nominal = modal, adminAgent = total bayar - modal (profit)
      adminAgent: isPpob ? totalBayar - parsedNominal : adminAgent,
      ownerPin: !isPpob && feeUnlocked && !canDirectCustomFee ? ownerPin : undefined,
      withdrawFeeMode: isTarik ? withdrawFeeMode : undefined,
      isDebt,
      cashPending: isTarik ? cashPending : undefined,
      customerName: customerName.trim() || undefined,
      referenceNo: referenceNo.trim() || undefined,
      notes: notes.trim() || undefined,
    });
  };

  const handleVerifyOwnerPin = async (e: FormEvent) => {
    e.preventDefault();
    setPinError('');
    try {
      const res = await apiFetch<{ valid: boolean }>('/auth/verify-owner-pin', {
        method: 'POST',
        body: JSON.stringify({ pin: ownerPin }),
      });
      if (!res.valid) {
        setPinError('PIN Owner tidak valid.');
        return;
      }
      setFeeUnlocked(true);
      setPinModalOpen(false);
    } catch (err: unknown) {
      setPinError(err instanceof Error ? err.message : 'Gagal verifikasi PIN');
    }
  };

  // Fee / jasa tidak punya akun sumber, jadi ikut akun penerimanya.
  const accountOf = (t: AgentTransaction) => t.sourceAccount || t.paymentAccount;

  // Kategori per bank/provider: hanya akun sumber yang muncul di transaksi pada rentang tanggal terpilih.
  const accountGroups = (() => {
    const map = new Map<string, { id: string; name: string; count: number }>();
    for (const t of txQuery.data || []) {
      const account = accountOf(t);
      if (!account) continue;
      const g = map.get(account.id) || { id: account.id, name: account.name, count: 0 };
      g.count += 1;
      map.set(account.id, g);
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  })();
  const bankAccounts = (accountsQuery.data || []).filter((a) => a.type !== 'CASH');
  const visibleTx = (txQuery.data || []).filter(
    (t) =>
      (!accountFilter || accountOf(t)?.id === accountFilter) &&
      (categoryFilter !== 'EWALLET' ||
        t.serviceCatalog?.code === 'TOPUP_EWALLET' ||
        accountOf(t)?.type === 'EWALLET'),
  );
  const completedList = visibleTx.filter((t) => t.status === 'COMPLETED');
  const sumByCategory = (cat: string) =>
    completedList
      .filter((t) => t.serviceCategory === cat)
      .reduce(
        (acc, t) => ({
          count: acc.count + 1,
          nominal: acc.nominal + Number(t.nominal),
          profit: acc.profit + Number(t.netProfit),
        }),
        { count: 0, nominal: 0, profit: 0 },
      );

  const sSetor = sumByCategory('TRANSFER_SETOR');
  const sTarik = sumByCategory('TARIK_TUNAI');
  const sPpob = sumByCategory('PPOB');
  const sFee = sumByCategory('FEE');

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Transaksi Agen BRILink & PPOB
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Tarif admin terhitung otomatis dari range nominal dan langsung memutasi saldo akun.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadExcelReport(fromDate, toDate)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <IconFileSpreadsheet className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              <span>Export Excel</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFeeUnlocked(false);
                setFormError(null);
                setNewOpen(true);
              }}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0F4C81] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0c3d68] dark:bg-blue-600 dark:hover:bg-blue-700"
            >
              <IconPlus className="h-4 w-4" />
              <span>Transaksi Baru</span>
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          <CategorySummaryCard title="Setor & Transfer Bank" data={sSetor} />
          <CategorySummaryCard title="Tarik Tunai" data={sTarik} />
          <CategorySummaryCard title="Pulsa, Token & PPOB" data={sPpob} />
          <CategorySummaryCard title="Fee & Jasa Transfer" data={sFee} />
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
              Dari Tanggal
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
              Sampai Tanggal
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
              Kategori
            </label>
            <select
              value={categoryFilter || (accountFilter ? `acc:${accountFilter}` : '')}
              onChange={(e) => {
                const value = e.target.value;
                const isAccount = value.startsWith('acc:');
                setAccountFilter(isAccount ? value.slice(4) : '');
                setCategoryFilter(isAccount ? '' : value);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">Semua Kategori</option>
              <option value="TRANSFER_SETOR">Setor & Transfer</option>
              <option value="TARIK_TUNAI">Tarik Tunai</option>
              <option value="PPOB">PPOB / Pulsa / Token</option>
              <option value="FEE">Fee & Jasa Transfer</option>
              <option value="EWALLET">E-Wallet</option>
              <optgroup label="Bank / Provider">
                {bankAccounts.map((a) => (
                  <option key={a.id} value={`acc:${a.id}`}>
                    {a.name}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>
          <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium dark:border-slate-700">
            <input
              type="checkbox"
              checked={debtOnly}
              onChange={(e) => setDebtOnly(e.target.checked)}
              className="h-4 w-4 accent-[#0F4C81]"
            />
            <span>Hutang Belum Lunas Saja</span>
          </label>
          <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium dark:border-slate-700">
            <input
              type="checkbox"
              checked={cashPendingOnly}
              onChange={(e) => setCashPendingOnly(e.target.checked)}
              className="h-4 w-4 accent-[#0F4C81]"
            />
            <span>Cash Belum Diambil (semua tanggal)</span>
          </label>
        </div>

        {/* Kategori per Bank / Provider */}
        {accountGroups.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Bank / Provider:
            </span>
            {[{ id: '', name: 'Semua', count: txQuery.data?.length ?? 0 }, ...accountGroups].map(
              (g) => {
                const active = accountFilter === g.id;
                return (
                  <button
                    key={g.id || 'all'}
                    type="button"
                    onClick={() => setAccountFilter(g.id)}
                    className={`inline-flex min-h-[36px] items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold ${
                      active
                        ? 'border-[#0F4C81] bg-[#0F4C81] text-white dark:border-blue-600 dark:bg-blue-600'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>{g.name}</span>
                    <span
                      className={`rounded-full px-1.5 text-xs ${
                        active
                          ? 'bg-white/20'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {g.count}
                    </span>
                  </button>
                );
              },
            )}
          </div>
        )}

        {/* Table */}
        {txQuery.isLoading && <LoadingState label="Memuat riwayat transaksi..." />}
        {txQuery.isError && (
          <ErrorState
            message={
              txQuery.error instanceof Error
                ? txQuery.error.message
                : 'Gagal memuat transaksi'
            }
            onRetry={() => txQuery.refetch()}
          />
        )}
        {txQuery.data && txQuery.data.length === 0 && (
          <EmptyState
            title="Belum ada transaksi agen"
            description="Klik Transaksi Baru untuk mencatat setor tunai, tarik tunai, transfer, atau pulsa/PPOB."
            action={
              <button
                type="button"
                onClick={() => setNewOpen(true)}
                className="rounded-lg bg-[#0F4C81] px-4 py-2 text-sm font-semibold text-white"
              >
                + Transaksi Baru
              </button>
            }
          />
        )}

        {txQuery.data && txQuery.data.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                <tr>
                  <th className="px-4 py-3">Waktu / Invoice</th>
                  <th className="px-4 py-3">Layanan & Akun</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                  <th className="px-4 py-3 text-right">Admin Bank</th>
                  <th className="px-4 py-3 text-right">Profit Agen</th>
                  <th className="px-4 py-3 text-right">Total Pelanggan</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleTx.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-6 text-center text-slate-500 dark:text-slate-400">
                      Tidak ada transaksi untuk kategori ini.
                    </td>
                  </tr>
                )}
                {visibleTx.map((tx) => (
                  <tr
                    key={tx.id}
                    className={
                      tx.status === 'VOID'
                        ? 'bg-red-50/40 opacity-65 dark:bg-red-950/20'
                        : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                    }
                  >
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {tx.invoiceNo}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {formatDateTimeWib(tx.transactedAt)}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {tx.serviceCatalog?.name || tx.serviceCategory}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {tx.serviceCategory === 'FEE'
                          ? `Masuk: ${tx.paymentAccount?.name || '-'}${tx.notes ? ` | ${tx.notes}` : ''}`
                          : `Sumber: ${tx.sourceAccount?.name || '-'}`}
                        {tx.customerName ? ` | Pelanggan: ${tx.customerName}` : ''}
                      </div>
                    </td>
                    <td className="money-val px-4 py-3 text-right font-semibold">
                      {tx.serviceCategory === 'FEE' ? '-' : formatRupiah(tx.nominal)}
                    </td>
                    <td className="money-val px-4 py-3 text-right text-slate-600 dark:text-slate-300">
                      {formatRupiah(tx.adminBank)}
                    </td>
                    <td className="money-val px-4 py-3 text-right font-semibold text-[#15803D] dark:text-emerald-400">
                      {formatRupiah(tx.netProfit)}
                    </td>
                    <td className="money-val px-4 py-3 text-right font-semibold">
                      {formatRupiah(tx.customerTotal)}
                    </td>
                    <td className="px-4 py-3">
                      {tx.status === 'COMPLETED' && tx.cashPending && (
                        <span className="mb-1 mr-1 inline-flex rounded bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-800 dark:bg-orange-950 dark:text-orange-300">
                          Cash belum diambil
                        </span>
                      )}
                      {tx.status === 'VOID' ? (
                        <span className="inline-flex rounded bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800 dark:bg-red-950 dark:text-red-300">
                          VOID
                        </span>
                      ) : tx.isDebt && !tx.debtPaid ? (
                        <span className="inline-flex rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                          Hutang
                        </span>
                      ) : (
                        <span className="inline-flex rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          Lunas
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {tx.status === 'COMPLETED' && (
                        <div className="inline-flex items-center gap-1.5">
                          {tx.cashPending && (
                            <button
                              type="button"
                              disabled={handOverMutation.isPending}
                              onClick={() => {
                                if (window.confirm(`Cash ${tx.invoiceNo} sudah diserahkan ke ${tx.customerName || 'pelanggan'}?`)) {
                                  handOverMutation.mutate(tx.id);
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-md bg-amber-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-60"
                            >
                              <IconCheck className="h-3.5 w-3.5" />
                              <span>Sudah Diambil</span>
                            </button>
                          )}
                          {tx.isDebt && !tx.debtPaid && (
                            <button
                              type="button"
                              onClick={() => setSettleTarget(tx)}
                              className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800"
                            >
                              <IconCheck className="h-3.5 w-3.5" />
                              <span>Lunasi</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setVoidTarget(tx)}
                            className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/40"
                          >
                            <IconReceiptOff className="h-3.5 w-3.5" />
                            <span>Void</span>
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Transaksi Baru */}
      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="Transaksi Agen Baru"
        subtitle={
          isFee
            ? 'Isi nominal dan akun penerima. Seluruh nominal masuk profit.'
            : isPpob
            ? 'Isi modal dan total bayar pelanggan. Profit dihitung otomatis.'
            : 'Pilih layanan, akun sumber, dan nominal. Tarif admin terisi otomatis.'
        }
      >
        <form onSubmit={handleSubmitNew} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Jenis Layanan
              </label>
              <select
                value={serviceId}
                onChange={(e) => {
                  setServiceId(e.target.value);
                  setFeeUnlocked(false);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                {(catalogsQuery.data || []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {!isFee && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Mesin EDC / Akun Bank / Provider
              </label>
              <select
                value={sourceAccountId}
                onChange={(e) => setSourceAccountId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                {(accountsQuery.data || [])
                  .filter((a) => a.type !== 'CASH')
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({formatRupiah(a.balance)})
                    </option>
                  ))}
              </select>
            </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {isFee ? 'Nominal (Rp)' : isPpob ? 'Modal (Rp)' : 'Nominal Transaksi (Rp)'}
              </label>
              <input
                type="number"
                min={1}
                autoFocus
                value={nominalStr}
                onChange={(e) => setNominalStr(e.target.value)}
                placeholder={isPpob ? 'Contoh: 5025' : 'Contoh: 200000'}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base font-semibold dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            {isPpob && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Total Bayar Pelanggan (Rp)
                </label>
                <input
                  type="number"
                  min={1}
                  value={totalBayarStr}
                  onChange={(e) => setTotalBayarStr(e.target.value)}
                  placeholder="Contoh: 8000"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base font-semibold dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Akun Pembayaran Pelanggan
              </label>
              <select
                value={paymentAccountId}
                onChange={(e) => setPaymentAccountId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                {(accountsQuery.data || []).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({formatRupiah(a.balance)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {isTarik && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
              <div className="mb-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                Cara Pembayaran Admin Tarik Tunai
              </div>
              <div className="flex flex-wrap gap-3 text-sm">
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="radio"
                    name="withdrawMode"
                    checked={withdrawFeeMode === 'DEDUCT_FROM_CASH'}
                    onChange={() => setWithdrawFeeMode('DEDUCT_FROM_CASH')}
                  />
                  <span>Potong dari uang diterima</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="radio"
                    name="withdrawMode"
                    checked={withdrawFeeMode === 'SEPARATE_CASH'}
                    onChange={() => setWithdrawFeeMode('SEPARATE_CASH')}
                  />
                  <span>Admin dibayar tunai terpisah</span>
                </label>
              </div>
              <label className="mt-3 flex cursor-pointer items-center gap-2 border-t border-slate-200 pt-3 text-sm font-medium dark:border-slate-700">
                <input
                  type="checkbox"
                  checked={cashPending}
                  onChange={(e) => setCashPending(e.target.checked)}
                  className="h-4 w-4 accent-[#B45309]"
                />
                <span>Cash belum diambil pelanggan (isi nama pelanggan)</span>
              </label>
            </div>
          )}

          {/* Auto-Tier Admin Fields (tidak dipakai PPOB: modal & total bayar diisi langsung) */}
          {!isPpob && !isFee && (
          <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-700">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Rincian Biaya Admin (Otomatis)
              </span>
              {!canEditFee && (
                <button
                  type="button"
                  onClick={() => {
                    setPinError('');
                    setOwnerPin('');
                    setPinModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                >
                  <IconLockOpen className="h-3.5 w-3.5" />
                  <span>Ubah Khusus (PIN Owner)</span>
                </button>
              )}
            </div>

            <div className={`grid gap-3 ${usesBankAdmin ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {usesBankAdmin && (
              <div>
                <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                  Admin Bank / Potongan (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  readOnly={!canEditFee}
                  value={adminBankStr}
                  onChange={(e) => setAdminBankStr(e.target.value)}
                  className={`w-full rounded-lg border px-3 py-2 text-sm font-semibold ${
                    canEditFee
                      ? 'border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-800'
                      : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                  }`}
                />
              </div>
              )}
              <div>
                <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                  Admin Agen / Profit (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  readOnly={!canEditFee}
                  value={adminAgentStr}
                  onChange={(e) => setAdminAgentStr(e.target.value)}
                  className={`w-full rounded-lg border px-3 py-2 text-sm font-semibold ${
                    canEditFee
                      ? 'border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-800'
                      : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                  }`}
                />
              </div>
            </div>
          </div>
          )}

          {/* Live Calculation Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm dark:border-emerald-900 dark:bg-emerald-950/40">
            <div>
              <span className="text-slate-700 dark:text-slate-300">
                {isTarik ? 'Pelanggan menerima:' : 'Pelanggan bayar:'}{' '}
              </span>
              <strong className="money-val text-slate-900 dark:text-white">
                {formatRupiah(customerPreview)}
              </strong>
            </div>
            <div>
              <span className="text-slate-700 dark:text-slate-300">Profit bersih: </span>
              <strong
                className={`money-val ${
                  profitPreview < 0
                    ? 'text-[#B91C1C] dark:text-red-400'
                    : 'text-[#15803D] dark:text-emerald-400'
                }`}
              >
                {formatRupiah(profitPreview)}
              </strong>
            </div>
          </div>

          {/* Optional Debt & Notes */}
          <div className="space-y-3">
            {!isFee && (
            <>
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={isDebt}
                onChange={(e) => setIsDebt(e.target.checked)}
                className="h-4 w-4 accent-[#B91C1C]"
              />
              <span>Bayar Nanti (Catat sebagai Hutang Pelanggan)</span>
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={
                  isDebt || (isTarik && cashPending)
                    ? 'Nama pelanggan (Wajib)'
                    : 'Nama pelanggan (Opsional)'
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="text"
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder="No. Ref / No. HP / ID Pelanggan"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            </>
            )}

            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={isFee ? 'Keterangan (opsional)' : 'Catatan tambahan (opsional)'}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setNewOpen(false)}
              className="min-h-[42px] rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="min-h-[42px] rounded-lg bg-[#0F4C81] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0c3d68] disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-700"
            >
              {createMutation.isPending ? 'Menyimpan...' : 'Simpan Transaksi'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Owner PIN Modal */}
      <Modal
        open={pinModalOpen}
        onClose={() => setPinModalOpen(false)}
        title="Otorisasi PIN Owner"
        subtitle="Masukkan PIN Owner untuk mengubah tarif admin khusus pelanggan ini."
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleVerifyOwnerPin} className="space-y-4">
          {pinError && (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300">
              {pinError}
            </div>
          )}
          <input
            type="password"
            autoFocus
            value={ownerPin}
            onChange={(e) => setOwnerPin(e.target.value)}
            placeholder="Masukkan PIN Owner"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-center text-lg tracking-widest dark:border-slate-700 dark:bg-slate-800"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPinModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0F4C81] px-4 py-2 text-sm font-semibold text-white dark:bg-blue-600"
            >
              Verifikasi
            </button>
          </div>
        </form>
      </Modal>

      {/* Void Modal */}
      <Modal
        open={Boolean(voidTarget)}
        onClose={() => {
          setVoidTarget(null);
          setVoidError(null);
          setVoidPin('');
        }}
        title="Void Transaksi"
        subtitle={
          voidTarget
            ? `Saldo akun terkait ${voidTarget.invoiceNo} akan dikembalikan otomatis.`
            : undefined
        }
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setVoidError(null);
            if (voidTarget && voidReason.trim()) {
              voidMutation.mutate({
                id: voidTarget.id,
                reason: voidReason,
                pin: voidPin,
              });
            }
          }}
          className="space-y-4"
        >
          {voidError && (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:bg-red-950/40 dark:text-red-300">
              {voidError}
            </div>
          )}
          <input
            type="text"
            required
            autoFocus
            value={voidReason}
            onChange={(e) => setVoidReason(e.target.value)}
            placeholder="Alasan pembatalan (contoh: salah nominal / gagal transfer)"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
          {!canDirectVoid && (
            <input
              type="password"
              required
              value={voidPin}
              onChange={(e) => setVoidPin(e.target.value)}
              placeholder="PIN Otorisasi Owner / Admin Saldo"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setVoidTarget(null);
                setVoidError(null);
                setVoidPin('');
              }}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={voidMutation.isPending}
              className="rounded-lg bg-[#B91C1C] px-4 py-2 text-sm font-semibold text-white hover:bg-red-800"
            >
              {voidMutation.isPending ? 'Memproses...' : 'Konfirmasi Void'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Settle Debt Modal */}
      <Modal
        open={Boolean(settleTarget)}
        onClose={() => setSettleTarget(null)}
        title="Pelunasan Hutang Pelanggan"
        subtitle={
          settleTarget
            ? `${settleTarget.invoiceNo} atas nama ${settleTarget.customerName || '-'}`
            : undefined
        }
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (settleTarget) {
              settleMutation.mutate({
                id: settleTarget.id,
                accountId: settleAccountId,
              });
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Masuk ke Akun Kas / Bank
            </label>
            <select
              value={settleAccountId}
              onChange={(e) => setSettleAccountId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {(accountsQuery.data || []).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSettleTarget(null)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={settleMutation.isPending}
              className="rounded-lg bg-[#15803D] px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              {settleMutation.isPending ? 'Menyimpan...' : 'Tandai Lunas'}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}

function CategorySummaryCard({
  title,
  data,
}: {
  title: string;
  data: { count: number; nominal: number; profit: number };
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          {title}
        </span>
        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
          {data.count} trx
        </span>
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <span className="money-val text-lg font-bold text-slate-900 dark:text-slate-100">
          {formatRupiah(data.nominal)}
        </span>
        <span className="money-val text-xs font-semibold text-[#15803D] dark:text-emerald-400">
          Profit {formatRupiah(data.profit)}
        </span>
      </div>
    </div>
  );
}

export default function TransaksiAgenPage() {
  return (
    <Suspense fallback={<LoadingState label="Memuat halaman transaksi agen..." />}>
      <TransaksiAgenContent />
    </Suspense>
  );
}
