// lupa.js - "Lupa Password Admin Lembaga?" selesai di halaman login (nomor 73).
// Master yang menentukan pesan; username benar dan salah dibalas sama.
var _lupaSedangKirim = false;

async function openForgot() {
  var username = document.getElementById('loginUsername').value.trim();
  if (!username) {
    setMsg('loginMsg', 'Isi kolom Username dengan username admin lembaga, lalu klik \u201CLupa Password\u201D lagi.', 'err');
    return;
  }
  if (_lupaSedangKirim) return;
  _lupaSedangKirim = true;
  setMsg('loginMsg', 'Mengirim permintaan reset...', 'ok');
  try {
    var res = await callMaster('forgotReset', { username: username });
    if (res.ok) {
      setMsg('loginMsg', res.message, 'ok');
    } else {
      setMsg('loginMsg', humanizeError(res.message), 'err');
    }
  } catch (err) {
    setMsg('loginMsg', 'Tidak dapat menghubungi server: ' + err.message, 'err');
  } finally {
    _lupaSedangKirim = false;
  }
}
