'use client';

import {
  IconBarcode,
  IconCheck,
  IconDownload,
  IconFileSpreadsheet,
  IconMinus,
  IconPackageImport,
  IconPlus,
  IconReceiptOff,
  IconScale,
  IconSearch,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { Modal } from '@/components/Modal';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';
import { apiFetch, downloadApiFile, getStoredUser, userCan } from '@/lib/api';
import { formatDateTimeWib, formatRupiah } from '@/lib/format';
import { printReceipt } from '@/lib/receipt';

type PriceType = 'RETAIL' | 'WHOLESALE';

interface Product {
  id: string;
  barcode: string | null;
  name: string;
  category: string;
  hpp: number;
  sellPrice: number;
  wholesalePrice: number;
  wholesaleMinQty: number;
  stock: number;
  minStock: number;
}

interface CashAccount {
  id: string;
  code: string;
  name: string;
  type: string;
  balance: number;
}

interface PhysicalSale {
  id: string;
  invoiceNo: string;
  subtotal: number;
  paidAmount: number | null;
  totalHpp: number;
  totalProfit: number;
  isDebt: boolean;
  debtPaid: boolean;
  customerName: string | null;
  status: 'COMPLETED' | 'VOID';
  soldAt: string;
  paymentAccount?: { name: string } | null;
  items?: Array<{ id: string; productName: string; qty: number; priceType: PriceType; sellPrice: number; subtotal: number }>;
}

interface StockMovement {
  id: string;
  type: 'RESTOCK' | 'SALE' | 'OPNAME' | 'VOID';
  qtyChange: number;
  stockBefore: number;
  stockAfter: number;
  notes: string | null;
  createdAt: string;
  product?: { name: string; barcode: string | null };
  creator?: { name: string };
}

interface CartItem {
  product: Product;
  qty: number;
  /** Kasir memilih eceran walau jumlahnya sudah cukup untuk grosir. */
  forceRetail?: boolean;
}

// Aturan yang sama dengan Product::hasWholesale() di backend.
function hasWholesale(p: Product): boolean {
  return p.wholesalePrice > 0 && p.wholesaleMinQty > 0 && p.wholesalePrice < p.sellPrice;
}

function canUseWholesale(item: CartItem): boolean {
  return hasWholesale(item.product) && item.qty >= item.product.wholesaleMinQty;
}

function cartPriceType(item: CartItem): PriceType {
  return canUseWholesale(item) && !item.forceRetail ? 'WHOLESALE' : 'RETAIL';
}

function cartUnitPrice(item: CartItem): number {
  return cartPriceType(item) === 'WHOLESALE'
    ? item.product.wholesalePrice
    : item.product.sellPrice;
}

export default function KasirFisikPage() {
  const queryClient = useQueryClient();
  const barcodeRef = useRef<HTMLInputElement>(null);
  const user = getStoredUser();
  const canManageProducts = userCan(user, 'canManageProducts');
  const canDirectVoid = userCan(user, 'canVoidTransactions');

  const [barcodeInput, setBarcodeInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [scanFeedback, setScanFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [paymentAccountId, setPaymentAccountId] = useState('');
  const [isDebt, setIsDebt] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [paidStr, setPaidStr] = useState('');
  const [autoPrint, setAutoPrint] = useState(true);
  const [activeTab, setActiveTab] = useState<'products' | 'sales' | 'movements'>('products');

  // Product Modals
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [pBarcode, setPBarcode] = useState('');
  const [pName, setPName] = useState('');
  const [pCategory, setPCategory] = useState('Umum');
  const [pHpp, setPHpp] = useState('');
  const [pSell, setPSell] = useState('');
  const [pWholesale, setPWholesale] = useState('');
  const [pWholesaleMin, setPWholesaleMin] = useState('');
  const [pStock, setPStock] = useState('0');
  const [pMinStock, setPMinStock] = useState('5');

  const [restockTarget, setRestockTarget] = useState<Product | null>(null);
  const [restockQty, setRestockQty] = useState('10');
  const [restockCost, setRestockCost] = useState('');
  const [restockNotes, setRestockNotes] = useState('');

  const [opnameTarget, setOpnameTarget] = useState<Product | null>(null);
  const [opnameStock, setOpnameStock] = useState('');
  const [opnameNotes, setOpnameNotes] = useState('');

  const importInputRef = useRef<HTMLInputElement>(null);
  const [csvFeedback, setCsvFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [lastSale, setLastSale] = useState<PhysicalSale | null>(null);
  const [voidTarget, setVoidTarget] = useState<PhysicalSale | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [voidPin, setVoidPin] = useState('');
  const [voidError, setVoidError] = useState<string | null>(null);

  useEffect(() => {
    setAutoPrint(localStorage.getItem('autoPrintReceipt') !== '0');
  }, []);

  const productsQuery = useQuery({
    queryKey: ['products', searchTerm],
    queryFn: () =>
      apiFetch<Product[]>(
        `/products${searchTerm.trim() ? `?search=${encodeURIComponent(searchTerm.trim())}` : ''}`,
      ),
  });

  const openRestock = (p: Product) => {
    setRestockTarget(p);
    setRestockQty('10');
    setRestockCost(String(p.hpp));
    setRestockNotes('');
  };

  const accountsQuery = useQuery({
    queryKey: ['cash-accounts'],
    queryFn: () => apiFetch<CashAccount[]>('/cash-accounts'),
  });

  const salesQuery = useQuery({
    queryKey: ['physical-sales'],
    queryFn: () => apiFetch<PhysicalSale[]>('/physical-sales'),
  });

  const movementsQuery = useQuery({
    queryKey: ['stock-movements'],
    queryFn: () => apiFetch<StockMovement[]>('/products/stock-movements'),
  });

  useEffect(() => {
    if (accountsQuery.data?.length && !paymentAccountId) {
      const laci = accountsQuery.data.find((a) => a.code === 'LACI_CASH') || accountsQuery.data[0];
      setPaymentAccountId(laci.id);
    }
  }, [accountsQuery.data, paymentAccountId]);

  const addToCart = (product: Product) => {
    if (product.stock <= 0) {
      setScanFeedback({ type: 'err', text: `Stok ${product.name} habis (0)` });
      return;
    }
    setCart((prev) => {
      const existing = prev.find((c) => c.product.id === product.id);
      if (existing) {
        if (existing.qty >= product.stock) {
          setScanFeedback({
            type: 'err',
            text: `Stok ${product.name} maksimal ${product.stock}`,
          });
          return prev;
        }
        return prev.map((c) =>
          c.product.id === product.id ? { ...c, qty: c.qty + 1 } : c,
        );
      }
      return [...prev, { product, qty: 1 }];
    });
    setScanFeedback({ type: 'ok', text: `+1 ${product.name}` });
  };

  const handleBarcodeScan = async (e: FormEvent) => {
    e.preventDefault();
    const code = barcodeInput.trim();
    if (!code) return;
    setBarcodeInput('');
    try {
      const product = await apiFetch<Product>(
        `/products/by-barcode/${encodeURIComponent(code)}`,
      );
      addToCart(product);
    } catch (err: unknown) {
      setScanFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : `Barcode ${code} tidak ditemukan`,
      });
    } finally {
      barcodeRef.current?.focus();
    }
  };

  const checkoutMutation = useMutation({
    mutationFn: () =>
      apiFetch<PhysicalSale>('/physical-sales', {
        method: 'POST',
        body: JSON.stringify({
          items: cart.map((c) => ({
            productId: c.product.id,
            qty: c.qty,
            priceType: cartPriceType(c),
          })),
          paymentAccountId: isDebt ? undefined : paymentAccountId,
          isDebt,
          paidAmount: isDebt || !paidStr ? undefined : paidAmount,
          customerName: customerName.trim() || undefined,
        }),
      }),
    onSuccess: (sale) => {
      setLastSale(sale);
      if (autoPrint) printReceipt(sale);
      setPaidStr('');
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['physical-sales'] });
      queryClient.invalidateQueries({ queryKey: ['stock-movements'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['cash-accounts'] });
      setCart([]);
      setIsDebt(false);
      setCustomerName('');
      setScanFeedback({ type: 'ok', text: 'Penjualan berhasil disimpan!' });
      barcodeRef.current?.focus();
    },
    onError: (err: unknown) => {
      setScanFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Checkout gagal',
      });
    },
  });

  const saveProductMutation = useMutation({
    mutationFn: () => {
      const payload = {
        barcode: pBarcode.trim() || undefined,
        name: pName.trim(),
        category: pCategory.trim() || 'Umum',
        hpp: parseInt(pHpp || '0', 10),
        sellPrice: parseInt(pSell || '0', 10),
        wholesalePrice: parseInt(pWholesale || '0', 10),
        wholesaleMinQty: parseInt(pWholesaleMin || '0', 10),
        minStock: parseInt(pMinStock || '5', 10),
      };
      if (editingProduct) {
        return apiFetch(`/products/${editingProduct.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      }
      return apiFetch('/products', {
        method: 'POST',
        body: JSON.stringify({
          ...payload,
          stock: parseInt(pStock || '0', 10),
        }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['stock-movements'] });
      setProductModalOpen(false);
    },
  });

  const importMutation = useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.append('file', file);
      return apiFetch<{ created: number; updated: number; warnings: string[] }>('/products-csv/import', {
        method: 'POST',
        body: form,
      });
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['stock-movements'] });
      setCsvFeedback({
        type: 'ok',
        text: `Impor berhasil: ${res.created} barang baru, ${res.updated} barang diperbarui.${
          res.warnings?.length ? ` Perlu dicek: ${res.warnings.join('; ')}` : ''
        }`,
      });
    },
    onError: (err: unknown) => {
      setCsvFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengimpor file',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ deleted: boolean; archived: boolean; message: string }>(`/products/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['stock-movements'] });
      setDeleteTarget(null);
      setDeleteError(null);
      setCsvFeedback({ type: 'ok', text: res.message });
    },
    onError: (err: unknown) => {
      setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus produk');
    },
  });

  const downloadCsv = (path: string, filename: string) => {
    setCsvFeedback(null);
    downloadApiFile(path, filename).catch((err: unknown) =>
      setCsvFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengunduh file',
      }),
    );
  };

  const restockMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/products/${restockTarget!.id}/restock`, {
        method: 'POST',
        body: JSON.stringify({
          qty: parseInt(restockQty || '0', 10),
          unitCost: restockCost ? parseInt(restockCost, 10) : undefined,
          notes: restockNotes.trim() || undefined,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['stock-movements'] });
      setRestockTarget(null);
    },
  });

  const opnameMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/products/${opnameTarget!.id}/opname`, {
        method: 'POST',
        body: JSON.stringify({
          actualStock: parseInt(opnameStock || '0', 10),
          notes: opnameNotes.trim() || undefined,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['stock-movements'] });
      setOpnameTarget(null);
    },
  });

  const voidSaleMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/physical-sales/${voidTarget!.id}/void`, {
        method: 'POST',
        body: JSON.stringify({
          reason: voidReason,
          ownerPin: !canDirectVoid ? voidPin : undefined,
        }),
      }),
    onSuccess: () => {
      setLastSale(null); // struk tersimpan sudah tidak sesuai status terbaru
      queryClient.invalidateQueries({ queryKey: ['physical-sales'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['stock-movements'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['cash-accounts'] });
      setVoidTarget(null);
      setVoidReason('');
      setVoidPin('');
      setVoidError(null);
    },
    onError: (err: unknown) => {
      setVoidError(err instanceof Error ? err.message : 'Gagal void penjualan');
    },
  });

  const settleSaleDebtMutation = useMutation({
    mutationFn: (saleId: string) =>
      apiFetch(`/physical-sales/${saleId}/settle-debt`, {
        method: 'POST',
        body: JSON.stringify({ paymentAccountId }),
      }),
    onSuccess: () => {
      setLastSale(null); // struk tersimpan sudah tidak sesuai status terbaru
      queryClient.invalidateQueries({ queryKey: ['physical-sales'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['cash-accounts'] });
    },
  });

  const cartTotal = cart.reduce((s, c) => s + cartUnitPrice(c) * c.qty, 0);
  const paidAmount = parseInt(paidStr || '0', 10);
  const change = paidAmount - cartTotal;
  const underpaid = !isDebt && paidStr !== '' && change < 0;
  const cartProfit = cart.reduce(
    (s, c) => s + (cartUnitPrice(c) - c.product.hpp) * c.qty,
    0,
  );

  const openAddProduct = () => {
    setEditingProduct(null);
    setPBarcode('');
    setPName('');
    setPCategory('Umum');
    setPHpp('');
    setPSell('');
    setPWholesale('');
    setPWholesaleMin('');
    setPStock('0');
    setPMinStock('5');
    setProductModalOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProduct(p);
    setPBarcode(p.barcode || '');
    setPName(p.name);
    setPCategory(p.category);
    setPHpp(String(p.hpp));
    setPSell(String(p.sellPrice));
    setPWholesale(p.wholesalePrice ? String(p.wholesalePrice) : '');
    setPWholesaleMin(p.wholesalePrice && p.wholesaleMinQty ? String(p.wholesaleMinQty) : '');
    setPMinStock(String(p.minStock));
    setProductModalOpen(true);
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Kasir Fisik & Stok Barang Konter
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Scan barcode langsung atau klik barang di tabel untuk transaksi cepat satu halaman.
            </p>
          </div>
          {canManageProducts && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => downloadCsv('/products-csv/template', 'template-data-barang.csv')}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <IconFileSpreadsheet className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                <span>Format Impor</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    '/products-csv/export',
                    `data-barang-${new Date().toISOString().slice(0, 10)}.csv`,
                  )
                }
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <IconDownload className="h-4 w-4" />
                <span>Ekspor</span>
              </button>
              <button
                type="button"
                disabled={importMutation.isPending}
                onClick={() => importInputRef.current?.click()}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <IconUpload className="h-4 w-4" />
                <span>{importMutation.isPending ? 'Mengimpor...' : 'Impor'}</span>
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) {
                    setCsvFeedback(null);
                    importMutation.mutate(file);
                  }
                }}
              />
              <button
                type="button"
                onClick={openAddProduct}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0F4C81] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0c3d68] dark:bg-blue-600 dark:hover:bg-blue-700"
              >
                <IconPlus className="h-4 w-4" />
                <span>Produk Baru</span>
              </button>
            </div>
          )}
        </div>

        {csvFeedback && (
          <div
            className={`rounded-lg border px-4 py-2.5 text-sm font-medium ${
              csvFeedback.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300'
            }`}
          >
            {csvFeedback.text}
          </div>
        )}

        {/* Top POS Row: Barcode Scanner + Keranjang */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
            <form onSubmit={handleBarcodeScan} className="flex gap-2">
              <div className="relative flex-1">
                <IconBarcode className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[#0F4C81] dark:text-blue-400" />
                <input
                  ref={barcodeRef}
                  type="text"
                  autoFocus
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  placeholder="Scan barcode produk di sini lalu tekan Enter..."
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm font-medium focus:border-[#0F4C81] focus:outline-none dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <button
                type="submit"
                className="min-h-[42px] rounded-lg bg-[#0F4C81] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0c3d68] dark:bg-blue-600"
              >
                Scan
              </button>
            </form>

            {scanFeedback && (
              <div
                className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                  scanFeedback.type === 'ok'
                    ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                }`}
              >
                {scanFeedback.text}
              </div>
            )}

            <div className="relative">
              <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari barang manual berdasarkan nama, kategori, atau barcode..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-800/70"
              />
            </div>

            <div className="grid max-h-64 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
              {(productsQuery.data || []).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={p.stock <= 0}
                  onClick={() => addToCart(p)}
                  className="flex flex-col justify-between rounded-lg border border-slate-200 p-2.5 text-left transition-colors hover:border-[#0F4C81] hover:bg-blue-50/40 disabled:opacity-45 dark:border-slate-800 dark:hover:border-blue-500 dark:hover:bg-slate-800"
                >
                  <div className="line-clamp-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {p.name}
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-1">
                    <span className="money-val text-xs font-bold text-[#0F4C81] dark:text-blue-400">
                      {formatRupiah(p.sellPrice)}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Stok {p.stock}
                    </span>
                  </div>
                  {hasWholesale(p) && (
                    <div className="mt-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                      Grosir {formatRupiah(p.wholesalePrice)} (min {p.wholesaleMinQty})
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Cart */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Keranjang Penjualan ({cart.reduce((s, c) => s + c.qty, 0)} item)
                </h2>
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCart([]);
                      setPaidStr('');
                    }}
                    className="text-xs font-semibold text-red-600 hover:underline dark:text-red-400"
                  >
                    Kosongkan
                  </button>
                )}
              </div>

              {cart.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  Keranjang kosong. Scan barcode atau klik barang di sebelah kiri.
                </div>
              ) : (
                <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                  {cart.map((item) => (
                    <div
                      key={item.product.id}
                      className="flex items-center justify-between gap-2 py-2.5 text-sm"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium text-slate-900 dark:text-slate-100">
                          {item.product.name}
                        </div>
                        <div className="money-val text-xs text-slate-500 dark:text-slate-400">
                          {formatRupiah(cartUnitPrice(item))} x {item.qty}
                        </div>
                        {canUseWholesale(item) ? (
                          <div
                            role="group"
                            aria-label={`Pilihan harga ${item.product.name}`}
                            className="mt-1 inline-flex overflow-hidden rounded border border-slate-300 text-xs font-semibold dark:border-slate-700"
                          >
                            {(['RETAIL', 'WHOLESALE'] as const).map((type) => {
                              const active = cartPriceType(item) === type;
                              return (
                                <button
                                  key={type}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() =>
                                    setCart((prev) =>
                                      prev.map((c) =>
                                        c.product.id === item.product.id
                                          ? { ...c, forceRetail: type === 'RETAIL' }
                                          : c,
                                      ),
                                    )
                                  }
                                  className={`px-2.5 py-1.5 ${
                                    active
                                      ? 'bg-[#0F4C81] text-white dark:bg-blue-600'
                                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  {type === 'RETAIL' ? 'Eceran' : 'Grosir'}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          hasWholesale(item.product) && (
                            <div className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                              Beli {item.product.wholesaleMinQty}+ dapat grosir{' '}
                              {formatRupiah(item.product.wholesalePrice)}
                            </div>
                          )
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label="Kurangi jumlah"
                          onClick={() =>
                            setCart((prev) =>
                              prev
                                .map((c) =>
                                  c.product.id === item.product.id
                                    ? { ...c, qty: c.qty - 1 }
                                    : c,
                                )
                                .filter((c) => c.qty > 0),
                            )
                          }
                          className="rounded border border-slate-300 p-1 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                        >
                          <IconMinus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="text"
                          inputMode="numeric"
                          aria-label={`Jumlah ${item.product.name}`}
                          value={item.qty || ''}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => {
                            const typed = parseInt(e.target.value.replace(/\D/g, '') || '0', 10);
                            const qty = Math.min(typed, item.product.stock);
                            if (typed > qty) {
                              setScanFeedback({
                                type: 'err',
                                text: `Stok ${item.product.name} maksimal ${item.product.stock}`,
                              });
                            }
                            setCart((prev) =>
                              prev.map((c) => (c.product.id === item.product.id ? { ...c, qty } : c)),
                            );
                          }}
                          // Kotak boleh kosong saat mengetik; ditinggalkan kosong kembali ke 1.
                          onBlur={() => {
                            if (item.qty > 0) return;
                            setCart((prev) =>
                              prev.map((c) => (c.product.id === item.product.id ? { ...c, qty: 1 } : c)),
                            );
                          }}
                          className="w-14 rounded border border-slate-300 bg-white py-1 text-center text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
                        />
                        <button
                          type="button"
                          aria-label="Tambah jumlah"
                          onClick={() => addToCart(item.product)}
                          className="rounded border border-slate-300 p-1 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                        >
                          <IconPlus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Hapus item"
                          onClick={() =>
                            setCart((prev) =>
                              prev.filter((c) => c.product.id !== item.product.id),
                            )
                          }
                          className="ml-1 rounded p-1 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                        >
                          <IconTrash className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-4 space-y-3 border-t border-slate-200 pt-3 dark:border-slate-800">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600 dark:text-slate-300">Total Bayar</span>
                <span className="money-val text-lg font-bold text-slate-900 dark:text-white">
                  {formatRupiah(cartTotal)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">Estimasi Profit</span>
                <span className="money-val font-semibold text-[#15803D] dark:text-emerald-400">
                  {formatRupiah(cartProfit)}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <select
                  disabled={isDebt}
                  value={paymentAccountId}
                  onChange={(e) => setPaymentAccountId(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
                >
                  {(accountsQuery.data || []).map((a) => (
                    <option key={a.id} value={a.id}>
                      Masuk: {a.name}
                    </option>
                  ))}
                </select>

                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium dark:border-slate-700">
                  <input
                    type="checkbox"
                    checked={isDebt}
                    onChange={(e) => setIsDebt(e.target.checked)}
                    className="h-4 w-4 accent-[#B91C1C]"
                  />
                  <span>Hutang / Bayar Nanti</span>
                </label>
              </div>

              {isDebt && (
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Nama pelanggan yang berhutang (wajib)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              )}

              {!isDebt && (
                <div className="space-y-2">
                  <label className="flex items-center justify-between gap-3 text-sm">
                    <span className="shrink-0 text-slate-600 dark:text-slate-300">Uang Bayar (Rp)</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={paidStr ? paidAmount.toLocaleString('id-ID') : ''}
                      onChange={(e) => setPaidStr(e.target.value.replace(/\D/g, '').slice(0, 12))}
                      placeholder="Kosong = uang pas"
                      className="w-full max-w-[200px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-right text-base font-bold placeholder:text-xs placeholder:font-normal dark:border-slate-700 dark:bg-slate-800"
                    />
                  </label>
                  {paidStr !== '' && cart.length > 0 && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-slate-600 dark:text-slate-300">
                        {underpaid ? 'Uang Kurang' : 'Kembalian'}
                      </span>
                      <span
                        className={`money-val text-lg font-bold ${
                          underpaid
                            ? 'text-[#B91C1C] dark:text-red-400'
                            : 'text-[#15803D] dark:text-emerald-400'
                        }`}
                      >
                        {formatRupiah(Math.abs(change))}
                      </span>
                    </div>
                  )}
                </div>
              )}

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={autoPrint}
                  onChange={(e) => {
                    setAutoPrint(e.target.checked);
                    localStorage.setItem('autoPrintReceipt', e.target.checked ? '1' : '0');
                  }}
                  className="h-4 w-4 accent-[#0F4C81]"
                />
                <span>Cetak struk otomatis</span>
              </label>

              <button
                type="button"
                disabled={cart.length === 0 || underpaid || checkoutMutation.isPending}
                onClick={() => checkoutMutation.mutate()}
                className="w-full min-h-[44px] rounded-lg bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
              >
                {checkoutMutation.isPending ? 'Menyimpan...' : 'Bayar & Simpan Penjualan'}
              </button>

              {lastSale && cart.length === 0 && lastSale.paidAmount != null && (
                <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm dark:border-emerald-900 dark:bg-emerald-950/40">
                  <span>Kembalian</span>
                  <strong className="money-val text-xl text-[#15803D] dark:text-emerald-400">
                    {formatRupiah(lastSale.paidAmount - lastSale.subtotal)}
                  </strong>
                </div>
              )}
              {lastSale && cart.length === 0 && (
                <button
                  type="button"
                  onClick={() => printReceipt(lastSale)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold dark:border-slate-700"
                >
                  Cetak Struk {lastSale.invoiceNo}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
          {[
            { id: 'products', label: 'Daftar Produk & Stok' },
            { id: 'sales', label: 'Riwayat Penjualan' },
            { id: 'movements', label: 'Riwayat Perubahan Stok' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                activeTab === tab.id
                  ? 'bg-[#0F4C81] text-white dark:bg-blue-600'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
          {canManageProducts && (
            <Link
              href="/tambah-stok"
              className="rounded-lg bg-[#15803D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#166534]"
            >
              + Tambah Stok
            </Link>
          )}
        </div>

        {/* Tab 1: Products */}
        {activeTab === 'products' && (
          <>
            {productsQuery.isLoading && <LoadingState label="Memuat daftar barang..." />}
            {productsQuery.isError && (
              <ErrorState message="Gagal memuat produk" onRetry={() => productsQuery.refetch()} />
            )}
            {productsQuery.data && productsQuery.data.length === 0 && (
              <EmptyState
                title="Belum ada produk"
                description="Tambahkan produk fisik konter beserta barcode agar bisa di-scan kasir."
              />
            )}
            {productsQuery.data && productsQuery.data.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                    <tr>
                      <th className="px-4 py-3">Produk & Barcode</th>
                      <th className="px-4 py-3">Kategori</th>
                      <th className="px-4 py-3 text-right">HPP</th>
                      <th className="px-4 py-3 text-right">Harga Jual</th>
                      <th className="px-4 py-3 text-right">Profit / Pcs</th>
                      <th className="px-4 py-3 text-right">Stok</th>
                      {canManageProducts && (
                        <th className="px-4 py-3 text-right">Aksi Cepat</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {productsQuery.data.map((p) => {
                      const low = p.stock <= p.minStock;
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {p.name}
                            </div>
                            <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                              {p.barcode || 'Tanpa barcode'}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                            {p.category}
                          </td>
                          <td className="money-val px-4 py-3 text-right text-slate-600 dark:text-slate-300">
                            {formatRupiah(p.hpp)}
                          </td>
                          <td className="money-val px-4 py-3 text-right font-semibold">
                            {formatRupiah(p.sellPrice)}
                            {hasWholesale(p) && (
                              <div className="text-xs font-medium text-amber-700 dark:text-amber-400">
                                Grosir {formatRupiah(p.wholesalePrice)} (min {p.wholesaleMinQty})
                              </div>
                            )}
                          </td>
                          <td className="money-val px-4 py-3 text-right font-semibold text-[#15803D] dark:text-emerald-400">
                            {formatRupiah(p.sellPrice - p.hpp)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span
                              className={`inline-flex rounded px-2 py-0.5 text-xs font-bold ${
                                low
                                  ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                                  : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200'
                              }`}
                            >
                              {p.stock}
                            </span>
                          </td>
                          {canManageProducts && (
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex flex-wrap justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openRestock(p)}
                                  className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                                >
                                  <IconPackageImport className="h-3.5 w-3.5" />
                                  <span>+ Stok</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpnameTarget(p);
                                    setOpnameStock(String(p.stock));
                                    setOpnameNotes('');
                                  }}
                                  className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                                >
                                  <IconScale className="h-3.5 w-3.5" />
                                  <span>Opname</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditProduct(p)}
                                  className="rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDeleteError(null);
                                    setDeleteTarget(p);
                                  }}
                                  className="inline-flex items-center gap-1 rounded border border-red-300 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/40"
                                >
                                  <IconTrash className="h-3.5 w-3.5" />
                                  <span>Hapus</span>
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* Tab 2: Sales */}
        {activeTab === 'sales' && (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {salesQuery.isLoading ? (
              <LoadingState label="Memuat penjualan..." />
            ) : !salesQuery.data?.length ? (
              <EmptyState
                title="Belum ada penjualan barang"
                description="Transaksi kasir fisik akan tampil otomatis di sini."
              />
            ) : (
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-3">Invoice & Waktu</th>
                    <th className="px-4 py-3">Item Terjual</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-right">Profit</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {salesQuery.data.map((s) => (
                    <tr key={s.id} className={s.status === 'VOID' ? 'opacity-60' : ''}>
                      <td className="px-4 py-3">
                        <div className="font-semibold">{s.invoiceNo}</div>
                        <div className="text-xs text-slate-500">
                          {formatDateTimeWib(s.soldAt)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {(s.items || []).map((i) => `${i.productName} (${i.qty}${i.priceType === 'WHOLESALE' ? ', grosir' : ''})`).join(', ')}
                        {s.customerName ? ` | ${s.customerName}` : ''}
                      </td>
                      <td className="money-val px-4 py-3 text-right font-semibold">
                        {formatRupiah(s.subtotal)}
                      </td>
                      <td className="money-val px-4 py-3 text-right font-semibold text-[#15803D] dark:text-emerald-400">
                        {formatRupiah(s.totalProfit)}
                      </td>
                      <td className="px-4 py-3">
                        {s.status === 'VOID' ? (
                          <span className="rounded bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700 dark:bg-red-950 dark:text-red-300">
                            VOID
                          </span>
                        ) : s.isDebt && !s.debtPaid ? (
                          <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                            Hutang
                          </span>
                        ) : (
                          <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                            Lunas
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {s.status === 'COMPLETED' && (
                          <div className="inline-flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => printReceipt(s)}
                              className="rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold dark:border-slate-700"
                            >
                              Struk
                            </button>
                            {s.isDebt && !s.debtPaid && (
                              <button
                                type="button"
                                onClick={() => settleSaleDebtMutation.mutate(s.id)}
                                className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white"
                              >
                                <IconCheck className="h-3.5 w-3.5" />
                                <span>Lunasi</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setVoidTarget(s)}
                              className="inline-flex items-center gap-1 rounded border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 dark:border-red-900 dark:text-red-400"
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
            )}
          </div>
        )}

        {/* Tab 3: Stock Movements */}
        {activeTab === 'movements' && (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {movementsQuery.isLoading ? (
              <LoadingState label="Memuat riwayat stok..." />
            ) : !movementsQuery.data?.length ? (
              <EmptyState title="Belum ada mutasi stok" description="Semua penambahan stok, penjualan, dan opname tercatat di sini." />
            ) : (
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-3">Waktu</th>
                    <th className="px-4 py-3">Produk</th>
                    <th className="px-4 py-3">Jenis</th>
                    <th className="px-4 py-3 text-right">Perubahan</th>
                    <th className="px-4 py-3 text-right">Stok Akhir</th>
                    <th className="px-4 py-3">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {movementsQuery.data.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {formatDateTimeWib(m.createdAt)}
                      </td>
                      <td className="px-4 py-3 font-medium">{m.product?.name || '-'}</td>
                      <td className="px-4 py-3">
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold dark:bg-slate-800">
                          {m.type}
                        </span>
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-bold ${
                          m.qtyChange >= 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-700 dark:text-red-400'
                        }`}
                      >
                        {m.qtyChange > 0 ? `+${m.qtyChange}` : m.qtyChange}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">{m.stockAfter}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">{m.notes || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* Add/Edit Product Modal */}
      <Modal
        open={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        title={editingProduct ? 'Edit Produk' : 'Tambah Produk Baru'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveProductMutation.mutate();
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Barcode (Opsional)</label>
              <input
                type="text"
                value={pBarcode}
                onChange={(e) => setPBarcode(e.target.value)}
                placeholder="Scan atau ketik barcode"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Kategori</label>
              <input
                type="text"
                value={pCategory}
                onChange={(e) => setPCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Nama Barang</label>
            <input
              type="text"
              required
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">HPP / Modal (Rp)</label>
              <input
                type="number"
                required
                min={0}
                value={pHpp}
                onChange={(e) => setPHpp(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Harga Jual (Rp)</label>
              <input
                type="number"
                required
                min={0}
                value={pSell}
                onChange={(e) => setPSell(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Harga Grosir (Opsional)</label>
              <input
                type="number"
                min={0}
                max={pSell ? Math.max(0, parseInt(pSell, 10) - 1) : undefined}
                required={Number(pWholesaleMin) > 0}
                value={pWholesale}
                onChange={(e) => setPWholesale(e.target.value)}
                placeholder="Contoh: 33000"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Minimal Beli Grosir</label>
              <input
                type="number"
                min={Number(pWholesale) > 0 ? 1 : 0}
                required={Number(pWholesale) > 0}
                value={pWholesaleMin}
                onChange={(e) => setPWholesaleMin(e.target.value)}
                placeholder="Contoh: 3"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {!editingProduct && (
              <div>
                <label className="mb-1 block text-xs font-semibold">Stok Awal</label>
                <input
                  type="number"
                  min={0}
                  value={pStock}
                  onChange={(e) => setPStock(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-semibold">Batas Minimum Stok</label>
              <input
                type="number"
                min={0}
                value={pMinStock}
                onChange={(e) => setPMinStock(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setProductModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saveProductMutation.isPending}
              className="rounded-lg bg-[#0F4C81] px-4 py-2 text-sm font-semibold text-white dark:bg-blue-600"
            >
              Simpan Produk
            </button>
          </div>
        </form>
      </Modal>

      {/* Restock Modal */}
      <Modal
        open={Boolean(restockTarget)}
        onClose={() => setRestockTarget(null)}
        title={`Tambah Stok: ${restockTarget?.name || ''}`}
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            restockMutation.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold">Jumlah Masuk</label>
            <input
              type="number"
              min={1}
              required
              autoFocus
              value={restockQty}
              onChange={(e) => setRestockQty(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">HPP Terbaru (Rp)</label>
            <input
              type="number"
              min={0}
              value={restockCost}
              onChange={(e) => setRestockCost(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Catatan</label>
            <input
              type="text"
              value={restockNotes}
              onChange={(e) => setRestockNotes(e.target.value)}
              placeholder="Kulakan agen / grosir"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRestockTarget(null)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#15803D] px-4 py-2 text-sm font-semibold text-white"
            >
              Simpan Stok
            </button>
          </div>
        </form>
      </Modal>

      {/* Opname Modal */}
      <Modal
        open={Boolean(opnameTarget)}
        onClose={() => setOpnameTarget(null)}
        title={`Stock Opname: ${opnameTarget?.name || ''}`}
        subtitle={`Stok tercatat sistem saat ini: ${opnameTarget?.stock ?? 0}`}
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            opnameMutation.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold">Stok Fisik Sebenarnya</label>
            <input
              type="number"
              min={0}
              required
              autoFocus
              value={opnameStock}
              onChange={(e) => setOpnameStock(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Keterangan Selisih</label>
            <input
              type="text"
              value={opnameNotes}
              onChange={(e) => setOpnameNotes(e.target.value)}
              placeholder="Contoh: penyesuaian hitung fisik rak"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOpnameTarget(null)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0F4C81] px-4 py-2 text-sm font-semibold text-white dark:bg-blue-600"
            >
              Simpan Opname
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Product Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          setDeleteTarget(null);
          setDeleteError(null);
        }}
        title={`Hapus ${deleteTarget?.name || 'Produk'}?`}
        subtitle="Untuk barang yang sudah tidak dijual."
        maxWidthClass="max-w-md"
      >
        <div className="space-y-3 text-sm">
          {deleteError && (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:bg-red-950/40 dark:text-red-300">
              {deleteError}
            </div>
          )}
          <p className="text-slate-700 dark:text-slate-300">
            Barang yang belum pernah terjual akan dihapus permanen. Barang yang sudah punya riwayat
            penjualan hanya diarsipkan (hilang dari kasir dan daftar) supaya nota dan laporan laba
            lama tetap utuh.
          </p>
          {deleteTarget && deleteTarget.stock > 0 && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
              Stok tercatat masih {deleteTarget.stock} pcs.
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setDeleteTarget(null);
                setDeleteError(null);
              }}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={deleteMutation.isPending}
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
              className="rounded-lg bg-[#B91C1C] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {deleteMutation.isPending ? 'Menghapus...' : 'Ya, Hapus'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Void Sale Modal */}
      <Modal
        open={Boolean(voidTarget)}
        onClose={() => {
          setVoidTarget(null);
          setVoidError(null);
          setVoidPin('');
        }}
        title={`Void Penjualan ${voidTarget?.invoiceNo || ''}`}
        subtitle="Stok barang dan saldo kas akan dikembalikan otomatis."
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setVoidError(null);
            voidSaleMutation.mutate();
          }}
          className="space-y-3"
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
            placeholder="Alasan void penjualan"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
          {!canDirectVoid && (
            <input
              type="password"
              required
              value={voidPin}
              onChange={(e) => setVoidPin(e.target.value)}
              placeholder="PIN Otorisasi Owner / Admin Saldo"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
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
              disabled={voidSaleMutation.isPending}
              className="rounded-lg bg-[#B91C1C] px-4 py-2 text-sm font-semibold text-white"
            >
              Konfirmasi Void
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
