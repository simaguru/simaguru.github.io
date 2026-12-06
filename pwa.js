// pwa.js - kemampuan pasang aplikasi SIMA.
// File terpisah supaya logika login (app.js) tidak tercampur.
(function () {
  'use strict';

  // Apakah sedang berjalan sebagai aplikasi terpasang (bukan tab browser)?
  function isStandalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
           window.navigator.standalone === true;
  }

  // 1) Daftarkan service worker (syarat agar Chrome menawarkan pasang)
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function (err) {
        console.warn('Service worker gagal didaftarkan:', err);
      });
    });
  }

  // 2) Tombol pasang melayang: kecil, gambar HP + tulisan "Instal Apps", di pojok kanan bawah.
  //    Hanya ada di halaman login ini, hanya di browser (tidak di aplikasi
  //    terpasang), dan tidak punya tombol tutup.
  var fab = null;
  var tip = null;
  var promptTertunda = null;

  var IKON_HP =
    '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/>' +
      '<path d="M12 7.5v6M9.5 11.5 12 14l2.5-2.5"/>' +
      '<path d="M10.5 18.5h3"/>' +
    '</svg>';

  function buatFab(modeIos) {
    if (fab) return;
    fab = document.createElement('button');
    fab.type = 'button';
    fab.className = 'installFab';
    fab.setAttribute('aria-label', 'Instal Apps SIMA');
    fab.title = 'Instal Apps SIMA';
    fab.innerHTML = IKON_HP + '<span class="installLabel">Instal Apps</span>';
    document.body.appendChild(fab);

    if (modeIos) {
      // iPhone/iPad tidak punya tombol pasang otomatis: ketuk untuk petunjuk
      tip = document.createElement('div');
      tip.className = 'installTip';
      tip.textContent = 'Untuk memasang di iPhone/iPad: ketuk tombol Bagikan, lalu pilih \u201CTambah ke Layar Utama\u201D.';
      document.body.appendChild(tip);
      fab.addEventListener('click', function () { tip.classList.toggle('show'); });
      document.addEventListener('click', function (e) {
        if (tip && !tip.contains(e.target) && !fab.contains(e.target)) tip.classList.remove('show');
      });
    } else {
      fab.addEventListener('click', function () {
        if (!promptTertunda) return;
        promptTertunda.prompt();
        promptTertunda.userChoice.finally(function () {
          promptTertunda = null;
          sembunyiFab();
        });
      });
    }
  }

  function tampilkanFab() {
    if (!fab) return;
    setTimeout(function () { fab.classList.add('show'); }, 500);
  }

  function sembunyiFab() {
    if (fab) fab.classList.remove('show');
    if (tip) tip.classList.remove('show');
  }

  if (!isStandalone()) {
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      promptTertunda = e;
      buatFab(false);
      tampilkanFab();
    });

    window.addEventListener('appinstalled', function () {
      promptTertunda = null;
      sembunyiFab();
    });

    var ua = window.navigator.userAgent || '';
    var iOS = /iphone|ipad|ipod/i.test(ua) ||
              (/macintosh/i.test(ua) && window.navigator.maxTouchPoints > 1);
    if (iOS) {
      window.addEventListener('DOMContentLoaded', function () {
        buatFab(true);
        tampilkanFab();
      });
    }
  }

  // 3) Setelah login: saat berjalan sebagai aplikasi terpasang ATAU di HP/layar
  //    sentuh, backend dimuat di iframe pada halaman yang sama supaya tetap
  //    layar penuh dan tidak ikut memakai akun Google browser.
  //    Di browser laptop/desktop: kembalikan false, app.js tetap pindah halaman.
  function modeIframe() {
    var ua = navigator.userAgent || '';
    var layarSentuh = /android|iphone|ipad|ipod|mobile/i.test(ua) ||
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    return isStandalone() || layarSentuh;
  }

  // ---- Ingat SIMA yang sedang terbuka (agar F5 / buka ulang tidak keluar) ----
  // Yang disimpan HANYA alamat /exec cluster + waktu terakhir halaman ini
  // hidup. TIDAK ada token, password, atau kode login: sesi tetap berada di
  // dalam SIMA sendiri dan divalidasi server lewat checkSession().
  var KUNCI_AKTIF = 'sima_backend_aktif_v1';
  // Bila halaman ini terakhir hidup lebih lama dari ini, jangan dipulihkan
  // otomatis (sesi server hampir pasti sudah habis) -> tampil halaman login.
  var JEDA_PULIH_MS = 15 * 60 * 1000;
  var detakTimer = null;

  function bersihkanAlamat(url) {
    try {
      var u = new URL(url);
      u.searchParams.delete('h'); // kode sekali pakai: jangan disimpan
      u.searchParams.delete('r');
      u.hash = '';
      var hasil = u.toString();
      return /^https:\/\/script\.google\.com\/.+\/exec$/.test(hasil) ? hasil : '';
    } catch (e) {
      return '';
    }
  }

  function catatAktif(url) {
    try {
      var bersih = bersihkanAlamat(url);
      if (!bersih) return;
      localStorage.setItem(KUNCI_AKTIF, JSON.stringify({ url: bersih, t: Date.now() }));
    } catch (e) { /* penyimpanan tidak tersedia: abaikan */ }
  }

  function hapusAktif() {
    try { localStorage.removeItem(KUNCI_AKTIF); } catch (e) { /* abaikan */ }
  }

  function bacaAktif() {
    try {
      var raw = localStorage.getItem(KUNCI_AKTIF);
      if (!raw) return null;
      var data = JSON.parse(raw);
      var bersih = bersihkanAlamat(data && data.url);
      var t = Number(data && data.t);
      if (!bersih || !isFinite(t)) { hapusAktif(); return null; }
      if (Date.now() - t > JEDA_PULIH_MS) { hapusAktif(); return null; }
      return bersih;
    } catch (e) {
      hapusAktif();
      return null;
    }
  }

  // Perbarui "waktu terakhir hidup" selama iframe SIMA terbuka.
  function mulaiDetak(url) {
    if (detakTimer) return;
    var bersih = bersihkanAlamat(url);
    if (!bersih) return;
    var tandai = function () {
      if (document.getElementById('sima-frame')) catatAktif(bersih);
    };
    detakTimer = setInterval(tandai, 15000);
    window.addEventListener('pagehide', tandai);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') tandai();
    });
  }

  // ---- Cadangan: bila iframe SIMA tidak bisa dibuka (mis. Google menolak ----
  // ---- karena akun Google di HP tidak cocok), buka SIMA sebagai halaman ----
  // ---- penuh. SIMA mengirim 'SIMA_SIAP' begitu halamannya benar-benar  ----
  // ---- termuat; halaman galat Google tidak pernah mengirimnya.         ----
  var KUNCI_GAGAL = 'sima_iframe_gagal_v1';
  // Berapa lama menunggu 'SIMA_SIAP' sebelum beralih ke halaman penuh.
  // (Cold start Apps Script biasanya 3-8 detik.)
  var TUNGGU_SIAP_MS = 15000;
  // Alamat yang pernah gagal di iframe langsung dibuka sebagai halaman
  // penuh (tanpa menunggu lagi) selama ini, lalu dicoba iframe lagi.
  var INGAT_GAGAL_MS = 3 * 24 * 60 * 60 * 1000;
  var siapCallback = null;

  function bacaGagal() {
    try {
      var peta = JSON.parse(localStorage.getItem(KUNCI_GAGAL) || '{}');
      return (peta && typeof peta === 'object') ? peta : {};
    } catch (e) {
      return {};
    }
  }

  function pernahGagal(dasar) {
    if (!dasar) return false;
    var t = Number(bacaGagal()[dasar]);
    return isFinite(t) && t > 0 && (Date.now() - t) < INGAT_GAGAL_MS;
  }

  function tandaiGagal(dasar) {
    if (!dasar) return;
    try {
      var peta = bacaGagal();
      peta[dasar] = Date.now();
      localStorage.setItem(KUNCI_GAGAL, JSON.stringify(peta));
    } catch (e) { /* abaikan */ }
  }

  function lupakanGagal(dasar) {
    if (!dasar) return;
    try {
      var peta = bacaGagal();
      if (peta[dasar]) {
        delete peta[dasar];
        localStorage.setItem(KUNCI_GAGAL, JSON.stringify(peta));
      }
    } catch (e) { /* abaikan */ }
  }

  function bukaBackend(url) {
    if (!modeIframe()) return false;

    var dasar = bersihkanAlamat(url);
    catatAktif(url);

    // Cluster ini pernah gagal di iframe pada perangkat ini: langsung
    // halaman penuh (app.js yang berpindah halaman bila kita kembalikan false).
    if (pernahGagal(dasar)) return false;

    mulaiDetak(url);

    var kanvas = document.querySelector('.canvas');
    var frame = document.createElement('iframe');
    frame.id = 'sima-frame';
    frame.title = 'SIMA';
    frame.setAttribute('allow', 'clipboard-read; clipboard-write');
    frame.setAttribute('referrerpolicy', 'no-referrer-when-downgrade');
    frame.style.visibility = 'hidden';
    document.body.classList.add('overlayOpen');

    var sudahTampil = false;
    var penjagaTimer = null;

    // SIMA melapor siap -> tampilkan iframe.
    var tampil = function () {
      if (sudahTampil) return;
      sudahTampil = true;
      if (penjagaTimer) clearTimeout(penjagaTimer);
      siapCallback = null;
      lupakanGagal(dasar);
      frame.style.visibility = 'visible';
      if (kanvas) kanvas.style.display = 'none';
      // Serahkan ke layar loading di dalam SIMA (tampilannya sama).
      setTimeout(function () {
        if (typeof window.hideLoginLoading === 'function') window.hideLoginLoading();
      }, 1000);
    };
    siapCallback = tampil;

    // Tidak ada sinyal siap -> iframe tidak bisa dipakai di perangkat ini.
    // Buang iframe, ingat kegagalannya, buka SIMA sebagai halaman penuh.
    // (Kode login sekali pakai di URL belum terpakai: halaman galat Google
    // tidak menjalankan SIMA, dan masih berlaku 90 detik.)
    penjagaTimer = setTimeout(function () {
      if (sudahTampil) return;
      siapCallback = null;
      tandaiGagal(dasar);
      try { frame.remove(); } catch (e) { /* abaikan */ }
      document.body.classList.remove('overlayOpen');
      window.location.href = url;
    }, TUNGGU_SIAP_MS);

    frame.src = url;
    document.body.appendChild(frame);
    return true;
  }

  // SIMA (di iframe) memberi tahu saat pengguna keluar: tutup iframe dan
  // tampilkan lagi halaman login ini.
  window.addEventListener('message', function (e) {
    if (!e || !e.data) return;
    if (e.data.type !== 'SIMA_LOGOUT' && e.data.type !== 'SIMA_SIAP') return;
    var frame = document.getElementById('sima-frame');
    if (!frame) return;
    // Hanya terima dari iframe SIMA milik halaman ini.
    if (e.source !== frame.contentWindow && !/^https:\/\/[a-z0-9.-]*(script\.google\.com|googleusercontent\.com)$/i.test(e.origin)) return;
    if (e.data.type === 'SIMA_SIAP') {
      if (siapCallback) siapCallback();
      return;
    }
    // Keluar/sesi habis: lupakan SIMA yang terbuka SEBELUM memuat ulang,
    // kalau tidak halaman ini akan membukanya lagi (berputar).
    hapusAktif();
    location.reload();
  });

  // Dipanggil saat halaman ini dimuat ulang (F5 / aplikasi dibuka lagi):
  // bila SIMA sebelumnya terbuka dan belum keluar, buka kembali alamat
  // cluster yang sama. SIMA lalu memeriksa sesinya sendiri (checkSession);
  // sesi tidak sah -> SIMA yang menanganinya seperti biasa.
  function pulihBackend() {
    if (!modeIframe()) return false;
    if (document.getElementById('sima-frame')) return false;
    var url = bacaAktif();
    if (!url) return false;
    if (bukaBackend(url)) return true;
    // Iframe tidak dipakai untuk cluster ini: buka sebagai halaman penuh
    // (SIMA memakai sesinya sendiri di sana).
    window.location.href = url;
    return true;
  }

  window.SIMA_PWA = {
    isStandalone: isStandalone,
    bukaBackend: bukaBackend,
    pulihBackend: pulihBackend,
    lupakanBackend: hapusAktif
  };
})();
