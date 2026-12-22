/* Silme efektleri: tek tuval. Çizim yalnız canlı parça varken döner; boşta hiçbir kare istemez. */
(function () {
  'use strict';
  const PAY = 36; /* tahtanın dışına taşan pay (px) */
  const KREM = '#F8F0DD', KENAR = '#CDB88C', ISIK = '#F4C65A';
  const ENCOK = 260;
  const HIZ = 1.45; /* bütün efekt bu kadar hızlı akar */

  window.Efekt = function (tahta) {
    const tuval = document.createElement('canvas');
    tuval.className = 'efekt';
    tuval.setAttribute('aria-hidden', 'true');
    const c = tuval.getContext('2d');
    let en = 0, boy = 0, oran = 1, serit = null, parca = [], saat = 0, son = 0, kare = 0;
    if (c) tahta.append(tuval);

    /* Boyut yalnız değişince ayrılır; oyun sırasında bellek ayırmasın diye açılışta çağrılır */
    function hazirla(o) {
      const e = o.en + 2 * PAY, b = o.boy + 2 * PAY;
      if (!c || (e === en && b === boy)) return;
      en = e; boy = b;
      oran = Math.min(window.devicePixelRatio || 1, 1.5);
      tuval.width = Math.ceil(en * oran); tuval.height = Math.ceil(boy * oran);
      tuval.style.width = en + 'px'; tuval.style.height = boy + 'px';
      if (!serit) {
        serit = document.createElement('canvas');
        serit.width = 8; serit.height = 64;
        const s = serit.getContext('2d'), g = s.createLinearGradient(0, 0, 0, 64);
        g.addColorStop(0, 'rgba(244,198,90,0)'); g.addColorStop(.28, 'rgba(244,198,90,.75)');
        g.addColorStop(.5, 'rgba(255,250,235,1)');
        g.addColorStop(.72, 'rgba(244,198,90,.75)'); g.addColorStop(1, 'rgba(244,198,90,0)');
        s.fillStyle = g; s.fillRect(0, 0, 8, 64);
      }
      /* İlk çizimin kurulum maliyeti ilk per'e kalmasın */
      yerlestir(0, 0, 0, 1);
      c.drawImage(serit, 0, 0, 2, 2);
      sil();
    }
    const yerlestir = (x, y, aci, olcek) => {
      const k = Math.cos(aci) * olcek * oran, s = Math.sin(aci) * olcek * oran;
      c.setTransform(k, s, -s, k, (x + PAY) * oran, (y + PAY) * oran);
    };
    function sil() { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, tuval.width, tuval.height); }
    const r = (a, b) => a + Math.random() * (b - a);
    const ekle = p => { if (parca.length < ENCOK) { p.dogum += saat; parca.push(p); } };

    /* Kırık: konumu yaşından hesaplanır, kare hızı değişse de yolu aynı kalır */
    const kirik = (x, y, vx, vy, g, b, renk, dogum, omur, ince) => ekle({
      tur: 0, x, y, vx, vy, g, b, renk, dogum, omur, ince, aci: 0, don: r(-9, 9), yer: r(500, 760),
      k: [r(0, .3), r(0, .3), r(0, .3), r(0, .3)]
    });

    function ciz(p, yas) {
      const o = yas / p.omur;
      if (p.tur === 0) {
        const t = yas / 1000, f = (1 - Math.exp(-3 * t)) / 3;
        yerlestir(p.x + p.vx * f, p.y + p.vy * f + p.yer * t * t / 2, p.aci + p.don * t, o < .55 ? 1 : 1 - (o - .55) / .45);
        const w = p.g / 2, h = p.b / 2, k = p.k;
        const yol = d => {
          c.beginPath();
          c.moveTo(-w + p.g * k[0], -h + d); c.lineTo(w, -h + p.b * k[1] + d);
          c.lineTo(w - p.g * k[2], h + d); c.lineTo(-w, h - p.b * k[3] + d);
          c.fill();
        };
        if (!p.ince) { c.fillStyle = KENAR; yol(2); }
        c.fillStyle = p.renk; yol(0);
      } else if (p.tur === 1) {
        /* Işık: konan taştan iki yana açılır, sonra incelerek söner */
        const a = Math.min(1, yas / 130), ac = 1 - (1 - a) ** 3, sn = Math.max(0, (yas - 130) / (p.omur - 130));
        const bas = p.m + (p.bas - p.m) * ac, uc = p.m + (p.son - p.m) * ac, kal = p.kal * (1 - sn * .85);
        yerlestir(p.dik ? p.orta : 0, p.dik ? 0 : p.orta, p.dik ? Math.PI / 2 : 0, 1);
        c.globalAlpha = .9 * (1 - sn);
        c.drawImage(serit, bas, -kal / 2, uc - bas, kal);
        c.globalAlpha = 1;
      } else if (p.tur === 2) {
        const a = 1 - (1 - o) ** 3;
        /* Tahtanın dışında kesik görünmesin */
        yerlestir(0, 0, 0, 1);
        c.save(); c.beginPath(); c.rect(0, 0, en - 2 * PAY, boy - 2 * PAY); c.clip();
        c.globalAlpha = (1 - o) * .8; c.strokeStyle = ISIK; c.lineWidth = 1 + 6 * (1 - o);
        c.beginPath(); c.arc(p.x, p.y, p.cap * (.15 + .85 * a), 0, 6.2832); c.stroke();
        c.restore();
      } else {
        yerlestir(p.x, p.y, 0, .8 + .2 * Math.min(1, o * 3));
        c.globalAlpha = .6 * (o < .2 ? o * 5 : (1 - o) / .8);
        c.fillStyle = ISIK; c.fillRect(-p.g / 2, -p.b / 2, p.g, p.b);
        c.globalAlpha = 1;
      }
    }
    function adim(simdi) {
      saat += Math.min(50, Math.max(0, simdi - son)) * HIZ; son = simdi;
      sil();
      let n = 0;
      for (const p of parca) {
        const yas = saat - p.dogum;
        if (yas >= p.omur) continue;
        parca[n++] = p;
        if (yas >= 0) ciz(p, yas);
      }
      parca.length = n;
      if (n) kare = requestAnimationFrame(adim);
      else temizle();
    }
    function baslat() {
      if (kare || !parca.length) return;
      son = performance.now();
      tuval.style.visibility = 'visible';
      kare = requestAnimationFrame(adim);
    }
    function temizle() {
      cancelAnimationFrame(kare);
      kare = 0; parca = [];
      if (!c || !en) return;
      sil();
      tuval.style.visibility = 'hidden';
    }

    /* taslar: [{x, y, en, boy, renk, bekle}], hatlar: hücre numarası dizileri, yer: hücre ölçüleri */
    function patlat(taslar, hatlar, yer, h, duzey) {
      if (!c || !en) return;
      const guc = 1 + .16 * Math.min(duzey, 5);
      for (const g of hatlar) {
        const a = yer[g[0]], z = yer[g[g.length - 1]], dik = g[1] - g[0] > 1, m = yer[h];
        /* Büyük perlerde ışık bütün satırı ya da sütunu geçer */
        const tas = duzey > 1, ilk = yer[0], uc = yer[24];
        ekle({
          tur: 1, dogum: 60, omur: 330 + 30 * Math.min(duzey, 5), dik, kal: (dik ? a.en : a.boy) * (.8 + .08 * Math.min(duzey, 5)),
          orta: dik ? a.x + a.en / 2 : a.y + a.boy / 2,
          m: dik ? m.y + m.boy / 2 : m.x + m.en / 2,
          bas: dik ? (tas ? ilk.y - 24 : a.y - 6) : (tas ? ilk.x - 24 : a.x - 6),
          son: dik ? (tas ? uc.y + uc.boy + 24 : z.y + z.boy + 6) : (tas ? uc.x + uc.en + 24 : z.x + z.en + 6)
        });
      }
      const satir = duzey > 0 ? 4 : 3, kivilcim = 3 + Math.min(duzey, 4);
      for (const t of taslar) {
        const ox = t.x + t.en / 2, oy = t.y + t.boy / 2, pg = t.en / 3, pb = t.boy / satir;
        for (let i = 0; i < 3; i++) for (let j = 0; j < satir; j++) {
          const x = t.x + (i + .5) * pg, y = t.y + (j + .5) * pb;
          kirik(x, y, (x - ox) * r(5, 9) * guc, ((y - oy) * r(3, 6) - r(60, 170)) * guc,
            pg * .86, pb * .86, i === 1 && j < satir - 1 ? t.renk : KREM, t.bekle, r(430, 620) + 40 * duzey);
        }
        for (let i = 0; i < kivilcim; i++) {
          const a = r(0, 6.2832), v = r(160, 330) * guc, b = t.en * r(.06, .12);
          kirik(ox, oy, Math.cos(a) * v, Math.sin(a) * v - 60, b, b, i % 2 ? ISIK : t.renk, t.bekle, r(380, 640) + 40 * duzey, true);
        }
      }
      if (duzey > 1) for (let i = 0; i < (duzey > 3 ? 2 : 1); i++)
        ekle({ tur: 2, x: yer[h].x + yer[h].en / 2, y: yer[h].y + yer[h].boy / 2, cap: en * (.3 + .06 * Math.min(duzey, 5)), dogum: 190 + 110 * i, omur: 480 });
      baslat();
    }
    /* Tahta boşalınca hücreler ortadan dışa parlar; rekorda taş kırıkları yağar */
    function kutla(bos, yer, renkler) {
      if (!c || !en) return;
      if (bos) yer.forEach((y, i) => {
        const x = y.x + y.en / 2, d = 260 + 65 * Math.hypot(i % 5 - 2, Math.floor(i / 5) - 2);
        ekle({ tur: 3, x, y: y.y + y.boy / 2, g: y.en, b: y.boy, dogum: d, omur: 420 });
        for (let k = 0; k < 2; k++)
          kirik(x, y.y + y.boy / 2, r(-130, 130), r(-420, -200), y.en * .16, y.en * .2, k ? renkler[i % renkler.length] : KREM, d + 60, r(800, 1150), true);
      });
      else for (let i = 0; i < 64; i++)
        kirik(r(0, en - 2 * PAY), -PAY, r(-60, 60), r(20, 260), yer[0].en * r(.12, .2), yer[0].en * r(.14, .24),
          i % 3 ? (i % 3 > 1 ? ISIK : KREM) : renkler[i % renkler.length], 200 + r(0, 420), r(950, 1350), true);
      baslat();
    }
    return { hazirla, patlat, kutla, temizle, HIZ };
  };
})();
