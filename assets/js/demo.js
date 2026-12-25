/* bashlab – pušta video aplikacije samo dok je na ekranu. Ko je isključio animacije ili štedi podatke, vidi sliku. */
(() => {
  'use strict';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator.connection && navigator.connection.saveData) || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(es => es.forEach(e => {
    const v = e.target;
    if (!e.isIntersecting) { v.pause(); return; }
    if (!v.src) v.src = v.dataset.src;
    const p = v.play(); if (p) p.catch(() => {});
  }), { threshold: .35 });
  const scan = () => { io.disconnect(); document.querySelectorAll('.vid video').forEach(v => io.observe(v)); };
  document.addEventListener('bl:render', scan);
  scan();
})();
