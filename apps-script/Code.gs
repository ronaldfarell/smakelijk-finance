/**
 * Server pembukuan Smakelijk. Tempel di Ekstensi > Apps Script pada sheet pembukuan.
 * 1. Jalankan siapkan() sekali, salin kunci dari log.
 * 2. Terapkan > Deployment baru > Aplikasi web > Jalankan sebagai: Saya, Akses: Siapa saja.
 * Semua transaksi menjadi jurnal seimbang di 03_JURNAL. Tidak ada baris yang dihapus, koreksi lewat jurnal pembalik.
 */
var T = {
  setup: '01_SETUP', coa: '02_COA', jurnal: '03_JURNAL', bahan: '08_BAHAN', resep: '09_RESEP', produk: '10_HPP',
  penjualan: '11_PENJUALAN', konsinyasi: '12_KONSINYASI', piutang: '13_PIUTANG', utang: '14_UTANG', stok: '15_STOK',
  produksi: '16_PRODUKSI', aset: '19_ASET_TETAP', saldoAwal: '22_SALDO_AWAL', kalender: '24_KALENDER_PAJAK', sewa: '25_SEWA',
  pinjaman: '26_PINJAMAN', karyawan: '27_KARYAWAN', provisi: '28_PROVISI', anggaran: '29_ANGGARAN', standar: '34_STANDAR',
  pihak: '35_PIHAK', log: '37_LOG'
};
var DIBACA = ['setup', 'coa', 'jurnal', 'bahan', 'resep', 'produk', 'penjualan', 'konsinyasi', 'piutang', 'utang', 'stok', 'aset', 'kalender', 'sewa', 'pinjaman', 'karyawan', 'provisi', 'anggaran', 'standar', 'pihak'];
var MASTER = ['bahan', 'resep', 'produk', 'pihak', 'sewa', 'pinjaman', 'karyawan', 'provisi'];
var KAS = [1000, 1010, 1020, 1030], GUDANG = 'GUDANG', TZ = 'Asia/Jakarta';

function siapkan() {
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('KUNCI')) p.setProperty('KUNCI', Utilities.getUuid().replace(/-/g, ''));
  p.setProperty('SHEET', SpreadsheetApp.getActiveSpreadsheet().getId());
  SpreadsheetApp.getActiveSpreadsheet().setSpreadsheetTimeZone(TZ);
  Logger.log('Kunci akses aplikasi: ' + p.getProperty('KUNCI'));
}
function gantiKunci() { PropertiesService.getScriptProperties().deleteProperty('KUNCI'); siapkan(); }

function doGet() { return balas({ ok: true, pesan: 'Server Smakelijk aktif.' }); }
function doPost(e) {
  try {
    var m = JSON.parse(e.postData.contents), k = PropertiesService.getScriptProperties().getProperty('KUNCI');
    if (!k || m.kunci !== k) return balas({ error: 'Kunci akses salah' });
    if (m.aksi === 'baca') return balas({ ok: true, data: bacaSemua(), sheet: buka().getUrl() });
    if (m.aksi === 'saran') return balas({ ok: true, saran: saran(new Buku(), m.periode) });
    var kunci = LockService.getScriptLock(); kunci.waitLock(30000);
    try { var h = jalankan(m); SpreadsheetApp.flush(); return balas(h); } finally { kunci.releaseLock(); }
  } catch (err) { return balas({ error: String(err && err.message || err) }); }
}
function balas(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ---------- akses sheet ---------- */
function buka() { return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET')); }
function tgl(v) { return v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd') : v; }
function bacaTab(ss, nama) {
  var s = ss.getSheetByName(nama); if (!s) throw new Error('Tab ' + nama + ' tidak ada');
  var v = s.getDataRange().getValues(), h = judul(v[3]), out = [];
  for (var r = 4; r < v.length; r++) {
    if (v[r][0] === '' && v[r][1] === '') continue;
    var o = { _baris: r + 1 };
    for (var c = 0; c < h.length; c++) if (h[c] !== '') o[h[c]] = tgl(v[r][c]);
    out.push(o);
  }
  return out;
}
/** Judul kolom sampai kolom kosong pertama. Tabel bantu di sebelah kanannya diabaikan. */
function judul(h) { var i = h.indexOf(''); return i < 0 ? h : h.slice(0, i); }
function bacaSemua() { var ss = buka(), d = {}; DIBACA.forEach(function (k) { d[k] = bacaTab(ss, T[k]); }); return d; }
/** Teks selalu disimpan sebagai teks: rumus tidak jalan, nota "0012" tidak menjadi angka 12. */
function aman(v) { return typeof v === 'string' && v !== '' ? "'" + v : v; }
function isiTanggal(v) { return typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) ? Utilities.parseDate(v, TZ, 'yyyy-MM-dd') : aman(v); }

/** Menulis baris berdasarkan nama kolom. Kolom rumus tidak pernah ditimpa. */
function tulis(ss, nama, baris) {
  if (!baris.length) return;
  var s = ss.getSheetByName(nama), n = s.getLastColumn(), h = judul(s.getRange(4, 1, 1, n).getValues()[0]), f = s.getRange(5, 1, 1, n).getFormulas()[0];
  var kol = s.getRange(5, 1, Math.max(1, s.getMaxRows() - 4), 1).getValues(), i = kol.length;
  while (i > 0 && kol[i - 1][0] === '') i--;
  var awal = 5 + i, akhir = awal + baris.length - 1;
  if (akhir > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), Math.max(200, akhir - s.getMaxRows()));
  baris.forEach(function (b) { Object.keys(b).forEach(function (k) { if (h.indexOf(k) < 0) throw new Error('Kolom ' + k + ' tidak ada di ' + nama); }); });
  for (var c = 0; c < h.length; c++) {
    if (f[c]) {
      var blok = s.getRange(awal, c + 1, baris.length, 1), ada = blok.getFormulas();
      if (ada.some(function (x) { return !x[0]; })) s.getRange(5, c + 1).copyTo(blok);
      continue;
    }
    var a = c; while (c + 1 < h.length && !f[c + 1]) c++;
    var ks = h.slice(a, c + 1);
    s.getRange(awal, a + 1, baris.length, ks.length).setValues(baris.map(function (b) { return ks.map(function (k) { return b[k] === undefined || b[k] === null ? '' : isiTanggal(b[k]); }); }));
  }
}

/* ---------- buku: data saat ini + antrean tulis ---------- */
function Buku() {
  this.ss = buka(); this.c = {}; this.antre = {}; this.peringatan = [];
}
Buku.prototype = {
  tab: function (k) { return this.c[k] || (this.c[k] = bacaTab(this.ss, T[k])); },
  setup: function (k) { var x = this.tab('setup').filter(function (r) { return r.Kunci === k; })[0]; return x ? x.Nilai : ''; },
  tambah: function (k, o) { (this.antre[k] = this.antre[k] || []).push(o); this.tab(k).push(o); },
  akun: function (k) { k = +k; var a = this.tab('coa').filter(function (r) { return +r.Kode === k; })[0]; if (!a) throw new Error('Akun ' + k + ' tidak ada di 02_COA'); return a; },
  produk: function (k) { var p = this.tab('produk').filter(function (r) { return r.Kode === k; })[0]; if (!p) throw new Error('Produk ' + k + ' tidak ada'); return p; },
  bahan: function (k) { var p = this.tab('bahan').filter(function (r) { return r.Kode === k; })[0]; if (!p) throw new Error('Bahan ' + k + ' tidak ada'); return p; },
  /** Saldo debit dikurangi kredit. saring: {akun, ref, sampai} */
  saldo: function (akun, ref, sampai) {
    return this.tab('jurnal').reduce(function (s, r) {
      return r.Status === 'Posted' && +r['Kode Akun'] === akun && (ref === undefined || String(r.Ref) === String(ref)) && (!sampai || r.Tanggal <= sampai) ? s + (+r.Debit || 0) - (+r.Kredit || 0) : s;
    }, 0);
  },
  stok: function (item, lokasi, ref) {
    var q = 0, n = 0;
    this.tab('stok').forEach(function (r) { if (r['Kode Item'] === item && r.Lokasi === lokasi && (ref === undefined || String(r.Ref) === String(ref))) { q += +r.Qty; n += +r.Nilai; } });
    return { qty: bulat(q, 4), nilai: Math.round(n) };
  },
  /** Biaya keluar: rata-rata tertimbang per lokasi, sisa nilai ikut habis bila stok habis. */
  biaya: function (item, lokasi, qty, standar) {
    var s = this.stok(item, lokasi);
    if (s.qty > 0 && Math.abs(s.qty - qty) < 1e-6) return s.nilai;
    if (s.qty >= qty) return Math.round(s.nilai / s.qty * qty);
    this.peringatan.push('Stok ' + item + ' di ' + lokasi + ' tidak cukup (ada ' + s.qty + ', dipakai ' + qty + '). Stok menjadi minus.');
    return Math.round((s.qty > 0 && s.nilai > 0 ? s.nilai / s.qty : standar || 0) * qty);
  },
  standar: function (kode) {
    var p = this.produk(kode), h = +p['HPP Standar'];
    if (!h) this.peringatan.push('HPP ' + p['Nama Produk'] + ' belum ada. Isi resepnya, laba belum lengkap.');
    return h || 0;
  },
  gerak: function (j, item, jenis, lokasi, qty, nilai, ref, ket) {
    this.tambah('stok', { 'Tanggal': j.tanggal, 'No Jurnal': j.no, 'Kode Item': item, 'Jenis Mutasi': jenis, 'Lokasi': lokasi, 'Qty': bulat(qty, 4), 'Nilai': Math.round(nilai), 'Ref': ref || j.ref, 'Keterangan': ket || j.ket });
  },
  nomor: function (tanggal, awalan) {
    var p = (awalan || 'JU') + '-' + tanggal.slice(2, 4) + tanggal.slice(5, 7) + '-', max = 0;
    this.tab('jurnal').forEach(function (r) { var n = String(r['No Jurnal']); if (n.indexOf(p) === 0) max = Math.max(max, parseInt(n.slice(p.length), 10) || 0); });
    return p + ('000' + (max + 1)).slice(-4);
  },
  /** Satu-satunya pintu masuk ke jurnal: cek tanggal, akun, dan keseimbangan. */
  posting: function (j, baris) {
    var b = this;
    baris = baris.map(function (x) { return { akun: +x[0], d: Math.round(x[1] || 0), k: Math.round(x[2] || 0), ket: x[3], ref: x[4] }; }).filter(function (x) { return x.d || x.k; });
    if (baris.length < 2) throw new Error('Jurnal butuh minimal dua baris bernilai');
    var d = 0, k = 0;
    baris.forEach(function (x) { b.akun(x.akun); if (x.d < 0 || x.k < 0) throw new Error('Nilai jurnal tidak boleh negatif'); d += x.d; k += x.k; });
    if (d !== k) throw new Error('Jurnal tidak seimbang: debit ' + d + ', kredit ' + k);
    baris.forEach(function (x) {
      b.tambah('jurnal', { 'Tanggal': j.tanggal, 'No Jurnal': j.no, 'Jenis': j.jenis || 'JU', 'Kode Akun': x.akun, 'Debit': x.d || '', 'Kredit': x.k || '', 'Keterangan': x.ket || j.ket, 'Pihak': j.pihak || '', 'Ref': x.ref || j.ref, 'Status': 'Posted', 'Sumber': 'Aplikasi', 'Oleh': j.oleh, 'Bukti': j.bukti || '' });
      [[[1100, 1110], 'piutang'], [[2000, 2100], 'utang']].forEach(function (p) {
        if (p[0].indexOf(x.akun) < 0) return;
        var ref = String(x.ref || j.ref);
        if (!b.tab(p[1]).some(function (r) { return String(r['No Dokumen']) === ref && +r['Kode Akun'] === x.akun; }))
          b.tambah(p[1], { 'No Dokumen': ref, 'Tanggal': j.tanggal, 'Jatuh Tempo': j.tempo || '', 'Pihak': j.pihak || '', 'Kode Akun': x.akun });
      });
    });
  },
  // shortcut: tulis per tab tanpa transaksi. Bila Google gagal di tengah, 21_VALIDASI menandai selisihnya.
  simpan: function () { for (var k in this.antre) tulis(this.ss, T[k], this.antre[k]); }
};
function bulat(n, d) { var p = Math.pow(10, d); return Math.round(n * p) / p; }
function angka(v, nama, bolehNol) { var n = Number(v); if (v === '' || v === null || v === undefined || !isFinite(n) || n < 0 || (!n && !bolehNol)) throw new Error(nama + ' harus angka' + (bolehNol ? ' nol atau lebih' : ' lebih dari nol')); return n; }
function wajib(v, nama) { v = String(v === undefined || v === null ? '' : v).trim(); if (!v) throw new Error(nama + ' wajib diisi'); return v; }
function tanggalSah(v, nama) { v = String(v || ''); var d = new Date(v + 'T00:00:00Z'); if (!/^\d{4}-\d\d-\d\d$/.test(v) || isNaN(d) || d.toISOString().slice(0, 10) !== v) throw new Error((nama || 'Tanggal') + ' tidak sah'); return v; }
function akhirBulan(p) { return new Date(Date.UTC(+p.slice(0, 4), +p.slice(5, 7), 0)).toISOString().slice(0, 10); }
function bulanKe(dari, p) { return (+p.slice(0, 4) - +dari.slice(0, 4)) * 12 + (+p.slice(5, 7) - +dari.slice(5, 7)) + 1; }

/* ---------- pengarah aksi ---------- */
function jalankan(m) {
  var b = new Buku(), oleh = wajib(m.oleh, 'Nama pencatat'), id = wajib(m.id, 'ID kiriman');
  var lama = b.tab('log').filter(function (r) { return r['ID Kiriman'] === id; })[0];
  if (lama) return { ok: true, no: lama['No Jurnal'], peringatan: ['Kiriman ini sudah tercatat sebelumnya, tidak dicatat dua kali.'] };
  var no = '';
  if (m.aksi === 'catat') {
    var t = m.data || {}, fn = FORM.hasOwnProperty(m.jenis) && FORM[m.jenis];
    if (!fn) throw new Error('Jenis transaksi tidak dikenal');
    var tanggal = tanggalSah(t.tanggal); belumTerkunci(b, tanggal);
    no = b.nomor(tanggal, { penyesuaian: 'JP', tutup_tahun: 'JPT', saldo_awal: 'JSA' }[m.jenis]);
    var j = { tanggal: tanggal, no: no, ref: String(t.dok || '').trim() || no, pihak: String(t.pihak || '').trim(), ket: String(t.ket || '').trim(), oleh: oleh, tempo: t.tempo ? tanggalSah(t.tempo, 'Jatuh tempo') : '' };
    fn(b, j, t);
    if (m.berkas) { var tautan = simpanBukti(m.berkas, no); b.antre.jurnal.forEach(function (r) { r.Bukti = tautan; }); }
  } else if (m.aksi === 'batal') no = batalkan(b, m, oleh);
  else if (m.aksi === 'master') simpanMaster(b, m);
  else if (m.aksi === 'kunci') { var s = b.tab('setup').filter(function (r) { return r.Kunci === 'Terkunci Sampai'; })[0]; b.ss.getSheetByName(T.setup).getRange(s._baris, 2).setValue(isiTanggal(tanggalSah(m.sampai))); }
  else throw new Error('Aksi tidak dikenal');
  b.tambah('log', { 'Waktu': Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'), 'Oleh': oleh, 'Aksi': m.aksi + (m.jenis ? ':' + m.jenis : ''), 'No Jurnal': no, 'ID Kiriman': id, 'Rincian': JSON.stringify(m.data || m.nilai || { no: m.no, sampai: m.sampai, alasan: m.alasan }).slice(0, 2000) });
  b.simpan();
  return { ok: true, no: no, peringatan: b.peringatan };
}
function belumTerkunci(b, t) { var k = b.setup('Terkunci Sampai'); if (k && t <= k) throw new Error('Periode sampai ' + k + ' sudah dikunci'); }
function simpanBukti(f, no) {
  if (!/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(f.tipe) || f.isi.length > 7e6) throw new Error('Bukti harus foto atau PDF, maksimal 5 MB');
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('FOLDER'), folder = id ? DriveApp.getFolderById(id) : DriveApp.createFolder('Bukti Transaksi Smakelijk');
  if (!id) p.setProperty('FOLDER', folder.getId());
  return folder.createFile(Utilities.newBlob(Utilities.base64Decode(f.isi), f.tipe, no + ' ' + String(f.nama || 'bukti').replace(/[^\w. -]/g, '_'))).getUrl();
}
function simpanMaster(b, m) {
  if (MASTER.indexOf(m.tab) < 0) throw new Error('Tab ini tidak bisa diubah dari aplikasi');
  var s = b.ss.getSheetByName(T[m.tab]), n = s.getLastColumn(), h = judul(s.getRange(4, 1, 1, n).getValues()[0]), f = s.getRange(5, 1, 1, n).getFormulas()[0];
  var nilai = {}; Object.keys(m.nilai || {}).forEach(function (k) { var i = h.indexOf(k); if (i < 0 || f[i]) throw new Error('Kolom ' + k + ' tidak bisa diisi'); nilai[k] = m.nilai[k]; });
  var kunci = { pihak: 'Nama' }[m.tab] || h[0]; wajib(nilai[kunci], kunci);
  var sama = function (r) { return String(r[kunci]) === String(nilai[kunci]) && (m.tab !== 'resep' || r['Kode Item'] === nilai['Kode Item']); };
  if (m.tab === 'resep') { b.produk(nilai['Kode Produk']); b.bahan(nilai['Kode Item']); angka(nilai['Qty per Batch'], 'Qty per batch', true); }
  var lama = b.tab(m.tab).filter(sama)[0];
  if (!lama) return b.tambah(m.tab, nilai);
  Object.keys(nilai).forEach(function (k) { s.getRange(lama._baris, h.indexOf(k) + 1).setValue(isiTanggal(nilai[k])); });
}
function batalkan(b, m, oleh) {
  var asal = b.tab('jurnal').filter(function (r) { return r['No Jurnal'] === m.no && r.Status === 'Posted'; });
  if (!asal.length) throw new Error('Jurnal ' + m.no + ' tidak ditemukan');
  if (m.no.indexOf('JB-') === 0) throw new Error('Jurnal pembalik tidak bisa dibatalkan. Catat ulang transaksinya');
  if (b.tab('jurnal').some(function (r) { return String(r['No Jurnal']).indexOf('JB-') === 0 && String(r.Keterangan).indexOf('Batal ' + m.no + ':') === 0; })) throw new Error('Jurnal ' + m.no + ' sudah dibatalkan');
  // Tanggal pembalik = tanggal asal agar laporan periode itu benar. Bila sudah dikunci, pakai tanggal yang dipilih.
  var t = m.tanggal ? tanggalSah(m.tanggal) : asal[0].Tanggal; belumTerkunci(b, t);
  if (t < asal[0].Tanggal) throw new Error('Tanggal pembatalan tidak boleh sebelum tanggal transaksi');
  var no = b.nomor(t, 'JB'), ket = 'Batal ' + m.no + ': ' + wajib(m.alasan, 'Alasan');
  asal.forEach(function (r) {
    var x = {}; ['Kode Akun', 'Pihak', 'Ref', 'Bukti'].forEach(function (k) { x[k] = r[k]; });
    x.Tanggal = t; x['No Jurnal'] = no; x.Jenis = ['JSA', 'JNK', 'JPT'].indexOf(r.Jenis) < 0 ? 'JB' : r.Jenis; x.Debit = r.Kredit; x.Kredit = r.Debit; x.Keterangan = ket; x.Status = 'Posted'; x.Sumber = 'Aplikasi'; x.Oleh = oleh;
    b.tambah('jurnal', x);
  });
  asal.forEach(function (r) {
    var a = +r['Kode Akun'], x = b.saldo(a, r.Ref);
    if ([1100, 1110].indexOf(a) >= 0 && x < 0 || [2000, 2030, 2100].indexOf(a) >= 0 && x > 0) throw new Error('Dokumen ' + r.Ref + ' sudah dibayar atau dipakai. Batalkan pembayarannya dulu');
  });
  b.tab('stok').filter(function (r) { return r['No Jurnal'] === m.no; }).forEach(function (r) {
    b.tambah('stok', { 'Tanggal': t, 'No Jurnal': no, 'Kode Item': r['Kode Item'], 'Jenis Mutasi': r['Jenis Mutasi'], 'Lokasi': r.Lokasi, 'Qty': -r.Qty, 'Nilai': -r.Nilai, 'Ref': r.Ref, 'Keterangan': ket });
    if (r.Lokasi !== GUDANG && b.stok(r['Kode Item'], r.Lokasi, r.Ref).qty < 0) throw new Error('Nota ' + r.Ref + ' sudah punya transaksi lanjutan. Batalkan itu dulu');
    if (b.stok(r['Kode Item'], r.Lokasi).qty < 0) b.peringatan.push('Stok ' + r['Kode Item'] + ' di ' + r.Lokasi + ' menjadi minus setelah pembatalan.');
  });
  b.tab('penjualan').filter(function (r) { return r['No Jurnal'] === m.no; }).forEach(function (r) {
    b.tambah('penjualan', { 'Tanggal': t, 'No Jurnal': no, 'No Dokumen': r['No Dokumen'], 'Kode Saluran': r['Kode Saluran'], 'Pelanggan': r.Pelanggan, 'Kode Produk': r['Kode Produk'], 'Qty': -r.Qty, 'Harga': r.Harga, 'Diskon': -r.Diskon, 'HPP': -r.HPP });
  });
  b.tab('produksi').filter(function (r) { return r['No Jurnal'] === m.no; }).forEach(function (r) {
    b.tambah('produksi', { 'Tanggal': t, 'No Jurnal': no, 'Kode Produk': r['Kode Produk'], 'Batch': -r.Batch, 'Hasil Standar': -r['Hasil Standar'], 'Hasil Nyata': -r['Hasil Nyata'], 'Total Biaya': -r['Total Biaya'] });
  });
  b.tab('aset').filter(function (r) { return String(r.Catatan).indexOf(m.no) === 0 && !r['Tanggal Lepas']; }).forEach(function (r) { b.ss.getSheetByName(T.aset).getRange(r._baris, 9).setValue(isiTanggal(r['Tanggal Perolehan'])); });
  return no;
}

/* ---------- jenis transaksi ---------- */
function bayarAtau(b, t, akunKredit) {
  if (t.bayar === 'KREDIT') { wajib(t.pihak, 'Nama pihak untuk transaksi kredit'); return akunKredit; }
  if (KAS.indexOf(+t.bayar) < 0) throw new Error('Pilih akun pembayaran'); return +t.bayar;
}
function kas(v) { if (KAS.indexOf(+v) < 0) throw new Error('Pilih akun kas atau bank'); return +v; }
function daftar(t) { if (!Array.isArray(t.item) || !t.item.length) throw new Error('Isi minimal satu barang'); return t.item; }
function ppn(b, dasar) { return b.setup('Status PKP') === 'YA' ? Math.round(dasar * Number(b.setup('Tarif PPN Efektif'))) : 0; }
function tambahHari(t, n) { return new Date(new Date(t + 'T00:00:00Z').getTime() + n * 864e5).toISOString().slice(0, 10); }
function nota(b, no) { var n = b.tab('konsinyasi').filter(function (r) { return String(r['No Nota']) === String(no); }); if (!n.length) throw new Error('Nota ' + no + ' tidak ditemukan'); return n; }
function akunItem(b, kode) { var x = b.tab('bahan').filter(function (r) { return r.Kode === kode; })[0]; if (x) return x.Jenis === 'KEMASAN' ? 1210 : 1200; b.produk(kode); return 1230; }

var FORM = {
  penjualan: function (b, j, t) {
    var saluran = +t.saluran || 4000; if ([4000, 4020].indexOf(saluran) < 0) throw new Error('Saluran tidak sah');
    var lawan = bayarAtau(b, t, 1100), bruto = 0, disk = 0, hpp = 0; j.ket = j.ket || 'Penjualan ' + (j.pihak || 'tunai');
    if (lawan === 1100 && !j.tempo) j.tempo = tambahHari(j.tanggal, +b.setup('Tempo Piutang (hari)') || 0);
    if (j.ref !== j.no && b.tab('penjualan').some(function (r) { return String(r['No Dokumen']) === j.ref && +r['Kode Saluran'] !== 4010; })) throw new Error('Nomor dokumen ' + j.ref + ' sudah dipakai');
    daftar(t).forEach(function (x) {
      var p = b.produk(x.produk), q = angka(x.qty, 'Qty'), h = angka(x.harga, 'Harga', true), d = Math.round(angka(x.diskon || 0, 'Diskon', true)), v = Math.round(q * h);
      if (d > v) throw new Error('Diskon ' + p['Nama Produk'] + ' melebihi harga');
      var c = b.biaya(x.produk, GUDANG, q, b.stok(x.produk, GUDANG).qty >= q ? 0 : b.standar(x.produk));
      bruto += v; disk += d; hpp += c;
      b.gerak(j, x.produk, 'JUAL', GUDANG, -q, -c);
      b.tambah('penjualan', { 'Tanggal': j.tanggal, 'No Jurnal': j.no, 'No Dokumen': j.ref, 'Kode Saluran': saluran, 'Pelanggan': j.pihak, 'Kode Produk': x.produk, 'Qty': q, 'Harga': h, 'Diskon': d, 'HPP': c });
    });
    var pj = ppn(b, bruto - disk), um = Math.round(angka(t.uangMuka || 0, 'Uang muka', true)), total = bruto - disk + pj;
    if (um) { if (um > total) throw new Error('Uang muka melebihi total'); if (um > -b.saldo(2030, wajib(t.refUangMuka, 'Nomor uang muka'))) throw new Error('Saldo uang muka ' + t.refUangMuka + ' tidak cukup'); }
    b.posting(j, [[lawan, total - um], [2030, um, 0, 'Pemakaian uang muka', t.refUangMuka], [4090, disk, 0, 'Diskon ' + j.ref], [saluran, 0, bruto], [2060, 0, pj, 'PPN keluaran'], [5000, hpp, 0, 'HPP ' + j.ref], [1230, 0, hpp, 'HPP ' + j.ref]]);
  },
  retur_penjualan: function (b, j, t) {
    var ref = wajib(t.dokAsal, 'Nomor penjualan asal'), asal = b.tab('penjualan').filter(function (r) { return String(r['No Dokumen']) === ref && +r['Kode Saluran'] !== 4010; }), nilai = 0, hpp = 0;
    if (!asal.length) throw new Error('Penjualan ' + ref + ' tidak ditemukan'); j.ket = j.ket || 'Retur penjualan ' + ref; j.pihak = asal[0].Pelanggan;
    daftar(t).forEach(function (x) {
      var q = angka(x.qty, 'Qty'), a = asal.filter(function (r) { return r['Kode Produk'] === x.produk; }), sisa = 0, uang = 0, biaya = 0;
      a.forEach(function (r) { sisa += +r.Qty; uang += r.Qty * r.Harga - r.Diskon; biaya += +r.HPP; });
      if (q > sisa) throw new Error('Retur ' + x.produk + ' melebihi yang terjual (' + sisa + ')');
      var v = Math.round(uang / sisa * q), c = Math.round(biaya / sisa * q); nilai += v; hpp += c;
      b.tambah('penjualan', { 'Tanggal': j.tanggal, 'No Jurnal': j.no, 'No Dokumen': ref, 'Kode Saluran': asal[0]['Kode Saluran'], 'Pelanggan': j.pihak, 'Kode Produk': x.produk, 'Qty': -q, 'Harga': bulat(v / q, 4), 'Diskon': 0, 'HPP': -c });
      if (t.kondisi === 'BAIK') b.gerak(j, x.produk, 'RETUR', GUDANG, q, c, ref);
    });
    var kredit = t.bayar === 'KREDIT' ? 1100 : kas(t.bayar), pj = ppn(b, nilai);
    if (kredit === 1100 && b.saldo(1100, ref) < nilai + pj) throw new Error('Sisa piutang ' + ref + ' lebih kecil dari retur. Pilih kas sebagai pengembalian');
    b.posting(j, [[4090, nilai], [2060, pj], [kredit, 0, nilai + pj, null, ref], [t.kondisi === 'BAIK' ? 1230 : 5010, hpp], [5000, 0, hpp]]);
  },
  uang_muka: function (b, j, t) { wajib(t.pihak, 'Nama pelanggan'); var n = angka(t.jumlah, 'Jumlah'); j.ket = j.ket || 'Uang muka pesanan ' + j.pihak; b.posting(j, [[kas(t.bayar), n], [2030, 0, n]]); },
  kirim_konsinyasi: function (b, j, t) {
    var mitra = wajib(t.pihak, 'Mitra'), ref = wajib(t.dok, 'Nomor nota'), total = 0, ada = {}; j.ket = j.ket || 'Titip jual ke ' + mitra;
    if (!b.tab('pihak').some(function (r) { return r.Nama === mitra && r.Jenis === 'Mitra'; })) throw new Error('Mitra ' + mitra + ' belum ada di 35_PIHAK');
    if (b.tab('konsinyasi').some(function (r) { return String(r['No Nota']) === ref; })) throw new Error('Nota ' + ref + ' sudah ada');
    var gantung = {}; b.tab('konsinyasi').forEach(function (r) { if (r.Mitra === mitra && (b.stok(r['Kode Produk'], mitra, r['No Nota']).qty > 0 || b.saldo(1110, r['No Nota']) > 0)) gantung[r['No Nota']] = 1; });
    if (Object.keys(gantung).length) b.peringatan.push('Nota ' + Object.keys(gantung).join(', ') + ' belum lunas. Ketentuan proposal: restock setelah nota sebelumnya lunas.');
    daftar(t).forEach(function (x) {
      var q = angka(x.qty, 'Qty'), h = angka(x.harga, 'Harga titip'); if (ada[x.produk]) throw new Error('Produk yang sama cukup satu baris'); ada[x.produk] = 1; b.produk(x.produk);
      var c = b.biaya(x.produk, GUDANG, q, b.stok(x.produk, GUDANG).qty >= q ? 0 : b.standar(x.produk)); total += c;
      b.gerak(j, x.produk, 'KIRIM', GUDANG, -q, -c); b.gerak(j, x.produk, 'KIRIM', mitra, q, c);
      b.tambah('konsinyasi', { 'Tanggal': j.tanggal, 'No Nota': ref, 'Mitra': mitra, 'Kode Produk': x.produk, 'Harga Titip': h });
    });
    if (!total) throw new Error('Nilai barang nol. Isi resep dan catat produksi dulu agar HPP tersedia');
    b.posting(j, [[1240, total], [1230, 0, total]]);
  },
  terjual_konsinyasi: function (b, j, t) {
    var ref = wajib(t.nota, 'Nomor nota'), n = nota(b, ref), mitra = n[0].Mitra, jual = 0, hpp = 0; j.ref = ref; j.pihak = mitra; j.ket = j.ket || 'Laporan terjual ' + mitra;
    if (j.tanggal < n[0].Tanggal) throw new Error('Tanggal laporan sebelum tanggal nota');
    daftar(t).forEach(function (x) {
      var q = angka(x.qty, 'Qty'), r = n.filter(function (y) { return y['Kode Produk'] === x.produk; })[0]; if (!r) throw new Error('Produk ' + x.produk + ' tidak ada di nota ' + ref);
      var s = b.stok(x.produk, mitra, ref); if (q > s.qty) throw new Error('Terjual ' + x.produk + ' melebihi sisa di mitra (' + s.qty + ')');
      var c = q === s.qty ? s.nilai : Math.round(s.nilai / s.qty * q); jual += Math.round(q * r['Harga Titip']); hpp += c;
      b.gerak(j, x.produk, 'JUAL', mitra, -q, -c, ref);
      b.tambah('penjualan', { 'Tanggal': j.tanggal, 'No Jurnal': j.no, 'No Dokumen': ref, 'Kode Saluran': 4010, 'Pelanggan': mitra, 'Kode Produk': x.produk, 'Qty': q, 'Harga': r['Harga Titip'], 'Diskon': 0, 'HPP': c });
    });
    var pj = ppn(b, jual);
    b.posting(j, [[1110, jual + pj], [4010, 0, jual], [2060, 0, pj], [5000, hpp], [1240, 0, hpp]]);
    if (!n.some(function (r) { return b.stok(r['Kode Produk'], mitra, ref).qty > 0; })) b.peringatan.push('Semua produk nota ' + ref + ' sudah terjual. Saatnya menagih ' + mitra + '.');
  },
  tarik_konsinyasi: function (b, j, t) {
    var ref = wajib(t.nota, 'Nomor nota'), n = nota(b, ref), mitra = n[0].Mitra, tukar = !!t.ganti, baik = t.kondisi === 'BAIK', L = []; j.ref = ref; j.pihak = mitra;
    j.ket = j.ket || (tukar ? 'Tukar guling ' : 'Penarikan ') + ref;
    daftar(t).forEach(function (x) {
      var q = angka(x.qty, 'Qty'), s = b.stok(x.produk, mitra, ref); if (q > s.qty) throw new Error('Jumlah ' + x.produk + ' melebihi sisa di mitra (' + s.qty + ')');
      var c = q === s.qty ? s.nilai : Math.round(s.nilai / s.qty * q);
      if (tukar) { var g = b.biaya(x.produk, GUDANG, q, b.stok(x.produk, GUDANG).qty >= q ? 0 : b.standar(x.produk)); b.gerak(j, x.produk, 'TUKAR_MASUK', GUDANG, -q, -g, ref); b.gerak(j, x.produk, 'TUKAR_MASUK', mitra, q, g, ref); L.push([1240, g], [1230, 0, g]); }
      b.gerak(j, x.produk, tukar ? 'TUKAR_KELUAR' : 'TARIK', mitra, -q, -c, ref);
      if (baik) b.gerak(j, x.produk, 'TARIK_MASUK', GUDANG, q, c, ref);
      L.push([baik ? 1230 : 5010, c], [1240, 0, c]);
    });
    b.posting(j, L);
  },
  terima_piutang: function (b, j, t) {
    var ref = wajib(t.dokAsal, 'Nomor dokumen'), n = Math.round(angka(t.jumlah, 'Jumlah')), a = b.saldo(1110, ref) > 0 ? 1110 : 1100, s = b.saldo(a, ref), r = b.tab('piutang').filter(function (x) { return String(x['No Dokumen']) === ref; })[0];
    if (s <= 0) throw new Error('Dokumen ' + ref + ' tidak punya sisa piutang'); if (n > s) throw new Error('Jumlah melebihi sisa piutang (' + s + ')');
    j.ref = ref; j.pihak = r.Pihak; j.ket = j.ket || 'Pelunasan ' + ref; b.posting(j, [[kas(t.bayar), n], [a, 0, n]]);
  },
  beli: function (b, j, t) {
    var lawan = bayarAtau(b, t, 2000), L = [], total = 0, pj = Math.round(angka(t.ppn || 0, 'PPN', true)); j.ket = j.ket || 'Pembelian ' + (j.pihak || 'tunai');
    daftar(t).forEach(function (x) { var i = b.bahan(x.bahan), q = angka(x.qty, 'Qty'), v = Math.round(angka(x.total, 'Total harga')); total += v; b.gerak(j, x.bahan, 'BELI', GUDANG, q, v); L.push([i.Jenis === 'KEMASAN' ? 1210 : 1200, v, 0, 'Beli ' + i.Nama]); });
    if (pj && b.setup('Status PKP') !== 'YA') throw new Error('PPN masukan hanya untuk PKP. Masukkan PPN ke harga barang');
    b.posting(j, L.concat([[1320, pj], [lawan, 0, total + pj]]));
  },
  bayar_utang: function (b, j, t) {
    var ref = wajib(t.dokAsal, 'Nomor dokumen'), n = Math.round(angka(t.jumlah, 'Jumlah')), a = b.saldo(2100, ref) < 0 ? 2100 : 2000, s = -b.saldo(a, ref), r = b.tab('utang').filter(function (x) { return String(x['No Dokumen']) === ref; })[0];
    if (s <= 0) throw new Error('Dokumen ' + ref + ' tidak punya sisa utang'); if (n > s) throw new Error('Jumlah melebihi sisa utang (' + s + ')');
    j.ref = ref; j.pihak = r.Pihak; j.ket = j.ket || 'Bayar ' + ref; b.posting(j, [[a, n], [kas(t.bayar), 0, n]]);
  },
  produksi: function (b, j, t) {
    var p = b.produk(t.produk), batch = angka(t.batch, 'Jumlah batch'), std = batch * (+p['Hasil per Batch'] || 0), hasil = t.hasil === '' || t.hasil === undefined ? std : angka(t.hasil, 'Hasil nyata');
    var r = b.tab('resep').filter(function (x) { return x['Kode Produk'] === t.produk && +x['Qty per Batch'] > 0; }); if (!r.length || !std) throw new Error('Resep atau hasil per batch ' + p['Nama Produk'] + ' belum diisi');
    var bb = 0, km = 0; j.ket = j.ket || 'Produksi ' + p['Nama Produk'] + ' ' + batch + ' batch';
    r.forEach(function (x) { var i = b.bahan(x['Kode Item']), q = x['Qty per Batch'] * batch, c = b.biaya(i.Kode, GUDANG, q, +i['Harga per Satuan']); b.gerak(j, i.Kode, 'PRODUKSI', GUDANG, -q, -c); if (i.Jenis === 'KEMASAN') km += c; else bb += c; });
    var oh = Math.round((bb + km) * Number(b.setup('Tarif Overhead') || 0)), total = bb + km + oh;
    b.gerak(j, t.produk, 'PRODUKSI', GUDANG, hasil, total);
    b.tambah('produksi', { 'Tanggal': j.tanggal, 'No Jurnal': j.no, 'Kode Produk': t.produk, 'Batch': batch, 'Hasil Standar': std, 'Hasil Nyata': hasil, 'Total Biaya': total });
    b.posting(j, [[1230, total], [1200, 0, bb], [1210, 0, km], [5090, 0, oh, 'Overhead dibebankan']]);
  },
  beban: function (b, j, t) {
    var a = b.akun(t.akun), n = angka(t.jumlah, 'Jumlah'); if (!(+a.Kode >= 5080 && +a.Kode < 9000 && +a.Kode !== 5090) && [1310, 1300].indexOf(+a.Kode) < 0) throw new Error('Akun ini bukan akun beban');
    j.ket = j.ket || a['Nama Akun']; b.posting(j, [[a.Kode, n], [bayarAtau(b, t, 2000), 0, n]]);
  },
  gaji: function (b, j, t) {
    var g = angka(t.jumlah, 'Gaji bruto'), x = angka(t.pph21 || 0, 'PPh 21', true), p = angka(t.bpjs || 0, 'BPJS', true), a = +t.akun; if ([5080, 6000].indexOf(a) < 0) throw new Error('Pilih gaji produksi atau non-produksi');
    if (x + p > g) throw new Error('Potongan melebihi gaji'); j.ket = j.ket || 'Gaji ' + j.pihak; b.posting(j, [[a, g], [2070, 0, x], [2080, 0, p], [t.bayar === 'KREDIT' ? 2020 : kas(t.bayar), 0, Math.round(g) - Math.round(x) - Math.round(p)]]);
  },
  transfer: function (b, j, t) { var n = Math.round(angka(t.jumlah, 'Jumlah')), a = Math.round(angka(t.admin || 0, 'Biaya admin', true)); if (+t.dari === +t.ke) throw new Error('Akun asal dan tujuan sama'); j.ket = j.ket || 'Pindah dana'; b.posting(j, [[kas(t.ke), n], [6050, a, 0, 'Biaya admin'], [kas(t.dari), 0, n + a]]); },
  modal: function (b, j, t) { var n = angka(t.jumlah, 'Jumlah'); j.ket = j.ket || 'Setoran modal'; b.posting(j, [[kas(t.bayar), n], [3000, 0, n]]); },
  prive: function (b, j, t) { var n = angka(t.jumlah, 'Jumlah'); j.ket = j.ket || 'Penarikan pemilik'; b.posting(j, [[3010, n], [kas(t.bayar), 0, n]]); },
  aset: function (b, j, t) {
    var a = +t.akun, n = angka(t.jumlah, 'Harga perolehan'), res = angka(t.residu || 0, 'Nilai residu', true), nama = wajib(t.nama, 'Nama aset'), umur = a === 1500 ? '' : angka(t.umur, 'Umur (bulan)');
    if ([1500, 1510, 1520, 1530, 1540, 1700].indexOf(a) < 0) throw new Error('Pilih jenis aset'); if (res >= n) throw new Error('Nilai residu harus di bawah harga perolehan');
    var kode = 'AT' + ('000' + (b.tab('aset').length + 1)).slice(-4); j.ket = j.ket || 'Beli ' + nama;
    b.tambah('aset', { 'Kode': kode, 'Nama Aset': nama, 'Tanggal Perolehan': j.tanggal, 'Kode Akun': a, 'Harga Perolehan': Math.round(n), 'Nilai Residu': res, 'Umur (bulan)': umur, 'Metode': t.metode === 'Saldo menurun' ? 'Saldo menurun' : 'Garis lurus', 'Catatan': j.no });
    b.posting(j, [[a, n], [bayarAtau(b, t, 2100), 0, n]]);
  },
  lepas_aset: function (b, j, t) {
    var r = b.tab('aset').filter(function (x) { return x.Kode === t.kode && !x['Tanggal Lepas']; })[0]; if (!r) throw new Error('Aset tidak ditemukan atau sudah dilepas');
    if (j.tanggal < r['Tanggal Perolehan']) throw new Error('Tanggal lepas sebelum tanggal perolehan');
    // Penyusutan harus sudah diposting sampai bulan sebelum pelepasan.
    var prd = j.tanggal.slice(0, 7), lalu = tambahHari(prd + '-01', -1).slice(0, 7), ak = r['Kode Akun'] === 1700 ? 1710 : 1590, ref = 'SUSUT-' + r.Kode, sudah = -b.saldo(ak, ref), harus = susut(r, lalu);
    if (sudah < harus - 1) throw new Error('Penyusutan ' + r.Kode + ' belum diposting sampai ' + lalu + '. Buka Tutup Buku dulu');
    var n = Math.round(angka(t.jumlah || 0, 'Harga jual', true)), hp = +r['Harga Perolehan'], nb = hp - sudah, L = [[r['Kode Akun'], 0, nb]]; j.ref = r.Kode; j.ket = j.ket || 'Lepas aset ' + r['Nama Aset'];
    if (sudah) { b.posting({ tanggal: j.tanggal, no: j.no, jenis: 'JNK', ref: ref, ket: 'Hapus akumulasi ' + r.Kode, oleh: j.oleh }, [[ak, sudah], [r['Kode Akun'], 0, sudah]]); }
    if (n) L.push([kas(t.bayar), n]); L.push(n >= nb ? [7010, 0, n - nb] : [7010, nb - n]);
    if (nb || n) b.posting(j, L); b.ss.getSheetByName(T.aset).getRange(r._baris, 9).setValue(isiTanggal(j.tanggal));
  },
  pinjaman_terima: function (b, j, t) {
    var n = angka(t.jumlah, 'Pokok'), a = +t.akun; if ([2110, 2210].indexOf(a) < 0) throw new Error('Pilih jangka pinjaman'); var kode = 'PJ' + ('000' + (b.tab('pinjaman').length + 1)).slice(-4); j.ref = kode; j.ket = j.ket || 'Pinjaman dari ' + wajib(t.pihak, 'Pemberi pinjaman');
    b.tambah('pinjaman', { 'Kode': kode, 'Pemberi Pinjaman': j.pihak, 'Tanggal': j.tanggal, 'Tenor (bulan)': angka(t.tenor, 'Tenor'), 'Pokok': Math.round(n), 'Bunga per Tahun': angka(t.bunga || 0, 'Bunga', true) / 100, 'Kode Akun': a }); b.posting(j, [[kas(t.bayar), n], [a, 0, n]]);
  },
  pinjaman_bayar: function (b, j, t) {
    var r = b.tab('pinjaman').filter(function (x) { return x.Kode === t.kode; })[0]; if (!r) throw new Error('Pinjaman tidak ditemukan'); var p = Math.round(angka(t.pokok || 0, 'Pokok', true)), g = Math.round(angka(t.jasa || 0, 'Bunga', true));
    if (p > -b.saldo(+r['Kode Akun'], r.Kode)) throw new Error('Pokok melebihi sisa pinjaman'); j.ref = r.Kode; j.pihak = r['Pemberi Pinjaman']; j.ket = j.ket || 'Angsuran ' + r.Kode; b.posting(j, [[r['Kode Akun'], p], [8000, g], [kas(t.bayar), 0, p + g]]);
  },
  sewa_bayar: function (b, j, t) {
    var r = b.tab('sewa').filter(function (x) { return x.Kode === t.kode; })[0]; if (!r) throw new Error('Kontrak sewa tidak ditemukan'); var n = angka(t.jumlah, 'Jumlah'); j.ref = 'SEWA-' + r.Kode; j.pihak = r['Pemberi Sewa']; j.ket = j.ket || 'Bayar sewa ' + r['Objek Sewa'];
    if (r.Model === 'IFRS 16' && Math.round(n) > -b.saldo(2200, j.ref) + 1) throw new Error('Pembayaran melebihi liabilitas sewa. Posting pengakuan awal dan bunga di Tutup Buku dulu'); b.posting(j, [[r.Model === 'IFRS 16' ? 2200 : 6010, n], [kas(t.bayar), 0, n]]);
  },
  opname: function (b, j, t) {
    var L = [], awal = !!t.awal; j.jenis = awal ? 'JSA' : 'JP'; j.ket = j.ket || (awal ? 'Stok awal' : 'Opname stok');
    daftar(t).forEach(function (x) {
      var a = akunItem(b, x.kode), s = b.stok(x.kode, GUDANG), q = angka(x.qty, 'Qty fisik', true), beda = bulat(q - s.qty, 4), v;
      if (!beda && !(s.nilai && !q) && !(x.harga && !s.nilai)) return;
      var hs = x.harga ? angka(x.harga, 'Harga') : s.qty > 0 && s.nilai > 0 ? s.nilai / s.qty : a === 1230 ? b.standar(x.kode) : +b.bahan(x.kode)['Harga per Satuan'];
      v = Math.round(q * hs) - s.nilai; // hasil opname selalu bernilai qty fisik x harga
      if (awal && (s.qty || s.nilai)) throw new Error(x.kode + ' sudah punya stok. Pakai opname biasa');
      b.gerak(j, x.kode, awal ? 'SALDO_AWAL' : 'OPNAME', GUDANG, beda, v); var lw = awal ? 3000 : 5030; if (v > 0) L.push([a, v], [lw, 0, v]); else if (v < 0) L.push([lw, -v], [a, 0, -v]);
    });
    if (!L.length) throw new Error('Tidak ada selisih yang bernilai'); b.posting(j, L);
  },
  rusak: function (b, j, t) { var L = []; j.ket = j.ket || 'Barang rusak atau kedaluwarsa'; daftar(t).forEach(function (x) { var a = akunItem(b, x.kode), q = angka(x.qty, 'Qty'), s = b.stok(x.kode, GUDANG); if (q > s.qty) throw new Error('Qty ' + x.kode + ' melebihi stok (' + s.qty + ')'); var c = b.biaya(x.kode, GUDANG, q); b.gerak(j, x.kode, 'RUSAK', GUDANG, -q, -c); L.push([5010, c], [a, 0, c]); }); b.posting(j, L); },
  jurnal: function (b, j, t) {
    var larang = [1200, 1210, 1230, 1240]; j.jenis = ['JU', 'JP', 'JSA', 'JNK'].indexOf(t.jenisJurnal) < 0 ? 'JU' : t.jenisJurnal; wajib(j.ket, 'Keterangan');
    b.posting(j, (t.baris || []).map(function (x) { if (larang.indexOf(+x.akun) >= 0) throw new Error('Akun persediaan ' + x.akun + ' hanya lewat form pembelian, produksi, opname, atau barang rusak'); return [x.akun, angka(x.debit || 0, 'Debit', true), angka(x.kredit || 0, 'Kredit', true), x.ket, String(x.ref || '').trim() || undefined]; }));
  },
  saldo_awal: function (b, j) {
    if (b.tab('jurnal').some(function (r) { return String(r['No Jurnal']).indexOf('JSA-') === 0 && r.Jenis === 'JSA'; }) && Math.abs(b.saldoRef('SALDO-AWAL')) > 0) throw new Error('Saldo awal sudah diposting. Batalkan jurnalnya dulu bila ingin mengubah');
    var L = [], d = 0, k = 0; j.jenis = 'JSA'; j.ref = 'SALDO-AWAL'; j.ket = 'Saldo awal pembukuan';
    b.tab('saldoAwal').forEach(function (r) { var x = Math.round(+r.Debit || 0), y = Math.round(+r.Kredit || 0); if (x || y) { L.push([r['Kode Akun'], x, y]); d += x; k += y; } });
    if (!L.length) throw new Error('Tab 22_SALDO_AWAL masih kosong'); if (d !== k) L.push(d > k ? [3000, 0, d - k, 'Selisih saldo awal'] : [3000, k - d, 0, 'Selisih saldo awal']); b.posting(j, L);
  },
  penyesuaian: function (b, j, t) {
    var p = wajib(t.periode, 'Periode'), s = saran(b, p).filter(function (x) { return x.kode === t.kode; })[0]; if (!s) throw new Error('Penyesuaian tidak ditemukan'); if (s.sudah || !s.baris.length) throw new Error('Penyesuaian ini sudah diposting atau nilainya nol');
    j.jenis = s.jenis || 'JP'; j.ref = s.ref; j.ket = s.nama + ' ' + p; b.posting(j, s.baris);
  },
  tutup_tahun: function (b, j) {
    if (j.tanggal.slice(5) !== '12-31') throw new Error('Jurnal penutup harus bertanggal 31 Desember'); var L = [], laba = 0; j.jenis = 'JPT'; j.ref = 'TUTUP-' + j.tanggal.slice(0, 4); j.ket = 'Jurnal penutup ' + j.tanggal.slice(0, 4);
    b.tab('coa').forEach(function (a) { var kd = +a.Kode; if (kd < 4000) return; var s = b.saldo(kd, undefined, j.tanggal); if (s) { L.push(s > 0 ? [kd, 0, s] : [kd, -s]); laba -= s; } });
    if (!L.length) throw new Error('Tidak ada saldo laba rugi yang perlu ditutup'); L.push(laba >= 0 ? [3020, 0, laba] : [3020, -laba]);
    var pr = b.saldo(3010, undefined, j.tanggal); if (pr > 0) L.push([3010, 0, pr], [3000, pr]); b.posting(j, L);
  }
};
/** Jumlah saldo mutlak per ref. Nol berarti jurnalnya sudah dibalik penuh. */
Buku.prototype.saldoRef = function (ref) { var s = {}; this.tab('jurnal').forEach(function (r) { if (r.Ref === ref && r.Status === 'Posted') s[r['Kode Akun']] = (s[r['Kode Akun']] || 0) + (+r.Debit || 0) - (+r.Kredit || 0); }); return Object.keys(s).reduce(function (a, k) { return a + Math.abs(s[k]); }, 0); };

/* ---------- penyesuaian akhir bulan ---------- */
function susut(r, p) {
  var n = +r['Umur (bulan)'], hp = +r['Harga Perolehan'], res = +r['Nilai Residu'] || 0; if (!n || p < r['Tanggal Perolehan'].slice(0, 7)) return 0;
  var m = Math.min(n, bulanKe(r['Tanggal Perolehan'], p)); return Math.round(r.Metode === 'Saldo menurun' ? Math.min(hp - res, hp - hp * Math.pow(1 - 2 / n, m)) : (hp - res) / n * m);
}
function saran(b, p) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(p || '')) throw new Error('Periode tidak sah'); var akhir = akhirBulan(p), out = [];
  function taruh(kode, nama, ref, target, d, k, info, jenis) { // target = saldo kredit yang seharusnya di akun k (atau d bila negatif)
    out.push({ kode: kode, nama: nama, ref: ref, jumlah: Math.abs(target), baris: target > 0 ? [[d, target], [k, 0, target]] : target < 0 ? [[k, -target], [d, 0, -target]] : [], info: info || '', jenis: jenis, sudah: !target }); }
  b.tab('aset').forEach(function (r) { if (r['Tanggal Perolehan'].slice(0, 7) > p || (r['Tanggal Lepas'] && r['Tanggal Lepas'].slice(0, 7) <= p) || !+r['Umur (bulan)']) return; var tb = +r['Kode Akun'] === 1700, ak = tb ? 1710 : 1590, ref = 'SUSUT-' + r.Kode; taruh(ref, (tb ? 'Amortisasi ' : 'Penyusutan ') + r['Nama Aset'], ref, susut(r, p) + b.saldo(ak, ref, akhir), tb ? 6120 : 6100, ak, r.Metode + ', ' + r['Umur (bulan)'] + ' bulan'); });
  b.tab('sewa').forEach(function (r) {
    if (r.Model !== 'IFRS 16' || r.Mulai.slice(0, 7) > p) return; var ref = 'SEWA-' + r.Kode, n = +r['Lama (bulan)'], i = (+r['Bunga per Tahun'] || 0) / 12, P = +r['Bayar per Bulan'], pv = Math.round(i ? P * (1 - Math.pow(1 + i, -n)) / i : P * n), diakui = b.saldo(1600, ref, akhir);
    taruh(ref + '-AWAL', 'Pengakuan awal sewa ' + r['Objek Sewa'], ref, pv - diakui, 1600, 2200, 'Nilai kini ' + n + ' bulan', 'JNK'); if (!diakui) return;
    var m = Math.min(n, bulanKe(r.Mulai, p)); taruh(ref + '-SUSUT', 'Penyusutan hak-guna ' + r['Objek Sewa'], ref, Math.round(pv / n * m) + b.saldo(1610, ref, akhir), 6110, 1610);
    var s = pv, bunga = 0; for (var x = 0; x < m; x++) { var g = s * i; bunga += g; s += g - P; } taruh(ref + '-BUNGA', 'Bunga sewa ' + r['Objek Sewa'], ref, Math.round(bunga) - b.saldo(8010, ref, akhir), 8010, 2200, 'Menurut jadwal pembayaran');
  });
  var cad = 0; b.tab('piutang').forEach(function (r) { var s = b.saldo(+r['Kode Akun'], r['No Dokumen'], akhir); if (s <= 0) return; var u = (new Date(akhir) - new Date(r.Tanggal)) / 864e5; cad += s * (+b.setup(u <= 30 ? 'Cadangan 0-30 hari' : u <= 60 ? 'Cadangan 31-60 hari' : u <= 90 ? 'Cadangan 61-90 hari' : 'Cadangan >90 hari') || 0); });
  taruh('PIUTANG', 'Cadangan kerugian piutang', 'CAD-PIUTANG', Math.round(cad) + b.saldo(1120, undefined, akhir), 6130, 1120, 'Persentase per umur di 01_SETUP');
  var nrv = 0; b.tab('produk').forEach(function (r) { var q = 0, n = 0; b.tab('stok').forEach(function (s) { if (s['Kode Item'] === r.Kode && s.Tanggal <= akhir) { q += +s.Qty; n += +s.Nilai; } }); var h = +r['Harga Titip'] * (1 - (+b.setup('Biaya Jual untuk NRV') || 0)); if (q > 0 && h > 0) nrv += Math.max(0, n - q * h); });
  taruh('NRV', 'Penurunan nilai persediaan (NRV)', 'CAD-NRV', Math.round(nrv) + b.saldo(1250, undefined, akhir), 5020, 1250, 'Biaya stok dibanding harga titip');
  var pk = 0; b.tab('karyawan').forEach(function (r) { pk += +r['Kewajiban Pascakerja'] || 0; }); taruh('PASCAKERJA', 'Imbalan pascakerja', 'PASCAKERJA', Math.round(pk) + b.saldo(2230, undefined, akhir), 6140, 2230, 'Dari 27_KARYAWAN');
  var pv2 = 0; b.tab('provisi').forEach(function (r) { if (r.Kemungkinan === 'Besar' && (!r.Tanggal || r.Tanggal <= akhir)) pv2 += +r.Estimasi || 0; }); taruh('PROVISI', 'Provisi', 'PROVISI', Math.round(pv2) + b.saldo(2220, undefined, akhir), 6150, 2220, 'Dari 28_PROVISI');
  if (b.setup('Skema Pajak') === 'FINAL UMKM') {
    var th = p.slice(0, 4), oz = 0, pj = 0; b.tab('jurnal').forEach(function (r) { if (r.Status !== 'Posted' || r.Jenis === 'JPT' || r.Tanggal < th + '-01-01' || r.Tanggal > akhir) return; var v = (+r.Kredit || 0) - (+r.Debit || 0); if ([4000, 4010, 4020].indexOf(+r['Kode Akun']) >= 0) oz += v; if (+r['Kode Akun'] === 9000) pj -= v; });
    taruh('PPH', 'PPh final UMKM', 'PPH-' + p, Math.round(Math.max(0, oz - (+b.setup('Batas Omzet Bebas PPh') || 0)) * Number(b.setup('Tarif PPh Final'))) - pj, 9000, 2050, 'Omzet tahun berjalan ' + Math.round(oz));
  }
  return out;
}
