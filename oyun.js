(function () {
  'use strict';
  const P = window.PerDiz, T = window.Tas;
  const $ = id => document.getElementById(id);
  const sayi = n => n.toLocaleString('tr-TR');
  const sade = matchMedia('(prefers-reduced-motion:reduce)');

  /* ---------- Kayıt ---------- */
  const oku = ad => { try { return JSON.parse(localStorage.getItem('perdiz-' + ad)); } catch (e) { return null; } };
  const yaz = (ad, v) => { try { localStorage.setItem('perdiz-' + ad, JSON.stringify(v)); } catch (e) { /* depolama kapalı */ } };
  const sil = ad => { try { localStorage.removeItem('perdiz-' + ad); } catch (e) { /* depolama kapalı */ } };

  const kayitliEnIyi = () => { const e = oku('eniyi'); return Number.isFinite(e) && e > 0 ? e : 0; };

  const tasMi = t => t === null || (!!t && Number.isInteger(t.r) && t.r >= 0 && t.r < T.RENK.length && Number.isInteger(t.s) && t.s >= 1 && t.s <= 13);
  const saglam = k => {
    const d = k && k.durum;
    return !!d && Array.isArray(d.tahta) && d.tahta.length === 25 && d.tahta.every(tasMi) &&
      Array.isArray(d.el) && d.el.length === 3 && d.el.every(tasMi) &&
      Number.isFinite(d.puan) && Number.isFinite(d.hamle) && typeof d.bitti === 'boolean';
  };

  /* ---------- Oyun türleri ---------- */
  /* Türkiye saatiyle bugün (yıl boyu UTC+3) */
  const bugun = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
  function gunTohumu(gun) {
    let h = 2166136261;
    for (const c of 'perdiz-' + gun) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return h >>> 0;
  }
  function rastgeleTohum() {
    try { return crypto.getRandomValues(new Uint32Array(1))[0]; } catch (e) { return Math.floor(Math.random() * 4294967296); }
  }
  function linktekiMeydan() {
    const q = new URLSearchParams(location.search), t = q.get('t'), s = q.get('s');
    if (!/^\d{1,10}$/.test(t || '') || !/^\d{1,7}$/.test(s || '') || +t > 4294967295) return null;
    return { t: +t, s: +s };
  }

  let mod = 'serbest', kayit = null, secili = -1, enIyi = 0, sesAcik = true;
  let zamanlar = [];
  const sonra = (ms, f) => { zamanlar.push(setTimeout(f, ms)); };

  function yeniKayit(m, onceki) {
    if (m === 'gunluk') { const gun = bugun(); return { gun, durum: P.yeni(gunTohumu(gun)) }; }
    if (m === 'meydan') return { t: onceki.t, s: onceki.s, durum: P.yeni(onceki.t) };
    return { durum: P.yeni(rastgeleTohum()) };
  }
  function ac(m, bastan) {
    durdur();
    const bul = a => oku(a) || (mod === a ? kayit : null); /* depolama kapalıysa bellekteki */
    let eski = bul(m);
    if (m === 'meydan' && !(eski && Number.isInteger(eski.t))) { m = 'serbest'; eski = bul(m); }
    /* Bitmiş meydan okumadan çıkılınca sekmesi de kalkar */
    if (mod === 'meydan' && m !== 'meydan' && kayit && kayit.durum.bitti) sil('meydan');
    const gecerli = !bastan && saglam(eski) && 
      /* Gece yarısını geçen yarım günlük oyun bitirilebilsin */
      (m !== 'gunluk' || eski.gun === bugun() || (eski.durum.hamle > 0 && !eski.durum.bitti));
    mod = m;
    kayit = gecerli ? eski : yeniKayit(m, eski);
    if (m !== 'meydan' && location.search) history.replaceState(null, '', location.pathname);
    enIyi = Math.max(enIyi, kayitliEnIyi());
    yaz('mod', m);
    yaz(m, kayit);
    modCiz();
    ciz();
    puanYaz(kayit.durum.puan);
    if (!gecerli) dagit();
    if (kayit.durum.bitti) sonGoster();
  }
  function durdur() {
    zamanlar.forEach(clearTimeout); zamanlar = [];
    surukBirak();
    secili = -1;
    onizle(-1, -1);
    tahta.querySelectorAll('.kopya,.arti').forEach(e => e.remove());
    sarsmaBirak();
    efekt.temizle();
    for (const id of ['son', 'onay']) if ($(id).open) $(id).close();
  }

  /* ---------- Çizim ---------- */
  const tahta = $('tahta'), istaka = $('istaka'), ucan = $('ucan');
  const hucreler = [], eller = [];
  const tasHtml = t => '<span class="tas">' + T.svg(t.r, t.s) + '</span>';
  const tasAdi = t => T.RENK[t.r].ad + ' ' + t.s;

  for (let i = 0; i < 25; i++) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'hucre'; b.tabIndex = i ? -1 : 0;
    tahta.append(b); hucreler.push(b);
  }
  for (let i = 0; i < 3; i++) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'el';
    istaka.append(b); eller.push(b);
  }
  /* Yalnız değişen yer yazılır: her hamlede 28 düğmeyi elden geçirmek yavaş telefonda takılma yapar */
  function doldur(b, t, yer) {
    const a = t ? t.r + '-' + t.s : '';
    if (b.dataset.tas === a) return;
    b.dataset.tas = a;
    b.innerHTML = t ? tasHtml(t) : '';
    etiketle(b, t, yer);
  }
  const etiketle = (b, t, yer) => b.setAttribute('aria-label', yer + (t ? tasAdi(t) : 'boş'));
  const hucreYeri = i => (Math.floor(i / 5) + 1) + '. satır ' + (i % 5 + 1) + '. sütun, ';
  function ciz() {
    const d = kayit.durum;
    d.tahta.forEach((t, i) => {
      doldur(hucreler[i], t, hucreYeri(i));
      hucreler[i].classList.toggle('bos', !t);
    });
    d.el.forEach((t, i) => {
      const b = eller[i];
      doldur(b, t, '');
      if (b.disabled !== !t) b.disabled = !t;
      b.classList.toggle('sec', i === secili);
      if (b.getAttribute('aria-pressed') !== String(i === secili)) b.setAttribute('aria-pressed', i === secili);
    });
    tahta.classList.toggle('secili', secili >= 0);
    yazi('seri', 'Seri ×' + P.carpan(d.seri));
    $('seri').hidden = !(d.seri > 1);
    /* Puan çarpanı 5'te durur; renk ve çubuk da orada dolar */
    const isi = d.seri > 1 ? String(Math.min(d.seri, 5)) : '';
    if (tahta.dataset.isi !== isi) tahta.dataset.isi = $('seri').dataset.isi = isi;
    const amac = mod === 'meydan' ? kayit.s : enIyi;
    yazi('hedefSayi', sayi(amac));
    $('ilerleme').style.transform = 'scaleX(' + (amac ? Math.min(1, d.puan / amac) : 0) + ')';
  }
  const yazi = (id, y) => { if ($(id).textContent !== y) $(id).textContent = y; };
  function modCiz() {
    $('hedefAd').textContent = mod === 'meydan' ? 'Hedef' : 'En iyi';
    document.querySelectorAll('[data-mod]').forEach(b => {
      b.setAttribute('aria-pressed', b.dataset.mod === mod);
      if (b.dataset.mod === 'meydan') b.hidden = mod !== 'meydan' && !oku('meydan');
    });
  }

  /* Sayıyı kare kare saydırmak her karede yerleşim hesabı demekti: tek yazış, yalnız büyüme canlanır */
  function puanYaz(n, artti, duzey) {
    yazi('puan', sayi(n));
    $('puan').classList.toggle('uzun', n > 99999);
    if (artti) oynat($('puan'), [{ transform: 'none' }, { transform: 'scale(' + (n > 999 ? 1.07 : 1.13 + .04 * Math.min(duzey, 4)) + ')', offset: .3 }, { transform: 'none' }], 200 + 20 * Math.min(duzey, 4));
  }

  const oynat = (e, kareler, sure, ek) => sade.matches || !e.animate ? null
    : e.animate(kareler, Object.assign({ duration: sure, easing: 'cubic-bezier(.2,.8,.3,1)' }, ek));

  const animasyonlar = (b, f) => {
    if (b.firstChild && b.firstChild.getAnimations) b.firstChild.getAnimations().forEach(f);
  };

  function dagit() {
    eller.forEach((b, i) => {
      if (b.firstChild) oynat(b.firstChild, [{ transform: 'translateY(-32%)', opacity: 0 }, { transform: 'none', opacity: 1 }], 120, { delay: 18 * i, fill: 'backwards' });
    });
  }

  /* ---------- Önizleme ---------- */
  /* Tek bir gölge taş hücreden hücreye kayar; hücrelerin içi önizlemede hiç yeniden kurulmaz */
  const golge = document.createElement('span');
  golge.className = 'tas golge'; golge.setAttribute('aria-hidden', 'true');
  tahta.append(golge);
  const efekt = window.Efekt(tahta);
  let sarsma = null;
  function sarsmaBirak() { if (sarsma) sarsma.cancel(); sarsma = null; }
  /* Yalnız önceki çizim temizken okunur; hamle sırasında ekran ölçülmez */
  let olcu = null;
  function olc() {
    sarsmaBirak(); /* sallanırken ölçülürse sürüklenen taş kayık yere düşer */
    const r = tahta.getBoundingClientRect();
    olcu = { sol: r.left, ust: r.top, en: tahta.clientWidth, yer: hucreler.map(b => ({ x: b.offsetLeft, y: b.offsetTop, en: b.offsetWidth, boy: b.offsetHeight })) };
    olcu.boy = tahta.clientHeight;
    efekt.hazirla(olcu);
    return olcu;
  }
  addEventListener('resize', () => { surukBitir(false); onizle(-1, -1); efekt.temizle(); olcu = null; });
  function yuzKoy(e, t) {
    const a = t.r + '-' + t.s;
    if (e.dataset.tas !== a) { e.dataset.tas = a; e.innerHTML = T.svg(t.r, t.s); }
  }

  let hedef = -1, parlayan = [];
  function onizle(elNo, h) {
    if (h === hedef) return;
    const ilk = hedef < 0;
    hedef = h;
    parlayan.forEach(e => e.classList.remove('parlak'));
    parlayan = [];
    golge.classList.toggle('var', h >= 0);
    if (h < 0) return;
    const y = (olcu || olc()).yer[h];
    yuzKoy(golge, kayit.durum.el[elNo]);
    /* İlk belirişte olduğu yerde açılır, sonra kayarak gider */
    golge.style.transition = ilk ? 'none' : '';
    golge.style.transform = 'translate(' + y.x + 'px,' + y.y + 'px)';
    parlayan = (P.dene(kayit.durum, elNo, h) || []).map(i => i === h ? golge : hucreler[i]);
    parlayan.forEach(e => e.classList.add('parlak'));
  }

  /* ---------- Hamle ---------- */
  function hamle(elNo, h, nereden) {
    onizle(-1, -1);
    const once = kayit.durum, tas = once.el[elNo];
    const c = P.koy(once, elNo, h);
    if (!c) return false;
    const d = c.durum;
    kayit.durum = d;
    enIyi = Math.max(enIyi, kayitliEnIyi()); /* başka sekme yükseltmiş olabilir */
    /* Kutlama eşiği oyunun başındaki en iyi puandır: ilk oyunda çıkmaz, bir oyunda bir kez çıkar */
    if (kayit.esik === undefined) kayit.esik = kayit.rekor || once.puan >= enIyi ? 0 : enIyi;
    const rekorAni = kayit.esik > 0 && !kayit.kutlandi && d.puan > kayit.esik && d.puan > enIyi;
    if (rekorAni) kayit.kutlandi = true;
    if (d.puan > enIyi) {
      if (enIyi > 0) kayit.rekor = true;
      enIyi = d.puan;
      yaz('eniyi', enIyi);
    }
    const hedefGecildi = mod === 'meydan' && once.puan <= kayit.s && d.puan > kayit.s;
    yaz(mod, kayit);

    secili = -1;
    if (!olcu) olc();
    /* Taşlar yeniden çizilmez, var olan öğeler taşınır */
    const silinen = c.patlayan, tasOge = al(eller[elNo]);
    /* İlk elin hazır perini silmek büyük kutlama sayılmaz */
    const bosaldi = silinen.length > 0 && d.hamle > 3 && d.tahta.every(t => !t);
    /* 0: tek 3'lü per. Seri yarı ağırlıkta sayılır, yoksa güçlü övgü sıradanlaşır (dağılım: test/denge.js) */
    const duzey = silinen.length ? silinen.length - 3 + 2 * (c.gruplar.length - 1) + Math.floor((Math.min(d.seri, 5) - 1) / 2) : 0;
    const giden = silinen.map(i => i === h ? tasOge : al(hucreler[i]));
    if (!silinen.length) {
      hucreler[h].replaceChildren(tasOge);
      hucreler[h].dataset.tas = tas.r + '-' + tas.s;
      etiketle(hucreler[h], tas, hucreYeri(h));
    }
    ciz();
    puanYaz(d.puan, silinen.length > 0, duzey);
    if (once.el.filter(Boolean).length === 1 && !d.bitti) dagit();

    if (!silinen.length) {
      konus(tasOge, h, nereden, 95);
      kareSonrasi(() => { ses.kon(); titret(8); });
    } else {
      const renkler = silinen.map(i => T.RENK[(i === h ? tas : once.tahta[i]).r].kod);
      /* Tahta neredeyse doluyken kurtaran per */
      const kilPayi = duzey < 2 && once.tahta.filter(Boolean).length >= 22;
      const baslik = hedefGecildi ? '' : bosaldi ? 'Tertemiz!' : rekorAni ? 'Yeni rekor!' : kilPayi ? 'Kıl payı!' : OVGU[Math.min(duzey, 4)];
      patlat(giden, h, c, nereden, { duzey, renkler, baslik, bosaldi, kutla: bosaldi || rekorAni || hedefGecildi });
      kareSonrasi(() => {
        ses.per(silinen.length, d.seri, duzey);
        if (bosaldi || rekorAni || hedefGecildi) ses.kutla();
        titret(bosaldi || rekorAni || duzey > 3 ? [8, 60, 35, 40, 30, 40, 55] : duzey > 1 ? [8, 60, 30, 40, 30] : [8, 50, 18 + 8 * duzey]);
      });
    }
    if (hedefGecildi) sonra(700, () => bildir('Hedefi geçtin!'));
    const haber = silinen.length ? silinen.length + ' taş silindi, ' + c.kazanilan + ' puan. Toplam ' + d.puan : tasAdi(tas) + ' kondu';
    sonra(250, () => { $('duyuru').textContent = haber; });
    if (d.bitti) sonra(550, () => { ses.bitis(); sonGoster(); });
    return true;
  }

  /* Yerindeki taş öğesini söker; ciz() o yeri sonradan yeniden kurar */
  function al(b) {
    const e = b.firstChild;
    e.getAnimations && e.getAnimations().forEach(a => a.cancel());
    e.remove();
    delete b.dataset.tas;
    return e;
  }
  /* Ses ve titreşim, taşın yeni yeri ekrana çıktıktan sonra */
  const kareSonrasi = f => requestAnimationFrame(() => setTimeout(f, 0));

  /* Bırakıldığı yerden yuvasına oturma. nereden: uçan taşın ekrandaki merkezi */
  function konus(e, h, nereden, sure) {
    const y = olcu.yer[h];
    const ilk = nereden
      ? 'translate(' + (nereden.x - olcu.sol - y.x - y.en / 2) + 'px,' + (nereden.y - olcu.ust - y.y - y.boy / 2) + 'px) scale(1.08)'
      : 'translateY(-12%) scale(1.06)';
    ustte(e, oynat(e, [{ transform: ilk }, { transform: 'none' }], sure, { easing: 'cubic-bezier(.25,1.25,.5,1)' }));
  }
  /* z-index'i canlandırmaya katmak onu ana iş parçacığına düşürür; sınıfla verilir */
  function ustte(e, a) {
    if (!a) return;
    e.classList.add('ustte');
    a.onfinish = a.oncancel = () => e.classList.remove('ustte');
  }

  const OVGU = ['Oldu!', 'Güzel!', 'Süper!', 'Harika!', 'Efsane!'];
  function sars(duzey) {
    sarsmaBirak();
    if (!duzey) return;
    const g = Math.min(1 + duzey, 6), yer = (x, y) => ({ transform: 'translate(' + x * g + 'px,' + y * g + 'px)' });
    sarsma = oynat(tahta, [yer(0, 0), yer(-.7, .8), yer(1, -.5), yer(-.6, -.4), yer(.3, .3), yer(0, 0)], 150 + 16 * g, { delay: 60, easing: 'linear' });
  }

  function patlat(giden, h, c, nereden, o) {
    const { duzey } = o, parcalar = [];
    tahta.querySelectorAll('.arti').forEach(e => e.remove()); /* üst üste iki yazı okunmaz */
    const uzak = i => Math.abs(i % 5 - h % 5) + Math.abs(Math.floor(i / 5) - Math.floor(h / 5));
    let sx = 0, sy = 0;
    c.patlayan.forEach((i, no) => {
      const e = giden[no], y = olcu.yer[i];
      e.className = 'tas kopya';
      e.style.left = y.x + 'px'; e.style.top = y.y + 'px';
      sx += y.x + y.en / 2; sy += y.y + y.boy / 2;
      tahta.append(e);
      if (i === h) konus(e, h, nereden, 60);
      const bekle = 35 + 14 * uzak(i);
      /* Kabarır, en tepede kırılır: tuvaldeki kırıklar tam o anda yerini alır */
      oynat(e, [
        { transform: 'none', opacity: 1, easing: 'cubic-bezier(.2,.8,.4,1)' },
        { transform: 'scale(1.1)', opacity: 1, offset: .65, easing: 'linear' },
        { transform: 'scale(1.02)', opacity: 0 }
      ], 120, { delay: bekle, fill: 'forwards', easing: 'linear' });
      sonra(sade.matches ? 300 : bekle + 120, () => e.remove());
      parcalar.push({ x: y.x, y: y.y, en: y.en, boy: y.boy, renk: o.renkler[no], bekle: (bekle + 75) * efekt.HIZ });
    });
    if (!sade.matches) {
      efekt.patlat(parcalar, c.gruplar, olcu.yer, h, duzey);
      if (o.kutla) efekt.kutla(o.bosaldi, olcu.yer, T.RENK.map(k => k.kod));
      sars(o.kutla ? Math.max(duzey, 3) : duzey);
    }
    const n = c.patlayan.length, a = document.createElement('div');
    a.className = 'arti';
    a.dataset.duzey = o.kutla ? 4 : Math.min(duzey, 4);
    if (o.baslik) { const b = document.createElement('b'); b.textContent = o.baslik; a.append(b); }
    a.append('+' + sayi(c.kazanilan));
    const ek = [c.gruplar.length > 1 ? c.gruplar.length + ' per birden' : '', c.durum.seri > 1 ? 'seri ×' + P.carpan(c.durum.seri) : '']
      .filter(Boolean).join(', ').replace(/^s/, 'S');
    if (ek) { const k = document.createElement('small'); k.textContent = ek; a.append(k); }
    /* Kenarda taşmasın */
    const buyukYazi = o.baslik && (duzey > 0 || o.kutla);
    const g = olcu.en, pay = buyukYazi ? .5 : ek ? .3 : .22, ust = olcu.yer[0].boy * (o.baslik ? 1.05 : .6);
    a.style.left = Math.min(g * (1 - pay), Math.max(g * pay, sx / n)) + 'px';
    a.style.top = Math.min(olcu.boy - ust, Math.max(ust, sy / n)) + 'px';
    tahta.append(a);
    const sure = 600 + (buyukYazi ? 120 : 0) + (o.kutla ? 300 : 0);
    oynat(a, [
      { transform: 'translate(-50%,-20%) scale(.6)', opacity: 0 },
      { transform: 'translate(-50%,-50%) scale(' + (1.06 + .04 * Math.min(duzey, 4)) + ')', opacity: 1, offset: .2 },
      { transform: 'translate(-50%,-52%) scale(1)', opacity: 1, offset: .34 },
      { transform: 'translate(-50%,-55%) scale(1)', opacity: 1, offset: .74 },
      { transform: 'translate(-50%,-85%) scale(1)', opacity: 0 }
    ], sure, { delay: 50, fill: 'both' });
    if (c.durum.seri > 1) oynat($('seri'), [{ transform: 'none' }, { transform: 'scale(1.22)', offset: .35 }, { transform: 'none' }], 240, { delay: 50 });
    sonra(sure + (sade.matches ? 200 : 50), () => a.remove());
  }

  /* ---------- Sürükleme ---------- */
  let suruk = null, surukledi = false;

  function surukBasla(o) {
    const s = suruk, b = eller[s.no];
    s.basladi = surukledi = true;
    /* Dokunmada taş parmağın üstüne çıkar: alt kenarı parmaktan biraz yukarıda durur */
    s.kaldir = o.pointerType === 'mouse' ? 0 : -(s.boy + s.dy + 22);
    s.t0 = performance.now();
    s.secili = secili;
    if (secili >= 0) { onizle(-1, -1); secili = -1; ciz(); }
    /* Süren dağıtma/dönme canlandırması asıl taşı görünür tutmasın */
    animasyonlar(b, a => a.cancel());
    b.classList.add('kalkti');
    ucan.classList.add('var');
    kareSonrasi(ses.al);
    (function kare() {
      if (suruk !== s) return;
      ucanYaz(s);
      requestAnimationFrame(kare);
    })();
  }
  /* Uçan taş parmağı birebir izler; yalnız yukarı kalkış payı yumuşar */
  function ucanYaz(s) {
    const o = sade.matches ? 1 : Math.min(1, (performance.now() - s.t0) / 80), y = 1 - (1 - o) ** 3;
    s.solX = s.x + s.dx; s.ustY = s.y + s.dy + s.kaldir * y;
    ucan.style.transform = 'translate3d(' + s.solX + 'px,' + s.ustY + 'px,0) scale(' + (1.05 + .03 * y) + ')';
  }
  function hedefBul(s) {
    /* Parmak hâlâ (ya da yeniden) ıstakadaysa: titrek dokunuş taş koymasın, vazgeçilebilsin */
    if (s.kaldir && s.y >= s.elUst && s.x >= s.ist.left && s.x <= s.ist.right) return -1;
    const x = s.x + s.dx + s.en / 2, y = s.y + s.dy + s.kaldir + s.boy / 2;
    let en = .85, sec = -1;
    olcu.yer.forEach((m, i) => {
      if (kayit.durum.tahta[i]) return;
      /* Üstünde durulan hücre biraz yapışkan: sınırda titremez */
      const u = Math.hypot((x - olcu.sol - m.x - m.en / 2) / s.en, (y - olcu.ust - m.y - m.boy / 2) / s.boy) - (i === hedef ? .1 : 0);
      if (u < en) { en = u; sec = i; }
    });
    return sec;
  }
  /* Sürüklemeyi iz bırakmadan kapatır; uçan taşın son merkezini döndürür */
  function surukBirak() {
    const s = suruk;
    suruk = null;
    if (!s) return null;
    eller[s.no].classList.remove('basili', 'kalkti');
    if (!s.basladi) return null;
    ucan.classList.remove('var');
    return { x: s.solX + s.en / 2, y: s.ustY + s.boy / 2 };
  }
  function surukBitir(koy) {
    const s = suruk;
    if (!s) return;
    if (s.basladi) ucanYaz(s);
    const yol = Math.hypot(s.x - s.x0, s.y - s.y0);
    /* Taş 4 pikselde kalkar ama titrek dokunuş yine dokunuştur */
    const titrek = koy && s.basladi && yol < (s.kaldir ? 12 : 7);
    const h = koy && s.basladi && !titrek ? hedefBul(s) : -1;
    const k = surukBirak();
    if (!k) return;
    if (h >= 0 && hamle(s.no, h, k)) return;
    onizle(-1, -1);
    if (titrek || (koy && s.kaldir && performance.now() - s.t0 < 300 && yol < 28)) sec(s.no, s.secili);
    const e = eller[s.no].firstChild;
    if (!e) return;
    ustte(e, oynat(e, [{ transform: 'translate(' + (k.x - s.x0 - s.dx - s.en / 2) + 'px,' + (k.y - s.y0 - s.dy - s.boy / 2) + 'px) scale(1.08)' }, { transform: secili === s.no ? 'translateY(-10%)' : 'none' }], 130));
  }

  function sec(no, onceki) {
    onizle(-1, -1);
    secili = onceki === no ? -1 : no;
    if (secili >= 0) ses.al();
    ciz();
  }

  eller.forEach((b, no) => {
    b.addEventListener('pointerdown', o => {
      surukledi = false;
      if (suruk || o.button || !kayit.durum.el[no] || kayit.durum.bitti) return;
      /* Ölçüm ve uçan taşın yüzü basışta hazırlanır; kalkışta yalnız görünür olur */
      const k = b.getBoundingClientRect(), r = istaka.getBoundingClientRect();
      olc();
      suruk = {
        id: o.pointerId, no, x0: o.clientX, y0: o.clientY, x: o.clientX, y: o.clientY, basladi: false,
        en: k.width, boy: k.height, dx: k.left - o.clientX, dy: k.top - o.clientY, elUst: k.top, ist: { left: r.left, right: r.right }
      };
      yuzKoy(ucan, kayit.durum.el[no]);
      yuzKoy(golge, kayit.durum.el[no]);
      b.classList.add('basili');
      try { b.setPointerCapture(o.pointerId); } catch (e) { /* işaretçi artık yok */ }
    });
    b.addEventListener('pointermove', o => {
      const s = suruk;
      if (!s || o.pointerId !== s.id) return;
      s.x = o.clientX; s.y = o.clientY;
      if (!s.basladi && Math.hypot(s.x - s.x0, s.y - s.y0) > 4) surukBasla(o);
      if (s.basladi) onizle(s.no, hedefBul(s));
    });
    const bit = koy => o => {
      const s = suruk;
      if (!s || o.pointerId !== s.id) return;
      if (koy) { s.x = o.clientX; s.y = o.clientY; }
      surukBitir(koy);
      /* Parmak biraz kayınca tarayıcı click üretmeyebilir: dokunuşu burada say, gelecek click'i yut */
      if (koy && !s.basladi && o.pointerType !== 'mouse') { surukledi = true; sec(no, secili); }
      if (surukledi) setTimeout(() => { if (!suruk) surukledi = false; }, 400);
    };
    b.addEventListener('pointerup', bit(true));
    b.addEventListener('pointercancel', bit(false));
    b.addEventListener('lostpointercapture', bit(false));
    /* Dokun-seç; klavyede de aynı yol (detail 0) */
    b.addEventListener('click', o => {
      if (o.detail && surukledi) return;
      if (kayit.durum.bitti) return sonGoster();
      sec(no, secili);
    });
  });
  document.addEventListener('contextmenu', o => { if (!o.target.closest('input')) o.preventDefault(); });

  hucreler.forEach((b, i) => {
    b.addEventListener('click', () => {
      if (kayit.durum.bitti) return sonGoster();
      if (secili >= 0 && !kayit.durum.tahta[i]) hamle(secili, i);
    });
    b.addEventListener('pointerenter', o => {
      if (o.pointerType === 'mouse' && secili >= 0 && !suruk) onizle(secili, kayit.durum.tahta[i] ? -1 : i);
    });
    b.addEventListener('focus', () => {
      if (secili >= 0 && b.matches(':focus-visible')) onizle(secili, kayit.durum.tahta[i] ? -1 : i);
    });
  });
  tahta.addEventListener('pointerleave', () => { if (!suruk) onizle(-1, -1); });
  tahta.addEventListener('keydown', o => {
    const i = hucreler.indexOf(document.activeElement);
    const yon = { ArrowLeft: i % 5 ? -1 : 0, ArrowRight: i % 5 < 4 ? 1 : 0, ArrowUp: i > 4 ? -5 : 0, ArrowDown: i < 20 ? 5 : 0 }[o.key];
    if (i < 0 || yon === undefined) return;
    o.preventDefault();
    hucreler[i].tabIndex = -1;
    hucreler[i + yon].tabIndex = 0;
    hucreler[i + yon].focus();
  });

  /* ---------- Ses ---------- */
  const ses = (function () {
    let c = null, hisirti = null;
    function hazir() {
      if (!sesAcik) return null;
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return null;
      try {
        if (!c) c = new A();
        if (c.state !== 'running') c.resume();
      } catch (e) { return null; }
      return c;
    }
    function ton(f, bas, sure, guc, tur) {
      const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + bas;
      o.type = tur || 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(guc, t + .004);
      g.gain.exponentialRampToValueAtTime(.0001, t + sure);
      o.connect(g).connect(c.destination);
      o.start(t); o.stop(t + sure + .02);
    }
    /* Taşın tahtaya değmesi: kısa, süzülmüş hışırtı ve tok bir vuruş */
    function tik(bas, guc, f) {
      if (!hisirti) {
        const n = Math.floor(c.sampleRate * .035);
        hisirti = c.createBuffer(1, n, c.sampleRate);
        const v = hisirti.getChannelData(0);
        for (let i = 0; i < n; i++) v[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 4;
      }
      const s = c.createBufferSource(), z = c.createBiquadFilter(), g = c.createGain();
      s.buffer = hisirti; z.type = 'bandpass'; z.frequency.value = f; z.Q.value = 1.4; g.gain.value = guc;
      s.connect(z).connect(g).connect(c.destination);
      s.start(c.currentTime + bas);
    }
    /* Bütün sesleri tek seferde kurmak büyük perde kare düşürüyordu: her biri çalmadan az önce kurulur */
    function sirada(bas, f) {
      const t = c.currentTime;
      setTimeout(() => { if (sesAcik) f(Math.max(0, bas - (c.currentTime - t))); }, Math.max(0, bas * 1000 - 60));
    }
    const NOTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
    return {
      uyandir: hazir,
      al() { if (hazir()) tik(0, .22, 3400); },
      kon() { if (hazir()) { tik(0, .7, 2100); ton(190, 0, .07, .16); } },
      per(n, seri, duzey) {
        if (!hazir()) return;
        tik(0, .7, 2100);
        const kok = 392 * 2 ** (NOTA[Math.min(Math.max(seri, 1) - 1, 5)] / 12);
        /* Taşların kırılma çıtırtısı */
        for (let i = 0; i < Math.min(n, 6); i++) sirada(.2 + i * .03, t => tik(t, .2 + .03 * Math.min(duzey, 4), 3000 + 500 * i));
        if (duzey > 1) {
          sirada(.2, t => ton(98, t, .28, .16));
          for (const y of [12, 16, 19]) sirada(.1 + n * .055, t => ton(kok * 2 ** (y / 12), t, .5, .05));
        }
        for (let i = 0; i < Math.min(n, NOTA.length); i++) {
          const f = kok * 2 ** (NOTA[i] / 12);
          sirada(.08 + i * .055, t => { ton(f, t, .3, .13); ton(f * 4, t, .07, .03); });
        }
      },
      kutla() { if (hazir()) [0, 4, 7, 12, 16].forEach((y, i) => sirada(.5 + i * .08, t => ton(523 * 2 ** (y / 12), t, i > 3 ? .7 : .3, .09))); },
      bitis() { if (hazir()) { ton(330, 0, .4, .11); ton(247, .17, .6, .11); } }
    };
  })();
  /* Ses motorunu kurmak yavaş telefonda ilk dokunuşu ~80 ms dondurur; açılıştan sonra boşta kurulur */
  addEventListener('load', () => (window.requestIdleCallback || (f => setTimeout(f, 300)))(() => { ses.uyandir(); if (!olcu) olc(); }));
  const titret = d => { try { if (sesAcik && navigator.vibrate) navigator.vibrate(d); } catch (e) { /* desteklenmiyor */ } };
  function sesCiz() { $('ses').setAttribute('aria-pressed', sesAcik); }
  $('ses').addEventListener('click', () => { sesAcik = !sesAcik; yaz('ses', sesAcik); sesCiz(); ses.kon(); });
  /* iPhone sesi ancak dokunuş bitince açar; arama gibi kesintilerden sonra da yeniden uyanır */
  for (const t of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'])
    document.addEventListener(t, () => ses.uyandir(), { capture: true, passive: true });

  /* ---------- Bildirim ve pencereler ---------- */
  let bildirimZaman = 0;
  function bildir(y) {
    $('bildirim').textContent = y;
    $('bildirim').classList.add('var');
    clearTimeout(bildirimZaman);
    bildirimZaman = setTimeout(() => $('bildirim').classList.remove('var'), 1900);
  }

  function anlat(davetli, ders) {
    $('davet').hidden = !davetli;
    if (davetli) $('davet').textContent = 'Arkadaşın ' + sayi(kayit.s) + ' puan yaptı. Aynı elle başlıyorsun. Geçebilir misin?';
    $('ders').hidden = !ders;
    $('anlatTamam').textContent = kayit.durum.hamle ? 'Devam et' : 'Başla';
    if (!$('anlat').open) $('anlat').showModal();
  }
  $('anlat').addEventListener('close', () => yaz('goruldu', true));
  $('anlatTamam').addEventListener('click', () => $('anlat').close());
  $('yardim').addEventListener('click', () => anlat(false, true));

  function sonGoster() {
    const p = kayit.durum.puan, fark = mod === 'meydan' ? p - kayit.s : 0;
    let b = kayit.rekor ? 'Yeni rekor!' : 'Tahta doldu', n = 'En iyi puanın ' + sayi(enIyi);
    if (mod === 'meydan') {
      b = fark > 0 ? 'Hedefi geçtin!' : fark === 0 ? 'Berabere' : 'Hedefe ' + sayi(-fark) + ' puan kaldı';
      n = 'Arkadaşının puanı ' + sayi(kayit.s);
    } else if (kayit.rekor) n = 'Şimdiye kadarki en yüksek puanın';
    $('sonBaslik').textContent = b;
    $('sonPuan').textContent = sayi(p);
    $('sonNot').textContent = n;
    $('adres').hidden = true;
    $('serbeste').hidden = mod === 'serbest';
    eller.forEach(b => animasyonlar(b, a => a.finish()));
    if (!$('son').open) $('son').showModal();
  }
  $('tekrar').addEventListener('click', () => ac(mod, true));
  $('serbeste').addEventListener('click', () => ac('serbest'));
  $('sonKapat').addEventListener('click', () => $('son').close());
  /* Kutunun dışına dokununca da kapanır */
  $('son').addEventListener('click', o => {
    const k = $('son').getBoundingClientRect();
    if (o.target === $('son') && (o.clientX < k.left || o.clientX > k.right || o.clientY < k.top || o.clientY > k.bottom)) $('son').close();
  });
  $('yenile').addEventListener('click', () => {
    if (kayit.durum.bitti) sonGoster();
    else if (kayit.durum.hamle) $('onay').showModal();
    else ac(mod, true);
  });
  $('onayEvet').addEventListener('click', () => ac(mod, true));
  $('onayHayir').addEventListener('click', () => $('onay').close());
  document.querySelectorAll('[data-mod]').forEach(b => b.addEventListener('click', () => { if (b.dataset.mod !== mod) ac(b.dataset.mod); }));

  $('meydanOku').addEventListener('click', async () => {
    const p = kayit.durum.puan;
    const url = location.origin + location.pathname.replace(/index\.html$/, '') + '?t=' + kayit.durum.tohum + '&s=' + p;
    const text = "Per Diz'de " + sayi(p) + ' puan yaptım. Aynı elle başla, geçebilir misin?';
    if (navigator.share) {
      try { await navigator.share({ title: 'Per Diz', text, url }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    try {
      await navigator.clipboard.writeText(text + ' ' + url);
      $('meydanOku').textContent = 'Bağlantı kopyalandı';
      setTimeout(() => { $('meydanOku').textContent = 'Meydan oku'; }, 1900);
    } catch (e) {
      const a = $('adres');
      a.hidden = false; a.value = url; a.focus(); a.select();
    }
  });

  /* ---------- Açılış ---------- */
  const yerlestir = (id, taslar) => { $(id).innerHTML = taslar.map(t => t ? tasHtml(t) : '<i></i>').join(''); };
  yerlestir('tabela', [{ r: 0, s: 'P' }, { r: 0, s: 'E' }, { r: 0, s: 'R' }, null, { r: 2, s: 'D' }, { r: 2, s: 'İ' }, { r: 2, s: 'Z' }]);
  yerlestir('marka', [{ r: 0, s: 'P' }, { r: 0, s: 'E' }, { r: 0, s: 'R' }, null, { r: 2, s: 'D' }, { r: 2, s: 'İ' }, { r: 2, s: 'Z' }]);
  $('sonTabela').innerHTML = $('tabela').innerHTML;
  yerlestir('ornek1', [{ r: 0, s: 2 }, { r: 0, s: 3 }, { r: 0, s: 4 }]);
  yerlestir('ornek2', [{ r: 0, s: 5 }, { r: 1, s: 5 }, { r: 2, s: 5 }]);

  enIyi = kayitliEnIyi();
  sesAcik = oku('ses') !== false;
  sesCiz();

  const davet = linktekiMeydan();
  let yeniDavet = false;
  if (davet) {
    const m = oku('meydan');
    yeniDavet = !(saglam(m) && m.t === davet.t && m.s === davet.s);
    if (yeniDavet) yaz('meydan', { t: davet.t, s: davet.s, durum: P.yeni(davet.t) });
    /* Depolama kapalıysa link yine de çalışsın */
    if (!oku('meydan')) { mod = 'meydan'; kayit = { t: davet.t, s: davet.s, durum: P.yeni(davet.t) }; modCiz(); ciz(); }
  }
  if (!kayit) {
    const m = davet ? 'meydan' : oku('mod');
    ac(['serbest', 'gunluk', 'meydan'].includes(m) ? m : 'serbest');
  }
  const ilk = oku('goruldu') !== true;
  if (ilk || yeniDavet) anlat(yeniDavet, ilk);

  /* Gece yarısını geçen açık sekme: başlanmamış günlük oyun yeni güne geçer */
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return surukBitir(false);
    if (mod === 'gunluk' && kayit.gun !== bugun() && !kayit.durum.hamle) ac('gunluk');
  });

  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !['localhost', '127.0.0.1'].includes(location.hostname))
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { /* çevrimdışı destek yok */ }));
})();
