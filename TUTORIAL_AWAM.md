# Tutorial Super Awam: Menjalankan Nura Store ERP Online

File ini adalah versi paling sederhana.

## Yang perlu dibuat

Kamu hanya perlu punya 3 akun:

1. GitHub — untuk menyimpan file website.
2. Supabase — untuk menyimpan data toko.
3. Vercel — untuk menampilkan website online.

## Urutan kerja

```text
1. Buat database di Supabase
2. Upload project ke GitHub
3. Import GitHub ke Vercel
4. Isi DATABASE_URL di Vercel
5. Deploy
6. Buka website
```

## Tidak perlu SQL

Kamu tidak perlu membuka SQL Editor.
Kamu tidak perlu copy-paste kode SQL.
Kamu tidak perlu membuat tabel satu per satu.

Website akan membuat tabel otomatis saat pertama kali terhubung ke Supabase.

## Akun login awal

```text
Admin  : admin@nura.store / admin123
Kasir  : kasir@nura.store / kasir123
Gudang : gudang@nura.store / gudang123
```

## Bagian paling penting

Di Vercel, jangan lupa isi Environment Variables:

```text
DATABASE_URL = connection string dari Supabase
JWT_SECRET   = kode rahasia panjang bebas
APP_NAME     = Nura Store ERP
```

Setelah mengisi Environment Variables, wajib klik **Redeploy**.

## Cek berhasil atau tidak

Buka:

```text
https://domain-kamu.vercel.app/api/health
```

Kalau muncul database connected, berarti berhasil.
