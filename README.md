# SHANTI BASRI CELL (BRILink & Konter POS)

Aplikasi kasir berbasis web untuk manajemen agen BRILink, PPOB, dan penjualan barang konter fisik dengan sistem Role-Based Access Control (RBAC).

## Arsitektur & Lokasi Proyek
- **Backend API (`Laravel` + `MySQL 8.0`)**: `C:\laragon\www\edckasir`
  - Endpoint aktif melalui Laragon Apache: `http://localhost/edckasir/public/api/v1`
  - Database MySQL Laragon: `edckasir` (dan `edckasir_test` untuk PHPUnit)
- **Frontend Web (`Next.js 16 App Router` + `TypeScript` + `Tailwind CSS`)**: `c:\Users\ALEX\Downloads\edc\frontend`
- **Panduan Desain**: `c:\Users\ALEX\Downloads\edc\DESIGN.md`

## Menjalankan Secara Lokal

### 1. Backend Laravel (Laragon)
Pastikan Apache & MySQL di Laragon sudah jalan. Untuk migrasi atau seed data awal:

```powershell
cd "C:\laragon\www\edckasir"
C:\laragon\bin\php\php-8.3.28-Win32-vs16-x64\php.exe artisan migrate --seed
```

### 2. Frontend Next.js (`http://localhost:3000` atau `http://localhost:3001`)
```powershell
cd "c:\Users\ALEX\Downloads\edc\frontend"
pnpm run dev
```
Untuk mode produksi di port `3001`:
```powershell
cd "c:\Users\ALEX\Downloads\edc\frontend"
pnpm run build
pnpm exec next start -p 3001
```

## Role & Akun Default Seeder
*(Kotak kredensial default sudah dihapus dari halaman Login demi keamanan operasional kasir.)*

| Role | Username / Password | PIN Otorisasi | Hak Akses Utama |
| :--- | :--- | :--- | :--- |
| **Owner / Pemilik (`OWNER`)** | `owner` / `owner123` | `123456` | Full akses semua laporan, saldo, tarif, produk, void, serta **Kelola User & Role** (`/pengguna`). |
| **Admin Saldo & Stok (`ADMIN_SALDO`)** | `admin` / `admin123` | `654321` | Khusus **Edit/Set Saldo Akun, Tambah Akun, Pindah Saldo, Operasional, Kelola Stok/Opname, dan Void Langsung**. |
| **Kasir Operasional (`CASHIER`)** | `kasir` / `kasir123` | - | Murni transaksi agen, scan kasir fisik, pelunasan hutang, & kalkulator tunai. Diskon tarif & void wajib PIN Owner/Admin. |
