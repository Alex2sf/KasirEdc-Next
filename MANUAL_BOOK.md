# Buku Panduan Pengguna (Manual Book)
## SHANTI BASRI CELL: Sistem Kasir BRILink & Konter

Dokumen ini adalah panduan operasional harian untuk **Owner / Pemilik**, **Admin Saldo & Stok**, dan **Kasir Operasional** dalam menggunakan aplikasi web **SHANTI BASRI CELL** (`https://kasiredc.my.id/`). Setiap gambar diambil langsung dari web aktif dan diberi **tanda kotak/lingkaran merah, tanda panah, serta angka bernomor** untuk memudahkan identifikasi tombol dan kolom penting.

---

## Daftar Isi
1. [Akun, Role & Matriks Hak Akses](#1-akun-role--matriks-hak-akses)
2. [Panduan Setiap Halaman](#2-panduan-setiap-halaman)
   - [2.1 Halaman Login (`/login`)](#21-halaman-login-login)
   - [2.2 Dashboard Operasional (`/`)](#22-dashboard-operasional-)
   - [2.3 Transaksi Agen BRILink & PPOB (`/transaksi-agen`)](#23-transaksi-agen-brilink--ppob-transaksi-agen)
   - [2.4 Kasir Fisik & Stok Barang (`/kasir-fisik`)](#24-kasir-fisik--stok-barang-kasir-fisik)
   - [2.5 Saldo Akun, Pindah Saldo & Operasional (`/akun-kas`)](#25-saldo-akun-pindah-saldo--operasional-akun-kas)
   - [2.6 Kalkulator Tunai Laci Kas (`/kalkulator`)](#26-kalkulator-tunai-laci-kas-kalkulator)
   - [2.7 Pengaturan Tarif Admin Otomatis (`/pengaturan`)](#27-pengaturan-tarif-admin-otomatis-pengaturan)
   - [2.8 Kelola User & Hak Akses Role (`/pengguna`)](#28-kelola-user--hak-akses-role-pengguna)
3. [SOP Operasional Harian Konter](#3-sop-operasional-harian-konter)
4. [Aturan Perhitungan Buku Kas (Otomatis)](#4-aturan-perhitungan-buku-kas-otomatis)

---

## 1. Akun, Role & Matriks Hak Akses

Aplikasi menggunakan sistem **Role-Based Access Control (RBAC)** dengan tabel `roles` dan `users` di database MySQL `edckasir`.

### Akun Default Awal (Seeder)
> **Penting:** Segera ubah password dan PIN default di menu **Kelola User & Role** (`/pengguna`) sebelum aplikasi digunakan oleh pegawai di konter.

| Role | Username | Password Default | PIN Otorisasi | Ringkasan Tugas |
| :--- | :--- | :--- | :--- | :--- |
| **Owner / Pemilik (`OWNER`)** | `owner` | `owner123` | `123456` | Pemilik usaha, akses penuh semua fitur termasuk tarif & user |
| **Admin Saldo & Stok (`ADMIN_SALDO`)** | `admin` | `admin123` | `654321` | Pengelola saldo rekening, stok/opname barang, & void langsung |
| **Kasir Operasional (`CASHIER`)** | `kasir` | `kasir123` | *(tidak ada)* | Melayani transaksi harian pelanggan & kasir fisik |

### Matriks Izin Default per Role

| Izin (Permission) | Owner (`OWNER`) | Admin Saldo (`ADMIN_SALDO`) | Kasir (`CASHIER`) |
| :--- | :---: | :---: | :---: |
| Input Transaksi Agen & Kasir Fisik | Ya | Ya | Ya |
| Pelunasan Hutang & Kalkulator Tunai | Ya | Ya | Ya |
| Lihat Dashboard, Export Excel & Laporan WA | Ya | Ya | Ya |
| **Edit & Pindah Saldo** (`can_edit_balance`) | Ya | Ya | Tidak |
| **Kelola Stok & Produk** (`can_manage_products`) | Ya | Ya | Tidak |
| **Void Langsung tanpa PIN** (`can_void_transactions`) | Ya | Ya | Wajib PIN |
| **Ubah Tarif Khusus Transaksi** | Ya | Ya | Wajib PIN |
| **Kelola Tarif Admin** (`can_manage_tariffs`) | Ya | Tidak | Tidak |
| **Kelola User & Role** (`can_manage_users`) | Ya | Tidak | Tidak |

---

## 2. Panduan Setiap Halaman

### 2.1 Halaman Login (`/login`)

![Halaman Login SHANTI BASRI CELL](docs/screenshots-annotated/01-login.png)

**Keterangan angka merah:**
1. **Server Kasir Terhubung**: Indikator koneksi ke server (`GET /api/v1/health`). Hijau berarti siap dipakai.
2. **Mode Malam**: Tombol pindah tampilan Mode Siang / Mode Malam.
3. **Kolom Username & Password**: Isi akun kerja sesuai jabatan masing-masing.
4. **Ikon Mata**: Klik untuk melihat atau menyembunyikan password sebelum login.
5. **Masuk ke Kasir**: Tombol masuk ke dashboard aplikasi.

- **Indikator Koneksi Server**: Otomatis memeriksa koneksi ke `GET /api/v1/health`.
  - Titik hijau (`Server Kasir Terhubung`): siap login.
  - Titik merah (`Server Kasir Tidak Terjangkau`): muncul banner peringatan kuning agar Apache/MySQL Laragon dinyalakan terlebih dahulu.
- **Tampilkan / Sembunyikan Password**: Klik ikon mata di kanan kolom password untuk mengecek ketikan sebelum menekan **Masuk ke Kasir**.
- **Mode Siang / Mode Malam**: Klik tombol **Mode Malam** / **Mode Siang** di pojok kanan atas. Pengaturan ini juga tersedia di seluruh halaman dalam aplikasi.
- **Keamanan**: Halaman login tidak menampilkan password atau PIN default apa pun.

---

### 2.2 Dashboard Operasional (`/`)

![Dashboard Operasional SHANTI BASRI CELL](docs/screenshots-annotated/02-dashboard.png)

**Keterangan angka merah:**
1. **Menu Navigasi (Hamburger)**: Membuka daftar menu sidebar ke seluruh halaman aplikasi.
2. **Tombol Aksi Cepat**: Pintasan ke **+ Transaksi Agen**, **Kasir Fisik**, **Export Excel**, dan **Laporan WA**.
3. **Total Semua Akun**: Gabungan saldo seluruh 13 akun aktif (`Laci Kas`, bank, e-wallet, dan provider PPOB).
4. **Kelola & Pindah Saldo**: Pintasan menuju halaman `/akun-kas` untuk pindah saldo, edit saldo, atau catat belanja.
5. **Mode Malam & Keluar**: Ganti tema tampilan atau logout dari akun shift.

Halaman ringkasan harian untuk memantau posisi uang dan keuntungan toko secara real-time:
1. **Tombol Aksi Cepat** (bagian atas):
   - **+ Transaksi Agen**: Membuka form transaksi agen baru secara langsung.
   - **Kasir Fisik**: Masuk ke layar scan barcode dan penjualan barang konter.
   - **Export Excel**: Mengunduh file `.xlsx` dengan 4 sheet (`Ringkasan`, `Transaksi Agen`, `Penjualan Fisik`, dan `Arus Kas & Operasional`).
   - **Laporan WA**: Membuka jendela rekap harian siap kirim ke WhatsApp (pilih tanggal, klik **Salin Teks**, atau klik **Buka WhatsApp**).
2. **Saldo Akun & Laci Kas**: Kartu biru menampilkan **Total Semua Akun**, diikuti seluruh 13 akun aktif (`Laci Kas`, `EDC BRI`, `BRI`, `BNI`, `BSB Sumsel`, `Mandiri`, `SeaBank`, `DANA`, `QRIS`, `Digipos`, `GoBuy`, `KAI`, `Sydiva`).
3. **Pendapatan Agen (BRILink & PPOB)**: Menampilkan angka **Hari ini** dan **Bulan ini** untuk Omzet, Pendapatan Kotor, Admin Bank/Provider, Pendapatan Bersih, Hutang Belum Lunas, dan Jumlah Transaksi.
4. **Pendapatan Kasir Fisik**: Menampilkan Pendapatan Kotor, Keuntungan Bersih, Hutang Belum Lunas, dan Jumlah Nota Penjualan.
5. **Grafik Keuntungan Harian (14 Hari Terakhir)**: Perbandingan batang profit bersih Transaksi Agen vs Kasir Fisik.

---

### 2.3 Transaksi Agen BRILink & PPOB (`/transaksi-agen`)

![Halaman Riwayat Transaksi Agen](docs/screenshots-annotated/03-transaksi-agen.png)

**Keterangan angka merah:**
1. **Export Excel**: Mengunduh rekap transaksi ke file `.xlsx`.
2. **+ Transaksi Baru**: Membuka formulir pencatatan transaksi agen baru.
3. **Ringkasan per Kategori**: Total nominal, jumlah transaksi, dan profit untuk Setor/Transfer, Tarik Tunai, serta Pulsa/Token/PPOB.
4. **Filter Riwayat**: Saring berdasarkan rentang tanggal, kategori layanan, atau centang **Hutang Belum Lunas Saja**.

#### A. Mencatat Transaksi Baru

![Modal Transaksi Agen Baru dengan Tarif Otomatis](docs/screenshots-annotated/04-modal-transaksi-baru.png)

**Keterangan angka merah:**
1. **Jenis Layanan & Akun Sumber**: Pilih layanan (mis. Setor Tunai) dan mesin EDC/bank/provider sumber.
2. **Nominal Transaksi (Rp)**: Masukkan nominal pokok transaksi (contoh: `200000`).
3. **Rincian Biaya Admin (Otomatis)**: Admin Bank dan Admin Agen terisi otomatis dari tabel tier nominal.
4. **Ringkasan Bayar & Profit**: Cek nominal yang dibayar pelanggan (`Rp 205.000`) dan profit bersih (`Rp 4.000`).
5. **Bayar Nanti (Hutang Pelanggan)**: Centang bila pelanggan belum membayar lunas (nama pelanggan wajib diisi).
6. **Simpan Transaksi**: Menyimpan data dan langsung memperbarui saldo rekening serta laci kas.

1. Klik tombol **Transaksi Baru**.
2. Pilih **Jenis Layanan** (`Setor Tunai`, `Transfer Antar Bank`, `Tarik Tunai`, `Pulsa Reguler`, `Paket Internet`, `Token Listrik / PLN`, `Tagihan PDAM`, `Tagihan BPJS`, atau `Top Up E-Wallet`).
3. Pilih **Mesin EDC / Akun Bank / Provider** sebagai sumber transaksi (saldo tersedia tampil langsung di dropdown).
4. Masukkan **Nominal Transaksi (Rp)**.
5. Sistem otomatis mengisi **Admin Bank / Modal** dan **Admin Agen / Profit** berdasarkan tabel tier nominal.
6. Khusus **Tarik Tunai**, pilih mode biaya admin:
   - **Potong dari uang diterima**: Contoh tarik `Rp 200.000`, total admin `Rp 5.000`, pelanggan menerima tunai `Rp 195.000`.
   - **Admin dibayar tunai terpisah**: Pelanggan menerima penuh `Rp 200.000`, lalu menyerahkan uang admin `Rp 5.000` (uang keluar bersih dari laci tetap `Rp 195.000`).
7. Cek kotak hijau di bawah form untuk memastikan nominal **Pelanggan bayar / menerima** dan **Profit bersih**.
8. *(Opsional)* Isi **Nama pelanggan**, **No. Ref / No. HP / ID Pelanggan**, dan **Catatan tambahan**.
9. Klik **Simpan Transaksi**. Saldo rekening dan laci kas langsung berubah otomatis.

#### B. Mengubah Tarif Khusus (Diskon Pelanggan)
- **Owner** & **Admin Saldo** dapat langsung mengubah angka Admin Bank / Admin Agen.
- **Kasir** melihat kolom dalam mode terkunci. Untuk memberi diskon khusus pelanggan tertentu:
  1. Klik **Ubah Khusus (PIN Owner)**.
  2. Minta Owner atau Admin Saldo memasukkan PIN otorisasi (`123456` / `654321`).
  3. Klik **Verifikasi**, ubah nominal admin, lalu simpan transaksi.

#### C. Transaksi Hutang / Bayar Nanti & Pelunasan
1. Centang **Bayar Nanti (Catat sebagai Hutang Pelanggan)** pada form transaksi baru.
2. **Nama pelanggan wajib diisi**.
3. Transaksi tercatat dengan badge kuning **Hutang** dan uang belum masuk ke laci kas sampai dilunasi.
4. Untuk melunasi: centang filter **Hutang Belum Lunas Saja**, klik **Lunasi** pada baris transaksi, pilih akun penerima uang (mis. `Laci Kas`), lalu klik **Tandai Lunas**.

#### D. Membatalkan Transaksi (Void)
1. Klik tombol **Void** pada baris transaksi berstatus `COMPLETED`.
2. Masukkan alasan pembatalan (contoh: `Salah nominal`).
3. Khusus **Kasir**, masukkan juga **PIN Otorisasi Owner / Admin Saldo**.
4. Klik **Konfirmasi Void**. Status berubah menjadi **VOID** dan seluruh mutasi saldo (termasuk pelunasan hutang bila sudah sempat dilunasi) otomatis dikembalikan ke posisi semula.

---

### 2.4 Kasir Fisik & Stok Barang (`/kasir-fisik`)

![Halaman Kasir Fisik dan Stok Barang](docs/screenshots-annotated/05-kasir-fisik.png)

**Keterangan angka merah:**
1. **+ Produk Baru**: Menambah barang konter baru lengkap dengan barcode, HPP, harga jual, dan stok awal.
2. **Kolom Scan Barcode**: Arahkan barcode scanner ke produk lalu tekan **Enter** atau klik **Scan** untuk memasukkan ke keranjang.
3. **Pencarian Barang Manual**: Cari barang berdasarkan nama, kategori, atau barcode jika tidak memakai scanner.
4. **Akun Pembayaran & Hutang**: Pilih rekening/laci penerima uang atau centang **Hutang / Bayar Nanti**.
5. **Bayar & Simpan Penjualan**: Menyelesaikan nota penjualan, mengurangi stok, dan menambah kas otomatis.

Seluruh proses penjualan, pencarian produk, restock, dan opname digabung dalam satu halaman agar kasir tidak perlu berpindah menu.

#### A. Menjual Barang (Scan Barcode atau Klik Manual)
1. Pastikan kursor berada di kolom **Scan barcode produk di sini lalu tekan Enter...**.
2. Arahkan **Barcode Scanner** ke produk. Barang otomatis masuk ke **Keranjang Penjualan** (`+1`).
3. Jika barang tidak memiliki barcode, gunakan kolom pencarian nama/kategori lalu klik kartu barang yang tersedia.
4. Di keranjang sebelah kanan, gunakan tombol **`-`** / **`+`** atau ikon tempat sampah untuk mengatur jumlah item.
5. Pilih akun penerima pembayaran (default: `Laci Kas`) atau centang **Hutang / Bayar Nanti** (wajib isi nama pelanggan).
6. Klik **Bayar & Simpan Penjualan**. Stok barang otomatis berkurang dan kas otomatis bertambah.

#### B. Kelola Produk, Tambah Stok & Stock Opname *(Khusus Admin Saldo & Owner)*
Pada tab **Daftar Produk & Stok**, pengguna dengan izin `can_manage_products` melihat:
- **Produk Baru**: Menambah barang baru (barcode opsional, kategori, HPP, harga jual, stok awal, batas minimum stok).
- **+ Stok (Restock)**: Menambah jumlah stok barang masuk sekaligus memperbarui HPP terbaru bila harga kulakan berubah.
- **Opname (Stock Opname)**: Menyesuaikan angka stok sistem dengan hasil hitung fisik di rak beserta keterangan selisihnya.
- **Edit**: Memperbarui nama, barcode, kategori, HPP, harga jual, atau batas minimum stok.

#### C. Tab Riwayat Penjualan & Riwayat Perubahan Stok
- **Riwayat Penjualan**: Menampilkan seluruh nota penjualan fisik, profit per nota, tombol **Lunasi** (untuk nota hutang), dan tombol **Void** (wajib PIN untuk Kasir). Void otomatis mengembalikan stok barang dan membalik saldo kas.
- **Riwayat Perubahan Stok**: Log lengkap setiap pergerakan stok dengan jenis `RESTOCK`, `SALE`, `OPNAME`, dan `VOID`.

---

### 2.5 Saldo Akun, Pindah Saldo & Operasional (`/akun-kas`)

![Halaman Akun dan Buku Besar Arus Kas](docs/screenshots-annotated/06-akun-kas.png)

**Keterangan angka merah:**
1. **+ Akun Baru**: Menambahkan rekening bank, e-wallet, provider, atau laci kas baru.
2. **Pindah Saldo**: Memindahkan dana antar rekening lengkap dengan opsi biaya transfer bank.
3. **Operasional / Belanja**: Mencatat uang keluar belanja toko atau uang masuk tambah modal.
4. **Laporan WA**: Membuka rekap saldo dan transaksi harian siap kirim ke WhatsApp.
5. **Edit Saldo**: Menyesuaikan saldo riil suatu akun langsung dari kartunya (khusus Admin Saldo & Owner).

Halaman ini menampilkan seluruh posisi saldo rekening/e-wallet/provider beserta **Buku Besar Arus Kas (Mutasi Saldo)**.

- **Kasir (`CASHIER`)**: Mode **lihat saja** (tampil keterangan pembatasan hak akses).
- **Admin Saldo & Owner** (`can_edit_balance`): Dapat melakukan aksi berikut:
  1. **Akun Baru**: Menambahkan rekening bank, e-wallet, provider PPOB, atau laci kas baru beserta saldo awal.
  2. **Pindah Saldo**: Memindahkan dana antar akun (contoh: dari `BRI` ke `BNI`), lengkap dengan kolom **Biaya Transfer Bank (Rp)** bila ada potongan antar bank. Sistem menolak pindah saldo jika saldo akun asal tidak mencukupi.
  3. **Operasional / Belanja**: Mencatat **Uang Keluar (Belanja/Biaya)** (mis. beli kertas thermal, listrik, bensin kurir) atau **Uang Masuk (Tambah Modal)**.
  4. **Edit Saldo**: Menyesuaikan saldo riil suatu akun langsung dari kartunya. Selisih naik/turun tetap tercatat rapi sebagai mutasi `INITIAL_BALANCE` di buku besar.
- Gunakan dropdown **Semua Akun** pada bagian **Buku Besar Arus Kas** untuk memfilter riwayat mutasi per rekening.

---

### 2.6 Kalkulator Tunai Laci Kas (`/kalkulator`)

![Halaman Kalkulator Tunai Laci Kas](docs/screenshots-annotated/07-kalkulator.png)

**Keterangan angka merah:**
1. **Reset Hitungan**: Mengosongkan seluruh jumlah pecahan kembali ke `Rp 0`.
2. **Kartu Rekonsiliasi**: Perbandingan otomatis antara **Saldo Laci Kas (Sistem)**, **Total Uang Fisik Dihitung**, dan **Selisih**.
3. **Tombol Cepat & Qty Pecahan**: Tekan `-1`, `+1`, `+5`, `+10`, atau ketik langsung jumlah lembar/keping untuk tiap pecahan.

Alat bantu hitung fisik uang di laci saat serah terima shift atau tutup toko:
1. Bandingkan otomatis dengan kartu **Saldo Laci Kas (Sistem)**.
2. Masukkan jumlah lembar/keping untuk setiap pecahan (`Rp 100.000` sampai `Rp 100`) menggunakan tombol cepat **`-1`**, **`+1`**, **`+5`**, **`+10`**, atau ketik angka langsung.
3. Kartu **Selisih (Fisik vs Sistem)** akan otomatis menampilkan status:
   - **Pas / Klop (Rp 0)** (hijau) jika uang fisik sesuai catatan sistem.
   - **Lebih Rp ...** atau **Kurang Rp ...** (merah) jika terjadi selisih.
4. Klik **Reset Hitungan** untuk mengosongkan kalkulator kembali ke `Rp 0`.

---

### 2.7 Pengaturan Tarif Admin Otomatis (`/pengaturan`)

![Halaman Pengaturan Tarif Admin Otomatis](docs/screenshots-annotated/08-pengaturan-tarif.png)

**Keterangan angka merah:**
1. **+ Tambah Tier Tarif**: Tombol utama untuk menambah aturan range nominal baru.
2. **+ Tier Baru**: Pintasan menambah tier khusus di dalam kartu layanan tertentu (mis. Setor Tunai).
3. **Kolom Admin Agen (Profit)**: Nilai keuntungan bersih agen yang otomatis dihitung untuk tiap range nominal.
4. **Ikon Hapus (Tempat Sampah)**: Menghapus baris tier tarif yang sudah tidak digunakan.

Khusus **Owner** (atau role yang diberi izin `can_manage_tariffs`):
- Setiap layanan memiliki daftar range nominal (`Nominal Minimal` sampai `Nominal Maksimal`), **Admin Bank**, dan **Admin Agen (Profit)**.
- Klik **+ Tier Baru** atau **Tambah Tier Tarif** untuk menambah aturan range nominal baru.
- Klik ikon tempat sampah untuk menghapus tier yang tidak dipakai.
- Jika suatu transaksi memiliki nominal di luar seluruh tier yang terdaftar, sistem otomatis memakai tarif default yang tampil di header kartu layanan.

---

### 2.8 Kelola User & Hak Akses Role (`/pengguna`)

![Halaman Kelola User dan Hak Akses Role](docs/screenshots-annotated/09-kelola-user-role.png)

**Keterangan angka merah:**
1. **+ Tambah User**: Membuat akun pegawai baru lengkap dengan role, password, dan PIN otorisasi.
2. **Tab Daftar Pengguna & Matriks Role**: Beralih antara manajemen akun pegawai dan pengaturan 5 izin per role.
3. **Kolom PIN Otorisasi**: Menunjukkan apakah akun memiliki PIN aktif untuk otorisasi void atau diskon khusus kasir.
4. **Edit / Reset**: Mengubah nama/role, mereset password atau PIN, serta mengaktifkan/menonaktifkan akun.

Khusus **Owner** (atau role yang diberi izin `can_manage_users`), terbagi menjadi 2 tab:

#### Tab 1: Daftar Pengguna
- **Tambah User**: Isi username (huruf kecil/angka/titik/strip/garis bawah), nama lengkap, pilih **Role / Jabatan**, password (minimal 4 karakter), dan **PIN Otorisasi** (opsional, 4 sampai 12 digit).
- **Edit / Reset**: Mengganti nama, memindahkan role, mereset password, mengganti atau menghapus PIN, serta mengaktifkan/menonaktifkan akun.
- **Keamanan Otomatis**: Menonaktifkan akun pegawai langsung mencabut seluruh sesi login aktif user tersebut. Anda tidak dapat menonaktifkan atau mencabut izin kelola user dari akun Anda sendiri yang sedang login.

#### Tab 2: Matriks Role & Izin
- Menampilkan tabel centang 5 izin untuk setiap role (`Edit Saldo`, `Stok & Produk`, `Void Langsung`, `Tarif Admin`, `Kelola User`).
- Klik **Buat Role Baru** untuk membuat role khusus (contoh: `SPV_SALDO` yang hanya diberi izin `Edit & Pindah Saldo`).
- Klik **Atur Izin** untuk mengubah centang izin suatu role.
- Role bawaan sistem (`OWNER`, `ADMIN_SALDO`, `CASHIER`) dan role yang masih dipakai oleh user tidak dapat dihapus.

---

## 3. SOP Operasional Harian Konter

```mermaid
flowchart LR
  A["Buka Toko (Cek Saldo & Login Shift)"] --> B["Layani Transaksi Agen & Kasir Fisik"]
  B --> C{"Ada Diskon / Void?"}
  C -- "Ya" --> D["Minta PIN Owner / Admin Saldo"]
  D --> B
  C -- "Tidak" --> E["Tutup Toko / Ganti Shift"]
  E --> F["Hitung Laci di Kalkulator Tunai"]
  F --> G["Export Excel & Kirim Laporan WA"]
```

1. **Awal Shift / Buka Toko**:
   - Buka **`https://kasiredc.my.id/`** dan pastikan indikator koneksi login berwarna hijau (**Server Kasir Terhubung**).
   - Login dengan akun shift masing-masing (jangan berbagi password Owner).
   - Cek posisi saldo akun di **Dashboard** atau **Akun & Arus Kas**.
2. **Selama Operasional**:
   - Input semua transaksi segera setelah uang/transfer selesai (transaksi agen maupun scan barcode barang).
   - Gunakan **Bayar Nanti (Hutang)** hanya bila benar-benar disetujui dan isi nama pelanggan dengan jelas.
   - Catat semua belanja toko (kertas struk, plastik, listrik, dll.) di menu **Operasional / Belanja**.
   - Jika perlu **Edit Saldo** atau **Stock Opname**, serahkan kepada **Admin Saldo** atau **Owner**.
3. **Tutup Toko / Akhir Shift**:
   - Buka **Kalkulator Tunai** (`/kalkulator`), hitung fisik uang kertas & koin, pastikan selisih **Pas / Klop (Rp 0)**.
   - Cek filter **Hutang Belum Lunas Saja** di `/transaksi-agen` dan riwayat penjualan di `/kasir-fisik`.
   - Klik **Export Excel** untuk arsip pembukuan bulanan/harian.
   - Klik **Laporan WA** dan kirim rekap harian ke grup/nomor WhatsApp Owner.
   - Klik **Keluar** (logout) dari aplikasi.

---

## 4. Aturan Perhitungan Buku Kas (Otomatis)

Setiap transaksi menggerakkan dua akun secara atomik di dalam satu transaksi database (`DB::transaction` + `lockForUpdate()`), sehingga saldo tidak akan pernah selisih walaupun diinput cepat:

| Jenis Transaksi | Contoh Nominal | Mutasi Akun Sumber (Bank/Provider) | Mutasi Laci Kas / Akun Bayar | Profit Bersih |
| :--- | :--- | :--- | :--- | :--- |
| **Setor Tunai / Transfer** | Pokok `Rp 200.000`, Bank `Rp 1.000`, Agen `Rp 4.000` | `-Rp 201.000` | `+Rp 205.000` | `+Rp 4.000` |
| **Tarik Tunai (Lunas)** | Pokok `Rp 200.000`, Bank `Rp 1.000`, Agen `Rp 4.000` | `+Rp 199.000` | `-Rp 195.000` (bersih) | `+Rp 4.000` |
| **PPOB / Pulsa / Token** | Modal `Rp 50.000`, Bank `Rp 0`, Agen `Rp 2.000` | `-Rp 50.000` | `+Rp 52.000` | `+Rp 2.000` |
| **Kasir Fisik (Barang)** | Jual `Rp 26.000`, HPP `Rp 23.500` | *(Stok barang `-1`)* | `+Rp 26.000` | `+Rp 2.500` |
| **Pindah Saldo** | `Rp 300.000`, biaya bank `Rp 2.500` | Asal `-Rp 302.500` | Tujuan `+Rp 300.000` | `Rp 0` |

> **Catatan Proteksi Saldo:** Sistem otomatis **menolak** transaksi keluar (Setor, Transfer, PPOB, Pindah Saldo, Operasional Keluar) bila saldo akun yang dipilih tidak mencukupi. Lakukan **Pindah Saldo** atau top up terlebih dahulu.
