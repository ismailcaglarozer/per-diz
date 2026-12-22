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
  function doldur(b, t) {
    const a = t ? t.r + '-' + t.s : '';
    if (b.dataset.tas === a) return;
    b.dataset.tas = a;
    b.innerHTML = t ? tasHtml(t) : '';
  }
  function ciz() {
    const d = kayit.durum;
    d.tahta.forEach((t, i) => {
      const b = hucreler[i];
      doldur(b, t);
      b.classList.toggle('bos', !t);
      b.setAttribute('aria-label', (Math.floor(i / 5) + 1) + '. satır ' + (i % 5 + 1) + '. sütun, ' + (t ? tasAdi(t) : 'boş'));
    });
    d.el.forEach((t, i) => {
      const b = eller[i];
      doldur(b, t);
      b.disabled = !t;
      b.classList.toggle('sec', i === secili);
      b.setAttribute('aria-pressed', i === secili);
      b.setAttribute('aria-label', t ? tasAdi(t) : 'boş yer');
    });
    tahta.classList.toggle('secili', secili >= 0);
    $('seri').hidden = !(d.seri > 1);
    $('seri').textContent = 'Seri ' + d.seri;
    $('hedefAd').textContent = mod === 'meydan' ? 'Hedef' : 'En iyi';
    $('hedefSayi').textContent = sayi(mod === 'meydan' ? kayit.s : enIyi);
    document.querySelectorAll('[data-mod]').forEach(b => {
      b.setAttribute('aria-pressed', b.dataset.mod === mod);
      if (b.dataset.mod === 'meydan') b.hidden = mod !== 'meydan' && !oku('meydan');
    });
  }

  let puanKare = 0, puanGorunen = 0;
  function puanYaz(hedef, akarak) {
    cancelAnimationFrame(puanKare);
    const bas = puanGorunen, t0 = performance.now();
    const goster = n => { puanGorunen = n; $('puan').textContent = sayi(n); $('puan').classList.toggle('uzun', n > 99999); };
    if (!akarak || sade.matches) return goster(hedef);
    (function adim() {
      const o = Math.min(1, (performance.now() - t0) / 420);
      goster(Math.round(bas + (hedef - bas) * (1 - (1 - o) ** 3)));
      if (o < 1) puanKare = requestAnimationFrame(adim);
    })();
  }

  const oynat = (e, kareler, sure, ek) => sade.matches || !e.animate ? null
    : e.animate(kareler, Object.assign({ duration: sure, easing: 'cubic-bezier(.2,.8,.3,1)' }, ek));

  const animasyonlar = (b, f) => {
    if (b.firstChild && b.firstChild.getAnimations) b.firstChild.getAnimations().forEach(f);
  };

  function dagit() {
    eller.forEach((b, i) => {
      if (b.firstChild) oynat(b.firstChild, [{ transform: 'translateY(-45%)', opacity: 0 }, { transform: 'none', opacity: 1 }], 220, { delay: 60 * i, fill: 'backwards' });
    });
  }

  /* ---------- Önizleme ---------- */
  let hedef = -1;
  function onizle(elNo, h) {
    if (h === hedef) return;
    if (hedef >= 0) {
      const b = hucreler[hedef];
      b.classList.remove('golge');
      if (!kayit.durum.tahta[hedef]) { b.innerHTML = ''; b.dataset.tas = ''; }
      hucreler.forEach(x => x.classList.remove('parlak'));
    }
    hedef = h;
    if (h < 0) return;
    const t = kayit.durum.el[elNo];
    doldur(hucreler[h], t);
    hucreler[h].classList.add('golge');
    for (const i of P.dene(kayit.durum, elNo, h) || []) hucreler[i].classList.add('parlak');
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
    if (d.puan > enIyi) {
      if (enIyi > 0) kayit.rekor = true;
      enIyi = d.puan;
      yaz('eniyi', enIyi);
    }
    const hedefGecildi = mod === 'meydan' && once.puan <= kayit.s && d.puan > kayit.s;
    yaz(mod, kayit);

    secili = -1;
    ciz();
    puanYaz(d.puan, true);
    if (once.el.filter(Boolean).length === 1 && !d.bitti) dagit();

    const silinen = c.patlayan;
    if (!silinen.length) {
      konus(hucreler[h].firstChild, nereden);
      ses.kon();
      titret(8);
    } else {
      patlat(once, tas, h, c, nereden);
      ses.per(silinen.length, d.seri);
      titret([8, 50, 18]);
    }
    if (hedefGecildi) sonra(700, () => bildir('Hedefi geçtin!'));
    $('duyuru').textContent = silinen.length ? silinen.length + ' taş silindi, ' + c.kazanilan + ' puan. Toplam ' + d.puan : tasAdi(tas) + ' kondu';
    if (d.bitti) sonra(900, () => { ses.bitis(); sonGoster(); });
    return true;
  }

  /* Bırakıldığı yerden yuvasına oturma */
  function konus(e, nereden) {
    if (!e) return;
    const k = e.getBoundingClientRect();
    const ilk = nereden
      ? 'translate(' + (nereden.left + nereden.width / 2 - k.left - k.width / 2) + 'px,' + (nereden.top + nereden.height / 2 - k.top - k.height / 2) + 'px) scale(1.08)'
      : 'translateY(-14%) scale(1.06)';
    oynat(e, [{ transform: ilk }, { transform: 'scale(.965)', offset: .72 }, { transform: 'none' }], 170);
  }

  function patlat(once, tas, h, c, nereden) {
    const uzak = i => Math.abs(i % 5 - h % 5) + Math.abs(Math.floor(i / 5) - Math.floor(h / 5));
    let sx = 0, sy = 0;
    for (const i of c.patlayan) {
      const b = hucreler[i], t = i === h ? tas : once.tahta[i];
      const e = document.createElement('span');
      e.className = 'tas kopya';
      e.innerHTML = T.svg(t.r, t.s);
      e.style.left = b.offsetLeft + 'px'; e.style.top = b.offsetTop + 'px';
      tahta.append(e);
      sx += b.offsetLeft + b.offsetWidth / 2; sy += b.offsetTop + b.offsetHeight / 2;
      if (i === h) konus(e, nereden);
      const bekle = 150 + 45 * uzak(i);
      oynat(e, [
        { transform: 'none', opacity: 1 },
        { transform: 'translateY(-16%) scale(1.1)', opacity: 1, offset: .4, easing: 'cubic-bezier(.5,0,.9,.5)' },
        { transform: 'translateY(6%) scale(.3)', opacity: 0 }
      ], 330, { delay: bekle, fill: 'forwards' });
      sonra(sade.matches ? 380 : bekle + 330, () => e.remove());
    }
    const n = c.patlayan.length, a = document.createElement('div');
    a.className = 'arti';
    a.textContent = '+' + sayi(c.kazanilan);
    const ek = c.gruplar && c.gruplar.length > 1 ? c.gruplar.length + ' per birden' : c.durum.seri > 1 ? 'Seri ' + c.durum.seri : '';
    if (ek) { const k = document.createElement('small'); k.textContent = ek; a.append(k); }
    /* Kenarda taşmasın */
    const g = tahta.clientWidth;
    a.style.left = Math.min(g * .78, Math.max(g * .22, sx / n)) + 'px';
    a.style.top = Math.max(hucreler[0].offsetHeight * .6, sy / n) + 'px';
    tahta.append(a);
    oynat(a, [
      { transform: 'translate(-50%,-20%) scale(.6)', opacity: 0 },
      { transform: 'translate(-50%,-50%) scale(1.06)', opacity: 1, offset: .22 },
      { transform: 'translate(-50%,-55%) scale(1)', opacity: 1, offset: .7 },
      { transform: 'translate(-50%,-95%) scale(1)', opacity: 0 }
    ], 1000, { delay: 240, fill: 'both' });
    sonra(1240, () => a.remove());
  }

  /* ---------- Sürükleme ---------- */
  let suruk = null, surukledi = false;

  function surukBasla(o) {
    const s = suruk, b = eller[s.no], k = b.getBoundingClientRect();
    s.basladi = surukledi = true;
    s.en = k.width; s.boy = k.height;
    s.dx = k.left - s.x0; s.dy = k.top - s.y0;
    /* Dokunmada taş parmağın üstüne çıkar: alt kenarı parmaktan biraz yukarıda durur */
    s.kaldir = o.pointerType === 'mouse' ? 0 : -(s.boy + s.dy + 22);
    s.merkez = hucreler.map(h => { const r = h.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    s.ist = istaka.getBoundingClientRect(); s.elUst = k.top;
    s.t0 = performance.now();
    s.secili = secili;
    secili = -1; ciz();
    /* Süren dağıtma/dönme canlandırması asıl taşı görünür tutmasın */
    animasyonlar(b, a => a.cancel());
    ucan.innerHTML = T.svg(kayit.durum.el[s.no].r, kayit.durum.el[s.no].s);
    ucan.hidden = false;
    b.classList.add('kalkti');
    document.documentElement.classList.add('suruk');
    ses.al();
    (function kare() {
      if (suruk !== s) return;
      const o2 = sade.matches ? 1 : Math.min(1, (performance.now() - s.t0) / 110);
      const y = 1 - (1 - o2) ** 2;
      ucan.style.transform = 'translate(' + (s.x + s.dx) + 'px,' + (s.y + s.dy + s.kaldir * y) + 'px) scale(' + (1 + .08 * y) + ')';
      requestAnimationFrame(kare);
    })();
  }
  function hedefBul(s) {
    /* Parmak hâlâ (ya da yeniden) ıstakadaysa: titrek dokunuş taş koymasın, vazgeçilebilsin */
    if (s.kaldir && s.y >= s.elUst && s.x >= s.ist.left && s.x <= s.ist.right) return -1;
    const x = s.x + s.dx + s.en / 2, y = s.y + s.dy + s.kaldir + s.boy / 2;
    let en = .85, sec = -1;
    s.merkez.forEach((m, i) => {
      if (kayit.durum.tahta[i]) return;
      /* Üstünde durulan hücre biraz yapışkan: sınırda titremez */
      const u = Math.hypot((x - m[0]) / s.en, (y - m[1]) / s.boy) - (i === hedef ? .1 : 0);
      if (u < en) { en = u; sec = i; }
    });
    return sec;
  }
  /* Sürüklemeyi iz bırakmadan kapatır; uçan taşın son yerini döndürür */
  function surukBirak() {
    const s = suruk;
    suruk = null;
    if (!s || !s.basladi) return null;
    const k = ucan.getBoundingClientRect();
    ucan.hidden = true;
    eller[s.no].classList.remove('kalkti');
    document.documentElement.classList.remove('suruk');
    return k;
  }
  function surukBitir(koy) {
    const s = suruk;
    if (!s) return;
    const h = koy && s.basladi ? hedefBul(s) : -1;
    const k = surukBirak();
    if (!k) return;
    if (h >= 0 && hamle(s.no, h, k)) return;
    onizle(-1, -1);
    /* Istakada biten kısa, hızlı kayma aslında titrek bir dokunuş */
    if (koy && s.kaldir && performance.now() - s.t0 < 300 && Math.hypot(s.x - s.x0, s.y - s.y0) < 28) sec(s.no, s.secili);
    const e = eller[s.no].firstChild;
    if (!e) return;
    const y = e.getBoundingClientRect();
    oynat(e, [{ transform: 'translate(' + (k.left - y.left) + 'px,' + (k.top - y.top) + 'px) scale(1.08)', zIndex: 9 }, { transform: 'none', zIndex: 9 }], 220);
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
      if (suruk || !o.isPrimary || o.button || !kayit.durum.el[no] || kayit.durum.bitti) return;
      suruk = { id: o.pointerId, no, x0: o.clientX, y0: o.clientY, x: o.clientX, y: o.clientY, basladi: false };
      try { b.setPointerCapture(o.pointerId); } catch (e) { /* işaretçi artık yok */ }
    });
    b.addEventListener('pointermove', o => {
      const s = suruk;
      if (!s || o.pointerId !== s.id) return;
      s.x = o.clientX; s.y = o.clientY;
      if (!s.basladi && Math.hypot(s.x - s.x0, s.y - s.y0) > (o.pointerType === 'mouse' ? 7 : 12)) surukBasla(o);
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
    let c = null;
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
      const n = Math.floor(c.sampleRate * .035), b = c.createBuffer(1, n, c.sampleRate), v = b.getChannelData(0);
      for (let i = 0; i < n; i++) v[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 4;
      const s = c.createBufferSource(), z = c.createBiquadFilter(), g = c.createGain();
      s.buffer = b; z.type = 'bandpass'; z.frequency.value = f; z.Q.value = 1.4; g.gain.value = guc;
      s.connect(z).connect(g).connect(c.destination);
      s.start(c.currentTime + bas);
    }
    const NOTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
    return {
      uyandir: hazir,
      al() { if (hazir()) tik(0, .22, 3400); },
      kon() { if (hazir()) { tik(0, .7, 2100); ton(190, 0, .07, .16); } },
      per(n, seri) {
        if (!hazir()) return;
        tik(0, .7, 2100);
        const kok = 392 * 2 ** (Math.min(Math.max(seri, 1) - 1, 5) / 12);
        for (let i = 0; i < Math.min(n, NOTA.length); i++) {
          const f = kok * 2 ** (NOTA[i] / 12);
          ton(f, .14 + i * .065, .3, .13); ton(f * 4, .14 + i * .065, .07, .03);
        }
      },
      bitis() { if (hazir()) { ton(330, 0, .4, .11); ton(247, .17, .6, .11); } }
    };
  })();
  const titret = d => { try { if (navigator.vibrate) navigator.vibrate(d); } catch (e) { /* desteklenmiyor */ } };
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
    if (davetli) $('davet').textContent = 'Arkadaşın ' + sayi(kayit.s) + ' puan yaptı. Aynı taşlar sende. Geçebilir misin?';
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
    const text = "Per Diz'de " + sayi(p) + ' puan yaptım. Aynı taşlarla geçebilir misin?';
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
    if (!oku('meydan')) { mod = 'meydan'; kayit = { t: davet.t, s: davet.s, durum: P.yeni(davet.t) }; ciz(); }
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
