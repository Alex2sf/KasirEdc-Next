import { formatDateTimeWib, formatRupiah } from '@/lib/format';

export interface ReceiptSale {
  invoiceNo: string;
  soldAt: string;
  subtotal: number;
  /** Uang yang diserahkan pelanggan; null = uang pas. */
  paidAmount?: number | null;
  isDebt: boolean;
  debtPaid: boolean;
  customerName: string | null;
  items?: Array<{ productName: string; qty: number; sellPrice: number; subtotal: number }>;
}

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Cetak struk thermal 58 mm; tanpa dialog bila Chrome dijalankan dengan --kiosk-printing. */
export function printReceipt(sale: ReceiptSale) {
  const items = (sale.items || [])
    .map(
      (i) =>
        `<div>${escapeHtml(i.productName)}</div><div class="row"><span>${i.qty} x ${formatRupiah(i.sellPrice)}</span><span>${formatRupiah(i.subtotal)}</span></div>`,
    )
    .join('');
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(sale.invoiceNo)}</title><style>
@page { size: 58mm auto; margin: 0; }
body { width: 48mm; margin: 0 auto; padding: 2mm 0 6mm; font: 11px/1.35 monospace; color: #000; }
h1 { font-size: 13px; margin: 0; }
.center { text-align: center; }
.row { display: flex; justify-content: space-between; gap: 4px; }
.total { font-weight: bold; font-size: 12px; }
hr { border: 0; border-top: 1px dashed #000; margin: 4px 0; }
</style></head><body>
<div class="center"><h1>SHANTI BASRI CELL</h1><div>Agen BRILink &amp; Konter</div></div><hr>
<div>${escapeHtml(sale.invoiceNo)}</div><div>${formatDateTimeWib(sale.soldAt)}</div>
${sale.customerName ? `<div>Pelanggan: ${escapeHtml(sale.customerName)}</div>` : ''}<hr>
${items}<hr>
<div class="row total"><span>TOTAL</span><span>${formatRupiah(sale.subtotal)}</span></div>
${sale.paidAmount != null ? `<div class="row"><span>Bayar</span><span>${formatRupiah(sale.paidAmount)}</span></div><div class="row"><span>Kembali</span><span>${formatRupiah(sale.paidAmount - sale.subtotal)}</span></div>` : ''}
<div class="row"><span>Status</span><span>${sale.isDebt && !sale.debtPaid ? 'BELUM LUNAS' : 'LUNAS'}</span></div><hr>
<div class="center">Terima kasih</div>
</body></html>`;

  // Chrome Android tidak bisa mencetak isi iframe, jadi di sana tetap lewat tab baru.
  if (/Android/i.test(navigator.userAgent)) printHtml(html);
  else printInFrame(html);
}

// Tanpa popup, supaya bisa dipanggil otomatis setelah penjualan tersimpan.
function printInFrame(html: string) {
  document.getElementById('receipt-frame')?.remove();
  const frame = document.createElement('iframe');
  frame.id = 'receipt-frame';
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0';
  frame.onload = () => frame.contentWindow?.print();
  frame.srcdoc = html;
  document.body.appendChild(frame);
}

// Dibuka di tab baru supaya laporannya bisa dilihat dulu (juga di HP/tablet).
function printHtml(html: string) {
  const win = window.open('', '_blank');
  if (!win) {
    alert('Popup diblokir browser. Izinkan popup untuk situs ini lalu cetak lagi.');
    return;
  }
  const button =
    '<style>@media print{.noprint{display:none}}</style><button class="noprint" onclick="window.print()" style="display:block;width:100%;padding:12px;margin-top:16px;font-size:16px">Cetak</button></body>';
  win.document.write(html.replace('</body>', button));
  win.document.close();
  win.focus();
  win.print();
}

export interface StockReportLine {
  barcode: string | null;
  name: string;
  qty: number;
  hpp: number;
  sellPrice: number;
}

/** Laporan barang masuk (tabel selebar kertas) untuk dicocokkan dengan belanjaan. */
export function printStockReport(lines: StockReportLine[], printedBy: string) {
  const rows = lines
    .map(
      (l) =>
        `<tr><td>${escapeHtml(l.barcode || '-')}</td><td>${escapeHtml(l.name)}</td><td class="c">${l.qty}</td><td class="r">${formatRupiah(l.hpp)}</td><td class="r">${formatRupiah(l.sellPrice)}</td><td class="r">${formatRupiah(l.qty * l.hpp)}</td></tr>`,
    )
    .join('');
  const totalQty = lines.reduce((sum, l) => sum + l.qty, 0);
  const total = lines.reduce((sum, l) => sum + l.qty * l.hpp, 0);
  printHtml(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Laporan Tambah Stok</title><style>
@page { margin: 10mm; }
body { margin: 16px; font: 13px/1.4 sans-serif; color: #000; }
h1 { margin: 0 0 4px; font-size: 20px; }
table { width: 100%; border-collapse: collapse; margin-top: 16px; }
th, td { border: 1px solid #ccc; padding: 6px 8px; text-align: left; }
th { background: #f2f2f2; text-align: center; }
.c { text-align: center; }
.r { text-align: right; white-space: nowrap; }
.total { margin-top: 12px; text-align: right; }
</style></head><body><h1>SHANTI BASRI CELL</h1>
<div><b>Tanggal Cetak:</b> ${formatDateTimeWib(new Date())}</div>
<div><b>Dicetak Oleh:</b> ${escapeHtml(printedBy)}</div>
<table><thead><tr><th>Barcode</th><th>Produk</th><th>Qty</th><th>Harga Beli</th><th>Harga Jual</th><th>Total Modal</th></tr></thead><tbody>${rows}</tbody></table>
<div class="total"><div><b>Total Qty:</b> ${totalQty}</div><div><b>Total Modal:</b> ${formatRupiah(total)}</div></div></body></html>`);
}
