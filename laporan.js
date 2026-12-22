/* Mesin laporan: menghitung semua laporan dari baris 03_JURNAL. Rumusnya sama dengan tab 04, 05, 06, 07, dan 20 di sheet. */
(function (root) {
  var LABA = ['Pendapatan', 'Beban pokok penjualan', 'Beban operasional', 'Investasi', 'Pendanaan', 'Pajak'];
  var LANCAR = ['Kas dan setara kas', 'Piutang', 'Persediaan', 'Aset lancar lain'];
  var TIDAK_LANCAR = ['Aset tetap', 'Aset hak-guna', 'Aset takberwujud', 'Aset tidak lancar lain'];
  var LIABILITAS = ['Liabilitas jangka pendek', 'Liabilitas jangka panjang'];
  function hitung(coa, jurnal, dari, sampai) {
    var per = {}, akun = coa.filter(function (a) { return a.Kode; }).map(function (a) {
      return per[a.Kode] = { kode: +a.Kode, nama: a['Nama Akun'], kelompok: a['Kelompok Laporan'], kas: a['Arus Kas'], awal: 0, debit: 0, kredit: 0, akhir: 0, laba: 0, mutasiKas: 0, jsa: 0, jpt: 0, gerak: 0 };
    });
    var ek = { awalLaba: 0, jptLaba: 0 };
    jurnal.forEach(function (r) {
      var a = per[r['Kode Akun']]; if (!a || r.Status !== 'Posted' || r.Tanggal > sampai) return;
      var d = +r.Debit || 0, k = +r.Kredit || 0, n = d - k; a.akhir += n;
      if (r.Tanggal < dari) { a.awal += n; if (a.kode >= 4000) ek.awalLaba -= n; return; }
      a.debit += d; a.kredit += k;
      if (r.Jenis !== 'JPT') a.laba += n; else { a.jpt += n; if (a.kode >= 4000) ek.jptLaba -= n; }
      if (r.Jenis === 'JSA') a.jsa += n; else if (r.Jenis !== 'JPT') { a.gerak += n; if (r.Jenis !== 'JNK') a.mutasiKas += n; }
    });
    function kel(g, f, tanda) {
      var isi = akun.filter(function (a) { return a.kelompok === g; }).map(function (a) { return { kode: a.kode, nama: a.nama, nilai: tanda * a[f] + 0 }; });
      return { nama: g, isi: isi, total: isi.reduce(function (s, x) { return s + x.nilai; }, 0) };
    }
    var jum = function (x) { return x.reduce(function (s, g) { return s + g.total; }, 0); };
    var L = LABA.map(function (g) { return kel(g, 'laba', g === 'Pendapatan' || g === 'Investasi' ? -1 : 1); });
    var kotor = L[0].total - L[1].total, operasi = kotor - L[2].total, sblmDana = operasi + L[3].total, sblmPajak = sblmDana - L[4].total, bersih = sblmPajak - L[5].total;
    var oci = per[3030] ? -per[3030].mutasiKas : 0;
    var al = LANCAR.map(function (g) { return kel(g, 'akhir', 1); }), at = TIDAK_LANCAR.map(function (g) { return kel(g, 'akhir', 1); });
    var li = LIABILITAS.map(function (g) { return kel(g, 'akhir', -1); }), eq = kel('Ekuitas', 'akhir', -1);
    var berjalan = -akun.reduce(function (s, a) { return a.kode >= 4000 ? s + a.akhir : s; }, 0);
    var aset = jum(al) + jum(at), ekuitas = eq.total + berjalan;
    var lepas = per[7010] ? -per[7010].laba : 0;
    function arus(kat) { return akun.filter(function (a) { return a.kas === kat && a.mutasiKas; }).map(function (a) { return { kode: a.kode, nama: a.nama, nilai: -a.mutasiKas }; }); }
    function sisip(arr, nama, n) { return n ? [{ nama: nama, nilai: n }].concat(arr) : arr; }
    var ops = [{ nama: 'Laba bersih', nilai: bersih }].concat(sisip(arus('Operasi'), 'Keluarkan laba (rugi) pelepasan aset', -lepas)), inv = sisip(arus('Investasi'), 'Laba (rugi) pelepasan aset', lepas), dana = arus('Pendanaan');
    var tot = function (x) { return x.reduce(function (s, y) { return s + y.nilai; }, 0); };
    var kasAkun = akun.filter(function (a) { return a.kelompok === LANCAR[0]; });
    var kasAwal = kasAkun.reduce(function (s, a) { return s + a.awal + a.jsa; }, 0), kasAkhir = al[0].total;
    var naik = tot(ops) + tot(inv) + tot(dana);
    var EK = [3000, 3010, 3020, 3030], kol = function (f) { return EK.map(function (k) { return per[k] ? -per[k][f] + 0 : 0; }); };
    var e1 = kol('awal'), e5 = kol('jpt'); e1[2] += ek.awalLaba; e5[2] += ek.jptLaba;
    return {
      akun: akun, per: per, kas: kasAkun,
      laba: { kelompok: L, kotor: kotor, operasi: operasi, sebelumPendanaan: sblmDana, sebelumPajak: sblmPajak, bersih: bersih, oci: oci, komprehensif: bersih + oci },
      neraca: { lancar: al, tidakLancar: at, liabilitas: li, ekuitas: eq, berjalan: berjalan, jumlahAset: aset, jumlahLiabilitas: jum(li), jumlahEkuitas: ekuitas, selisih: aset - jum(li) - ekuitas },
      arus: { operasi: ops, investasi: inv, pendanaan: dana, tOperasi: tot(ops), tInvestasi: tot(inv), tPendanaan: tot(dana), naik: naik, awal: kasAwal, akhir: kasAkhir, selisih: kasAwal + naik - kasAkhir },
      ekuitas: [['Saldo awal periode', e1], ['Saldo awal pembukuan', kol('jsa')], ['Laba bersih periode', [0, 0, bersih, 0]], ['Setoran, penarikan, dan OCI', kol('gerak')], ['Jurnal penutup', e5]]
    };
  }
  /** Sisa per dokumen piutang atau utang. tanda: 1 piutang, -1 utang. */
  function dokumen(daftar, jurnal, tanda, sampai) {
    var s = {}; jurnal.forEach(function (r) { if (r.Status !== 'Posted' || r.Tanggal > sampai) return; var k = r['Kode Akun'] + '|' + r.Ref, d = +r.Debit || 0, c = +r.Kredit || 0, x = s[k] = s[k] || [0, 0]; x[0] += tanda > 0 ? d : c; x[1] += tanda > 0 ? c : d; });
    return daftar.filter(function (r) { return r.Tanggal <= sampai; }).map(function (r) {
      var x = s[r['Kode Akun'] + '|' + r['No Dokumen']] || [0, 0];
      return { dok: r['No Dokumen'], tanggal: r.Tanggal, tempo: r['Jatuh Tempo'], pihak: r.Pihak, akun: +r['Kode Akun'], nilai: x[0], bayar: x[1], sisa: x[0] - x[1], umur: Math.max(0, Math.round((new Date(sampai) - new Date(r.Tanggal)) / 864e5)) };
    });
  }
  /** Stok per barang per lokasi, dan per nota bila pakai ref. */
  function stok(baris, perRef) {
    var s = {}; baris.forEach(function (r) { var k = r['Kode Item'] + '|' + r.Lokasi + (perRef ? '|' + r.Ref : ''), x = s[k] = s[k] || { item: r['Kode Item'], lokasi: r.Lokasi, qty: 0, nilai: 0 }; x.qty += +r.Qty || 0; x.nilai += +r.Nilai || 0; });
    Object.keys(s).forEach(function (k) { s[k].qty = Math.round(s[k].qty * 1e4) / 1e4; }); return s;
  }
  root.Laporan = { hitung: hitung, dokumen: dokumen, stok: stok };
})(typeof module === 'object' ? module.exports : window);
