/* Per Diz oyun çekirdeği. DOM yok: tarayıcıda window.PerDiz, Node'da module.exports. */
(function () {
  'use strict';

  var BOY = 5;
  var HUCRE = BOY * BOY;

  var AYAR = {
    // Dağıtılan taş sırasına göre açılan aşamalar: renk sayısı ve en büyük sayı.
    // Dağıtım tahtaya bakar ama yalnız tohuma ve oyun durumuna bağlıdır: aynı tohum
    // ve aynı hamleler aynı taşları verir. "Meydan oku" ile "Günün oyunu"nda herkes
    // aynı elle başlar ve aynı kurallarla oynar.
    asamalar: [
      { sira: 0, renk: 4, sayi: 5 },
      { sira: 45, renk: 4, sayi: 6 },
      { sira: 90, renk: 4, sayi: 7 },
      { sira: 150, renk: 4, sayi: 9 },
      { sira: 240, renk: 4, sayi: 13 }
    ],
    tasPuani: 10,
    seriTavani: 5,
    seriSabri: 2, // seri bu kadar persiz hamleye dayanır
    // Elde per tamamlayan taş / hazırlık taşı verme olasılıkları
    bitirenTaban: 0.45,
    bitirenDoluluk: 0.5,
    hazirlik: 0.6,
    // Yardım bu hamleden sonra azalır, en alt değere iner
    yardimBas: 40,
    yardimSon: 220,
    yardimEnAz: 0.2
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

  /* ---- akıllı dağıtım ---- */
  function ayni(a, b) { return a.r === b.r && a.s === b.s; }
  // İki taş aynı perde buluşabilir mi
  function uyar(a, b) {
    if (a.s === b.s) return a.r !== b.r;
    return a.r === b.r && Math.abs(a.s - b.s) <= 2;
  }

  function cesitler(a) {
    var liste = [];
    for (var r = 0; r < a.renk; r++) for (var n = 1; n <= a.sayi; n++) liste.push({ r: r, s: n });
    return liste;
  }

  // Bu taş tek hamlede en çok ne kazandırır (0: hiçbir yerde per olmaz)
  function bitirmeGucu(tahta, tas) {
    var en = 0;
    for (var h = 0; h < HUCRE; h++) {
      if (tahta[h]) continue;
      tahta[h] = tas;
      var g = perBul(tahta, h);
      tahta[h] = null;
      if (g.length) en = Math.max(en, birlesim(g).length * g.length);
    }
    return en;
  }

  // İçinde tek taş ve iki boş olan 3'lük pencerelerdeki taşlar
  function yalnizlar(tahta) {
    var liste = [];
    for (var i = 0; i < BOY; i++) {
      for (var j = 0; j + 3 <= BOY; j++) {
        [[i * BOY + j, 1], [j * BOY + i, BOY]].forEach(function (p) {
          var dolu = [0, 1, 2].map(function (k) { return tahta[p[0] + k * p[1]]; }).filter(Boolean);
          if (dolu.length === 1) liste.push(dolu[0]);
        });
      }
    }
    return liste;
  }

  function sec(liste, u) { return liste.length ? liste[u.tam(liste.length)] : null; }

  // Güçlü olan daha sık seçilir
  function agirlikliSec(liste, u) {
    var toplam = 0, i;
    for (i = 0; i < liste.length; i++) toplam += liste[i].guc * liste[i].guc;
    if (!toplam) return null;
    var x = u.sayi() * toplam;
    for (i = 0; i < liste.length; i++) {
      x -= liste[i].guc * liste[i].guc;
      if (x < 0) return liste[i].tas;
    }
    return liste[liste.length - 1].tas;
  }

  function yardim(hamle) {
    var t = (hamle - AYAR.yardimBas) / (AYAR.yardimSon - AYAR.yardimBas);
    return 1 - (1 - AYAR.yardimEnAz) * Math.min(1, Math.max(0, t));
  }

  function akilliEl(tahta, hamle, u) {
    var a = asama(hamle);
    var bos = tahta.filter(function (t) { return !t; }).length;
    var y = yardim(hamle), doluluk = 1 - bos / HUCRE;
    var tumu = cesitler(a), el = [];

    // 1. taş: tahtada hemen per tamamlar. Tahta doldukça daha sık gelir.
    if (u.sayi() < (AYAR.bitirenTaban + AYAR.bitirenDoluluk * doluluk) * y) {
      var bitiren = [];
      tumu.forEach(function (t) {
        var guc = bitirmeGucu(tahta, t);
        if (guc) bitiren.push({ tas: t, guc: guc });
      });
      var b = agirlikliSec(bitiren, u);
      if (b) el.push(b);
    }

    // 2. taş: hazırlık. Tahtadaki yalnız bir taşa ya da eldeki taşa eş olur.
    if (u.sayi() < AYAR.hazirlik * y) {
      var yalniz = yalnizlar(tahta);
      var kime = sec(yalniz.length ? yalniz : el, u);
      // tahta yeni boşaldıysa eldeki iki taş birbirine eş olsun
      if (!kime) el.push(kime = sec(tumu, u));
      var es = sec(tumu.filter(function (t) { return uyar(t, kime) && !ayni(t, kime); }), u);
      if (es) el.push(es);
    }

    while (el.length < 3) el.push(tasCek(hamle + el.length, u));

    // işe yarayan taş hep aynı yerde durmasın
    for (var i = el.length - 1; i > 0; i--) {
      var j = u.tam(i + 1), gecici = el[i];
      el[i] = el[j];
      el[j] = gecici;
    }
    return el;
  }

  function elDagit(durum) {
    var u = uretec(durum.rast);
    var el = akilliEl(durum.tahta.slice(), durum.hamle, u);
    for (var i = 0; i < 3; i++) durum.el[i] = { r: el[i].r, s: el[i].s };
    durum.rast = u.a;
  }

  /* ---- açılış ---- */
  // Tahtaya hazır bir per'in iki taşı; üçüncüsü geri döner
  function yarimPer(a, u) {
    var i, uclu = [];
    if (u.sayi() < 0.5) {
      var r = u.tam(a.renk), bas = 1 + u.tam(a.sayi - 2);
      for (i = 0; i < 3; i++) uclu.push({ r: r, s: bas + i });
    } else {
      var n = 1 + u.tam(a.sayi), renkler = [0, 1, 2, 3].slice(0, a.renk);
      for (i = 0; i < 3; i++) uclu.push({ r: renkler.splice(u.tam(renkler.length), 1)[0], s: n });
    }
    return { ucuncu: uclu.splice(u.tam(3), 1)[0], ikisi: uclu };
  }

  // Oyun boş tahtayla başlamaz: dört yarım per ve bir iki tek taş (9-10 taş).
  // Elde bunlardan ikisini tamamlayan taş vardır.
  function acilis(durum) {
    var u = uretec(durum.rast), a = asama(0), tahta, el;
    var hazirPerVar = function () {
      return tahta.some(function (t, h) { return t && perBul(tahta, h).length; });
    };
    // Komşu satırlar kazara per yaparsa baştan dizilir
    do {
      var yatay = u.sayi() < 0.5; // yarımlar satırda mı sütunda mı
      var yer = function (hat, sira) { return yatay ? hat * BOY + sira : sira * BOY + hat; };
      var baslar = [0, 1, 2]; // her yarım ayrı yerden başlar, sütun gibi dizilmesin
      var tekHat = 1 + 2 * u.tam(2);
      tahta = new Array(HUCRE).fill(null);
      el = [];
      [0, 2, 4, 4 - tekHat].forEach(function (hat) {
        var y = yarimPer(a, u), bosluk = u.tam(3), k = 0;
        var bas = baslar.length ? baslar.splice(u.tam(baslar.length), 1)[0] : u.tam(BOY - 2);
        for (var i = 0; i < 3; i++) {
          if (i !== bosluk) tahta[yer(hat, bas + i)] = y.ikisi[k++];
        }
        el.push(y.ucuncu);
      });
      var siralar = [0, 1, 2, 3, 4], adet = 1 + u.tam(2);
      for (var n = 0; n < adet; n++) {
        tahta[yer(tekHat, siralar.splice(u.tam(siralar.length), 1)[0])] = tasCek(0, u);
      }
    } while (hazirPerVar());
    el.length = 3;
    el[u.tam(3)] = tasCek(0, u);
    durum.tahta = tahta;
    durum.el = el;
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
      kurak: 0,
      bitti: false
    };
    acilis(durum);
    return durum;
  }

  function dene(durum, elIndeks, hucre) {
    if (!gecerli(durum, elIndeks, hucre)) return [];
    var tahta = durum.tahta.slice();
    tahta[hucre] = durum.el[elIndeks];
    return birlesim(perBul(tahta, hucre));
  }

  // Art arda her per puanı ikiye katlar: ×1, ×2, ×4, ×8, ×16
  function carpan(seri) { return Math.pow(2, Math.min(Math.max(seri, 1), AYAR.seriTavani) - 1); }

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
      kurak: durum.kurak || 0, // eski kayıtlarda yok
      bitti: false
    };
    d.tahta[hucre] = d.el[elIndeks];
    d.el[elIndeks] = null;

    var gruplar = perBul(d.tahta, hucre);
    var patlayan = birlesim(gruplar);
    var kazanilan = 0;
    if (patlayan.length) {
      d.seri += 1;
      d.kurak = 0;
      kazanilan = patlayan.length * AYAR.tasPuani * gruplar.length * carpan(d.seri);
      patlayan.forEach(function (h) { d.tahta[h] = null; });
      d.puan += kazanilan;
    } else {
      d.kurak += 1;
      if (d.kurak > AYAR.seriSabri) d.seri = 0;
    }

    if (!d.el[0] && !d.el[1] && !d.el[2]) elDagit(d);
    d.bitti = d.tahta.every(function (t) { return t !== null; });

    return { durum: d, patlayan: patlayan, gruplar: gruplar, kazanilan: kazanilan };
  }

  var PerDiz = { yeni: yeni, koy: koy, dene: dene, perMi: perMi, carpan: carpan, AYAR: AYAR };

  if (typeof window !== 'undefined') window.PerDiz = PerDiz;
  if (typeof module !== 'undefined' && module.exports) module.exports = PerDiz;
})();
