/* Tiruan SpreadsheetApp seperlunya, supaya Code.gs bisa diuji di Node tanpa Google. */
var fs = require('fs'), vm = require('vm'), path = require('path');
module.exports = function (data) {
  var props = { KUNCI: 'kunci-uji', SHEET: 'x' }, tulisan = [];
  function Tab(nama, d) { this.nama = nama; this.d = d; }
  Tab.prototype = {
    ambil: function (r, c) { return this.d.sel[r + ',' + c] || ['', '']; },
    getLastColumn: function () { return this.d.kol; }, getMaxRows: function () { return this.d.maks; },
    insertRowsAfter: function (a, n) { this.d.maks += n; },
    getDataRange: function () { return this.getRange(1, 1, this.d.maks, this.d.kol); },
    getRange: function (r, c, n, m) {
      var t = this; n = n || 1; m = m || 1;
      function peta(f) { var o = []; for (var i = 0; i < n; i++) { var b = []; for (var j = 0; j < m; j++) b.push(f(r + i, c + j)); o.push(b); } return o; }
      function isi(i, j, v) {
        if (t.ambil(i, j)[1]) throw new Error('RUMUS TERTIMPA ' + t.nama + ' ' + i + ',' + j);
        if (i > t.d.maks) throw new Error('Di luar baris ' + t.nama);
        if (typeof v === 'string' && v[0] === "'") v = v.slice(1); else if (typeof v === 'string' && v) throw new Error('Teks tidak diamankan: ' + v);
        if (Object.prototype.toString.call(v) === '[object Date]') v = { t: v.toISOString().slice(0, 10) };
        t.d.sel[i + ',' + j] = [v, '']; tulisan.push([t.nama, i, j, v]);
      }
      return {
        r: r, c: c,
        getValues: function () { return peta(function (i, j) { var v = t.ambil(i, j)[0]; return v && v.t ? new ctx.Date(v.t + 'T00:00:00Z') : v; }); },
        getFormulas: function () { return peta(function (i, j) { return t.ambil(i, j)[1]; }); },
        setValue: function (v) { isi(r, c, v); },
        setValues: function (v) { v.forEach(function (b, i) { if (b.length !== m) throw new Error('Lebar salah'); b.forEach(function (x, j) { isi(r + i, c + j, x); }); }); },
        copyTo: function (tujuan) { tujuan.salin(t.ambil(r, c)[1], r); },
        salin: function (f, asal) { for (var i = 0; i < n; i++) { t.d.sel[(r + i) + ',' + c] = ['', f]; tulisan.push([t.nama, r + i, c, { f: f, asal: asal }]); } }
      };
    }
  };
  var tabs = {}; Object.keys(data).forEach(function (k) { tabs[k] = new Tab(k, data[k]); });
  var ctx = vm.createContext({
    SpreadsheetApp: { openById: function () { return { getSheetByName: function (n) { return tabs[n] || null; }, getUrl: function () { return 'https://docs.google.com/spreadsheets/d/uji/edit'; } }; }, flush: function () {} },
    PropertiesService: { getScriptProperties: function () { return { getProperty: function (k) { return props[k] || null; }, setProperty: function (k, v) { props[k] = v; } }; } },
    LockService: { getScriptLock: function () { return { waitLock: function () {}, releaseLock: function () {} }; } },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: function (s) { return { teks: s, setMimeType: function () { return this; } }; } },
    DriveApp: { createFolder: function () { return folder; }, getFolderById: function () { return folder; } },
    Utilities: { formatDate: function (d, tz, f) { return f.length > 10 ? d.toISOString().slice(0, 19).replace('T', ' ') : d.toISOString().slice(0, 10); }, parseDate: function (s) { return new ctx.Date(s + 'T00:00:00Z'); }, base64Decode: function (s) { return s; }, newBlob: function () { return {}; } },
    Logger: { log: function () {} }
  });
  var folder = { getId: function () { return 'f'; }, createFile: function () { return { getUrl: function () { return 'https://drive.google.com/uji'; } }; } };
  vm.runInContext('Date = Date;', ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../apps-script/Code.gs'), 'utf8'), ctx);
  return { kirim: function (m) { return JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(m) } }).teks); }, tulisan: tulisan, data: data };
};
