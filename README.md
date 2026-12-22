# Smakelijk Finance

Aplikasi pembukuan internal Smakelijk. Data hidup di Google Sheets, aplikasi ini mencatat dan membaca lewat Apps Script.

```
index.html, app.js   tampilan dan formulir
laporan.js           hitungan laporan dari baris jurnal
apps-script/Code.gs  server: satu transaksi menjadi jurnal, mutasi stok, dan register
uji/uji.js           uji alur lengkap dengan data rekaan: node uji/uji.js
```

## Menyambungkan

1. Buka sheet pembukuan, lalu Ekstensi > Apps Script. Tempel isi `apps-script/Code.gs`, simpan.
2. Jalankan fungsi `siapkan`, izinkan akses, salin kunci dari log.
3. Terapkan > Deployment baru > Aplikasi web. Jalankan sebagai: Saya. Yang memiliki akses: Siapa saja.
4. Di aplikasi, buka Sambungan. Isi tautan `/exec`, kunci, dan nama pencatat.

Setelah mengubah `Code.gs`: Terapkan > Kelola deployment > Edit > Versi baru. Tautannya tetap sama.
Kunci bocor atau karyawan keluar: jalankan `gantiKunci`, lalu bagikan kunci baru.

Repo ini publik. Jangan menaruh kunci, HPP, resep, atau data transaksi di sini.
