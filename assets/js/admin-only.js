/* bashlab · sadržaj samo za admine.
   - Elementi s atributom data-admin-only vide se tek kad se potvrdi da je prijavljen admin
     (CSS ih krije dok <html> nema klasu is-admin).
   - Stranica s <html data-admin-gate> sve ostale vraća na početnu.
   Ubaci poslije bash-chat.js:  <script src="/assets/js/admin-only.js?v=1" defer></script>
   Napomena: GitHub Pages je statičan hosting, pa ovo krije sadržaj od posjetilaca,
   ali fajlovi su i dalje javni za onoga ko zna tačnu adresu ili gleda repo. */
(function () {
  'use strict';
  const root = document.documentElement;
  const gate = root.hasAttribute('data-admin-gate');
  const BASE = new URL('../../', (document.currentScript && document.currentScript.src) || location.href).href;
  const deny = () => { if (gate) location.replace(BASE); };
  const allow = () => root.classList.add('is-admin');

  // bez Supabase sesije u pregledniku nema ni admina, pa ništa i ne učitavamo
  let hasSession = false;
  try { hasSession = Object.keys(localStorage).some(k => /^sb-.+-auth-token$/.test(k)); } catch (e) {}
  if (!hasSession) return deny();

  const load = src => new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.onload = res; s.onerror = () => rej(new Error('load ' + src));
    document.head.append(s);
  });
  // bash-chat.js obično već učitava Supabase i auth.js, pa ga prvo malo sačekamo
  const waitBash = ms => new Promise(res => {
    const t0 = Date.now();
    (function tick() { if (window.Bash || Date.now() - t0 > ms) return res(window.Bash); setTimeout(tick, 100); })();
  });

  (async () => {
    try {
      let B = await waitBash(window.__bashChat ? 8000 : 0);
      if (!B) {
        if (!window.supabase) await load(BASE + 'assets/vendor/supabase-js-2.120.0.min.js');
        if (!window.BASH_SUPABASE) await load(BASE + 'assets/js/supabase-config.js?v=1');
        if (!window.Bash) await load(BASE + 'assets/js/auth.js?v=3');
        B = window.Bash;
      }
      const m = B && await B.meOnce();
      const p = m && m.profile;
      if (p && !p.banned && p.role === 'admin') allow(); else deny();
    } catch (e) { deny(); }
  })();
})();
