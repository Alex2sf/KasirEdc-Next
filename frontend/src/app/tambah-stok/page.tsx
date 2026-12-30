'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { ErrorState, LoadingState } from '@/components/StateViews';
import { apiFetch, getStoredUser, userCan } from '@/lib/api';
import { formatRupiah } from '@/lib/format';
import { printStockReport, type StockReportLine } from '@/lib/receipt';

interface Product {
  id: string;
  barcode: string | null;
  name: string;
  hpp: number;
  sellPrice: number;
  wholesalePrice: number;
  wholesaleMinQty: number;
  stock: number;
  minStock: number;
}

// Nilai input disimpan sebagai teks supaya kolom bisa dikosongkan saat diketik.
interface Line {
  product: Product;
  qty: string;
  hpp: string;
  sellPrice: string;
  wholesalePrice: string;
  wholesaleMinQty: string;
}

type Field = Exclude<keyof Line, 'product'>;

const COLUMNS: Array<{ field: Field; label: string; width: string }> = [
  { field: 'qty', label: 'Qty', width: 'w-16' },
  { field: 'hpp', label: 'Harga Beli', width: 'w-24' },
  { field: 'sellPrice', label: 'Harga Jual', width: 'w-24' },
  { field: 'wholesalePrice', label: 'Harga Grosir', width: 'w-24' },
  { field: 'wholesaleMinQty', label: 'Min. Grosir', width: 'w-16' },
];

const num = (v: string) => parseInt(v || '0', 10) || 0;

export default function TambahStokPage() {
  const queryClient = useQueryClient();
  const canManage = userCan(getStoredUser(), 'canManageProducts');
  const [term, setTerm] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const [accountId, setAccountId] = useState('');
  // Daftar yang terakhir disimpan, supaya masih bisa dicetak untuk dicocokkan.
  const [saved, setSaved] = useState<StockReportLine[]>([]);

  const accountsQuery = useQuery({
    queryKey: ['cash-accounts'],
    queryFn: () => apiFetch<Array<{ id: string; code: string; name: string; balance: number }>>('/cash-accounts'),
  });
  const accounts = accountsQuery.data || [];
  const account = accounts.find((a) => a.id === accountId) ?? accounts.find((a) => a.code === 'LACI_CASH') ?? accounts[0];

  const productsQuery = useQuery({
    queryKey: ['products', ''],
    queryFn: () => apiFetch<Product[]>('/products'),
  });
  const products = productsQuery.data || [];
  const picked = new Set(lines.map((l) => l.product.id));
  const lowStock = products.filter((p) => p.stock <= p.minStock && !picked.has(p.id));
  const keyword = term.trim().toLowerCase();
  const matches = keyword
    ? products.filter((p) => p.name.toLowerCase().includes(keyword) || (p.barcode || '').includes(keyword))
    : [];

  const add = (p: Product) => {
    setMessage(null);
    setTerm('');
    setLines((prev) =>
      prev.some((l) => l.product.id === p.id)
        ? prev.map((l) => (l.product.id === p.id ? { ...l, qty: String(num(l.qty) + 1) } : l))
        : [
            ...prev,
            {
              product: p,
              qty: '1',
              hpp: String(p.hpp),
              sellPrice: String(p.sellPrice),
              wholesalePrice: String(p.wholesalePrice),
              wholesaleMinQty: String(p.wholesaleMinQty),
            },
          ],
    );
  };

  const reportLines: StockReportLine[] = lines.map((l) => ({
    barcode: l.product.barcode,
    name: l.product.name,
    qty: num(l.qty),
    hpp: num(l.hpp),
    sellPrice: num(l.sellPrice),
  }));

  const saveMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ updated: number }>('/products/restock-batch', {
        method: 'POST',
        body: JSON.stringify({
          cashAccountId: account?.id,
          items: lines.map((l) => ({
            productId: l.product.id,
            qty: num(l.qty),
            hpp: num(l.hpp),
            sellPrice: num(l.sellPrice),
            wholesalePrice: num(l.wholesalePrice),
            wholesaleMinQty: num(l.wholesaleMinQty),
          })),
        }),
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['stock-movements'] });
      queryClient.invalidateQueries({ queryKey: ['cash-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['account-mutations'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      setSaved(reportLines);
      setLines([]);
      setMessage({ ok: true, text: `Stok ${res.updated} barang berhasil disimpan, uang belanja sudah dicatat.` });
    },
    onError: (err: unknown) => {
      setMessage({ ok: false, text: err instanceof Error ? err.message : 'Gagal menyimpan stok' });
    },
  });

  const inputClass =
    'rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm dark:border-slate-700 dark:bg-slate-800';

  return (
    <AppShell>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Tambah Stok Barang</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Catat belanja barang fisik: pilih barang, isi jumlah dan harga, lalu simpan.
            </p>
          </div>
          <Link href="/kasir-fisik" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold dark:border-slate-700">
            Kembali ke Kasir
          </Link>
        </div>

        {!canManage ? (
          <ErrorState message="Akun ini tidak punya izin mengelola produk." />
        ) : (
          <>
            {productsQuery.isLoading && <LoadingState label="Memuat daftar barang..." />}
            {productsQuery.isError && (
              <ErrorState message="Gagal memuat produk" onRetry={() => productsQuery.refetch()} />
            )}

            {lowStock.length > 0 && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 dark:border-red-900 dark:bg-red-950/30">
                <p className="mb-2 text-sm font-semibold text-red-700 dark:text-red-300">
                  Stok menipis ({lowStock.length}), ketuk untuk menambahkan
                </p>
                <div className="flex max-h-44 flex-wrap gap-2 overflow-y-auto">
                  {lowStock.map((p) => (
                    <button key={p.id} type="button" onClick={() => add(p)} className="rounded-lg border border-red-100 bg-white px-3 py-2 text-left text-sm dark:border-red-900 dark:bg-slate-900">
                      <span className="block font-medium">{p.name}</span>
                      <span className="block text-xs text-slate-500">{p.barcode || '-'} • Stok: {p.stock}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const hit = matches.find((p) => p.barcode === term.trim()) ?? (matches.length === 1 ? matches[0] : null);
                if (hit) add(hit);
              }}
            >
              <input
                type="text"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Cari nama / barcode..."
                className={`w-full ${inputClass}`}
              />
              {keyword && (
                <div className="mt-1 max-h-64 overflow-y-auto rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                  {matches.map((p) => (
                    <button key={p.id} type="button" onClick={() => add(p)} className="flex w-full justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800">
                      <span>{p.name}</span>
                      <span className="shrink-0 text-xs text-slate-500">Stok {p.stock}</span>
                    </button>
                  ))}
                  {matches.length === 0 && <p className="px-3 py-2 text-sm text-slate-500">Barang tidak ditemukan.</p>}
                </div>
              )}
            </form>

            {message && (
              <div className={`rounded-lg px-3 py-2 text-sm ${message.ok ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300'}`}>
                {message.text}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm text-slate-600 dark:text-slate-300">Daftar Produk Dipilih ({lines.length})</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!lines.length && !saved.length}
                  onClick={() => printStockReport(lines.length ? reportLines : saved, getStoredUser()?.name || '-')}
                  className="rounded-lg bg-[#15803D] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {!lines.length && saved.length ? 'Cetak Laporan Terakhir' : 'Cetak Laporan'}
                </button>
                <button type="button" disabled={!lines.length} onClick={() => setLines([])} className="rounded-lg bg-red-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
                  Reset
                </button>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setMessage(null);
                saveMutation.mutate();
              }}
              className="space-y-3"
            >
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="bg-[#0F4C81] text-xs font-semibold text-white">
                    <tr>
                      <th className="px-3 py-3">Nama</th>
                      {COLUMNS.map((c) => (
                        <th key={c.field} className="px-1.5 py-3">{c.label}</th>
                      ))}
                      <th className="px-3 py-3">Untung</th>
                      <th className="px-3 py-3">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800 dark:bg-slate-900">
                    {lines.map((l) => {
                      const profit = num(l.sellPrice) - num(l.hpp);
                      return (
                        <tr key={l.product.id}>
                          <td className="min-w-[8rem] px-3 py-2 font-medium">{l.product.name}</td>
                          {COLUMNS.map((c) => (
                            <td key={c.field} className="px-1.5 py-2">
                              <input
                                type="number"
                                required
                                min={c.field === 'qty' ? 1 : 0}
                                aria-label={`${c.label} ${l.product.name}`}
                                value={l[c.field]}
                                onChange={(e) =>
                                  setLines((prev) =>
                                    prev.map((x) => (x.product.id === l.product.id ? { ...x, [c.field]: e.target.value } : x)),
                                  )
                                }
                                className={`${c.width} ${inputClass}`}
                              />
                            </td>
                          ))}
                          <td className={`money-val px-3 py-2 font-semibold ${profit < 0 ? 'text-red-600' : 'text-[#15803D] dark:text-emerald-400'}`}>
                            {formatRupiah(profit)}
                          </td>
                          <td className="px-3 py-2">
                            <button type="button" onClick={() => setLines((prev) => prev.filter((x) => x.product.id !== l.product.id))} className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white">
                              Hapus
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {!lines.length && (
                      <tr>
                        <td colSpan={8} className="px-3 py-6 text-center text-slate-500">Belum ada barang dipilih.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600 dark:text-slate-300">Total belanja</span>
                <span className="money-val text-lg font-bold">
                  {formatRupiah(lines.reduce((sum, l) => sum + num(l.qty) * num(l.hpp), 0))}
                </span>
              </div>
              <label className="block text-sm">
                <span className="mb-1 block text-slate-600 dark:text-slate-300">Uang belanja diambil dari</span>
                <select value={account?.id ?? ''} onChange={(e) => setAccountId(e.target.value)} className={`w-full ${inputClass}`}>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} (saldo {formatRupiah(a.balance)})
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit" disabled={!lines.length || !account || saveMutation.isPending} className="w-full min-h-[48px] rounded-lg bg-[#0F4C81] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50 dark:bg-blue-600">
                {saveMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </form>
          </>
        )}
      </div>
    </AppShell>
  );
}
