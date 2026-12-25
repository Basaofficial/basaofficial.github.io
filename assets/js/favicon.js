/* bashlab – favicon kao logo: flaska se okrene pa miruje.
   Preglednici ne puštaju animirani SVG kao favicon, pa se sličice crtaju ovdje. Safari zadrži mirnu ikonu. */
(() => {
  'use strict';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'); if (!x || !window.Path2D) return;
  const box = new Path2D(), flask = new Path2D('M29 19v10L19 46.5Q17 52 23 52H41Q47 52 45 46.5L35 29V19M26 19H38'), mark = new Path2D('M25.5 39.5l4 3-4 3M32 45.6h6');
  if (box.roundRect) box.roundRect(3, 3, 58, 58, 15); else box.rect(3, 3, 58, 58);
  const draw = a => {
    x.clearRect(0, 0, 64, 64); x.lineCap = x.lineJoin = 'round';
    x.fillStyle = '#000'; x.fill(box); x.strokeStyle = '#f5f5f7'; x.lineWidth = 3.4; x.stroke(box);
    x.save(); x.translate(32, 35); x.rotate(a); x.translate(-32, -36);
    x.lineWidth = 4; x.stroke(flask); x.strokeStyle = '#30d985'; x.stroke(mark); x.restore();
    return c.toDataURL('image/png');
  };
  const N = 18, frames = [];
  for (let i = 0; i < N; i++) { const k = i / N; frames.push(draw((k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2) * Math.PI * 2)); }
  document.querySelectorAll('link[rel~="icon"]').forEach(n => n.remove());
  const link = document.createElement('link'); link.rel = 'icon'; link.type = 'image/png'; link.href = frames[0]; document.head.append(link);
  let i = 0;
  const tick = () => {
    if (document.hidden) { link.href = frames[0]; i = 0; setTimeout(tick, 2000); return; }
    i = (i + 1) % N; link.href = frames[i];
    setTimeout(tick, i ? 70 : 3200);
  };
  setTimeout(tick, 2500);
})();
