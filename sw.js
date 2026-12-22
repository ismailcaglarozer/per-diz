/* site/ içinde herhangi bir dosya (cekirdek.js dahil) değişince SURUM'ü artır. */
const SURUM = 'perdiz-v4';
const DOSYALAR = ['./', 'stil.css', 'cekirdek.js', 'tas.js', 'efekt.js', 'oyun.js', 'manifest.webmanifest',
  'simge.svg', 'ikon-192.png', 'ikon-512.png', 'ikon-maske-512.png', 'ikon-apple.png'];

self.addEventListener('install', o => {
  o.waitUntil(caches.open(SURUM)
    .then(k => k.addAll(DOSYALAR.map(d => new Request(d, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', o => {
  /* Aynı adreste başka oyunların önbellekleri de var: yalnız kendi eskilerimizi sil. */
  o.waitUntil(caches.keys()
    .then(l => Promise.all(l.filter(a => a.startsWith('perdiz-') && a !== SURUM).map(a => caches.delete(a))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', o => {
  const i = o.request;
  if (i.method !== 'GET' || !i.url.startsWith(self.registration.scope)) return;
  o.respondWith((async () => {
    const k = await caches.open(SURUM);
    const yol = new URL(i.url).pathname;
    const kok = new URL(self.registration.scope).pathname;
    const sayfa = i.mode === 'navigate' && (yol === kok || yol === kok + 'index.html');
    const anahtar = sayfa ? kok : yol;
    const eldeki = await k.match(anahtar);
    if (eldeki) return eldeki;
    /* Aynı adresteki başka bir uygulama önbelleği silmiş olabilir: ağdan alıp yeniden doldur */
    const r = await fetch(i);
    if (r.ok && !r.redirected) o.waitUntil(k.put(anahtar, r.clone()).catch(() => { /* yer yok */ }));
    return r;
  })());
});
