# Panduan Hosting Gratis — Warung Coto Tungku Haji Itung

Seluruh file konfigurasi hosting gratis (`firebase.json`, `.firebaserc`, `vercel.json`, `netlify.toml`) sudah disiapkan di proyek ini. Pilih salah satu cara yang paling mudah untuk Anda:

---

## Opsi 1: Vercel atau Netlify (Paling Mudah, Tanpa Coding/CLI)

1. Klik tombol **GitHub** di chat untuk menyalin proyek ini ke akun GitHub Anda (buat akun gratis jika belum punya).
2. Buka **https://vercel.com** atau **https://app.netlify.com**, masuk memakai akun GitHub.
3. Pilih **Add New Project / Import from Git**, lalu pilih repositori aplikasi ini.
4. Pengaturan build otomatis terbaca (`npm run build`, folder output `dist`). Klik **Deploy**.
5. Dalam ±1 menit Anda akan mendapat alamat gratis seperti `https://coto-haji-itung.vercel.app` atau `https://coto-haji-itung.netlify.app`.

*(Catatan: Untuk Cloudflare Pages juga sama — hubungkan repositori GitHub, Build command: `npm run build`, Output directory: `dist`.)*

---

## Opsi 2: Firebase Hosting Gratis (Satu Akun dengan Database)

Pastikan Node.js sudah terpasang di komputer, lalu jalankan perintah ini di folder proyek:

```bash
npm install -g firebase-tools
firebase login
npm install
npm run build
firebase deploy --only hosting
```

Alamat aplikasi Anda akan langsung aktif di `https://gen-lang-client-0673598344.web.app` (bisa diakses selamanya dengan paket gratis Spark).

---

## Langkah Wajib Terakhir: Izinkan Login Google di Domain Baru

Supaya tombol **Masuk dengan Akun Google** berjalan di alamat baru (Vercel / Netlify / Cloudflare / Firebase Hosting):

1. Buka **Firebase Console** → pilih proyek `gen-lang-client-0673598344`.
2. Masuk ke **Authentication → Settings → Authorized domains**.
3. Klik **Add domain**, lalu masukkan domain baru Anda **tanpa** `https://` (contoh: `coto-haji-itung.vercel.app` atau `coto-haji-itung.netlify.app`).
4. Simpan. *(Jika memakai `*.web.app` dari Firebase Hosting, biasanya sudah otomatis diizinkan.)*

---

## Cara Menggunakan di HP & Perangkat Lain

- Buka tautan `https://...` tersebut di Chrome/Safari pada HP, tablet, atau laptop.
- Masuk dengan **Akun Google yang sama** — semua pemasukan, pengeluaran, utang piutang, dan tutup kas langsung tersinkronisasi otomatis.
- Di HP, ketuk menu browser → **Tambahkan ke Layar Utama** (*Add to Home Screen*) agar tampil seperti aplikasi biasa.
