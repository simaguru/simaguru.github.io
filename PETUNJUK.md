# Petunjuk: frontend GitHub SIMA (versi 5)

## Prinsip
Halaman GitHub hanya SATU alamat untuk semua cluster. Satu-satunya alamat di `config.js`
adalah Master Super Admin; Master menentukan cluster pemilik akun (admin, guru, semua role).
Saat cluster bertambah, halaman ini TIDAK perlu diubah.

## Yang berubah dari versi 4
- `config.js`: hanya `MASTER_URL` (tidak ada alamat SIMA).
- Login memanggil Master `webLogin`; Master memilih cluster, cluster menjalankan login SIMA,
  lalu browser dibuka ke cluster itu dengan kode sekali pakai.
- "Lupa Password Admin Lembaga?": isi kolom Username lebih dulu, lalu klik tautannya.

## Urutan memasang
1. Perbarui Master Super Admin DAN Master SIMA (paket `Update_Login_GitHub_Master_dan_SIMA`), deploy versi baru.
2. Di GitHub: Add file > Upload files, seret file di dalam folder `frontend_github`
   (berubah: `app.js`, `config.js`, `index.html`, `PETUNJUK.md`).
3. Tunggu 1-2 menit, buka situs, tekan Ctrl+Shift+R.

## Perbaikan: F5 / buka ulang aplikasi tidak lagi keluar (versi 6)
- Masalah: di aplikasi terpasang, SIMA dibuka di iframe. Saat F5, iframe hilang dan
  halaman login tampil lagi (sesi di server sebenarnya masih ada).
- Perbaikan: `pwa.js` mengingat alamat cluster (TANPA token/password/kode login) dan
  membukanya lagi saat halaman dimuat ulang. Sesi tetap diperiksa server (checkSession).
- Keluar atau sesi habis: SIMA mengirim `SIMA_LOGOUT`, ingatan dihapus, halaman login tampil.
- Bila halaman ini terakhir hidup > 15 menit lalu (`JEDA_PULIH_MS` di `pwa.js`), tidak dipulihkan.
- Berubah: `pwa.js`, `app.js`, `sw.js` (cache v5), `PETUNJUK.md`. Tidak perlu mengubah Master/SIMA.

## Perbaikan: logout aplikasi terinstal kembali ke halaman login GitHub (versi 8)
- Masalah: setelah logout/sesi habis, aplikasi terinstal menampilkan halaman login cluster
  (bukan halaman login GitHub), sehingga akun cluster lain ditolak ("bukan milik lembaga
  pada server ini"). Setelah SIMA diperbaiki, sempat berputar di layar loading karena
  alamat cluster tersimpan ulang saat halaman dimuat ulang.
- Perbaikan: `pwa.js` tidak menyimpan alamat cluster lagi setelah ada perintah keluar,
  menghentikan timer, dan melepas iframe sebelum memuat ulang. `sw.js` cache naik ke v6.
- Berubah di GitHub: `pwa.js`, `sw.js`, `PETUNJUK.md`.
- Wajib juga memasang `Auth.html` dan `Core.html` baru (folder Master_SIMA) di SEMUA cluster,
  lalu deploy versi baru.
