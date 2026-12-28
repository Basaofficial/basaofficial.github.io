/* bashlab na satu: košnica, lista, stranica aplikacije, mali kviz, kocka i let krunicom. Bez biblioteka. */
(function () {
'use strict';
const d = document, H = d.documentElement, root = d.getElementById('sat');
if (!root || !H.classList.contains('sat')) return;
const SJ = window.SAJT, by = SJ.by, T = window.T, MIR = H.classList.contains('mir');
/* raspored ikona u saću (3-2-3-2…); aplikacija koje ovdje nema dolazi na kraj */
const RED = ['electro', 'fpv', 'zvucnik', 'airmouse', 'igre', 'battery', 'deutsch', 'armory', 'bashtalk', 'frame', 'spoj', 'fit', 'metar', 'rok', 'play', 'auto', 'bashmouse', 'aktivnost', 'penmouse', 'tonal'];
const $ = (s, r) => (r || root).querySelector(s), $$ = (s, r) => Array.prototype.slice.call((r || root).querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const img = id => `<img src="${esc(SJ.icon(id))}" alt="" width="128" height="128">`;
const flask = '<svg viewBox="13 15.5 38 41" aria-hidden="true"><path d="M29 20v9L19.5 46.500Q17.600 52 23 52H41Q46.400 52 44.500 46.500L35 29v-9M26.500 20H37.500"/><path stroke="#30d985" d="M25.500 39.500l4 3-4 3M31 45.300h7"/></svg>';
const look = id => { const l = by[id] ? SJ.look(id) : { c: ['#30d985', '#12a35f'], ink: '#04281a' }; return `--c1:${l.c[0]};--c2:${l.c[1]};--ci:${l.ink}`; };
let L = H.lang, li = { bs: 0, de: 1, en: 2 }[L], cur = '', y0 = 0, own = false, off = [];
const t = k => T[k][li];
const go = (el, kf, o) => (MIR || !el || !el.animate) ? null : el.animate(kf, Object.assign({ duration: 500, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'backwards' }, o));
const shape = () => { let r = false; try { r = matchMedia('(shape:round)').matches; } catch (e) {} H.classList.toggle('okr', r || Math.abs(innerWidth - innerHeight) <= innerWidth * .06); };

/* ---------- početna ---------- */
function home() {
  const ik = RED.filter(id => by[id]); ik.push(...SJ.list().filter(id => !RED.includes(id))); const redova = []; for (let m = 0; m < ik.length; m += redova[redova.length - 1]) redova.push(redova.length % 2 ? 2 : 3);
  let n = 0, h = `<main class="hm"><div class="w-h">${flask}<span>bashlab</span></div><nav class="hv" style="--r:${redova.length}" aria-label="${esc(t('apH'))}">`;
  redova.forEach((c, r) => { for (let i = 0; i < c && n < ik.length; i++) { const id = ik[n++]; h += `<a class="hi" href="#${id}" data-app="${id}" aria-label="${esc(by[id].name)}" style="--x:${c === 3 ? i - 1 : i - .5};--y:${r}">${img(id)}</a>`; } });
  h += `</nav><h2 class="w-t">${esc(t('apH'))}</h2>`;
  SJ.list().forEach(id => { const p = by[id], s = SJ.locked(p) ? t('locked') : p.status === 'soon' ? t('soon') : ''; h += `<a class="cd" href="#${id}" data-app="${id}" style="${look(id)}">${img(id)}<span>${esc(p.name)}${s ? `<small>${esc(s)}</small>` : ''}</span></a>`; });
  h += `<div class="w-f"><div class="lg" role="group" aria-label="${esc(t('lang'))}">${['bs', 'de', 'en'].map(l => `<button type="button" data-lang="${l}" aria-pressed="${l === L}">${l.toUpperCase()}</button>`).join('')}</div><button type="button" class="wb" data-qr>${esc(t('wPhone'))}</button></div></main>`;
  root.innerHTML = h;
}
/* ulazak: ikone iskaču od sredine prema rubu */
function intro() { $$('.hi').forEach(a => { const q = Math.hypot(+a.style.getPropertyValue('--x'), a.style.getPropertyValue('--y') - 1.7); go(a.firstChild, [{ transform: 'scale(0)' }, { transform: 'scale(1.1)', offset: .62 }, { transform: 'none' }], { duration: 640, delay: 60 + q * 85, easing: 'cubic-bezier(.3,.7,.3,1)' }); }); go($('.w-h'), [{ opacity: 0, transform: 'translateY(-10px)' }, { opacity: 1, transform: 'none' }], { delay: 260 }); }

/* sočivo za satove čiji preglednik još nema scroll-driven animacije */
const VIEW = window.CSS && CSS.supports && CSS.supports('animation-timeline', 'view()');
const KF = [[0, .46, .62, .2, 0], [.12, .3, .3, .5, 1], [.27, .09, .08, .82, 1], [.4, 0, 0, 1, 1], [.5, 0, 0, 1, 1]], KFO = [[0, .5, .72, .2, 0], [.12, .36, .46, .38, 1], [.22, .2, .18, .6, 1], [.32, .09, .04, .86, 1], [.4, 0, 0, 1, 1], [.5, 0, 0, 1, 1]];
let rafId = 0;
function lens() { rafId = 0; if (VIEW || MIR || cur) return; const vh = innerHeight, sy = scrollY, K = H.classList.contains('okr') ? KFO : KF; $$('.hi').forEach(a => { const top = a.offsetTop + a.offsetParent.offsetTop - sy, s = a.offsetHeight; if (top > vh + 40 || top < -s - 40) return; const p = Math.min(1, Math.max(0, (vh - top) / (vh + s))), u = p > .5 ? 1 - p : p, g = p > .5 ? 1 : -1; let i = 1; while (i < K.length - 1 && K[i][0] < u) i++; const A = K[i - 1], B = K[i], k = (u - A[0]) / (B[0] - A[0]), m = j => A[j] + (B[j] - A[j]) * k, x = +a.style.getPropertyValue('--x'); a.style.transform = `translate3d(${(-x * m(1) * s).toFixed(1)}px,${(g * m(2) * s).toFixed(1)}px,0) scale(${m(3).toFixed(3)})`; a.style.opacity = m(4).toFixed(2); }); }
addEventListener('scroll', () => { if (!rafId) rafId = requestAnimationFrame(lens); }, { passive: true });

/* ---------- mini aplikacije ---------- */
function quiz(box) {
  let i = 0, busy = false; const col = { der: '#1677e8', die: '#e32d40', das: '#14853a' };
  box.innerHTML = `<div class="kv"><p class="q" aria-live="polite"></p><p class="r"><i></i><b></b></p><p class="m"></p><div class="o"><button type="button" data-a="der">der</button><button type="button" data-a="die">die</button><button type="button" data-a="das">das</button></div></div>`;
  const q = $('.q', box), r = $('.r', box), a = $('.r i', box), b = $('.r b', box), m = $('.m', box);
  const show = () => { const w = window.WORDS[i]; q.textContent = t('qQ'); a.textContent = ''; b.textContent = w[0]; r.style.color = ''; m.textContent = li === 0 ? w[2] : li === 2 ? w[3] : ''; };
  $('.o', box).addEventListener('click', e => { const z = e.target.closest('button'); if (!z || busy) return; const w = window.WORDS[i];
    if (z.dataset.a !== w[1]) { q.textContent = t('qNo'); go(z, [{ transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }], { duration: 320, easing: 'ease-out' }); return; }
    busy = true; q.textContent = t('qOk'); a.textContent = w[1] + ' '; r.style.color = col[w[1]]; go(r, [{ transform: 'scale(.82)' }, { transform: 'scale(1.09)', offset: .45 }, { transform: 'none' }], { duration: 460 }); go($('.ai'), [{ transform: 'none' }, { transform: 'rotate(-10deg) scale(1.1)', offset: .3 }, { transform: 'rotate(7deg) scale(1.04)', offset: .6 }, { transform: 'none' }], { duration: 700 });
    const id = setTimeout(() => { i = (i + 1) % window.WORDS.length; show(); busy = false; go(r, [{ transform: 'translateX(26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 340 }); }, 1250); off.push(() => clearTimeout(id)); });
  show();
}
function die(box) {
  const pip = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] }, face = { 1: '', 6: 'rotateY(180deg)', 3: 'rotateY(90deg)', 4: 'rotateY(-90deg)', 2: 'rotateX(90deg)', 5: 'rotateX(-90deg)' }, to = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 2: [-90, 0], 5: [90, 0] };
  box.innerHTML = `<button type="button" class="dz" aria-label="${esc(t('wRoll'))}"><span class="db"><span class="dc">${[1, 2, 3, 4, 5, 6].map(v => `<span style="transform:${face[v]} translateZ(13vw)">${pip[v].map(c => `<i style="grid-area:${Math.ceil(c / 3)}/${(c - 1) % 3 + 1}"></i>`).join('')}</span>`).join('')}</span></span></button><p class="dr" aria-live="polite">${esc(t('wRoll'))}</p>`;
  const c = $('.dc', box), b = $('.db', box), out = $('.dr', box); let x = 0, y = 0, busy = false; const at = (a, o) => `rotateX(${a}deg) rotateY(${o}deg)`; c.style.transform = at(0, 0);
  $('.dz', box).addEventListener('click', () => { if (busy) return; const v = 1 + Math.floor(Math.random() * 6), nx = to[v][0] + 360 * 2, ny = to[v][1] + 360, done = () => { x = to[v][0]; y = to[v][1]; c.style.transform = at(x, y); out.textContent = v; out.classList.add('n'); busy = false; };
    if (MIR || !c.animate) return done(); busy = true; out.textContent = '\u00a0'; b.animate([{ translate: '0 0' }, { translate: '0 -9vw', offset: .32, easing: 'ease-in' }, { translate: '0 0', offset: .62 }, { translate: '0 -2.500vw', offset: .76 }, { translate: '0 0' }], { duration: 900, easing: 'ease-out' }); const an = c.animate([{ transform: at(x, y) }, { transform: at(nx, ny) }], { duration: 900, easing: 'cubic-bezier(.2,.75,.25,1)' }); an.onfinish = done; });
}
function fly(box) {
  const N = 24, GA = '000111111222233333444444', capt = ['fpA', 'fpB', 'fpC'];
  box.className = 'fl'; box.innerHTML = `<div class="fs"><canvas width="328" height="400" aria-hidden="true"></canvas><p class="fc"></p><p class="fk"><span>${esc(t('hudK'))}</span><b>0/4</b></p></div>`;
  const cv = $('canvas', box), x = cv.getContext('2d'), c = $('.fc', box), k = $('.fk b', box), im = new Image(); let last = -1, lc = -1, on = 0;
  const fit = () => { const r = cv.getBoundingClientRect(); cv.width = Math.round(Math.min(410, r.width * 2)); cv.height = Math.round(cv.width * r.height / r.width); last = -1; };
  const draw = () => { on = 0; const r = box.getBoundingClientRect(), p = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight))), f = Math.min(N - 1, Math.floor(p * N)), q = p < .3 ? 0 : p < .72 ? 1 : 2;
    if (q !== lc) { lc = q; c.textContent = t(capt[q]); go(c, [{ transform: 'translateY(9px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320 }); }
    if (f === last || !im.complete || !im.naturalWidth) return; last = f; k.textContent = GA[f] + '/4'; const s = Math.max(cv.width / 328, cv.height / 400), w = cv.width / s, h = cv.height / s; x.drawImage(im, f % 6 * 328 + (328 - w) / 2, Math.floor(f / 6) * 400 + (400 - h) * .72, w, h, 0, 0, cv.width, cv.height); };
  const ask = () => { if (!on) on = requestAnimationFrame(draw); };
  im.onload = () => { fit(); draw(); }; im.src = 'store/let/sat.webp'; draw(); addEventListener('scroll', ask, { passive: true }); off.push(() => removeEventListener('scroll', ask));
}
const MINI = { deutsch: quiz, igre: die, fpv: fly };

/* ---------- stranica aplikacije ---------- */
function page(id) {
  const p = by[id], el = d.createElement('main'), lk = p && SJ.locked(p), to = p && !lk ? p.web || p.page : ''; el.className = 'ap' + (p && SJ.look(id).dark ? ' dk' : ''); el.style.cssText = look(id);
  const s = !p ? '' : lk ? t('lockedP') : p.t[L].sub;
  el.innerHTML = `<button type="button" class="bk" data-back aria-label="${esc(t('wBack'))}"><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M11 3.500L5.500 9l5.500 5.500"/></svg></button>` +
    `<img class="ai" src="${p ? esc(SJ.icon(id)) : 'assets/icons/logo.svg'}" alt="" width="128" height="128"><h1>${esc(p ? p.name : 'bashlab')}</h1>${s ? `<p class="su">${esc(s)}${p.status === 'soon' ? '. ' + esc(t('soonP')) : ''}</p>` : ''}` +
    (MINI[id] ? '<div class="bx mi"></div>' : '') +
    `<div class="bx qx"><div class="qk"><svg viewBox="0 0 29 29" role="img" aria-label="QR: ${esc(p ? p.name : 'bashlab')}"><path/></svg><p>${esc(t('wPhone'))}</p></div></div>` +
    `<div class="bx">${to ? `<a class="wb" href="${esc(to)}">${esc(t(!p.web ? 'more' : p.cat === 'games' ? 'play' : 'open'))}</a>` : ''}<button type="button" class="wb b2" data-back>${esc(t('wBack'))}</button></div>`;
  if (MINI[id]) MINI[id]($('.mi', el));
  SJ.qr(p ? SJ.adr(p) : './').then(q => { const v = $('.qk svg', el); v.setAttribute('viewBox', `0 0 ${q[0]} ${q[0]}`); $('path', v).setAttribute('d', q[1]); }).catch(() => { const x = $('.qx', el); if (x) x.remove(); });
  return el;
}
const BIG = () => Math.hypot(innerWidth, innerHeight) * 1.16;
/* ikona naraste preko cijelog ekrana (ili se vrati na svoje mjesto) */
function zoom(id, a, b, back) {
  const D = BIG(), f = d.createElement('div'), sq = r => `translate(${r.x}px,${r.y}px) scale(${r.w / D})`, full = { x: (innerWidth - D) / 2, y: (innerHeight - D) / 2, w: D }, ic = r => `translate(${r.x}px,${r.y}px) scale(${r.w / 128})`;
  f.className = 'fx'; f.style.cssText = look(id); f.innerHTML = `<i style="width:${D}px;height:${D}px"></i><img src="${by[id] ? esc(SJ.icon(id)) : 'assets/icons/logo.svg'}" alt="" width="128" height="128">`; root.append(f);
  const o = { duration: back ? 420 : 520, easing: back ? 'cubic-bezier(.4,0,.1,1)' : 'cubic-bezier(.35,.75,.1,1)', fill: 'both' };
  f.firstChild.animate(back ? [{ transform: sq(full) }, { transform: sq(a) }] : [{ transform: sq(a) }, { transform: sq(full) }], o);
  return { f, an: f.lastChild.animate(back ? [{ transform: ic(b) }, { transform: ic(a) }] : [{ transform: ic(a) }, { transform: ic(b) }], o) };
}
const rect = el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width }; };
let from = null, run = 0;
function open(id, src) {
  const hm = $('.hm'), old = $('.ap'); if (old) old.remove(); off.forEach(f => f()); off = []; if (!cur) y0 = scrollY; cur = id; from = src || null;
  const el = page(id), me = ++run, set = () => { hm.style.display = 'none'; el.classList.remove('mj'); scrollTo(0, 0); };
  if (MIR || !src || !src.animate) { root.append(el); set(); return; }
  el.classList.add('mj'); root.append(el); const z = zoom(id, rect($('img', src)), rect($('.ai', el)));
  z.an.onfinish = () => { if (me === run) set(); z.f.remove(); };
  $$(':scope>h1,:scope>.su,:scope>.bx', el).slice(0, 3).forEach((n, i) => go(n, [{ transform: 'translateY(22px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { delay: 440 + i * 60, duration: 460 }));
}
function close() {
  const el = $('.ap'), hm = $('.hm'); if (!el) return; const ic = rect($('.ai', el)), id = cur; run++; cur = ''; off.forEach(f => f()); off = []; el.remove(); hm.style.display = ''; scrollTo(0, y0); lens();
  const src = from && from.isConnected ? from : $(`[data-app="${id}"]`); if (MIR || !src || !src.animate) return; const im = $('img', src), r = rect(im); if (r.y > innerHeight || r.y + r.w < 0) return;
  im.style.opacity = 0; const z = zoom(id, r, ic.y < -ic.w ? { x: innerWidth * .31, y: innerHeight * .3, w: innerWidth * .38 } : ic, true); z.an.onfinish = () => { im.style.opacity = ''; z.f.remove(); };
  go(hm, [{ opacity: .2 }, { opacity: 1 }], { duration: 300 });
}
/* adresa prati ekran, pa povlačenje unazad na satu vraća na ikone */
let clicked = null;
const route = () => { const id = location.hash.replace(/^#\/?(p\/)?/, ''); if (by[id] || id === 'qr') { const k = id === 'qr' ? '_' : id; if (k !== cur) open(k, clicked); } else if (cur) close(); clicked = null; };
root.addEventListener('click', e => {
  const a = e.target.closest('[data-app]'); if (a) { e.preventDefault(); clicked = a; own = true; location.hash = a.dataset.app; return; }
  if (e.target.closest('[data-back]')) { if (own) { own = false; history.back(); } else { history.replaceState(null, '', location.pathname + location.search); route(); } return; }
  if (e.target.closest('[data-qr]')) { own = true; location.hash = 'qr'; return; }
  const l = e.target.closest('[data-lang]'); if (l) { const y = scrollY; L = H.lang = l.dataset.lang; li = { bs: 0, de: 1, en: 2 }[L]; try { localStorage.setItem('bl_lang', L); } catch (x) {} home(); scrollTo(0, y); lens(); }
});
addEventListener('hashchange', route);
addEventListener('resize', () => { shape(); lens(); });
shape(); home(); lens(); if (location.hash) route(); if (!cur) intro();
/* izmjene iz admin panela stignu malo poslije početka */
SJ.fresh.then(ch => { if (!ch) return; const y = scrollY; if (cur) return; home(); scrollTo(0, y); lens(); });
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.STORE_DBG = { open, close, state: () => cur };
})();
