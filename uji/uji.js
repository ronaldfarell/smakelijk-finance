/* Jalankan: node uji/uji.js   (data rekaan di skema.json)
   node uji/uji.js workbook.json keluaran.json   memakai isi workbook asli dan menulis daftar sel yang berubah. */
var fs = require('fs'), path = require('path'), assert = require('assert'), L = require('../laporan.js').Laporan;
var masuk = process.argv[2], s = require('./tiruan.js')(JSON.parse(fs.readFileSync(masuk || path.join(__dirname, 'skema.json'), 'utf8')));
var n = 0;
function kirim(o) { return s.kirim(Object.assign({ kunci: 'kunci-uji', oleh: 'Uji', id: 'id-' + (++n) }, o)); }
function catat(jenis, tanggal, data) { var h = kirim({ aksi: 'catat', jenis: jenis, data: Object.assign({ tanggal: tanggal }, data) }); assert(!h.error, jenis + ': ' + h.error); return h; }
function tolak(re, jenis, tanggal, data) { var h = kirim({ aksi: 'catat', jenis: jenis, data: Object.assign({ tanggal: tanggal }, data) }); assert(re.test(h.error || ''), jenis + ' seharusnya ditolak ' + re + ': ' + JSON.stringify(h)); }
function baca() { return kirim({ aksi: 'baca' }).data; }
function lap(d, a, b) { return L.hitung(d.coa, d.jurnal, a, b); }
function sah(d, a, b) { var r = lap(d, a, b); [r.neraca.selisih, r.arus.selisih].forEach(function (x) { assert(Math.abs(x) < 1, 'selisih ' + x + ' pada ' + a + ' ' + b); }); var e = r.ekuitas.reduce(function (t, x) { return t + x[1].reduce(function (p, q) { return p + q; }, 0); }, 0); assert(Math.abs(e - r.neraca.jumlahEkuitas) < 1, 'ekuitas'); return r; }

assert(/Kunci/.test(s.kirim({ kunci: 'salah', aksi: 'baca' }).error));
var d = baca(), resep = d.resep.filter(function (r) { return r['Kode Produk'] === 'PB'; }), item = {}; d.bahan.forEach(function (b) { item[b.Kode] = b; });
var hasil = d.produk[0]['Hasil per Batch'], b1 = resep[0]['Kode Item'], mitra = d.pihak.filter(function (p) { return p.Jenis === 'Mitra'; })[0].Nama;

catat('modal', '2026-10-01', { jumlah: 60000000, bayar: 1010 });
catat('transfer', '2026-10-01', { dari: 1010, ke: 1000, jumlah: 5000000, admin: 6500 });
catat('opname', '2026-10-01', { awal: true, item: resep.map(function (r) { return { kode: r['Kode Item'], qty: r['Qty per Batch'] * 10, harga: item[r['Kode Item']]['Harga per Satuan'] }; }) });
tolak(/sudah punya stok/, 'opname', '2026-10-01', { awal: true, item: [{ kode: b1, qty: 1, harga: 5 }] });
catat('beli', '2026-10-02', { dok: '0012', pihak: 'Supplier Uji', bayar: 'KREDIT', tempo: '2026-11-01', item: [{ bahan: b1, qty: 1000, total: 14000 }] });
tolak(/melebihi sisa utang/, 'bayar_utang', '2026-10-09', { dokAsal: '0012', jumlah: 14001, bayar: 1010 });
catat('bayar_utang', '2026-10-09', { dokAsal: '0012', jumlah: 10000, bayar: 1010 });
catat('produksi', '2026-10-03', { produk: 'PB', batch: 5 });
var rugi = catat('produksi', '2026-10-04', { produk: 'PB', batch: 1, hasil: hasil - 1 });
assert.strictEqual(rugi.peringatan.length, 0);
// hitung tangan: (5.000 gr x 114.000/11.000 + 50 pcs x 1.000) x 1,5 + batch kedua dengan harga rata-rata yang sama
if (!masuk) assert.strictEqual(lap(baca(), '2026-10-01', '2026-10-31').per[1230].akhir, 152727 + 30546);

// jual tunai, kredit, uang muka, retur
catat('penjualan', '2026-10-05', { bayar: 1030, item: [{ produk: 'PB', qty: 3, harga: 80000, diskon: 4000 }] });
var kr = catat('penjualan', '2026-10-05', { bayar: 'KREDIT', pihak: 'Kantor Uji', dok: 'INV-1', item: [{ produk: 'PB', qty: 2, harga: 80000 }] });
tolak(/sudah dipakai/, 'penjualan', '2026-10-05', { bayar: 1000, dok: 'INV-1', item: [{ produk: 'PB', qty: 1, harga: 1 }] });
catat('terima_piutang', '2026-10-20', { dokAsal: 'INV-1', jumlah: 100000, bayar: 1010 });
assert(/Batalkan pembayarannya/.test(kirim({ aksi: 'batal', no: kr.no, alasan: 'uji' }).error));
catat('uang_muka', '2026-10-06', { pihak: 'Bu Uji', dok: 'UM-1', jumlah: 50000, bayar: 1000 });
catat('penjualan', '2026-10-08', { pihak: 'Bu Uji', bayar: 1000, uangMuka: 50000, refUangMuka: 'UM-1', item: [{ produk: 'PB', qty: 1, harga: 80000 }] });
catat('retur_penjualan', '2026-10-21', { dokAsal: 'INV-1', bayar: 'KREDIT', kondisi: 'RUSAK', item: [{ produk: 'PB', qty: 0.5 }] });

// konsinyasi: kirim 20, terjual 12, tukar guling 2, sisa terjual, bayar, restock
catat('kirim_konsinyasi', '2026-10-07', { pihak: mitra, dok: 'K-01', item: [{ produk: 'PB', qty: 20, harga: 60000 }] });
d = baca(); assert.strictEqual(lap(d, '2026-10-01', '2026-10-31').per[4010].laba, 0, 'titip belum boleh jadi pendapatan');
catat('terjual_konsinyasi', '2026-10-10', { nota: 'K-01', item: [{ produk: 'PB', qty: 12 }] });
tolak(/melebihi sisa/, 'terjual_konsinyasi', '2026-10-11', { nota: 'K-01', item: [{ produk: 'PB', qty: 9 }] });
catat('tarik_konsinyasi', '2026-10-12', { nota: 'K-01', ganti: true, kondisi: 'RUSAK', item: [{ produk: 'PB', qty: 2 }] });
assert(/belum lunas/.test(catat('kirim_konsinyasi', '2026-10-13', { pihak: mitra, dok: 'K-02', item: [{ produk: 'PB', qty: 4, harga: 60000 }] }).peringatan.join()));
assert(/Saatnya menagih/.test(catat('terjual_konsinyasi', '2026-10-14', { nota: 'K-01', item: [{ produk: 'PB', qty: 8 }] }).peringatan.join()));
catat('terima_piutang', '2026-10-15', { dokAsal: 'K-01', jumlah: 1200000, bayar: 1010 });
catat('tarik_konsinyasi', '2026-10-16', { nota: 'K-02', kondisi: 'BAIK', item: [{ produk: 'PB', qty: 1 }] });
d = baca(); var r = sah(d, '2026-10-01', '2026-10-31');
assert.strictEqual(-r.per[4010].laba, 1200000); assert.strictEqual(r.per[1110].akhir, 0);

// operasional, aset, pinjaman, sewa
catat('beban', '2026-10-25', { akun: 6020, jumlah: 350000, bayar: 1010 });
catat('beban', '2026-10-26', { akun: 6030, jumlah: 200000, bayar: 'KREDIT', pihak: 'Vendor Uji', dok: 'IKLAN-1' });
catat('gaji', '2026-10-31', { akun: 5080, jumlah: 3000000, pph21: 50000, bpjs: 90000, bayar: 1010, pihak: 'Tim Uji' });
catat('aset', '2026-10-10', { akun: 1520, nama: 'Mixer uji', jumlah: 12000000, umur: 48, bayar: 1010 });
catat('aset', '2026-10-10', { akun: 1540, nama: 'Rak uji', jumlah: 2400000, umur: 24, metode: 'Saldo menurun', bayar: 'KREDIT', pihak: 'Toko Uji', dok: 'RAK-1' });
catat('pinjaman_terima', '2026-10-11', { akun: 2210, pihak: 'Bank Uji', jumlah: 10000000, tenor: 12, bunga: 12, bayar: 1010 });
catat('pinjaman_bayar', '2026-11-11', { kode: 'PJ0001', pokok: 800000, jasa: 100000, bayar: 1010 });
assert(!kirim({ aksi: 'master', tab: 'sewa', nilai: { 'Kode': 'SW01', 'Objek Sewa': 'Kios uji', 'Mulai': '2026-10-01', 'Lama (bulan)': 12, 'Bayar per Bulan': 1000000, 'Bunga per Tahun': 0.12, 'Model': 'IFRS 16', 'Pemberi Sewa': 'Pemilik' } }).error);
catat('rusak', '2026-10-27', { item: [{ kode: 'PB', qty: 1 }] });
catat('prive', '2026-10-28', { jumlah: 500000, bayar: 1000 });
catat('opname', '2026-10-31', { item: [{ kode: b1, qty: 900 }] });
tolak(/hanya lewat form/, 'jurnal', '2026-10-31', { ket: 'x', baris: [{ akun: 1230, debit: 1 }, { akun: 1000, kredit: 1 }] });
tolak(/tidak seimbang/, 'jurnal', '2026-10-31', { ket: 'x', baris: [{ akun: 6030, debit: 2 }, { akun: 1000, kredit: 1 }] });
tolak(/tidak sah/, 'modal', '2026-02-30', { jumlah: 1, bayar: 1000 });
tolak(/angka/, 'modal', '2026-10-30', { jumlah: -5, bayar: 1000 });

// penyesuaian per bulan, dua putaran karena sewa butuh pengakuan awal dulu
['2026-10', '2026-11', '2026-12'].forEach(function (p) {
  for (var i = 0; i < 2; i++) kirim({ aksi: 'saran', periode: p }).saran.forEach(function (x) { if (!x.sudah) catat('penyesuaian', p + (p === '2026-11' ? '-30' : '-31'), { periode: p, kode: x.kode }); });
  assert(kirim({ aksi: 'saran', periode: p }).saran.every(function (x) { return x.sudah; }), 'penyesuaian ' + p + ' harus habis');
  catat('sewa_bayar', p + '-28', { kode: 'SW01', jumlah: 1000000, bayar: 1010 });
});
d = baca(); r = sah(d, '2026-10-01', '2026-12-31');
assert.strictEqual(r.per[6100].laba, 600000 + 2400000 - Math.round(2400000 * Math.pow(1 - 2 / 24, 3)));
var pv = Math.round(1000000 * (1 - Math.pow(1.01, -12)) / 0.01); assert.strictEqual(r.per[1600].akhir, pv);
var sisa = pv; for (var i = 0; i < 3; i++) sisa = sisa * 1.01 - 1000000; assert(Math.abs(-r.per[2200].akhir - sisa) <= 3, 'liabilitas sewa');

// lepas aset, batal, kunci, tutup tahun, kiriman ganda
catat('lepas_aset', '2026-12-31', { kode: 'AT0001', jumlah: 11200000, bayar: 1010 }).no;
var salah = catat('penjualan', '2026-12-20', { bayar: 1000, item: [{ produk: 'PB', qty: 2, harga: 80000 }] });
var sebelum = sah(baca(), '2026-10-01', '2026-12-31');
assert(!kirim({ aksi: 'batal', no: salah.no, alasan: 'salah input' }).error); assert(/sudah dibatalkan/.test(kirim({ aksi: 'batal', no: salah.no, alasan: 'x' }).error));
r = sah(baca(), '2026-10-01', '2026-12-31'); assert.strictEqual(sebelum.per[4000].laba + 160000, r.per[4000].laba);
var g = { aksi: 'catat', jenis: 'modal', id: 'sama', data: { tanggal: '2026-12-21', jumlah: 1000, bayar: 1000 } }, g1 = kirim(g), g2 = kirim(g); assert.strictEqual(g1.no, g2.no); assert.strictEqual(baca().jurnal.filter(function (x) { return x['No Jurnal'] === g1.no; }).length, 2);
var laba = sah(baca(), '2026-01-01', '2026-12-31').laba.bersih;
assert(!kirim({ aksi: 'kunci', sampai: '2026-11-30' }).error); tolak(/dikunci/, 'modal', '2026-11-30', { jumlah: 1, bayar: 1000 });
if (!masuk) { catat('tutup_tahun', '2026-12-31', {}); r = sah(baca(), '2026-01-01', '2026-12-31'); assert.strictEqual(r.laba.bersih, laba); assert.strictEqual(-r.per[3020].akhir, laba); assert.strictEqual(r.per[3010].akhir, 0); r = sah(baca(), '2027-01-01', '2027-01-31'); assert.strictEqual(r.laba.bersih, 0); }
d = baca();
var st = L.stok(d.stok), nil = 0; d.produk.forEach(function (p) { Object.keys(st).forEach(function (k) { if (st[k].item === p.Kode) nil += st[k].nilai; }); }); r = lap(d, '2026-01-01', '2026-12-31');
assert.strictEqual(nil, r.per[1230].akhir + r.per[1240].akhir, 'kartu stok vs akun');
var pi = L.dokumen(d.piutang, d.jurnal, 1, '2026-12-31').reduce(function (t, x) { return t + x.sisa; }, 0); assert.strictEqual(pi, r.per[1100].akhir + r.per[1110].akhir);
var ut = L.dokumen(d.utang, d.jurnal, -1, '2026-12-31').reduce(function (t, x) { return t + x.sisa; }, 0); assert.strictEqual(ut, -r.per[2000].akhir - r.per[2100].akhir);
assert(d.utang.some(function (x) { return x['No Dokumen'] === '0012'; }), 'nomor nota tetap teks');
if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify({ tulisan: s.tulisan, laporan: r, piutang: pi, utang: ut, data: s.data, baca: d }));
console.log('LULUS. Jurnal ' + d.jurnal.length + ' baris, laba bersih ' + laba);
