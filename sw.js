/* bashlab service worker – sajt radi i offline. Samo za glavnu stranicu (ne dira igre/fit/armory). */
const V = 'bashlab-v74';
const CORE = ['./', 'index.html', 'store/app.css?v=1', 'store/app.js?v=2', 'store/data.js?v=2', 'store/sajt.js?v=2', 'store/let.js?v=2', 'assets/vendor/gsap/gsap.min.js?v=3151', 'assets/vendor/gsap/ScrollTrigger.min.js?v=3151', 'assets/vendor/gsap/SplitText.min.js?v=3151', 'assets/projects.js?v=42', 'store/fonts/inter.woff2', 'manifest.webmanifest', 'assets/icons/icon-192.png', 'assets/icons/logo.svg',
  'store/icons/airmouse.svg', 'store/icons/aktivnost.svg', 'store/icons/armory.svg', 'store/icons/auto.svg', 'store/icons/bashmouse.svg', 'store/icons/bashtalk.svg', 'store/icons/battery.svg', 'store/icons/deutsch.svg', 'store/icons/electro.svg', 'store/icons/fit.svg', 'store/icons/fpv.svg', 'store/icons/frame.svg', 'store/icons/igre.svg', 'store/icons/metar.svg', 'store/icons/penmouse.svg', 'store/icons/play.svg', 'store/icons/rok.svg', 'store/icons/spoj.svg', 'store/icons/tonal.svg', 'store/icons/zvucnik.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  const own = u.origin === location.origin;
  // podaplikacije, APK i statistika idu uvijek na mrežu
  if (own && /^\/(igre|fit|bashtalk|armory|ne-ljuti-se|bash-electro|metar|zvucnik|deutsch|melisa|ponuda|spoj|tonal|tools|fpv|racun|rok|auto|aktivnost|penmouse|airmouse|bashmouse|play|battery|frame|dev)\//.test(u.pathname)) return;
  if (own && /^\/data\//.test(u.pathname)) return;
  if (/\.(apk|exe|mp4)$/i.test(u.pathname) || u.hostname.endsWith('goatcounter.com') || u.hostname === 'gc.zgo.at' || u.hostname === 'api.github.com') return;
  // stranica: prvo mreža (svježe), pa keš ako si offline
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(res => { const c = res.clone(); caches.open(V).then(k => k.put('./', c)); return res; }).catch(() => caches.match('./')));
    return;
  }
  // slike, css, js, fontovi: keš pa osvježi u pozadini
  if (own || /fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net/.test(u.hostname)) {
    e.respondWith(caches.match(r).then(hit => {
      const net = fetch(r).then(res => { if (res.ok || res.type === 'opaque') { const c = res.clone(); caches.open(V).then(k => k.put(r, c)); } return res; }).catch(() => hit);
      return hit || net;
    }));
  }
});
