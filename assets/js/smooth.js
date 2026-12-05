/* =====================================================================
   bashlab glatki skrol — isti princip kao Lenis (Apple/Awwwards sajtovi)
   - točkić miša ne skače po 100px nego klizi do cilja (lerp)
   - glatko je na 60, 120 i 144 Hz (računa se po stvarnom vremenu frejma)
   - telefon, touchpad-pinch, tastatura i scrollbar ostaju nativni
   - unutrašnji prozori koji se sami skrolaju (meni, galerije, dijalozi) rade normalno
   ===================================================================== */
(function () {
  var fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  var reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  var root = document.documentElement;
  var LERP = 0.1;          // koliko se po frejmu (na 60 Hz) približi cilju — kao Lenis
  var target = scrollY, cur = scrollY, raf = 0, lastT = 0, idle = 0;

  // klasa "scrolling": dok se skrola, kartice ne reaguju na hover (nema skupih animacija ispod miša)
  function busy() {
    if (!root.classList.contains('scrolling')) root.classList.add('scrolling');
    clearTimeout(idle);
    idle = setTimeout(function () { root.classList.remove('scrolling'); }, 160);
  }
  function max() { return root.scrollHeight - innerHeight; }
  function clamp(v) { return Math.max(0, Math.min(max(), v)); }

  function frame(now) {
    var dt = lastT ? Math.min(64, now - lastT) : 16.67; lastT = now;
    var k = 1 - Math.pow(1 - LERP, dt / 16.67);
    target = clamp(target);
    cur += (target - cur) * k;
    if (Math.abs(target - cur) < 0.4) cur = target;
    window.scrollTo({ top: cur, behavior: 'instant' });
    if (cur !== target) raf = requestAnimationFrame(frame);
    else { raf = 0; lastT = 0; }
  }
  function start() { if (!raf) { lastT = 0; raf = requestAnimationFrame(frame); } }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; lastT = 0; }

  // može li neki unutrašnji element sam da se skrola u tom smjeru? onda ga ne diramo
  function inner(el, dy) {
    for (; el && el !== document.body && el !== root; el = el.parentElement) {
      if (el.hasAttribute && el.hasAttribute('data-native-scroll')) return true;
      if (el.scrollHeight <= el.clientHeight + 1) continue;
      var oy = getComputedStyle(el).overflowY;
      if (oy !== 'auto' && oy !== 'scroll') continue;
      if (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
    }
    return false;
  }

  function onWheel(e) {
    if (e.ctrlKey || e.defaultPrevented) return;                       // zoom / pinch
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;               // vodoravno (galerije)
    if (document.querySelector('dialog[open]')) return;                // otvoren dijalog
    if (root.classList.contains('noscroll') || getComputedStyle(document.body).overflow === 'hidden') return;
    var dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
    if (inner(e.target, dy)) return;
    e.preventDefault();
    if (!raf) { cur = scrollY; target = scrollY; }
    target = clamp(target + dy);
    busy();
    start();
  }

  // skrol koji nije naš (tastatura, scrollbar, link, kod sajta) → samo se uskladi
  function onScroll() {
    busy();
    if (Math.abs(scrollY - cur) > 2) { stop(); cur = target = scrollY; }
  }

  // glatko do broja ili elementa (poštuje scroll-padding-top za fiksni header)
  function to(dest) {
    var y = dest;
    if (dest && dest.getBoundingClientRect) {
      var pad = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
      y = dest.getBoundingClientRect().top + scrollY - pad;
    }
    y = clamp(+y || 0);
    if (!enabled) { window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' }); return; }
    if (!raf) cur = scrollY;
    target = y; busy(); start();
  }

  var enabled = fine && !reduce;
  window.BLScroll = { to: to, enabled: enabled };
  if (!enabled) return;
  root.classList.add('ss');
  addEventListener('wheel', onWheel, { passive: false });
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', function () { target = clamp(target); });
})();
