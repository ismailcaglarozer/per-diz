/* Per Diz oyun çekirdeği. DOM yok: tarayıcıda window.PerDiz, Node'da module.exports. */
(function () {
  'use strict';

  var BOY = 5;
  var HUCRE = BOY * BOY;

  var AYAR = {
    // Dağıtılan taş sırasına göre açılan aşamalar: renk sayısı ve en büyük sayı.
    // Puana ya da tahtaya bakılmaz, böylece aynı tohum, oyuncu ne yaparsa yapsın
    // aynı taş dizisini verir ("Meydan oku" ve "Günün oyunu" bunun üstüne kurulu).
    asamalar: [
      { sira: 0, renk: 4, sayi: 5 },
      { sira: 45, renk: 4, sayi: 6 },
      { sira: 90, renk: 4, sayi: 7 },
      { sira: 150, renk: 4, sayi: 9 },
      { sira: 240, renk: 4, sayi: 13 }
    ],
    tasPuani: 10,
    seriTavani: 5
  };

  /* ---- rastgelelik (mulberry32, durum tek bir uint32) ---- */
  function adim(a) {
    a = (a + 0x6D2B79F5) >>> 0;
    var t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return { a: a, x: ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
  }

  function uretec(baslangic) {
    var u = {
      a: baslangic >>> 0,
      sayi: function () {
        var y = adim(u.a);
        u.a = y.a;
        return y.x;
      },
      tam: function (n) { return Math.floor(u.sayi() * n); }
    };
    return u;
  }

  function karistir(x) {
    x = Math.imul(x ^ (x >>> 16), 0x85EBCA6B);
    x = Math.imul(x ^ (x >>> 13), 0xC2B2AE35);
    return (x ^ (x >>> 16)) >>> 0;
  }

  // sira: oyunun başından beri dağıtılan taşın numarası
  function asama(sira) {
    var secilen = AYAR.asamalar[0];
    for (var i = 1; i < AYAR.asamalar.length; i++) {
      if (sira >= AYAR.asamalar[i].sira) secilen = AYAR.asamalar[i];
    }
    return secilen;
  }

  function tasCek(sira, u) {
    var a = asama(sira);
    var r = u.tam(a.renk);
    return { r: r, s: 1 + u.tam(a.sayi) };
  }

  function elDagit(durum) {
    var u = uretec(durum.rast);
    for (var i = 0; i < 3; i++) durum.el[i] = tasCek(durum.hamle + i, u);
    durum.rast = u.a;
  }

  /* ---- per bulma ---- */
  function perMi(taslar) {
    var n = taslar.length;
    if (n < 3 || n > 5) return false;
    var ayniRenk = true, ayniSayi = true;
    var renkler = 0, sayilar = 0, renkTekrar = false, sayiTekrar = false;
    var enAz = 99, enCok = 0;
    for (var i = 0; i < n; i++) {
      var t = taslar[i];
      if (!t) return false;
      if (t.r !== taslar[0].r) ayniRenk = false;
      if (t.s !== taslar[0].s) ayniSayi = false;
      if (renkler & (1 << t.r)) renkTekrar = true;
      if (sayilar & (1 << t.s)) sayiTekrar = true;
      renkler |= 1 << t.r;
      sayilar |= 1 << t.s;
      if (t.s < enAz) enAz = t.s;
      if (t.s > enCok) enCok = t.s;
    }
    if (ayniRenk && !sayiTekrar && enCok - enAz === n - 1) return true;
    return ayniSayi && !renkTekrar;
  }

  // hucre'den geçen satır ve sütundaki en geniş perleri döndürür
  function perBul(tahta, hucre) {
    var satir = Math.floor(hucre / BOY), sutun = hucre % BOY;
    var hatlar = [
      { bas: satir * BOY, ara: 1, yer: sutun },
      { bas: sutun, ara: BOY, yer: satir }
    ];
    var gruplar = [];
    hatlar.forEach(function (h) {
      var bulunan = [];
      // uzundan kısaya: daha uzun bir perin içinde kalan parça sayılmaz
      for (var boy = BOY; boy >= 3; boy--) {
        for (var i = 0; i + boy <= BOY; i++) {
          if (h.yer < i || h.yer >= i + boy) continue;
          var son = i + boy;
          if (bulunan.some(function (b) { return b.i <= i && b.son >= son; })) continue;
          var hucreler = [], taslar = [];
          for (var k = i; k < son; k++) {
            hucreler.push(h.bas + k * h.ara);
            taslar.push(tahta[h.bas + k * h.ara]);
          }
          if (perMi(taslar)) {
            bulunan.push({ i: i, son: son });
            gruplar.push(hucreler);
          }
        }
      }
    });
    return gruplar;
  }

  function birlesim(gruplar) {
    var isaret = {};
    gruplar.forEach(function (g) { g.forEach(function (h) { isaret[h] = true; }); });
    return Object.keys(isaret).map(Number).sort(function (a, b) { return a - b; });
  }

  function gecerli(durum, elIndeks, hucre) {
    return !!durum && !durum.bitti &&
      (elIndeks === 0 || elIndeks === 1 || elIndeks === 2) && !!durum.el[elIndeks] &&
      Number.isInteger(hucre) && hucre >= 0 && hucre < HUCRE && !durum.tahta[hucre];
  }

  function tasKopya(t) { return t ? { r: t.r, s: t.s } : null; }

  /* ---- dışa açık API ---- */
  function yeni(tohum) {
    var durum = {
      tohum: tohum >>> 0,
      rast: karistir(((tohum >>> 0) ^ 0x5BD1E995) >>> 0),
      tahta: new Array(HUCRE).fill(null),
      el: [null, null, null],
      puan: 0,
      hamle: 0,
      seri: 0,
      bitti: false
    };
    elDagit(durum);
    return durum;
  }

  function dene(durum, elIndeks, hucre) {
    if (!gecerli(durum, elIndeks, hucre)) return [];
    var tahta = durum.tahta.slice();
    tahta[hucre] = durum.el[elIndeks];
    return birlesim(perBul(tahta, hucre));
  }

  function koy(durum, elIndeks, hucre) {
    if (!gecerli(durum, elIndeks, hucre)) return null;
    var d = {
      tohum: durum.tohum,
      rast: durum.rast,
      tahta: durum.tahta.map(tasKopya),
      el: durum.el.map(tasKopya),
      puan: durum.puan,
      hamle: durum.hamle + 1,
      seri: durum.seri,
      bitti: false
    };
    d.tahta[hucre] = d.el[elIndeks];
    d.el[elIndeks] = null;

    var gruplar = perBul(d.tahta, hucre);
    var patlayan = birlesim(gruplar);
    var kazanilan = 0;
    if (patlayan.length) {
      d.seri += 1;
      kazanilan = patlayan.length * AYAR.tasPuani * gruplar.length * Math.min(d.seri, AYAR.seriTavani);
      patlayan.forEach(function (h) { d.tahta[h] = null; });
      d.puan += kazanilan;
    } else {
      d.seri = 0;
    }

    if (!d.el[0] && !d.el[1] && !d.el[2]) elDagit(d);
    d.bitti = d.tahta.every(function (t) { return t !== null; });

    return { durum: d, patlayan: patlayan, gruplar: gruplar, kazanilan: kazanilan };
  }

  var PerDiz = { yeni: yeni, koy: koy, dene: dene, perMi: perMi, AYAR: AYAR };

  if (typeof window !== 'undefined') window.PerDiz = PerDiz;
  if (typeof module !== 'undefined' && module.exports) module.exports = PerDiz;
})();
