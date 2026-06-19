# Nura Store ERP — Vercel + Supabase Ready

Website ERP online untuk kebutuhan kasir dan gudang **Nura Store**.

Project ini dibuat agar pemilik toko tidak perlu menulis SQL manual. Setelah database Supabase dihubungkan lewat `DATABASE_URL`, aplikasi akan otomatis membuat tabel dan data demo saat pertama kali dibuka.

## Fitur

- Login role Admin, Kasir, Gudang
- Dashboard penjualan dan stok
- Kasir POS
- Master produk
- Stok multi gudang
- Stock opname, stok masuk, stok keluar
- Pembelian / barang masuk
- Riwayat penjualan
- Laporan omzet, laba kotor estimasi, stok kritis, mutasi stok
- User management
- Responsive untuk laptop, tablet, dan HP
- Database online Supabase PostgreSQL
- Siap deploy ke Vercel

## Akun Demo

```text
Admin  : admin@nura.store / admin123
Kasir  : kasir@nura.store / kasir123
Gudang : gudang@nura.store / gudang123
```

Akun ini otomatis dibuat saat database pertama kali terhubung.

---

# Tutorial Paling Mudah untuk Orang Awam

Bayangkan seperti ini:

- **Vercel** = tempat menyimpan dan menampilkan website.
- **Supabase** = tempat menyimpan data produk, stok, transaksi, dan user.
- **GitHub** = tempat menitipkan file project agar bisa diambil Vercel.

Jadi urutannya:

```text
ZIP project → upload ke GitHub → deploy di Vercel → hubungkan ke Supabase
```

---

## Bagian A — Buat Database Gratis di Supabase

### 1. Buka Supabase

Buka website:

```text
https://supabase.com
```

Klik **Start your project** atau **Sign in**.

Login boleh memakai akun Google.

### 2. Buat project baru

Klik:

```text
New Project
```

Isi seperti ini:

```text
Project name      : nura-store
Database Password : buat password sendiri, simpan baik-baik
Region            : pilih Singapore jika ada, atau yang paling dekat
```

Klik **Create new project**.

Tunggu sampai project selesai dibuat.

### 3. Ambil DATABASE_URL

Di dashboard Supabase, klik:

```text
Connect
```

Pilih koneksi untuk **Transaction pooler** atau **Pooler**.

Cari format yang mirip seperti ini:

```text
postgresql://postgres.xxxxx:[YOUR-PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres
```

Ganti bagian `[YOUR-PASSWORD]` dengan password database yang kamu buat di awal.

Contoh:

```text
postgresql://postgres.abcdefg:PasswordKamu123@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres
```

Simpan teks itu. Nanti dipasang di Vercel sebagai `DATABASE_URL`.

> Kamu tidak perlu buka SQL Editor dan tidak perlu menulis SQL apa pun.

---

## Bagian B — Upload Project ke GitHub

### 1. Buka GitHub

Buka:

```text
https://github.com
```

Login atau daftar akun.

### 2. Buat repository baru

Klik tombol **New** atau ikon **+** lalu pilih **New repository**.

Isi:

```text
Repository name : nura-store-erp
Visibility      : Private boleh, Public juga boleh
```

Klik **Create repository**.

### 3. Upload isi ZIP

Ekstrak file ZIP project ini di laptop.

Lalu di halaman repository GitHub, klik:

```text
uploading an existing file
```

Upload semua isi folder project, bukan folder ZIP-nya.

Yang perlu terlihat di GitHub antara lain:

```text
package.json
pages
lib
styles
README.md
```

Setelah file masuk, klik:

```text
Commit changes
```

---

## Bagian C — Deploy Website ke Vercel

### 1. Buka Vercel

Buka:

```text
https://vercel.com
```

Login memakai akun GitHub agar mudah.

### 2. Import project dari GitHub

Klik:

```text
Add New → Project
```

Pilih repository:

```text
nura-store-erp
```

Klik **Import**.

### 3. Isi Environment Variables

Sebelum klik deploy, cari bagian:

```text
Environment Variables
```

Tambahkan 3 data ini:

#### Variable 1

```text
Name  : DATABASE_URL
Value : isi dengan connection string dari Supabase
```

#### Variable 2

```text
Name  : JWT_SECRET
Value : nura-store-rahasia-super-panjang-ubah-sendiri-2026
```

#### Variable 3

```text
Name  : APP_NAME
Value : Nura Store ERP
```

Setelah itu klik:

```text
Deploy
```

Tunggu sampai selesai.

---

## Bagian D — Buka Website

Setelah deploy selesai, Vercel akan memberi link seperti ini:

```text
https://nura-store-erp.vercel.app
```

Buka link tersebut.

Saat website pertama kali dibuka, sistem akan otomatis:

- membuat tabel user
- membuat tabel produk
- membuat tabel gudang
- membuat tabel stok
- membuat tabel transaksi
- membuat tabel pembelian
- membuat data produk contoh
- membuat akun demo

Login dengan:

```text
Admin: admin@nura.store
Password: admin123
```

---

# Cara Menggunakan Website

## 1. Admin / Owner

Admin bisa membuka semua menu:

- Dashboard
- Kasir POS
- Produk
- Gudang & Stok
- Penjualan
- Pembelian
- Laporan
- Pengaturan user

## 2. Kasir

Kasir cocok untuk transaksi harian.

Menu utama kasir:

- Dashboard
- Kasir POS
- Produk
- Penjualan

Cara transaksi:

1. Buka menu **Kasir POS**.
2. Pilih produk.
3. Produk masuk ke keranjang.
4. Isi jumlah bayar.
5. Klik **Selesaikan Transaksi**.
6. Stok otomatis berkurang.
7. Transaksi masuk ke laporan.

## 3. Gudang

Gudang cocok untuk mengelola stok.

Menu utama gudang:

- Dashboard
- Produk
- Gudang & Stok
- Pembelian

Cara menambah stok:

1. Buka menu **Pembelian**.
2. Pilih supplier.
3. Pilih gudang tujuan.
4. Pilih produk.
5. Isi qty dan harga modal.
6. Klik **Terima Barang**.
7. Stok otomatis bertambah.

Cara opname stok:

1. Buka menu **Gudang & Stok**.
2. Pilih jenis **Set Stok / Opname**.
3. Pilih produk.
4. Pilih gudang.
5. Isi qty stok sebenarnya.
6. Klik **Simpan Stok**.

---

# Kalau Error, Cek Ini

## Error: DATABASE_URL belum diisi

Artinya Vercel belum diberi koneksi Supabase.

Solusi:

1. Buka Vercel.
2. Masuk ke project Nura Store.
3. Klik **Settings**.
4. Klik **Environment Variables**.
5. Isi `DATABASE_URL`.
6. Klik **Redeploy**.

## Error: password authentication failed

Artinya password database Supabase salah.

Solusi:

1. Cek ulang password database Supabase.
2. Pastikan bagian `[YOUR-PASSWORD]` sudah diganti.
3. Jangan ada spasi di connection string.
4. Update `DATABASE_URL` di Vercel.
5. Redeploy.

## Error: connection timeout

Biasanya karena salah memilih connection string.

Solusi:

Gunakan connection string **Transaction Pooler / Pooler** yang memakai port:

```text
6543
```

Bukan direct connection biasa.

## Website sudah deploy tapi data belum muncul

Coba buka:

```text
https://domain-kamu.vercel.app/api/health
```

Kalau hasilnya:

```json
{"ok":true,"database":"connected"}
```

Berarti database sudah terhubung.

---

# Catatan Produksi

Versi ini sudah cocok untuk MVP, toko kecil, testing online, dan demo operasional.

Untuk penggunaan toko nyata, sebaiknya lakukan hal berikut setelah website jalan:

1. Ganti password akun demo.
2. Buat user kasir dan gudang baru.
3. Hapus atau edit produk contoh.
4. Input produk asli toko.
5. Input stok awal.
6. Pakai akun kasir untuk transaksi harian.
7. Admin rutin cek laporan.

Kalau transaksi sudah ramai, pertimbangkan upgrade paket Supabase/Vercel agar performa dan batas pemakaian lebih aman.
