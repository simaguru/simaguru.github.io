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

## Perbaikan: login di HP gagal "Maaf, saat ini tidak dapat membuka file" (versi 7)
- Masalah: di HP, SIMA dimuat di iframe dan membawa cookie akun Google HP. Pada akun
  Google yang tidak cocok dengan pemilik cluster, Google menolak dan menampilkan halaman
  galat Drive. Cluster yang pemiliknya sama dengan akun utama di HP tetap lolos.
- Perbaikan: SIMA (Index.html) mengirim sinyal `SIMA_SIAP` ke halaman GitHub begitu
  termuat. Bila sinyal tidak datang dalam 15 detik (`TUNGGU_SIAP_MS` di `pwa.js`), iframe
  dibuang dan SIMA dibuka sebagai halaman penuh dengan kode login yang sama. Kegagalan
  diingat 3 hari per cluster (`INGAT_GAGAL_MS`), sehingga login berikutnya langsung
  halaman penuh tanpa menunggu.
- URUTAN WAJIB: deploy Master SIMA (Index.html baru) di SEMUA cluster DULU, baru upload
  frontend ini. Bila frontend lebih dulu, cluster lama tidak mengirim sinyal sehingga
  selalu jatuh ke halaman penuh setelah 15 detik.
- Berubah: `pwa.js`, `sw.js` (cache v6), `PETUNJUK.md` (+ `Index.html` di Master SIMA).
