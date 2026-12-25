# FreshWash Laundry

Website layanan laundry responsif yang dibangun di atas **template resmi Start Bootstrap Creative v7.0.7** (dimodifikasi warna, tipografi, konten, serta diperluas menjadi 4 halaman), dengan integrasi **Google Sheets melalui Google Apps Script**, siap di-deploy ke **GitHub Pages**.

## Struktur Folder

```text
freshwash-laundry/
├── index.html          # Beranda (berbasis layout asli Start Bootstrap Creative)
├── layanan.html        # Daftar layanan, harga, & tabel perbandingan
├── pesanan.html        # Form pemesanan + estimasi real-time + kode pesanan unik
├── status.html         # Cek status pesanan (verifikasi kode + nomor WhatsApp)
├── css/
│   ├── styles.css      # File CSS asli Start Bootstrap Creative v7.0.7 (Bootstrap)
│   └── custom.css      # Override warna (#0b2545 & #0ea5a4), font, dan komponen FreshWash
├── js/
│   └── scripts.js      # File JS asli Start Bootstrap Creative (navbar shrink, scrollspy, lightbox)
├── assets/
│   ├── favicon.ico     # Favicon bawaan template
│   ├── img/            # Ilustrasi visual SVG (bisa diganti foto .png/.jpg)
│   └── js/
│       ├── config.js   # Konfigurasi URL Google Apps Script
│       └── script.js   # Logika form, hitung harga, validasi, fetch POST/GET
├── apps-script/
│   └── Code.gs         # Kode backend Google Apps Script siap tempel
└── README.md
```

## Langkah Integrasi Google Sheets & Apps Script

1. Buat spreadsheet baru di [Google Sheets](https://sheets.google.com).
2. Buka menu **Extensions → Apps Script**.
3. Hapus kode bawaan lalu salin seluruh isi file `apps-script/Code.gs` ke editor Apps Script.
4. Simpan, lalu pilih fungsi **`setupSheetHeaders`** dan klik **Run** sekali untuk membuat tab `Pesanan` beserta header kolom:
   `KODE_PESANAN | NAMA | WHATSAPP | ALAMAT | LAYANAN | BERAT_KG | TOTAL | TANGGAL_PESAN | CATATAN | STATUS`
5. Klik **Deploy → New deployment**:
   - **Select type**: *Web app*
   - **Execute as**: *Me*
   - **Who has access**: *Anyone*
6. Klik **Deploy**, berikan izin akses, lalu salin **Web app URL** yang berakhiran `/exec`.
7. Tempel URL tersebut ke dalam file `assets/js/config.js`:
   ```js
   APPS_SCRIPT_URL: 'https://script.google.com/macros/s/XXXXXXXX/exec',
   ```

> Sebelum URL diisi, website otomatis berjalan dalam **Mode Demo Lokal** menggunakan `localStorage` sehingga semua halaman dan alur pemesanan tetap bisa diuji.

## Langkah Deploy ke GitHub Pages

1. Buat repository baru di GitHub (mis. `freshwash-laundry`).
2. Unggah seluruh isi folder `freshwash-laundry` ke branch `main`.
3. Buka **Settings → Pages** pada repository GitHub.
4. Pada **Source**, pilih **Deploy from a branch** → branch `main` / folder `/ (root)` → klik **Save**.
5. Tunggu ±1 menit, website siap diakses melalui tautan `https://<username>.github.io/freshwash-laundry/`.

## Cara Menguji Proyek

1. Buka halaman `pesanan.html`, buat minimal **3 pesanan** dengan jenis layanan berbeda (mis. *Cuci Kering*, *Cuci Setrika*, *Express*).
2. Pastikan ketiga pesanan masuk ke tab **`Pesanan`** di Google Sheets.
3. Ubah kolom **`STATUS`** di Google Sheets (mis. menjadi `Dicuci`, `Disetrika`, atau `Siap Diambil/Diantar`).
4. Buka halaman `status.html`, masukkan **Kode Pesanan** dan **Nomor WhatsApp**, lalu pastikan progres stepper berubah sesuai data terbaru di Sheets.
