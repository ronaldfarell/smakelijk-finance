var $ = function (i) { return document.getElementById(i); };
var esc = function (s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var rp = function (n) { n = Math.round(n || 0); return (n < 0 ? '-' : '') + 'Rp' + Math.abs(n).toLocaleString('id-ID'); };
var ak = function (n) { n = Math.round(n || 0); return n < 0 ? '(' + Math.abs(n).toLocaleString('id-ID') + ')' : n ? n.toLocaleString('id-ID') : '-'; };
var num = function (n) { return (+n || 0).toLocaleString('id-ID', { maximumFractionDigits: 2 }); };
var persen = function (n) { return n === '' || n === undefined || !isFinite(n) ? '-' : (n * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '%'; };
var tglId = function (t) { return /^\d{4}-\d\d-\d\d$/.test(t) ? t.slice(8) + '/' + t.slice(5, 7) + '/' + t.slice(0, 4) : esc(t); };
function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
var hariIni = function () { return iso(new Date()); };
function akhirBulan(p) { return iso(new Date(+p.slice(0, 4), +p.slice(5, 7), 0)); }
function pil(t, ok) { return '<span class="pil' + (ok ? ' ok' : '') + '">' + esc(t) + '</span>'; }
function kartu(n, v, d, p) { return '<div class="kartu ringkas' + (p ? ' perhatian' : '') + '"><div class="n">' + n + '</div><div class="v">' + v + '</div><div class="d">' + d + '</div></div>'; }
function baris(a, b) { return '<div class="baris"><span>' + a + '</span><strong>' + b + '</strong></div>'; }
/** kolom: [judul, fungsi isi (HTML aman), rata kanan] */
function tabel(kolom, data, kosong) {
  if (!data.length) return '<p class="kosong">' + kosong + '</p>';
  return '<div class="scroll"><table><thead><tr>' + kolom.map(function (k) { return '<th' + (k[2] ? ' class="a"' : '') + '>' + k[0] + '</th>'; }).join('') + '</tr></thead><tbody>' + data.map(function (r) { return '<tr>' + kolom.map(function (k) { return '<td' + (k[2] ? ' class="a"' : '') + '>' + k[1](r) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
}
var tx = function (k) { return function (r) { return esc(r[k]); }; }, tg = function (k) { return function (r) { return tglId(r[k]); }; }, ua = function (k) { return function (r) { return r[k] === '' ? '' : ak(r[k]); }; };
function bagian(judul, isi) { return '<div class="kartu"><h3>' + judul + '</h3>' + isi + '</div>'; }
function tabs(nama, daftar, pilih) { return '<div class="tabs" role="group">' + daftar.map(function (t) { return '<button type="button" data-tab="' + nama + '" data-nilai="' + t[0] + '" aria-pressed="' + (t[0] === pilih) + '">' + t[1] + '</button>'; }).join('') + '</div>'; }

/* ---------- keadaan dan sambungan ---------- */
var D = null, R = null, aktif = 'dashboard', TAB = { catat: 'penjualan', jurnal: 'jurnal', persediaan: 'produk', aset: 'aset', laporan: 'laba', atur: 'sambungan', piutang: 'piutang' }, buku = 1000, cari = '', periodeTutup = hariIni().slice(0, 7), idKirim = {};
var CFG = null; try { CFG = JSON.parse(localStorage.getItem('sambungan') || 'null'); } catch (e) {}
function panggil(m) {
  if (!CFG || !CFG.url) return Promise.reject(new Error('Aplikasi belum tersambung ke sheet. Buka Sambungan'));
  // text/plain agar browser tidak mengirim preflight, yang tidak didukung Apps Script.
  return fetch(CFG.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ kunci: CFG.key, oleh: CFG.oleh }, m)) })
    .then(function (r) { return r.json(); }).catch(function () { var e = new Error('Tidak ada jawaban dari sheet. Periksa internet dan tautan sambungan'); e.putus = true; throw e; })
    .then(function (h) { if (h.error) throw new Error(h.error); return h; });
}
/** ID dipakai ulang sampai berhasil, jadi menekan Simpan dua kali tidak mencatat dua kali. */
function kirim(kunci, m) { var sidik = JSON.stringify(m), i = idKirim[kunci]; if (!i || i.sidik !== sidik) i = idKirim[kunci] = { sidik: sidik, id: crypto.randomUUID() }; return panggil(Object.assign({ id: i.id }, m)).then(function (h) { delete idKirim[kunci]; return h; }); }
function muat() {
  if (!CFG || !CFG.url) { D = null; $('info').textContent = 'Belum terhubung ke spreadsheet. Tidak ada angka contoh di halaman ini.'; TAB.atur = 'sambungan'; buka('pengaturan'); return Promise.resolve(); }
  $('info').textContent = 'Memuat data dari spreadsheet…';
  return panggil({ aksi: 'baca' }).then(function (h) {
    D = h.data; if (/^https:\/\/docs\.google\.com\//.test(h.sheet || '')) { $('tautanSheet').href = h.sheet; $('tautanSheet').hidden = false; }
    $('info').textContent = 'Data dibaca langsung dari sheet pembukuan. ' + D.jurnal.length + ' baris jurnal. Diperbarui ' + new Date().toLocaleString('id-ID') + '.'; gambar();
  }).catch(function (e) { $('info').textContent = 'Gagal memuat: ' + e.message + '.'; if (!D) gambar(); });
}
var setup = function (k) { var x = D.setup.filter(function (r) { return r.Kunci === k; })[0]; return x ? x.Nilai : ''; };
var namaItem = function (k) { var x = D.produk.concat(D.bahan).filter(function (r) { return r.Kode === k; })[0]; return x ? x['Nama Produk'] || x.Nama : k; };
var dalam = function (r) { return r.Tanggal >= $('dari').value && r.Tanggal <= $('sampai').value; };
var KAS = function () { return D.coa.filter(function (a) { return [1000, 1010, 1020, 1030].indexOf(+a.Kode) >= 0; }).map(function (a) { return [a.Kode, a['Nama Akun']]; }); };
/** Sisa tiap nota konsinyasi dihitung dari kartu stok dan jurnal. */
function nota() {
  var s = Laporan.stok(D.stok, true), p = {}, o = {}; Laporan.dokumen(D.piutang, D.jurnal, 1, '9999-12-31').forEach(function (x) { if (x.akun === 1110) p[x.dok] = x; });
  D.konsinyasi.forEach(function (r) { var n = o[r['No Nota']] = o[r['No Nota']] || { no: r['No Nota'], tanggal: r.Tanggal, mitra: r.Mitra, produk: [], sisa: 0 }, q = s[r['Kode Produk'] + '|' + r.Mitra + '|' + r['No Nota']]; q = q ? q.qty : 0; n.sisa += q; n.produk.push({ kode: r['Kode Produk'], harga: r['Harga Titip'], sisa: q, kirim: r['Qty Kirim'], jual: r['Qty Terjual'] }); });
  return Object.keys(o).map(function (k) { var n = o[k], d = p[k]; n.jual = d ? d.nilai : 0; n.piutang = d ? d.sisa : 0; n.status = n.sisa > 0 ? 'Dititipkan' : n.piutang > 0 ? 'Tagih sekarang' : n.jual ? 'Lunas' : 'Ditarik'; return n; }).sort(function (a, b) { return a.tanggal < b.tanggal ? 1 : -1; });
}

/* ---------- navigasi ---------- */
var NAV = [['dashboard', '⌂', 'Dashboard'], ['catat', '＋', 'Catat Transaksi'], ['jurnal', '▤', 'Jurnal & Buku Besar'], ['penjualan', '▣', 'Penjualan'], ['mitra', '♥', 'Mitra Konsinyasi'], ['piutang', '▥', 'Piutang & Utang'], ['persediaan', '▢', 'Persediaan & HPP'], ['aset', '◫', 'Aset & Kewajiban'], ['laporan', '▦', 'Laporan Keuangan'], ['tutup', '✓', 'Tutup Buku'], ['pajak', '%', 'Pajak'], ['pengaturan', '⚙', 'Pengaturan']];
function buka(v) { aktif = v; $('samping').classList.remove('buka'); gambar(); window.scrollTo(0, 0); }
function gambar() {
  $('nav').innerHTML = NAV.map(function (n) { return '<button data-v="' + n[0] + '"' + (n[0] === aktif ? ' aria-current="page"' : '') + (n[0] === 'catat' ? ' class="utama"' : '') + '><span class="ik" aria-hidden="true">' + n[1] + '</span>' + n[2] + '</button>'; }).join('');
  var n = NAV.filter(function (x) { return x[0] === aktif; })[0]; $('judul').textContent = aktif === 'dashboard' ? 'Selamat Datang, Minkelijk' : n[2]; $('sub').hidden = aktif !== 'dashboard';
  if (D) R = Laporan.hitung(D.coa, D.jurnal, $('dari').value, $('sampai').value);
  $('isi').innerHTML = D || aktif === 'pengaturan' ? HAL[aktif]() : '<div class="kartu"><p class="kosong">Belum terhubung ke sheet pembukuan. Tekan Sambungan untuk memasukkan tautan dan kunci akses.</p></div>';
  if (D && aktif === 'catat') siapkanForm(); if (D && aktif === 'tutup') muatSaran();
}

/* ---------- formulir transaksi ---------- */
var bayar = function (kredit) { return { k: 'bayar', l: kredit === undefined ? 'Kas / bank' : 'Pembayaran', o: function () { return (kredit ? [['KREDIT', kredit]] : []).concat(KAS()); }, p: 1000 }; };
var f = function (k, l, t, x) { return Object.assign({ k: k, l: l, t: t || 'teks' }, x); };
var KET = f('ket', 'Keterangan', 'teks', { b: 1 }), DOK = f('dok', 'Nomor dokumen', 'teks', { b: 1 });
var PIHAK = function (l, jenis, b) { return f('pihak', l, 'teks', { b: b, saran: jenis }); };
var oProduk = function () { return D.produk.map(function (p) { return [p.Kode, p['Nama Produk']]; }); }, oBahan = function () { return D.bahan.map(function (p) { return [p.Kode, p.Nama + ' (' + p.Satuan + ')']; }); }, oItem = function () { return oProduk().concat(oBahan()); };
var oNota = function () { return nota().filter(function (n) { return n.sisa > 0; }).map(function (n) { return [n.no, n.no + ' · ' + n.mitra]; }); };
var dokBuka = function (tab, tanda) { return function () { return Laporan.dokumen(D[tab], D.jurnal, tanda, '9999-12-31').filter(function (x) { return x.sisa > 0; }).map(function (x) { return [x.dok, x.dok + ' · ' + x.pihak + ' · sisa ' + rp(x.sisa), x.sisa]; }); }; };
var oBeban = function () { return D.coa.filter(function (a) { return a.Kode >= 5080 && a.Kode < 9000 && a.Tipe === 'Beban' && [5090, 6100, 6110, 6120, 6130, 6140, 6150, 6160, 8010].indexOf(+a.Kode) < 0; }).concat(D.coa.filter(function (a) { return +a.Kode === 1310 || +a.Kode === 1300; })).map(function (a) { return [a.Kode, a.Kode + ' ' + a['Nama Akun']]; }); };
var oAkun = function () { return D.coa.filter(function (a) { return [1200, 1210, 1230, 1240].indexOf(+a.Kode) < 0; }).map(function (a) { return [a.Kode, a.Kode + ' ' + a['Nama Akun']]; }); };
var dariNota = function (no) { var n = nota().filter(function (x) { return x.no === no; })[0]; return n ? n.produk.filter(function (p) { return p.sisa > 0; }).map(function (p) { return { produk: p.kode, qty: p.sisa }; }) : []; };
var UM = function () { return R.per[2030] ? [['', 'Tidak ada']].concat(Object.keys(D.jurnal.reduce(function (s, r) { if (+r['Kode Akun'] === 2030 && r.Status === 'Posted') s[r.Ref] = (s[r.Ref] || 0) + (+r.Kredit || 0) - (+r.Debit || 0); return s; }, UM.s = {})).filter(function (k) { return UM.s[k] > 0; }).map(function (k) { return [k, k + ' · ' + rp(UM.s[k]), UM.s[k]]; })) : [['', 'Tidak ada']]; };
var P1 = f('produk', 'Produk', 'pilih', { o: oProduk }), Q = f('qty', 'Qty', 'angka');
var FORM = {
  Penjualan: {
    penjualan: ['Penjualan', [bayar('Kredit / tempo'), PIHAK('Pelanggan', 'Pelanggan', 1), f('saluran', 'Saluran', 'pilih', { o: function () { return [[4000, 'Retail'], [4020, 'Jasa / lainnya']]; } }), DOK, f('tempo', 'Jatuh tempo', 'tanggal', { b: 1, jika: function (v) { return v.bayar === 'KREDIT'; } }), f('refUangMuka', 'Pakai uang muka', 'pilih', { o: UM, b: 1 }), f('uangMuka', 'Uang muka dipakai', 'uang', { b: 1, jika: function (v) { return v.refUangMuka; } }), KET], [P1, Q, f('harga', 'Harga', 'uang', { harga: 'Harga Retail' }), f('diskon', 'Diskon (total)', 'uang', { b: 1 })]],
    kirim_konsinyasi: ['Titip ke mitra', [f('pihak', 'Mitra', 'pilih', { o: function () { return D.pihak.filter(function (p) { return p.Jenis === 'Mitra'; }).map(function (p) { return [p.Nama, p.Nama]; }); } }), f('dok', 'Nomor nota'), KET], [P1, Q, f('harga', 'Harga titip', 'uang', { harga: 'Harga Titip' })]],
    terjual_konsinyasi: ['Laporan terjual mitra', [f('nota', 'Nota', 'pilih', { o: oNota, isi: dariNota }), KET], [P1, Q]],
    tarik_konsinyasi: ['Tukar guling / tarik', [f('nota', 'Nota', 'pilih', { o: oNota, isi: dariNota }), f('ganti', 'Diganti barang baru?', 'pilih', { o: function () { return [['1', 'Ya, tukar guling'], ['', 'Tidak, ditarik saja']]; }, b: 1 }), f('kondisi', 'Kondisi barang lama', 'pilih', { o: function () { return [['RUSAK', 'Rusak / hampir kedaluwarsa'], ['BAIK', 'Baik, kembali ke gudang']]; } }), KET], [P1, Q]],
    terima_piutang: ['Terima pembayaran', [f('dokAsal', 'Dokumen', 'pilih', { o: dokBuka('piutang', 1), jumlah: 1 }), f('jumlah', 'Jumlah diterima', 'uang'), bayar(), KET]],
    uang_muka: ['Uang muka pesanan', [PIHAK('Pelanggan', 'Pelanggan'), f('jumlah', 'Jumlah', 'uang'), bayar(), DOK, KET]],
    retur_penjualan: ['Retur penjualan', [f('dokAsal', 'Nomor dokumen penjualan'), f('kondisi', 'Kondisi barang', 'pilih', { o: function () { return [['RUSAK', 'Rusak'], ['BAIK', 'Baik, kembali ke gudang']]; } }), bayar('Kurangi piutang'), KET], [P1, Q]]
  },
  'Beli & produksi': {
    beli: ['Beli bahan / kemasan', [bayar('Kredit / tempo'), PIHAK('Supplier', 'Supplier', 1), DOK, f('tempo', 'Jatuh tempo', 'tanggal', { b: 1, jika: function (v) { return v.bayar === 'KREDIT'; } }), f('ppn', 'PPN masukan', 'uang', { b: 1, jika: function () { return setup('Status PKP') === 'YA'; } }), KET], [f('bahan', 'Barang', 'pilih', { o: oBahan }), Q, f('total', 'Total harga', 'uang')]],
    bayar_utang: ['Bayar utang', [f('dokAsal', 'Dokumen', 'pilih', { o: dokBuka('utang', -1), jumlah: 1 }), f('jumlah', 'Jumlah dibayar', 'uang'), bayar(), KET]],
    produksi: ['Produksi', [P1, f('batch', 'Jumlah batch', 'angka'), f('hasil', 'Hasil nyata (kosong = sesuai standar)', 'angka', { b: 1 }), KET]],
    opname: ['Opname stok', [KET], [f('kode', 'Barang', 'pilih', { o: oItem }), f('qty', 'Qty fisik di gudang', 'angka'), f('harga', 'Harga per satuan (opsional)', 'angka', { b: 1 })]],
    rusak: ['Barang rusak', [KET], [f('kode', 'Barang', 'pilih', { o: oItem }), Q]]
  },
  'Kas & beban': {
    beban: ['Beban', [f('akun', 'Jenis beban', 'pilih', { o: oBeban, p: 6020 }), f('jumlah', 'Jumlah', 'uang'), bayar('Kredit / belum dibayar'), PIHAK('Dibayar ke', '', 1), DOK, KET]],
    gaji: ['Gaji', [f('akun', 'Bagian', 'pilih', { o: function () { return [[5080, 'Produksi'], [6000, 'Non-produksi']]; } }), PIHAK('Karyawan / tim', '', 1), f('jumlah', 'Gaji bruto', 'uang'), f('pph21', 'Potongan PPh 21', 'uang', { b: 1 }), f('bpjs', 'Potongan BPJS', 'uang', { b: 1 }), bayar('Belum dibayar'), KET]],
    transfer: ['Pindah dana', [f('dari', 'Dari', 'pilih', { o: KAS, p: 1000 }), f('ke', 'Ke', 'pilih', { o: KAS, p: 1010 }), f('jumlah', 'Jumlah sampai', 'uang'), f('admin', 'Biaya admin', 'uang', { b: 1 }), KET]],
    modal: ['Setoran modal', [f('jumlah', 'Jumlah', 'uang'), bayar(), KET]],
    prive: ['Prive pemilik', [f('jumlah', 'Jumlah', 'uang'), bayar(), KET]]
  },
  'Aset & pendanaan': {
    aset: ['Beli aset', [f('akun', 'Jenis aset', 'pilih', { o: function () { return D.coa.filter(function (a) { return [1500, 1510, 1520, 1530, 1540, 1700].indexOf(+a.Kode) >= 0; }).map(function (a) { return [a.Kode, a['Nama Akun']]; }); }, p: 1520 }), f('nama', 'Nama aset'), f('jumlah', 'Harga perolehan', 'uang'), f('umur', 'Umur manfaat (bulan)', 'angka', { jika: function (v) { return v.akun !== '1500'; } }), f('residu', 'Nilai residu', 'uang', { b: 1 }), f('metode', 'Metode', 'pilih', { o: function () { return [['Garis lurus', 'Garis lurus'], ['Saldo menurun', 'Saldo menurun']]; } }), bayar('Kredit / dicicil'), PIHAK('Penjual', 'Supplier', 1), DOK, KET]],
    lepas_aset: ['Jual / hapus aset', [f('kode', 'Aset', 'pilih', { o: function () { return D.aset.filter(function (a) { return !a['Tanggal Lepas']; }).map(function (a) { return [a.Kode, a.Kode + ' ' + a['Nama Aset']]; }); } }), f('jumlah', 'Harga jual (0 bila dibuang)', 'uang', { b: 1 }), bayar(), KET]],
    pinjaman_terima: ['Terima pinjaman', [f('akun', 'Jangka', 'pilih', { o: function () { return [[2110, 'Sampai 12 bulan'], [2210, 'Lebih dari 12 bulan']]; } }), PIHAK('Pemberi pinjaman'), f('jumlah', 'Pokok', 'uang'), f('tenor', 'Tenor (bulan)', 'angka'), f('bunga', 'Bunga per tahun (%)', 'angka', { b: 1 }), bayar(), KET]],
    pinjaman_bayar: ['Bayar angsuran', [f('kode', 'Pinjaman', 'pilih', { o: function () { return D.pinjaman.map(function (a) { return [a.Kode, a.Kode + ' ' + a['Pemberi Pinjaman']]; }); } }), f('pokok', 'Pokok', 'uang', { b: 1 }), f('jasa', 'Bunga', 'uang', { b: 1 }), bayar(), KET]],
    sewa_bayar: ['Bayar sewa', [f('kode', 'Kontrak', 'pilih', { o: function () { return D.sewa.map(function (a) { return [a.Kode, a['Objek Sewa']]; }); } }), f('jumlah', 'Jumlah', 'uang'), bayar(), KET]]
  },
  Lainnya: { jurnal: ['Jurnal bebas', [f('jenisJurnal', 'Jenis', 'pilih', { o: function () { return [['JU', 'Umum'], ['JP', 'Penyesuaian'], ['JNK', 'Nonkas']]; } }), DOK, PIHAK('Pihak', '', 1), f('ket', 'Keterangan')], [f('akun', 'Akun', 'pilih', { o: oAkun }), f('debit', 'Debit', 'uang', { b: 1 }), f('kredit', 'Kredit', 'uang', { b: 1 })], 'baris'] }
};
function def(j) { for (var g in FORM) if (FORM[g][j]) return FORM[g][j]; }
function masukan(x, nilai, id) {
  var a = ' data-k="' + x.k + '" id="' + id + '"' + (x.b ? '' : ' required');
  if (x.o) { var o = x.o(); nilai = nilai === undefined ? x.p : nilai; return '<select' + a + '>' + (o.length ? '' : '<option value="">Belum ada pilihan</option>') + o.map(function (v) { return '<option value="' + esc(v[0]) + '"' + (v[2] ? ' data-sisa="' + v[2] + '"' : '') + (String(v[0]) === String(nilai) ? ' selected' : '') + '>' + esc(v[1]) + '</option>'; }).join('') + '</select>'; }
  if (x.t === 'uang') return '<input inputmode="numeric" data-uang autocomplete="off"' + a + ' value="' + (nilai ? num(nilai) : '') + '">';
  if (x.t === 'angka') return '<input type="number" min="0" step="any"' + a + ' value="' + esc(nilai) + '">';
  if (x.t === 'tanggal') return '<input type="date"' + a + ' value="' + esc(nilai) + '">';
  return '<input' + a + ' value="' + esc(nilai) + '"' + (x.saran !== undefined ? ' list="dl-pihak"' : '') + '>';
}
function nilai(el) { return el.hasAttribute('data-uang') ? (el.value ? +el.value.replace(/\D/g, '') : '') : el.type === 'number' ? (el.value === '' ? '' : +el.value) : el.value.trim(); }
var nomorBaris = 0;
function barisItem(kol, isi) { nomorBaris++; return '<tr>' + kol.map(function (x) { return '<td><span hidden id="lb' + nomorBaris + x.k + '">' + x.l + '</span>' + masukan(x, (isi || {})[x.k], 'i' + nomorBaris + x.k).replace(' id=', ' aria-labelledby="lb' + nomorBaris + x.k + '" id=') + '</td>'; }).join('') + '<td><button type="button" class="btn btn3 kecil" data-aksi="hapusBaris" aria-label="Hapus baris">×</button></td></tr>'; }
function halCatat() {
  var j = TAB.catat, d = def(j), g = Object.keys(FORM).filter(function (x) { return FORM[x][j]; })[0];
  return tabs('kelompok', Object.keys(FORM).map(function (x) { return [esc(x), esc(x)]; }), esc(g)) + tabs('catat', Object.keys(FORM[g]).map(function (x) { return [x, FORM[g][x][0]]; }), j) +
    '<form class="kartu" id="form" novalidate><h3>' + d[0] + '</h3><div class="form"><label>Tanggal<input type="date" data-k="tanggal" id="f-tanggal" required value="' + hariIni() + '"></label>' + d[1].map(function (x) { return '<label data-w="' + x.k + '">' + x.l + (x.b ? ' (opsional)' : '') + masukan(x, undefined, 'f-' + x.k) + '</label>'; }).join('') + '</div>' +
    (d[2] ? '<div class="scroll" style="margin-top:14px"><table class="itemTabel"><thead><tr>' + d[2].map(function (x) { return '<th>' + x.l + '</th>'; }).join('') + '<th></th></tr></thead><tbody id="item"></tbody></table></div><div class="aksi"><button type="button" class="btn btn3 kecil" data-aksi="tambahBaris">+ Tambah baris</button><strong id="jumlah"></strong></div>' : '') +
    '<div class="form"><label class="penuh">Bukti, foto atau PDF (opsional)<input type="file" id="berkas" accept="image/jpeg,image/png,image/webp,application/pdf"></label></div><datalist id="dl-pihak">' + D.pihak.map(function (p) { return '<option value="' + esc(p.Nama) + '">'; }).join('') + '</datalist><div id="hasil" role="alert"></div><div class="aksi"><button class="btn" id="simpan">Simpan transaksi</button></div></form>';
}
function siapkanForm() {
  var d = def(TAB.catat); if (d[2]) { $('item').innerHTML = ''; var x = d[1].filter(function (y) { return y.isi; })[0], isi = x ? x.isi($('f-' + x.k).value) : []; (isi.length ? isi : d[3] ? [{}, {}] : [{}]).forEach(function (b) { $('item').insertAdjacentHTML('beforeend', barisItem(d[2], b)); }); $('item').querySelectorAll('tr').forEach(isiHarga); }
  var s = $('f-dokAsal'); if (s && s.selectedOptions) isiSisa(s); s = $('f-refUangMuka'); if (s) isiSisa(s); tampilkan(); hitungJumlah();
}
function isiHarga(tr) { var d = def(TAB.catat), h = d[2].filter(function (x) { return x.harga; })[0], p = tr.querySelector('[data-k=produk]'); if (!h || !p) return; var r = D.produk.filter(function (x) { return x.Kode === p.value; })[0]; tr.querySelector('[data-k=harga]').value = r && r[h.harga] ? num(r[h.harga]) : ''; }
function isiSisa(s) { var o = s.selectedOptions && s.selectedOptions[0], t = $(s.dataset.k === 'refUangMuka' ? 'f-uangMuka' : 'f-jumlah'); if (o && t) t.value = o.dataset.sisa ? num(o.dataset.sisa) : ''; }
function ambil(el) { var o = {}; el.querySelectorAll('[data-k]').forEach(function (i) { if (!i.closest('[hidden]') && !(i.closest('#item') && el.id !== 'item' && el.tagName !== 'TR')) o[i.dataset.k] = nilai(i); }); return o; }
function tampilkan() { var v = ambil($('form')); def(TAB.catat)[1].forEach(function (x) { if (x.jika) $('form').querySelector('[data-w=' + x.k + ']').hidden = !x.jika(v); }); }
function hitungJumlah() { var j = $('jumlah'); if (!j) return; var a = 0, b = 0, ada = 0; $('item').querySelectorAll('tr').forEach(function (tr) { var r = ambil(tr); if ('debit' in r) { ada = 2; a += +r.debit || 0; b += +r.kredit || 0; } else if ('total' in r) { ada = 1; a += +r.total || 0; } else if ('harga' in r && 'produk' in r) { ada = 1; a += (+r.qty || 0) * (+r.harga || 0) - (+r.diskon || 0); } }); j.textContent = ada === 2 ? 'Debit ' + rp(a) + ' · Kredit ' + rp(b) + (a === b ? '' : ' · Selisih ' + rp(a - b)) : ada ? 'Jumlah ' + rp(a) : ''; }
function pesan(el, salah, teks, daftar) { el.innerHTML = '<div class="pesan' + (salah ? ' salah' : '') + '">' + esc(teks) + (daftar && daftar.length ? '<ul>' + daftar.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') + '</div>'; }
function bacaBerkas(b) {
  if (!b) return Promise.resolve(null); var url = function (x) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result.split(',')[1]); }; r.onerror = no; r.readAsDataURL(x); }); };
  if (b.type === 'application/pdf') { if (b.size > 5e6) return Promise.reject(new Error('PDF maksimal 5 MB')); return url(b).then(function (s) { return { nama: b.name, tipe: b.type, isi: s }; }); }
  return createImageBitmap(b).then(function (g) { var k = Math.min(1, 1600 / Math.max(g.width, g.height)), c = document.createElement('canvas'); c.width = g.width * k; c.height = g.height * k; c.getContext('2d').drawImage(g, 0, 0, c.width, c.height); return { nama: b.name.replace(/\.\w+$/, '') + '.jpg', tipe: 'image/jpeg', isi: c.toDataURL('image/jpeg', .82).split(',')[1] }; });
}
function simpanForm(e) {
  e.preventDefault(); var form = $('form'), d = def(TAB.catat), salah = [].filter.call(form.querySelectorAll('[data-k]'), function (i) { return !i.closest('[hidden]') && !i.checkValidity(); })[0];
  if (salah) { pesan($('hasil'), 1, 'Ada isian wajib yang kosong atau belum benar.'); salah.focus(); return; }
  var data = ambil(form); if (d[2]) data[d[3] || 'item'] = [].map.call($('item').children, ambil);
  $('hasil').innerHTML = ''; $('simpan').disabled = true; $('simpan').textContent = 'Menyimpan…';
  bacaBerkas($('berkas').files[0]).then(function (b) { return kirim('form', { aksi: 'catat', jenis: TAB.catat, data: data, berkas: b || undefined }); }).then(function (h) {
    return muat().then(function () { if ($('hasil')) pesan($('hasil'), 0, 'Tersimpan sebagai ' + h.no + '.', h.peringatan); });
  }).catch(function (x) { pesan($('hasil'), 1, x.message + (x.putus ? '. Belum pasti tersimpan. Tekan Simpan lagi, transaksi tidak akan tercatat dua kali.' : '. Transaksi tidak disimpan.')); $('simpan').disabled = false; $('simpan').textContent = 'Simpan transaksi'; });
}

/* ---------- laporan ---------- */
function geserTahun(t) { var y = t.slice(0, 4) - 1; return y + (t.slice(5) === '02-29' ? '-02-28' : t.slice(4)); }
function lembar(judul, isi) { return '<div class="kartu"><div class="kop"><strong>' + esc(setup('Nama Entitas')) + '</strong></div><h3>' + judul + '</h3><p class="kosong">' + (judul.indexOf('Posisi') >= 0 ? 'Per ' : 'Periode ' + tglId($('dari').value) + ' sampai ') + tglId($('sampai').value) + ', dalam Rupiah. Kerangka: ' + esc(setup('Kerangka Pelaporan')) + '.</p>' + isi + '<div class="aksi"><button class="btn btn2" data-aksi="cetak">Cetak / simpan PDF</button></div></div>'; }
function duaKolom(b) { return '<div class="scroll"><table><thead><tr><th></th><th class="a">Periode ini</th><th class="a">Tahun lalu</th></tr></thead><tbody>' + b.map(function (x) { return '<tr class="' + (x[3] || '') + '"><td' + (x[3] ? '' : ' style="padding-left:22px"') + '>' + esc(x[0]) + '</td><td class="a">' + (x[1] === null ? '' : ak(x[1])) + '</td><td class="a">' + (x[2] === null ? '' : ak(x[2])) + '</td></tr>'; }).join('') + '</tbody></table></div>'; }
function rinci(a, b, jumlah) { var o = [[a.nama, null, null, 'grup']]; a.isi.forEach(function (x, i) { if (x.nilai || b.isi[i].nilai) o.push([x.nama, x.nilai, b.isi[i].nilai]); }); o.push([jumlah || 'Jumlah ' + a.nama.toLowerCase(), a.total, b.total, 'jumlah']); return o; }
var LAP = {
  neracasaldo: function () { var a = R.akun.filter(function (x) { return x.awal || x.debit || x.kredit; }), t = function (g) { return a.reduce(function (s, x) { return s + g(x); }, 0); }; return lembar('Neraca Saldo', tabel([['Kode', tx('kode')], ['Akun', tx('nama')], ['Saldo awal', ua('awal'), 1], ['Debit', ua('debit'), 1], ['Kredit', ua('kredit'), 1], ['Saldo akhir', ua('akhir'), 1]], a, 'Belum ada jurnal.') + baris('Total debit dan kredit', ak(t(function (x) { return x.debit; })) + ' / ' + ak(t(function (x) { return x.kredit; })))); },
  laba: function (P) {
    var l = R.laba, p = P.laba, k = l.kelompok, q = p.kelompok; return lembar('Laba Rugi dan Penghasilan Komprehensif Lain', duaKolom([].concat(rinci(k[0], q[0], 'Pendapatan neto'), rinci(k[1], q[1]), [['LABA KOTOR', l.kotor, p.kotor, 'total']], rinci(k[2], q[2]), [['LABA OPERASI', l.operasi, p.operasi, 'total']], rinci(k[3], q[3], 'Hasil investasi neto'), [['LABA SEBELUM PENDANAAN DAN PAJAK', l.sebelumPendanaan, p.sebelumPendanaan, 'total']], rinci(k[4], q[4], 'Beban pendanaan neto'), [['LABA SEBELUM PAJAK', l.sebelumPajak, p.sebelumPajak, 'total']], rinci(k[5], q[5]), [['LABA BERSIH', l.bersih, p.bersih, 'total'], ['Surplus revaluasi (OCI)', l.oci, p.oci], ['JUMLAH LABA KOMPREHENSIF', l.komprehensif, p.komprehensif, 'total']]))); },
  neraca: function (P) {
    var n = R.neraca, p = P.neraca, z = function (a, b) { return [].concat.apply([], a.map(function (x, i) { return x.total || b[i].total || x.isi.some(function (y) { return y.nilai; }) ? rinci(x, b[i]) : []; })); };
    return lembar('Laporan Posisi Keuangan', duaKolom([].concat(z(n.lancar, p.lancar), z(n.tidakLancar, p.tidakLancar), [['JUMLAH ASET', n.jumlahAset, p.jumlahAset, 'total']], z(n.liabilitas, p.liabilitas), [['JUMLAH LIABILITAS', n.jumlahLiabilitas, p.jumlahLiabilitas, 'total']], rinci(n.ekuitas, p.ekuitas), [['Laba berjalan yang belum ditutup', n.berjalan, p.berjalan], ['JUMLAH EKUITAS', n.jumlahEkuitas, p.jumlahEkuitas, 'total'], ['JUMLAH LIABILITAS DAN EKUITAS', n.jumlahLiabilitas + n.jumlahEkuitas, p.jumlahLiabilitas + p.jumlahEkuitas, 'total']])) + '<p>' + pil(Math.abs(n.selisih) < 1 ? 'Seimbang' : 'Selisih ' + rp(n.selisih), Math.abs(n.selisih) < 1) + '</p>'); },
  arus: function (P) {
    var a = R.arus, p = P.arus, z = function (j, k, t) { var nm = {}; a[k].concat(p[k]).forEach(function (x) { nm[x.nama] = 1; }); var c = function (x, n) { var y = x[k].filter(function (q) { return q.nama === n; })[0]; return y ? y.nilai : 0; }; return [['Aktivitas ' + j, null, null, 'grup']].concat(Object.keys(nm).map(function (n) { return [n, c(a, n), c(p, n)]; }), [['Kas neto dari aktivitas ' + j, a[t], p[t], 'jumlah']]); };
    return lembar('Laporan Arus Kas (metode tidak langsung)', duaKolom([].concat(z('operasi', 'operasi', 'tOperasi'), z('investasi', 'investasi', 'tInvestasi'), z('pendanaan', 'pendanaan', 'tPendanaan'), [['KENAIKAN (PENURUNAN) KAS', a.naik, p.naik, 'total'], ['Kas awal periode', a.awal, p.awal], ['KAS AKHIR PERIODE', a.akhir, p.akhir, 'total']])) + '<p>' + pil(Math.abs(a.selisih) < 1 ? 'Cocok dengan saldo kas' : 'Selisih ' + rp(a.selisih), Math.abs(a.selisih) < 1) + '</p>'); },
  ekuitas: function () { var e = R.ekuitas, s = [0, 0, 0, 0]; e.forEach(function (x) { x[1].forEach(function (v, i) { s[i] += v; }); }); var k = ['Modal pemilik', 'Prive', 'Saldo laba', 'Surplus revaluasi'].map(function (n, i) { return [n, function (r) { return ak(r[1][i]); }, 1]; }); return lembar('Laporan Perubahan Ekuitas', tabel([['', function (r) { return esc(r[0]); }]].concat(k, [['Jumlah', function (r) { return ak(r[1].reduce(function (a, b) { return a + b; }, 0)); }, 1]]), e.concat([['Saldo akhir periode', s]]), '')); }
};

/* ---------- halaman ---------- */
var HAL = {
  catat: halCatat,
  dashboard: function () {
    var j = {}, bl = {}, l = R.laba, nt = nota(), kasKode = R.kas.map(function (a) { return a.kode; }), S = $('sampai').value;
    D.jurnal.forEach(function (r) { if (r.Status === 'Posted' && r.Jenis !== 'JSA' && dalam(r) && kasKode.indexOf(+r['Kode Akun']) >= 0) { var x = j[r['No Jurnal']] = j[r['No Jurnal']] || { b: r.Tanggal.slice(0, 7), n: 0 }; x.n += (+r.Debit || 0) - (+r.Kredit || 0); } });
    Object.keys(j).forEach(function (k) { var x = bl[j[k].b] = bl[j[k].b] || [0, 0]; if (j[k].n > 0) x[0] += j[k].n; else x[1] -= j[k].n; });
    var kb = Object.keys(bl).sort().slice(-12), mk = Math.max.apply(null, kb.map(function (k) { return Math.max(bl[k][0], bl[k][1]); }).concat([1]));
    var W = ['#D9847F', '#A8764A', '#E9D2B0'], sal = [4000, 4010, 4020].map(function (k, i) { return { nama: R.per[k].nama, v: Math.max(0, -R.per[k].laba), w: W[i] }; }), tot = sal.reduce(function (s, x) { return s + x.v; }, 0), c = 0;
    var gr = tot ? 'conic-gradient(' + sal.map(function (x) { var a = c; c += x.v / tot * 100; return x.w + ' ' + a + '% ' + c + '%'; }).join(',') + ')' : '#EBDCCB';
    var pr = {}; D.penjualan.filter(dalam).forEach(function (r) { var x = pr[r['Kode Produk']] = pr[r['Kode Produk']] || [0, 0]; x[0] += +r.Qty; x[1] += r.Qty * r.Harga - (+r.Diskon || 0); });
    var pi = Laporan.dokumen(D.piutang, D.jurnal, 1, S), ut = Laporan.dokumen(D.utang, D.jurnal, -1, S), tj = function (a) { return a.reduce(function (s, x) { return s + x.sisa; }, 0); }, lewat = pi.filter(function (x) { return x.sisa > 0 && x.tempo && x.tempo < hariIni(); }), tagih = nt.filter(function (n) { return n.status === 'Tagih sekarang'; }), jt = ut.filter(function (x) { return x.sisa > 0 && x.tempo && x.tempo <= iso(new Date(Date.now() + 7 * 864e5)); });
    var st = Laporan.stok(D.stok), minus = Object.keys(st).filter(function (k) { return st[k].qty < 0; }).length, tp = D.penjualan.filter(function (r) { return dalam(r) && r.Qty > 0 && !+r.HPP; }).length;
    var kon = [['Neraca seimbang', Math.abs(R.neraca.selisih) < 1], ['Arus kas cocok dengan saldo kas', Math.abs(R.arus.selisih) < 1], ['Tidak ada stok minus', !minus], ['Semua penjualan punya HPP', !tp], ['Semua jurnal Posted', !D.jurnal.some(function (r) { return r.Status !== 'Posted'; })], ['Status pajak dikonfirmasi', setup('Skema Pajak') !== 'BELUM DIKONFIRMASI']];
    return '<div class="grid k4">' + kartu('Penjualan bersih', rp(l.kelompok[0].total), 'Setelah retur dan potongan.') + kartu('Laba bersih', rp(l.bersih), 'Laba kotor ' + rp(l.kotor) + '.', l.bersih < 0) + kartu('Kas dan bank', rp(R.arus.akhir), 'Per ' + tglId(S) + '.', R.arus.akhir < 0) + kartu('Piutang', rp(tj(pi)), 'Utang: ' + rp(tj(ut)) + '.') + '</div>' +
      '<div class="grid k2">' + bagian('Perlu Tindakan', (tagih.map(function (n) { return baris('Tagih ' + esc(n.mitra) + ', nota ' + esc(n.no) + ' sudah habis', rp(n.piutang)); }).join('') + lewat.map(function (x) { return baris('Piutang lewat tempo ' + esc(x.pihak) + ', ' + esc(x.dok), rp(x.sisa)); }).join('') + jt.map(function (x) { return baris('Bayar ' + esc(x.pihak) + ' sebelum ' + tglId(x.tempo), rp(x.sisa)); }).join('')) || '<p class="kosong">Tidak ada tagihan yang mendesak.</p>') + bagian('Kontrol Pembukuan', kon.map(function (k) { return baris(k[0], pil(k[1] ? 'OK' : 'Periksa', k[1])); }).join('')) + '</div>' +
      '<div class="grid k2">' + bagian('Ringkasan Arus Kas', kb.length ? '<div class="bars" role="img" aria-label="Uang masuk dan keluar per bulan">' + kb.map(function (k) { return '<div title="' + k + ': masuk ' + rp(bl[k][0]) + ', keluar ' + rp(bl[k][1]) + '"><i class="in" style="height:' + bl[k][0] / mk * 100 + '%"></i><i class="out" style="height:' + bl[k][1] / mk * 100 + '%"></i></div>'; }).join('') + '</div><div class="lbl">' + kb.map(function (k) { return '<span>' + new Date(k + '-15').toLocaleString('id-ID', { month: 'short' }) + '</span>'; }).join('') + '</div><div class="leg"><i class="in"></i>Uang masuk<i class="out"></i>Uang keluar</div>' : '<p class="kosong">Belum ada transaksi kas pada periode ini.</p>') +
      bagian('Sumber Pendapatan', '<div class="donut"><div class="cincin" style="background:' + gr + '"><b><span>' + rp(tot) + '<small>Total</small></span></b></div><div style="flex:1;min-width:180px">' + sal.map(function (x) { return baris('<i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:' + x.w + ';margin-right:8px"></i>' + esc(x.nama), rp(x.v)); }).join('') + '</div></div>') + '</div>' +
      '<div class="grid k2">' + bagian('Saldo Kas dan Bank', R.kas.map(function (a) { return baris(esc(a.nama), rp(a.akhir)); }).join('')) + bagian('Penjualan per Produk', Object.keys(pr).map(function (k) { return baris(esc(namaItem(k)) + ' <small>(' + num(pr[k][0]) + ')</small>', rp(pr[k][1])); }).join('') || '<p class="kosong">Belum ada penjualan pada periode ini.</p>') + '</div>';
  },
  jurnal: function () {
    var k = tabs('jurnal', [['jurnal', 'Jurnal umum'], ['buku', 'Buku besar']], TAB.jurnal), q = cari.toLowerCase();
    if (TAB.jurnal === 'buku') {
      var s = R.per[buku] ? R.per[buku].awal : 0, b = D.jurnal.filter(function (r) { return +r['Kode Akun'] === buku && r.Status === 'Posted' && dalam(r); }).sort(function (a, b) { return a.Tanggal < b.Tanggal ? -1 : a.Tanggal > b.Tanggal ? 1 : a._baris - b._baris; }).map(function (r) { s += (+r.Debit || 0) - (+r.Kredit || 0); return Object.assign({ Saldo: s }, r); });
      return k + '<div class="kartu"><div class="saring"><label>Akun <select id="pilihBuku">' + D.coa.map(function (a) { return '<option value="' + a.Kode + '"' + (+a.Kode === buku ? ' selected' : '') + '>' + a.Kode + ' ' + esc(a['Nama Akun']) + '</option>'; }).join('') + '</select></label></div>' + baris('Saldo awal', ak(R.per[buku] ? R.per[buku].awal : 0)) + tabel([['Tanggal', tg('Tanggal')], ['No', tx('No Jurnal')], ['Keterangan', tx('Keterangan')], ['Debit', ua('Debit'), 1], ['Kredit', ua('Kredit'), 1], ['Saldo', ua('Saldo'), 1]], b, 'Tidak ada mutasi pada periode ini.') + '</div>';
    }
    var o = {}, urut = []; D.jurnal.filter(dalam).forEach(function (r) { var x = o[r['No Jurnal']]; if (!x) { x = o[r['No Jurnal']] = []; urut.push(x); } x.push(r); });
    var bat = {}; D.jurnal.forEach(function (r) { var m = /^Batal ([^:]+):/.exec(r.Keterangan); if (m) bat[m[1]] = 1; });
    var ada = urut.filter(function (g) { return !q || g.some(function (r) { return [r['No Jurnal'], r.Keterangan, r.Pihak, r.Ref, r['Nama Akun']].join(' ').toLowerCase().indexOf(q) >= 0; }); }).sort(function (a, b) { return a[0].Tanggal < b[0].Tanggal ? 1 : a[0].Tanggal > b[0].Tanggal ? -1 : b[0]._baris - a[0]._baris; });
    return k + '<div class="kartu"><div class="saring"><input id="cari" type="search" placeholder="Cari nomor, pihak, keterangan" aria-label="Cari jurnal" value="' + esc(cari) + '"> <span class="kosong">' + ada.length + ' jurnal' + (ada.length > 200 ? ', ditampilkan 200 terbaru' : '') + '</span></div>' + (ada.length ? '<div class="scroll"><table><thead><tr><th>Tanggal</th><th>Akun</th><th>Keterangan</th><th class="a">Debit</th><th class="a">Kredit</th></tr></thead><tbody>' + ada.slice(0, 200).map(function (g) {
      var r = g[0], n = r['No Jurnal']; return '<tr class="grup"><td>' + tglId(r.Tanggal) + '</td><td colspan="2">' + esc(n) + ' · ' + esc(r.Keterangan) + (r.Pihak ? ' · ' + esc(r.Pihak) : '') + (/^https:\/\//.test(r.Bukti) ? ' · <a href="' + esc(r.Bukti) + '" target="_blank" rel="noopener">Bukti</a>' : '') + '</td><td class="a" colspan="2">' + (bat[n] ? pil('Dibatalkan') : /^JB-/.test(n) ? pil('Pembalik') : '<button class="btn btn3 kecil" data-aksi="batal" data-no="' + esc(n) + '" data-tgl="' + r.Tanggal + '">Batalkan</button>') + '</td></tr>' +
        g.map(function (x) { return '<tr><td></td><td>' + x['Kode Akun'] + ' ' + esc(R.per[x['Kode Akun']] ? R.per[x['Kode Akun']].nama : '') + '</td><td>' + (x.Keterangan === r.Keterangan ? '' : esc(x.Keterangan)) + '</td><td class="a">' + (x.Debit === '' ? '' : ak(x.Debit)) + '</td><td class="a">' + (x.Kredit === '' ? '' : ak(x.Kredit)) + '</td></tr>'; }).join('');
    }).join('') + '</tbody></table></div>' : '<p class="kosong">Tidak ada jurnal yang cocok.</p>') + '</div>';
  },
  penjualan: function () {
    var a = D.penjualan.filter(dalam), g = {}; a.forEach(function (r) { [['Saluran', R.per[r['Kode Saluran']] ? R.per[r['Kode Saluran']].nama : r['Kode Saluran']], ['Produk', namaItem(r['Kode Produk'])], ['Pelanggan', r.Pelanggan || 'Tunai']].forEach(function (k) { var x = (g[k[0]] = g[k[0]] || {})[k[1]] = g[k[0]][k[1]] || { nama: k[1], qty: 0, jual: 0, hpp: 0 }; x.qty += +r.Qty; x.jual += r.Qty * r.Harga - (+r.Diskon || 0); x.hpp += +r.HPP || 0; }); });
    return '<div class="grid">' + ['Saluran', 'Produk', 'Pelanggan'].map(function (k) { return bagian('Laba per ' + k, tabel([[k, tx('nama')], ['Qty', function (r) { return num(r.qty); }, 1], ['Penjualan', ua('jual'), 1], ['HPP', ua('hpp'), 1], ['Laba kotor', function (r) { return ak(r.jual - r.hpp); }, 1], ['Margin', function (r) { return persen((r.jual - r.hpp) / r.jual); }, 1]], Object.keys(g[k] || {}).map(function (n) { return g[k][n]; }).sort(function (x, y) { return y.jual - x.jual; }), 'Belum ada penjualan pada periode ini.')); }).join('') +
      bagian('Register Penjualan', tabel([['Tanggal', tg('Tanggal')], ['Dokumen', tx('No Dokumen')], ['Pelanggan', tx('Pelanggan')], ['Produk', function (r) { return esc(namaItem(r['Kode Produk'])); }], ['Qty', function (r) { return num(r.Qty); }, 1], ['Harga', ua('Harga'), 1], ['Diskon', ua('Diskon'), 1], ['HPP', ua('HPP'), 1]], a.slice(-300).reverse(), 'Belum ada penjualan pada periode ini.')) + '</div>';
  },
  mitra: function () {
    var n = nota(), m = D.pihak.filter(function (p) { return p.Jenis === 'Mitra'; }).map(function (p) { var x = n.filter(function (y) { return y.mitra === p.Nama; }); return { nama: p.Nama, sisa: x.reduce(function (s, y) { return s + y.sisa; }, 0), jual: x.reduce(function (s, y) { return s + y.jual; }, 0), piutang: x.reduce(function (s, y) { return s + y.piutang; }, 0) }; });
    return '<div class="grid">' + bagian('Ringkasan Mitra', tabel([['Mitra', tx('nama')], ['Sisa titipan', function (r) { return num(r.sisa); }, 1], ['Terjual', ua('jual'), 1], ['Belum dibayar', ua('piutang'), 1]], m, 'Belum ada mitra.')) + bagian('Nota Titip Jual', tabel([['Tanggal', tg('tanggal')], ['Nota', tx('no')], ['Mitra', tx('mitra')], ['Sisa per produk', function (r) { return r.produk.map(function (p) { return esc(namaItem(p.kode)) + ': ' + num(p.sisa) + ' × ' + rp(p.harga); }).join('<br>'); }], ['Terjual', ua('jual'), 1], ['Belum dibayar', ua('piutang'), 1], ['Status', function (r) { return pil(r.status, r.status === 'Lunas'); }]], n, 'Belum ada nota. Mulai dari Catat Transaksi, Titip ke mitra.') + '<p class="kosong">Pendapatan diakui saat mitra melapor barang terjual. Restock dilakukan setelah nota sebelumnya lunas, sesuai proposal kerja sama.</p>') + '</div>';
  },
  piutang: function () {
    var u = TAB.piutang === 'utang', a = Laporan.dokumen(D[TAB.piutang], D.jurnal, u ? -1 : 1, $('sampai').value).filter(function (x) { return x.sisa; }), kel = [['0-30', 0, 30], ['31-60', 31, 60], ['61-90', 61, 90], ['>90', 91, 1e9]];
    return tabs('piutang', [['piutang', 'Piutang'], ['utang', 'Utang']], TAB.piutang) + '<div class="grid k4">' + kel.map(function (k) { return kartu('Umur ' + esc(k[0]) + ' hari', rp(a.filter(function (x) { return x.umur >= k[1] && x.umur <= k[2]; }).reduce(function (s, x) { return s + x.sisa; }, 0)), 'Dihitung dari tanggal dokumen.'); }).join('') + '</div><div class="grid k2">' + bagian(u ? 'Utang Terbuka' : 'Piutang Terbuka', tabel([['Dokumen', tx('dok')], ['Pihak', tx('pihak')], ['Tanggal', tg('tanggal')], ['Jatuh tempo', function (r) { return r.tempo ? tglId(r.tempo) + (r.tempo < hariIni() ? ' ' + pil('Lewat') : '') : '-'; }], ['Nilai', ua('nilai'), 1], [u ? 'Dibayar' : 'Diterima', ua('bayar'), 1], ['Sisa', ua('sisa'), 1]], a, 'Tidak ada saldo terbuka.')) + '</div>';
  },
  persediaan: function () {
    var s = Laporan.stok(D.stok), g = function (k) { return s[k + '|GUDANG'] || { qty: 0, nilai: 0 }; }, k = tabs('persediaan', [['produk', 'Produk & HPP'], ['bahan', 'Bahan & kemasan'], ['mutasi', 'Kartu mutasi']], TAB.persediaan);
    if (TAB.persediaan === 'bahan') return k + bagian('Bahan dan Kemasan', tabel([['Kode', tx('Kode')], ['Nama', tx('Nama')], ['Stok', function (r) { var q = g(r.Kode).qty; return num(q) + ' ' + esc(r.Satuan) + (q < 0 ? ' ' + pil('Minus') : r['Stok Minimum'] && q < r['Stok Minimum'] ? ' ' + pil('Beli') : ''); }, 1], ['Nilai', function (r) { return ak(g(r.Kode).nilai); }, 1], ['Harga standar', function (r) { return num(r['Harga per Satuan']); }, 1]], D.bahan, 'Belum ada bahan.'));
    if (TAB.persediaan === 'mutasi') return k + bagian('Kartu Mutasi Stok', tabel([['Tanggal', tg('Tanggal')], ['Jurnal', tx('No Jurnal')], ['Barang', function (r) { return esc(namaItem(r['Kode Item'])); }], ['Mutasi', tx('Jenis Mutasi')], ['Lokasi', tx('Lokasi')], ['Qty', function (r) { return num(r.Qty); }, 1], ['Nilai', ua('Nilai'), 1]], D.stok.filter(dalam).slice(-300).reverse(), 'Belum ada mutasi pada periode ini.'));
    var u = function (n) { return function (r) { return +r['HPP Standar'] ? ak(r[n]) : pil('Isi resep'); }; }, mg = function (n) { return function (r) { return +r['HPP Standar'] && +r[n] ? persen(1 - r['HPP Standar'] / r[n]) : '-'; }; };
    return k + bagian('Produk dan Harga Pokok', tabel([['Produk', tx('Nama Produk')], ['Stok gudang', function (r) { return num(g(r.Kode).qty) + ' ' + esc(r.Satuan) + (g(r.Kode).qty < 0 ? ' ' + pil('Minus') : ''); }, 1], ['Di mitra', function (r) { return num(Object.keys(s).reduce(function (t, x) { return s[x].item === r.Kode && s[x].lokasi !== 'GUDANG' ? t + s[x].qty : t; }, 0)); }, 1], ['HPP standar', u('HPP Standar'), 1], ['Harga retail', ua('Harga Retail'), 1], ['Margin', mg('Harga Retail'), 1], ['Harga titip', ua('Harga Titip'), 1], ['Margin', mg('Harga Titip'), 1]], D.produk, 'Belum ada produk.') + '<p class="kosong">HPP standar berasal dari resep. Biaya yang masuk laporan memakai rata-rata tertimbang dari stok nyata.</p>');
  },
  aset: function () {
    var t = TAB.aset, k = tabs('aset', [['aset', 'Aset tetap'], ['sewa', 'Sewa'], ['pinjaman', 'Pinjaman'], ['karyawan', 'Imbalan kerja'], ['provisi', 'Provisi']], t), S = $('sampai').value;
    var saldo = function (akun, ref) { return D.jurnal.reduce(function (s, r) { return r.Status === 'Posted' && +r['Kode Akun'] === +akun && r.Ref === ref && r.Tanggal <= S ? s + (+r.Debit || 0) - (+r.Kredit || 0) : s; }, 0); };
    if (t === 'aset') return k + bagian('Aset Tetap dan Takberwujud', tabel([['Kode', tx('Kode')], ['Nama', tx('Nama Aset')], ['Perolehan', tg('Tanggal Perolehan')], ['Harga', ua('Harga Perolehan'), 1], ['Umur (bulan)', tx('Umur (bulan)'), 1], ['Metode', tx('Metode')], ['Akumulasi', function (r) { return ak(-saldo(+r['Kode Akun'] === 1700 ? 1710 : 1590, 'SUSUT-' + r.Kode)); }, 1], ['Nilai buku', function (r) { return r['Tanggal Lepas'] ? pil('Dilepas') : ak(r['Harga Perolehan'] + saldo(+r['Kode Akun'] === 1700 ? 1710 : 1590, 'SUSUT-' + r.Kode)); }, 1]], D.aset, 'Belum ada aset. Catat lewat Catat Transaksi, Beli aset.'));
    if (t === 'pinjaman') return k + bagian('Pinjaman', tabel([['Kode', tx('Kode')], ['Pemberi', tx('Pemberi Pinjaman')], ['Mulai', tg('Tanggal')], ['Tenor (bulan)', tx('Tenor (bulan)'), 1], ['Bunga', function (r) { return persen(r['Bunga per Tahun']); }, 1], ['Pokok', ua('Pokok'), 1], ['Sisa', function (r) { return ak(-saldo(r['Kode Akun'], r.Kode)); }, 1]], D.pinjaman, 'Belum ada pinjaman.'));
    return k + master(t);
  },
  laporan: function () { var P = Laporan.hitung(D.coa, D.jurnal, geserTahun($('dari').value), geserTahun($('sampai').value)); return tabs('laporan', [['laba', 'Laba rugi'], ['neraca', 'Posisi keuangan'], ['arus', 'Arus kas'], ['ekuitas', 'Perubahan ekuitas'], ['neracasaldo', 'Neraca saldo'], ['standar', 'Peta standar']], TAB.laporan) + (TAB.laporan === 'standar' ? bagian('Peta Standar Internasional', tabel(Object.keys(D.standar[0] || {}).filter(function (x) { return x !== '_baris'; }).map(function (x) { return [esc(x), tx(x)]; }), D.standar, '')) : LAP[TAB.laporan](P)); },
  tutup: function () {
    return bagian('Penyesuaian Akhir Bulan', '<div class="saring"><label>Bulan <input type="month" id="bulan" value="' + periodeTutup + '"></label></div><div id="saran"><p class="kosong">Menghitung…</p></div>') + bagian('Kunci Periode', '<p>Terkunci sampai: <strong>' + (setup('Terkunci Sampai') ? tglId(setup('Terkunci Sampai')) : 'belum ada') + '</strong></p><p class="kosong">Setelah dikunci, transaksi sampai akhir bulan itu tidak bisa ditambah atau dibatalkan.</p><div id="hasilKunci" role="alert"></div><div class="aksi"><button class="btn" data-aksi="kunci">Kunci sampai ' + tglId(akhirBulan(periodeTutup)) + '</button></div>') +
      bagian('Tutup Tahun ' + periodeTutup.slice(0, 4), '<p class="kosong">Memindahkan laba tahun berjalan ke Saldo Laba dan prive ke Modal Pemilik. Lakukan setelah semua penyesuaian Desember diposting dan sebelum periode dikunci.</p><div id="hasilTahun" role="alert"></div><div class="aksi"><button class="btn btn2" data-aksi="tutupTahun">Posting jurnal penutup</button></div>');
  },
  pajak: function () {
    var th = $('sampai').value.slice(0, 4), k = 0, bb = +setup('Batas Omzet Bebas PPh') || 0, bu = +setup('Batas Omzet UMKM') || 0, sk = setup('Skema Pajak'), tr = +setup('Tarif PPh Final') || 0, b = [];
    for (var i = 1; i < 13; i++) { var p = th + '-' + String(i).padStart(2, '0'), o = D.jurnal.reduce(function (s, r) { return r.Status === 'Posted' && r.Jenis !== 'JPT' && [4000, 4010, 4020].indexOf(+r['Kode Akun']) >= 0 && String(r.Tanggal).slice(0, 7) === p ? s + (+r.Kredit || 0) - (+r.Debit || 0) : s; }, 0), kena = Math.max(0, k + o - bb) - Math.max(0, k - bb); k += o; b.push({ bulan: new Date(p + '-15').toLocaleString('id-ID', { month: 'long' }), omzet: o, kum: k, kena: kena, pph: Math.round(kena * tr) }); }
    return '<div class="grid k4">' + kartu('Skema pajak', '<small>' + esc(sk) + '</small>', 'Diubah di tab 01_SETUP setelah dipastikan ke konsultan pajak.', sk === 'BELUM DIKONFIRMASI') + kartu('Omzet ' + th, rp(k), persen(k / bb) + ' dari batas bebas ' + rp(bb) + '.', k > bb) + kartu('Batas UMKM', persen(k / bu), 'Dari ' + rp(bu) + ' per tahun.', k > bu * .8) + '</div><div class="grid k2">' + bagian('PPh Final per Bulan ' + th, tabel([['Bulan', tx('bulan')], ['Omzet', ua('omzet'), 1], ['Kumulatif', ua('kum'), 1], ['Kena pajak', ua('kena'), 1], ['PPh ' + persen(tr), function (r) { return sk === 'FINAL UMKM' ? ak(r.pph) : pil('Menunggu status'); }, 1]], b, '') + '<p class="kosong">Batas bebas omzet berlaku untuk wajib pajak orang pribadi. Angka ini alat bantu, bukan pengganti pelaporan pajak.</p>') + bagian('Kalender Pajak', tabel(['Kewajiban', 'Berlaku Bila', 'Batas Waktu', 'Status'].map(function (x) { return [x, tx(x)]; }), D.kalender, 'Kalender kosong.')) + '</div>';
  },
  pengaturan: function () {
    var c = CFG || {}, k = D ? tabs('atur', [['sambungan', 'Sambungan'], ['bahan', 'Bahan'], ['resep', 'Resep'], ['produk', 'Produk'], ['pihak', 'Mitra, pelanggan, supplier'], ['akun', 'Bagan akun'], ['usaha', 'Data usaha'], ['awal', 'Saldo awal']], TAB.atur) : '', t = D ? TAB.atur : 'sambungan';
    if (MASTER[t]) return k + master(t);
    if (t === 'akun') return k + bagian('Bagan Akun', tabel(['Kode', 'Nama Akun', 'Tipe', 'Kelompok Laporan', 'Arus Kas', 'Rujukan'].map(function (x) { return [x, tx(x)]; }), D.coa, '') + '<p class="kosong">Tambah akun lewat tab 02_COA di sheet, kolom kelompok dan arus kas wajib diisi.</p>');
    if (t === 'usaha') return k + bagian('Data Usaha', D.setup.filter(function (r) { return r.Kunci; }).map(function (r) { return baris(esc(r.Kunci), esc(typeof r.Nilai === 'number' ? num(r.Nilai) : r.Nilai || '-')); }).join('') + '<p class="kosong">Diubah di tab 01_SETUP.</p>');
    if (t === 'awal') return k + bagian('Saldo Awal', '<ol><li>Isi tab 22_SALDO_AWAL di sheet untuk kas, piutang, utang, aset, dan modal.</li><li>Isi stok awal lewat formulir di bawah, bukan di tab saldo awal, supaya kartu stok ikut terisi.</li><li>Tekan Posting saldo awal. Selisih debit dan kredit masuk ke Modal Pemilik.</li></ol><div class="form"><label>Tanggal mulai pembukuan<input type="date" id="tglAwal" value="' + hariIni() + '"></label></div><div id="hasilAwal" role="alert"></div><div class="aksi"><button class="btn" data-aksi="saldoAwal">Posting saldo awal</button></div>') +
      '<form class="kartu" id="formStok"><h3>Stok Awal Gudang</h3>' + tabel([['Barang', function (r) { return esc(r[1]); }], ['Qty', function (r) { return '<input type="number" min="0" step="any" data-kode="' + esc(r[0]) + '" aria-label="Qty ' + esc(r[1]) + '" style="width:110px">'; }, 1]], oItem(), '') + '<div id="hasilStok" role="alert"></div><div class="aksi"><button class="btn">Posting stok awal</button></div></form>';
    return k + '<form class="kartu" id="formSambungan"><h3>Sambungan ke Sheet</h3><div class="form"><label class="penuh">Tautan aplikasi web Apps Script (berakhiran /exec)<input id="s-url" type="url" required value="' + esc(c.url) + '"></label><label>Kunci akses<input id="s-key" type="password" autocomplete="off" required value="' + esc(c.key) + '"></label><label>Nama pencatat<input id="s-oleh" required value="' + esc(c.oleh) + '"></label></div><p class="kosong">Disimpan hanya di perangkat ini. Kunci ada di log fungsi siapkan() pada Apps Script.</p><div id="hasilSambung" role="alert"></div><div class="aksi"><button class="btn">Simpan dan sambungkan</button></div></form>';
  }
};

/* ---------- data induk ---------- */
var pl = function () { var a = arguments; return function () { return [].map.call(a, function (x) { return [x, x || 'Pilih']; }); }; };
var MASTER = {
  bahan: ['Bahan dan Kemasan', [f('Kode', 'Kode'), f('Nama', 'Nama'), f('Jenis', 'Jenis', 'pilih', { o: pl('BAHAN', 'KEMASAN') }), f('Satuan', 'Satuan'), f('Isi Beli', 'Isi per pembelian', 'angka'), f('Harga Beli', 'Harga beli', 'uang'), f('Stok Minimum', 'Stok minimum', 'angka', { b: 1 }), f('Supplier', 'Supplier', 'teks', { b: 1 })]],
  resep: ['Resep per Batch', [f('Kode Produk', 'Produk', 'pilih', { o: oProduk }), f('Kode Item', 'Bahan / kemasan', 'pilih', { o: oBahan }), f('Qty per Batch', 'Qty per batch', 'angka')]],
  produk: ['Produk dan Harga', [f('Kode', 'Kode'), f('Nama Produk', 'Nama'), f('Satuan', 'Satuan'), f('Hasil per Batch', 'Hasil per batch', 'angka', { b: 1 }), f('Isi per Satuan', 'Isi per satuan', 'angka', { b: 1 }), f('Harga Retail', 'Harga retail', 'uang', { b: 1 }), f('Harga Titip', 'Harga titip', 'uang', { b: 1 })]],
  pihak: ['Mitra, Pelanggan, dan Supplier', [f('Jenis', 'Jenis', 'pilih', { o: pl('Mitra', 'Pelanggan', 'Supplier') }), f('Nama', 'Nama'), f('Kontak', 'Kontak', 'teks', { b: 1 }), f('Alamat', 'Alamat', 'teks', { b: 1 })]],
  sewa: ['Kontrak Sewa', [f('Kode', 'Kode'), f('Objek Sewa', 'Objek sewa'), f('Mulai', 'Mulai', 'tanggal'), f('Lama (bulan)', 'Lama (bulan)', 'angka'), f('Bayar per Bulan', 'Bayar per bulan', 'uang'), f('Bunga per Tahun', 'Bunga per tahun (0,1 = 10%)', 'angka', { b: 1 }), f('Model', 'Model', 'pilih', { o: pl('S.20', 'IFRS 16') }), f('Pemberi Sewa', 'Pemberi sewa', 'teks', { b: 1 })]],
  karyawan: ['Karyawan dan Imbalan Pascakerja', [f('Kode', 'Kode'), f('Nama', 'Nama'), f('Bagian', 'Bagian', 'teks', { b: 1 }), f('Mulai Kerja', 'Mulai kerja', 'tanggal', { b: 1 }), f('Gaji Pokok', 'Gaji pokok', 'uang', { b: 1 }), f('Kewajiban Pascakerja', 'Kewajiban pascakerja', 'uang', { b: 1 })]],
  provisi: ['Provisi dan Kontinjensi', [f('Kode', 'Kode'), f('Uraian', 'Uraian'), f('Tanggal', 'Tanggal', 'tanggal'), f('Kemungkinan', 'Kemungkinan', 'pilih', { o: pl('Besar', 'Mungkin', 'Kecil') }), f('Estimasi', 'Estimasi', 'uang')]]
};
function master(t, r) {
  var m = MASTER[t], d = D[t];
  return '<form class="kartu" data-master="' + t + '"><h3>' + m[0] + '</h3><div class="form">' + m[1].map(function (x, i) { return '<label>' + x.l + (x.b ? ' (opsional)' : '') + masukan(x, r ? r[x.k] : undefined, 'm' + i) + '</label>'; }).join('') + '</div><div class="hasilMaster" role="alert"></div><div class="aksi"><button class="btn">Simpan</button><span class="kosong">Kode yang sudah ada akan diperbarui.</span></div></form>' +
    '<div class="kartu">' + tabel(m[1].map(function (x) { return [x.l, function (y) { return x.t === 'tanggal' ? tglId(y[x.k]) : x.o === oProduk || x.o === oBahan ? esc(namaItem(y[x.k])) : typeof y[x.k] === 'number' ? num(y[x.k]) : esc(y[x.k]); }, x.t === 'uang' || x.t === 'angka']; }).concat([['', function (y) { return '<button class="btn btn3 kecil" data-aksi="ubah" data-tabel="' + t + '" data-baris="' + d.indexOf(y) + '">Ubah</button>'; }]]), d, 'Belum ada data.') + '</div>';
}

/* ---------- tutup buku ---------- */
var SARAN = [];
function muatSaran() {
  return panggil({ aksi: 'saran', periode: periodeTutup }).then(function (h) {
    SARAN = h.saran; if (!$('saran')) return; var sisa = SARAN.filter(function (s) { return !s.sudah; });
    $('saran').innerHTML = tabel([['Penyesuaian', function (s) { return esc(s.nama) + '<br><small>' + esc(s.info) + '</small>'; }], ['Jurnal', function (s) { return s.baris.map(function (b) { return (b[1] ? 'D ' : 'K ') + b[0] + ' ' + esc(R.per[b[0]].nama); }).join('<br>'); }], ['Jumlah', function (s) { return ak(s.jumlah); }, 1], ['', function (s) { return s.sudah ? pil('Selesai', 1) : '<button class="btn btn3 kecil" data-aksi="sesuai" data-kode="' + esc(s.kode) + '">Posting</button>'; }, 1]], SARAN, 'Tidak ada penyesuaian.') + '<div id="hasilSaran" role="alert"></div>' + (sisa.length > 1 ? '<div class="aksi"><button class="btn" data-aksi="sesuaiSemua">Posting semua (' + sisa.length + ')</button></div>' : '');
  }).catch(function (e) { if ($('saran')) pesan($('saran'), 1, e.message); });
}
function postingSaran(kode) { return kirim('saran' + kode, { aksi: 'catat', jenis: 'penyesuaian', data: { tanggal: akhirBulan(periodeTutup), periode: periodeTutup, kode: kode } }); }
function jalan(tombol, wadah, janji, teks) { tombol.disabled = true; return janji.then(function (h) { return muat().then(function () { if ($(wadah)) pesan($(wadah), 0, teks + (h.no ? ' (' + h.no + ')' : '') + '.', h.peringatan); }); }, function (e) { tombol.disabled = false; pesan($(wadah), 1, e.message + '.'); }); }
var AKSI = {
  cetak: function () { window.print(); },
  tambahBaris: function () { $('item').insertAdjacentHTML('beforeend', barisItem(def(TAB.catat)[2])); isiHarga($('item').lastElementChild); },
  hapusBaris: function (b) { if ($('item').children.length > 1) b.closest('tr').remove(); hitungJumlah(); },
  ubah: function (b) { var r = D[b.dataset.tabel][+b.dataset.baris], w = document.createElement('div'); w.innerHTML = master(b.dataset.tabel, r); document.querySelector('[data-master]').replaceWith(w.firstElementChild); window.scrollTo(0, 0); },
  sesuai: function (b) { jalan(b, 'hasilSaran', postingSaran(b.dataset.kode), 'Penyesuaian diposting'); },
  sesuaiSemua: function (b) { jalan(b, 'hasilSaran', SARAN.filter(function (s) { return !s.sudah; }).reduce(function (p, s) { return p.then(function () { return postingSaran(s.kode); }); }, Promise.resolve()).then(function () { return {}; }), 'Semua penyesuaian diposting'); },
  kunci: function (b) { tanya('Kunci periode sampai ' + tglId(akhirBulan(periodeTutup)) + '?', '', 'Kunci', function () { jalan(b, 'hasilKunci', kirim('kunci', { aksi: 'kunci', sampai: akhirBulan(periodeTutup) }), 'Periode dikunci'); }); },
  tutupTahun: function (b) { tanya('Posting jurnal penutup ' + periodeTutup.slice(0, 4) + '?', '', 'Posting', function () { jalan(b, 'hasilTahun', kirim('tahun', { aksi: 'catat', jenis: 'tutup_tahun', data: { tanggal: periodeTutup.slice(0, 4) + '-12-31' } }), 'Jurnal penutup diposting'); }); },
  saldoAwal: function (b) { jalan(b, 'hasilAwal', kirim('awal', { aksi: 'catat', jenis: 'saldo_awal', data: { tanggal: $('tglAwal').value } }), 'Saldo awal diposting'); },
  batal: function (b) {
    var no = b.dataset.no, k = setup('Terkunci Sampai'), kunci = k && b.dataset.tgl <= k;
    tanya('Batalkan ' + no + '?', '<p class="kosong">Jurnal pembalik dibuat otomatis, termasuk stok dan register penjualan. Jurnal asli tetap tersimpan.' + (kunci ? ' Periode asalnya sudah dikunci, jadi pembalik memakai tanggal di bawah.' : '') + '</p><div class="form"><label>Alasan<input id="alasan" required></label><label>Tanggal pembalik<input type="date" id="tglBatal" required value="' + (kunci ? hariIni() : b.dataset.tgl) + '"></label></div>', 'Batalkan jurnal', function () {
      var m = { aksi: 'batal', no: no, alasan: $('alasan').value, tanggal: $('tglBatal').value }; $('info').textContent = 'Membatalkan ' + no + '…';
      kirim('batal' + no, m).then(function (h) { return muat().then(function () { $('info').textContent = no + ' dibatalkan dengan ' + h.no + '. ' + h.peringatan.join(' '); }); }, function (e) { $('info').textContent = 'Gagal membatalkan ' + no + ': ' + e.message + '.'; window.scrollTo(0, 0); });
    });
  }
};
function tanya(judul, isi, ya, fn) { var d = $('dialog'); d.innerHTML = '<form method="dialog"><h3>' + esc(judul) + '</h3>' + isi + '<div class="aksi"><button class="btn" value="ya">' + ya + '</button><button class="btn btn3" value="tidak" formnovalidate>Kembali</button></div></form>'; d.onclose = function () { if (d.returnValue === 'ya') fn(); d.returnValue = ''; }; d.showModal(); }

/* ---------- peristiwa ---------- */
$('nav').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) buka(b.dataset.v); });
$('menu').addEventListener('click', function (e) { e.stopPropagation(); $('samping').classList.toggle('buka'); });
document.addEventListener('click', function (e) { if (!e.target.closest('#samping')) $('samping').classList.remove('buka'); });
$('isi').addEventListener('click', function (e) {
  var t = e.target.closest('[data-tab]'), a = e.target.closest('[data-aksi]');
  if (t) { if (t.dataset.tab === 'kelompok') TAB.catat = Object.keys(FORM[t.dataset.nilai])[0]; else TAB[t.dataset.tab] = t.dataset.nilai; gambar(); } else if (a) AKSI[a.dataset.aksi](a);
});
$('isi').addEventListener('input', function (e) {
  var i = e.target; if (i.hasAttribute('data-uang')) { var n = i.value.replace(/\D/g, ''); i.value = n ? (+n).toLocaleString('id-ID') : ''; }
  if (i.closest('#item')) hitungJumlah();
});
$('isi').addEventListener('change', function (e) {
  var i = e.target;
  if (i.id === 'pilihBuku') { buku = +i.value; gambar(); } else if (i.id === 'cari') { cari = i.value; gambar(); } else if (i.id === 'bulan') { if (i.value) { periodeTutup = i.value; gambar(); } }
  else if (i.closest('#item') && i.dataset.k === 'produk') { isiHarga(i.closest('tr')); hitungJumlah(); }
  else if (i.closest('#form')) { if (i.dataset.k === 'nota') siapkanForm(); if (i.dataset.k === 'dokAsal' || i.dataset.k === 'refUangMuka') isiSisa(i); tampilkan(); }
});
$('isi').addEventListener('submit', function (e) {
  e.preventDefault(); var x = e.target, t = x.dataset.master;
  if (x.id === 'form') simpanForm(e);
  else if (x.id === 'formSambungan') { CFG = { url: $('s-url').value.trim(), key: $('s-key').value.trim(), oleh: $('s-oleh').value.trim() }; if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(CFG.url)) return pesan($('hasilSambung'), 1, 'Tautan harus berawalan https://script.google.com dan berakhiran /exec.'); try { localStorage.setItem('sambungan', JSON.stringify(CFG)); } catch (y) {} aktif = 'dashboard'; muat(); }
  else if (x.id === 'formStok') { var it = [].filter.call(x.querySelectorAll('[data-kode]'), function (i) { return +i.value; }).map(function (i) { return { kode: i.dataset.kode, qty: +i.value }; }); jalan(x.querySelector('.btn'), 'hasilStok', kirim('stok', { aksi: 'catat', jenis: 'opname', data: { tanggal: $('tglAwal').value, awal: true, item: it } }), 'Stok awal diposting'); }
  else if (t) { var w = x.querySelector('.hasilMaster'), b = x.querySelector('.btn'); b.disabled = true; kirim('master', { aksi: 'master', tab: t, nilai: ambil(x) }).then(function () { return muat().then(function () { pesan(document.querySelector('.hasilMaster'), 0, 'Tersimpan.'); }); }, function (y) { b.disabled = false; pesan(w, 1, y.message + '.'); }); }
});
$('ubah').addEventListener('click', function () { TAB.atur = 'sambungan'; buka('pengaturan'); });
$('muat').addEventListener('click', function () { muat(); });
var t0 = new Date(); $('dari').value = iso(new Date(t0.getFullYear(), 0, 1)); $('sampai').value = iso(t0);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
muat();
