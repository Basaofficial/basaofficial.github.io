/* bashlab store: računar, tablet i telefon. GSAP + ScrollTrigger + SplitText, bez build koraka. */
(function () {
'use strict';
const d = document, H = d.documentElement, $ = (s, r = d) => r.querySelector(s), $$ = (s, r = d) => [...r.querySelectorAll(s)];
const SJ = window.SAJT, P = SJ.P, by = SJ.by, any = SJ.any, T = window.T, ANIM = H.classList.contains('anim'), TITLE = d.title;
const TEL = '(max-width:760px) and (min-height:521px),(max-width:1024px) and (orientation:portrait)', mPhone = matchMedia(TEL), mFine = matchMedia('(hover:hover) and (pointer:fine)');
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const clamp = (a, b, v) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, prog = (a, b, v) => clamp(0, 1, (v - a) / (b - a)), smooth = t => t * t * (3 - 2 * t);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ico = n => `<svg class="ico" aria-hidden="true"><use href="#i-${n}"/></svg>`;
gsap.registerPlugin(ScrollTrigger, SplitText); gsap.config({ nullTargetWarn: false });
ScrollTrigger.config({ ignoreMobileResize: true });
gsap.defaults({ ease: 'power3.out', duration: .7 });

let L = H.lang, li = { bs: 0, de: 1, en: 2 }[L];
const t = k => T[k][li];
const ext = h => /^https?:/.test(h) ? ' target="_blank" rel="noopener"' : '';
const sub = p => SJ.locked(p) ? t('locked') : p.t[L].sub, short = p => SJ.locked(p) ? t('lockedP') : p.t[L].short;
const cat = p => p.cat && T.cats[p.cat] ? T.cats[p.cat][li] : '';
const icon = id => `<img src="${esc(SJ.icon(id))}" alt="" width="128" height="128" decoding="async">`;
const shot = SJ.shot;
const phone = (s, lazy = true) => `<div class="ph"><img src="${esc(shot(s))}" alt="" width="600" height="1298" decoding="async"${lazy ? ' loading="lazy"' : ''}></div>`;
const dark = id => !!SJ.look(id).dark, look = id => { const l = SJ.look(id); return `--c1:${l.c[0]};--c2:${l.c[1]};--ci:${l.ink}`; };
/* glavna radnja: otključaj, otvori, preuzmi ili uskoro */
const act = p => { if (SJ.locked(p)) return { h: '#' + p.id, x: ` data-app="${p.id}"`, l: t('lockedGo') }; if (p.web) return { h: p.web, x: ext(p.web), l: t(p.cat === 'games' ? 'play' : 'open') }; if (!p.apk && !p.exe) return { l: t('soon') }; const q = p.exe && !p.apk ? SJ.exe(p) : SJ.apk(p); return { h: q.h, x: q.a, l: t('get') }; };
const plat = s => L === 'bs' ? s || '' : (s || '').replace('PC i telefon', L === 'de' ? 'PC und Handy' : 'PC and phone').replace('vodoravno', L === 'de' ? 'Querformat' : 'landscape').replace('kontroler ili dodir', L === 'de' ? 'Controller oder Touch' : 'controller or touch');
const pill = p => { const a = act(p); return !a.h ? `<span class="pill off">${a.l}</span>` : `<a class="pill" href="${esc(a.h)}"${a.x} aria-label="${esc(a.l + ' ' + p.name)}">${a.l}</a>`; };
const lockup = (p, link = true, uz = sub(p)) => `${link ? `<a class="icn" href="${esc(SJ.adr(p))}" data-app="${p.id}" tabindex="-1" aria-hidden="true">${icon(p.id)}</a>` : `<span class="icn">${icon(p.id)}</span>`}<div class="nm">${link ? `<a href="${esc(SJ.adr(p))}" data-app="${p.id}">` : ''}<b>${esc(p.name)}</b><span class="sb">${esc(uz)}</span>${link ? '</a>' : ''}</div>${pill(p)}`;
/* na karticama opis već piše velikim slovima, pa ispod imena stoji na čemu aplikacija radi */
const radiNa = p => SJ.locked(p) ? t('locked') : plat(p.platform).replace(/ · /g, ', ');

/* ---------- mjere ---------- */
const probe = d.createElement('div'); probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:var(--svh);visibility:hidden;pointer-events:none'; d.body.append(probe);
let VW = innerWidth, VH = probe.offsetHeight || innerHeight;
const measureView = () => { VW = H.clientWidth; VH = probe.offsetHeight || innerHeight; };
measureView();

/* ---------- crteži za igre i kartice ---------- */
const suit = { h: 'M0 6C-9-1-6-9 0-4 6-9 9-1 0 6z', s: 'M0-8C-10 0-7 6-1.5 4L-3 8H3L1.5 4C7 6 10 0 0-8z', d: 'M0-8L6 0 0 8-6 0z' };
const cardSvg = (x, y, r, f, i, c, s, big) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-27" y="-40" width="54" height="80" rx="9" fill="${f}"/>${s ? `<text x="-18" y="-20" font-size="17" font-weight="760" fill="${c}">${i}</text><path transform="translate(-12 -5) scale(.95)" d="${suit[s]}" fill="${c}"/>${big ? `<path transform="translate(5 12) scale(1.9)" d="${suit[s]}" fill="${c}"/>` : ''}` : `<ellipse rx="17" ry="28" transform="rotate(28)" fill="#fff"/><text y="11" text-anchor="middle" font-size="31" font-weight="800" fill="${f}">${i}</text>`}</g>`;
const svgA = (v, s, par = 'xMidYMid meet') => `<svg class="ga" viewBox="${v}" preserveAspectRatio="${par}" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${s}</svg>`;
const GA = {
  strike: ['#FF5B22', '#fff', () => `<div class="ga sol"><svg viewBox="0 0 200 120" fill="none" aria-hidden="true"><g stroke="#fff" stroke-opacity=".55" stroke-width="3.5"><circle cx="146" cy="52" r="31"/><path d="M146 8v26M146 70v26M102 52h26M164 52h26"/></g></svg><i></i></div>`],
  prolaz: ['#17123F', '#fff', () => svgA('0 0 200 120', `<ellipse cx="46" cy="62" rx="22" ry="40" fill="#0B3E86" stroke="#4FB4FF" stroke-width="7"/><ellipse cx="154" cy="62" rx="22" ry="40" fill="#7A2E06" stroke="#FF9A3C" stroke-width="7"/><path d="M58 52Q100 8 142 52" stroke="#fff" stroke-width="3" stroke-dasharray="1 9"/><g fill="#fff"><circle cx="100" cy="24" r="8"/><path d="M92 36h16l4 20h-6l3 20h-8l-1-14-1 14h-8l3-20h-6z"/></g>`)],
  ludo: ['#FFF3DF', '#3D2400', () => `<div class="ga pw"><img src="store/igre/pijun-zuta.webp" alt=""><img src="store/igre/pijun-crvena.webp" alt=""><img src="store/igre/pijun-plava.webp" alt=""><img src="store/igre/pijun-zelena.webp" alt=""></div>`],
  crtaj: ['#FFD02E', '#3B2A00', () => svgA('0 0 200 120', `<path class="scr" d="M22 86c10-46 30-58 38-34s-14 44-20 26 22-52 44-44-2 56 12 58 20-54 40-50 2 40 14 44" stroke="#3B2A00" stroke-width="7"/><g transform="translate(157 78) rotate(38)"><path d="M-8-58h16v44L0 2l-8-16z" fill="#FF5B22"/><path d="M-8-58h16v9H-8z" fill="#fff"/><path d="M-8-14h16L0 2z" fill="#FFE9BC"/><path d="M-3-4L0 2l3-6z" fill="#3B2A00"/></g>`)],
  jedna: ['#E4203A', '#fff', () => svgA('0 0 200 120', `<g font-family="Inter,sans-serif">${cardSvg(64, 70, -20, '#1C7BFF', '7')}${cardSvg(136, 70, 20, '#FFB81C', '4')}${cardSvg(100, 60, 0, '#17A34A', '1')}</g>`)],
  remi: ['#0B8A55', '#fff', () => svgA('0 0 200 120', `<g font-family="Inter,sans-serif">${cardSvg(52, 74, -26, '#fff', '10', '#14171d', 's')}${cardSvg(84, 63, -9, '#fff', 'J', '#E4203A', 'd')}${cardSvg(117, 63, 9, '#fff', 'Q', '#14171d', 's')}${cardSvg(149, 74, 26, '#fff', 'K', '#E4203A', 'h', 1)}</g>`)],
  puz: ['#7B5CFF', '#fff', () => svgA('0 0 200 120', `<path d="M44 26h25c-5-15 19-15 14 0h25v24c15-5 15 19 0 14v24H83c5-15-19-15-14 0H44V64c15 5 15-19 0-14z" fill="#fff"/><path transform="translate(24 8) rotate(12 140 60)" d="M100 26h25c-5-15 19-15 14 0h25v24c15-5 15 19 0 14v24h-25c5-15-19-15-14 0h-25V64c15 5 15-19 0-14z" fill="#5FE3FF"/>`)],
  pido: ['#122B66', '#fff', () => svgA('0 0 200 120', `<path d="M70 8c4 22 32 32 32 62a32 32 0 0 1-64 0c0-16 9-22 13-34 6 4 8 8 9 14 6-12 6-26 10-42z" fill="#FF7A1A"/><path d="M70 58c2 9 14 12 14 24a14 14 0 0 1-28 0c0-10 10-14 14-24z" fill="#FFD84A"/><path d="M142 12c13 25 30 38 30 60a30 30 0 0 1-60 0c0-22 17-35 30-60z" fill="#46B7FF"/><g fill="#fff"><circle cx="60" cy="66" r="8"/><circle cx="82" cy="66" r="8"/><circle cx="131" cy="68" r="8"/><circle cx="153" cy="68" r="8"/></g><g fill="#0B1836"><circle cx="62" cy="67" r="3.8"/><circle cx="84" cy="67" r="3.8"/><circle cx="129" cy="69" r="3.8"/><circle cx="151" cy="69" r="3.8"/></g>`)]
};
const ART = {
  penmouse: `<svg viewBox="0 0 392 400" preserveAspectRatio="xMidYMin slice" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="40" y="34" width="312" height="196" rx="18" fill="#101412" stroke="#4b564f" stroke-width="3"/><path d="M160 262h72M196 232v30" stroke="#4b564f" stroke-width="9"/><path class="trag" d="M92 168c22-74 58-84 74-44s-22 70-24 34 62-78 98-40 26 40 58 26" stroke="#33C878" stroke-width="6"/><path d="M296 138v40l10-9 6.5 15 9.5-4-6.5-15h14z" fill="#fff" stroke="#000" stroke-width="3"/><g transform="rotate(-9 196 380)"><rect x="112" y="296" width="168" height="260" rx="26" fill="#000" stroke="#56635b" stroke-width="4"/><path d="M150 362c8-24 20-28 26-16s-8 24-8 12 22-27 34-14 10 14 21 9" stroke="#33C878" stroke-width="4"/></g><g transform="translate(262 340) rotate(36)"><rect x="-9" y="-150" width="18" height="128" rx="9" fill="#EEF2F0"/><rect x="1" y="-150" width="8" height="128" rx="4" fill="#B9C4BE"/><path d="M-9-26H9L3-8h-6z" fill="#8D9A93"/><path d="M-3-8h6L0 0z" fill="#33C878"/></g></svg>`,
  bashmouse: `<svg viewBox="0 0 392 400" preserveAspectRatio="xMidYMin slice" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g stroke="#fff" stroke-width="13"><path opacity=".95" d="M118 96a92 92 0 0 1 136-12"/><path opacity=".5" d="M84 60a140 140 0 0 1 206-16"/></g><g transform="translate(-4 -14) scale(2.9)"><g fill="#fff"><rect x="50" y="42" width="19" height="56" rx="9.5"/><rect x="67" y="62" width="17" height="36" rx="8.5"/><rect x="82" y="67" width="16" height="32" rx="8"/><path d="M50 76h48v18c0 12-9 20-21 20H66c-9 0-14-4-19-11L32.5 84.500c-3.2-4.3-.8-10 4.5-10.5 3-.3 5.5 1 7.5 3.500l5.5 7z"/></g><path d="M69 72v20M84 76v17" stroke="#D5B7F5" stroke-width="3.2"/><path d="M52 108h42v40H52z" fill="#2B1450"/></g></svg>`,
  tonal: `<svg viewBox="0 0 392 400" preserveAspectRatio="xMidYMin slice" fill="none" aria-hidden="true"><path d="M140 170v-44a56 56 0 0 1 112 0v44" stroke="#00302A" stroke-width="24" stroke-linecap="round"/><rect x="98" y="152" width="196" height="150" rx="44" fill="#00302A"/><circle cx="196" cy="218" r="17" fill="#9DF5E0"/><path d="M196 222v34" stroke="#9DF5E0" stroke-width="13" stroke-linecap="round"/></svg>`
};
[GA, ART].forEach(o => Object.keys(o).forEach(k => { if (typeof o[k] === 'string') o[k] = o[k].replace(/(\d\.\d)00\b/g, '$1'); }));

let kbd = false; addEventListener('keydown', () => { kbd = true; }, true); addEventListener('pointerdown', () => { kbd = false; }, true);

/* ---------- sadržaj ---------- */
let filter = 'all', svePs = false;
const video = id => `<video muted loop playsinline preload="none" poster="assets/demo/${id}.webp" data-src="assets/demo/${id}.mp4" width="1280" height="720" aria-hidden="true" tabindex="-1"></video>`;
/* snimci idu samo dok se vide; u mirnoj verziji i uz uštedu podataka stoji prva slika */
const pusti = ANIM && !(navigator.connection && navigator.connection.saveData), vio = new IntersectionObserver(es => es.forEach(e => { const v = e.target; if (!pusti) return; if (e.isIntersecting) { if (!v.src) v.src = v.dataset.src; const p = v.play(); if (p) p.catch(() => {}); } else if (!v.paused) v.pause(); }), { threshold: .3 });
const svijetlo = v => v && parseInt(v.slice(1, 3), 16) > 150 ? ' lt' : '';
const videos = r => $$('video[data-src]', r).forEach(v => vio.observe(v));
/* novo iz laba: sve što nema svoju scenu ni mjesto na polici */
function nova() { const no = new Set([...window.SCENA, ...window.SHELF]), ids = SJ.list().filter(id => !no.has(id)), el = $('#nova'); $('#novo').hidden = !ids.length; el.dataset.n = ids.length;
  const n = ids.length, sir = n === 1 ? 0 : n % 3 === 2 ? 2 : n % 3 === 1 ? 4 : 0;
  el.innerHTML = ids.map((id, i) => { const p = by[id], v = window.VIDEO[id]; return `<article class="nv${n === 1 ? ' sam' : i < sir ? ' sir' : ''}${svijetlo(v)}" data-app="${id}" data-id="${id}" style="${look(id)}${v ? ';--vb:' + v : ''}"><div class="nv-v">${v !== undefined ? video(id) : `<div class="nv-i">${icon(id)}</div>`}<h3>${esc(sub(p))}</h3></div><p>${esc(short(p))}</p><div class="lock">${lockup(p, true, radiNa(p))}</div></article>`; }).join(''); videos(el); }
/* objave iz admin panela */
const MJ = ['januar', 'februar', 'mart', 'april', 'maj', 'juni', 'juli', 'august', 'septembar', 'oktobar', 'novembar', 'decembar'];
function objave() { const ps = (SJ.data.posts || []).slice().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || new Date(b.date) - new Date(a.date)), el = $('#novosti'), hn = $('#heroN'), dat = x => { const q = new Date(x); if (isNaN(q)) return ''; return L === 'bs' ? `${q.getDate()}. ${MJ[q.getMonth()]} ${q.getFullYear()}.` : q.toLocaleDateString(L === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); };
  el.hidden = hn.hidden = !ps.length; if (!ps.length) { el.innerHTML = hn.innerHTML = ''; return; } hn.innerHTML = `<b>${t('newL')}</b><span>${esc(ps[0].title)}</span>${ico('arrow')}`;
  el.innerHTML = `<div class="sec-h"><h2 class="h2">${t('psH')}</h2></div><div class="ps">${ps.map((p, i) => `<article class="post${p.pinned ? ' pin' : ''}" data-post="${esc(p.id)}"${i > 2 && !svePs ? ' hidden' : ''}>${p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy" decoding="async">` : ''}<div class="pm"><time datetime="${esc(p.date)}">${esc(dat(p.date))}</time>${p.pinned ? `<span>${t('pinned')}</span>` : ''}${p.edited ? `<span>${t('edited')}</span>` : ''}</div><h3>${esc(p.title)}</h3><div class="pb">${SJ.rich(p.body || '')}</div></article>`).join('')}</div>${ps.length > 3 && !svePs ? `<button class="btn ghost" type="button" data-more>${t('psAll')} (${ps.length})</button>` : ''}`; }
function texts() {
  $$('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
  $$('[data-ta]').forEach(e => e.setAttribute('aria-label', t(e.dataset.ta)));
  $$('[data-short]').forEach(e => { e.textContent = any(e.dataset.short).t[L].short; });
  $$('[data-lock]').forEach(e => { e.innerHTML = lockup(any(e.dataset.lock)); });
  objave(); nova();
  $('#games').innerHTML = window.GAMES.map(g => { const a = GA[g.k]; return `<li class="gtw"><a class="gt" href="igre/" style="--c:${a[0]};--t:${a[1]}">${a[2]().replace(/(\d\.\d)00\b/g, '$1')}<b>${esc(g.n[li])}</b><span>${esc(g.d[li])}</span></a></li>`; }).join('');
  $('#rail').innerHTML = window.SHELF.filter(id => by[id]).map(id => { const p = by[id], art = ART[id] && !(id === 'tonal' && !SJ.locked(p)) ? ART[id] : !p.shots[0] ? `<div class="nv-i">${icon(id)}</div>` : p.wide ? `<div class="wide"><img src="${esc(shot(p.shots[0]))}" alt="" loading="lazy" decoding="async"></div>` : phone(p.shots[0]);
    return `<article class="card" data-app="${id}" style="${look(id)}"><h3>${esc(SJ.locked(p) ? p.name : short(p))}</h3><div class="art">${art}</div><div class="lock">${lockup(p, true, radiNa(p))}</div></article>`; }).join('');
  const used = [...new Set(P.map(p => p.cat))]; const order = ['games', 'edu', 'prod', 'tools', 'social', 'health'].filter(c => used.includes(c));
  $('#chips').innerHTML = ['all', ...order].map(c => `<button type="button" data-f="${c}" aria-pressed="${c === filter}" class="${c === filter ? 'on' : ''}">${c === 'all' ? t('all') : T.cats[c][li]}</button>`).join('');
  $('#list').innerHTML = SJ.list().map(id => { const p = by[id]; return `<li class="row tile" data-id="${id}" data-cat="${p.cat}" data-app="${id}"${filter === 'all' || filter === p.cat ? '' : ' hidden'}><a class="icn" href="${esc(SJ.adr(p))}" tabindex="-1" aria-hidden="true">${icon(id)}${p.isNew ? `<em>${t('newL')}</em>` : ''}</a><div class="nm"><a href="${esc(SJ.adr(p))}"><b>${esc(p.name)}</b><span class="sb">${esc(sub(p))}</span></a></div>${pill(p)}</li>`; }).join('');
  $('#fTypes').innerHTML = t('fTypes').map((x, i) => `<label><input type="radio" name="vrsta" value="${esc(x)}"${i ? '' : ' checked'}><span>${esc(x)}</span></label>`).join('');
  { const s = $('#fApp'), v = s.value; s.innerHTML = `<option value="">${esc(t('fNew'))}</option><option value="Ponuda" data-admin-only>${esc(t('navBiz'))}</option>${P.map(p => `<option value="${esc(p.name)}">${esc(p.name)}</option>`).join('')}`; s.value = v || ''; }
  $('#nApps').textContent = P.length; $('#nApps').dataset.n = P.length;
  $$('[data-lang]').forEach((b, i) => { const on = b.dataset.lang === L; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); if (on) $('.lang-i').style.transform = `translateX(${i * 100}%)`; });
  biz.render(); quiz.show();
}

/* ---------- mali kviz: der, die, das ---------- */
const quiz = (() => {
  const el = $('#quiz'), a = $('.q-a', el), w = $('.q-w b', el), m = $('.q-m', el), s = $('.q-s', el); let i = 0, busy = false;
  const col = { der: '#1677E8', die: '#E32D40', das: '#14853A' };
  const show = () => { const x = window.WORDS[i]; a.textContent = ''; w.textContent = x[0]; w.style.color = ''; m.textContent = li === 0 ? x[2] : li === 2 ? x[3] : '\u00a0'; s.textContent = ''; };
  el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || busy) return; const x = window.WORDS[i], ok = b.dataset.a === x[1];
    if (!ok) { s.textContent = t('qNo'); if (ANIM) gsap.fromTo(b, { x: -9 }, { x: 0, duration: .5, ease: 'elastic.out(1.6,.22)' }); return; }
    busy = true; b.classList.add('hit'); a.textContent = x[1]; a.style.color = w.style.color = col[x[1]]; s.textContent = t('qOk');
    const next = () => { b.classList.remove('hit'); i = (i + 1) % window.WORDS.length; show(); busy = false; };
    if (!ANIM) return setTimeout(next, 900);
    const q = $('.q-w', el); gsap.timeline().fromTo(a, { x: -22, opacity: 0 }, { x: 0, opacity: 1, duration: .5, ease: 'back.out(2.4)' }).fromTo(q, { scale: .94 }, { scale: 1, duration: .7, ease: 'elastic.out(1,.4)' }, 0)
      .to(q, { x: -30, opacity: 0, duration: .22, ease: 'power2.in' }, 1.05).add(next).fromTo(q, { x: 34, opacity: 0 }, { x: 0, opacity: 1, duration: .5, ease: 'back.out(1.6)', immediateRender: false });
    hive.happy(); });
  return { show };
})();

/* ---------- košnica: sočivo kao na satu + ulazak u srednju ikonu ---------- */
const hive = (() => {
  const root = $('#hive'), stage = root.parentElement, plate = $('.plate'), veil = $('.plate i'), face = $('.face'), pup = $('.pup'), eyes = $('.eyes');
  const tip = d.createElement('span'); tip.className = 'tip'; tip.setAttribute('aria-hidden', 'true');
  /* sakrivenu aplikaciju zamijeni prva koja nije u saću; telefon ima redove 3-4-5-4-3, računar 4-3-4-4-4 */
  const van = SJ.list().filter(id => !window.HIVE.includes(id)), zam = {}; window.HIVE.forEach(id => { zam[id] = by[id] || id === 'deutsch' ? id : van.shift() || id; });
  const red = q => q.flatMap(([a, n], r) => Array.from({ length: n }, (_, c) => [a + c, r - 2])), M1 = {}, M2 = {}; red([[-1, 3], [-1.5, 4], [-2, 5], [-1.5, 4], [-1, 3]]).forEach((x, i) => { M1[zam[window.HIVE[i]]] = x; }); red([[-1, 4], [-.5, 3], [-1, 4], [-1.5, 4], [-1, 4]]).forEach((x, i) => { M2[zam[window.HIVE_D[i]]] = x; });
  const it = window.HIVE.map(id => zam[id]).map(id => { const a = d.createElement('a'), p = any(id); a.href = SJ.adr(p); a.dataset.app = id; a.setAttribute('aria-label', p.name); a.innerHTML = icon(id); root.append(a); return { id, a, gx: 0, gy: 0, x: 0, y: 0, k: 1 }; });
  root.append(tip);
  const mid = 9, N = it.length, s = { S: 150, cx: 0, cy: 0, fx: 0, fy: 0, hov: 0, over: false, mx: 0, my: 0, px: 0, py: 0, p: 0, f: 0, intro: 0, time: 0, ic: null, last: '' };
  const F = u => u < 1 ? u / 2 + Math.sin(Math.PI * u) / (2 * Math.PI) : .5, W = u => u < 1 ? (1 + Math.cos(Math.PI * u)) / 2 : 0;
  function measure() {
    const ph = mPhone.matches; it.forEach(o => { [o.gx, o.gy] = (ph ? M1 : M2)[o.id] || [0, 0]; }); const st = stage.getBoundingClientRect(), tb = $('.hero-t').getBoundingClientRect().bottom - st.top;
    if (ph) { const av = VH - tb + 26; s.S = Math.min(VW * .285, av / 4.1); s.cx = VW / 2; s.cy = tb + av / 2 + 14 + s.S * (VW > 600 ? .34 : .1); }
    else { const low = VH <= 520; s.S = Math.min(VW * .117, VH * (low ? .176 : .196)); s.cx = VW * (VW > 1100 ? .77 : .782); s.cy = VH * .515 + (low ? 26 : 14); }
    root.style.setProperty('--s', Math.round(s.S * 1.3) + 'px'); s.fw = ph ? Math.ceil(Math.min(VW, VH) * .78) : 560; face.style.setProperty('--f', s.fw + 'px');
    const ic = $('.l-de .lock .icn'); if (ic) { const r = ic.getBoundingClientRect(); s.ic = { x: r.left - st.left + r.width / 2, y: r.top - st.top + r.height / 2, w: r.width }; }
    s.last = ''; s.done = false;
  }
  function render(dt) {
    const S = s.S, e = 1 - Math.exp(-dt * 7), P0 = Math.max(s.p, s.intro); if (P0 >= 1 && s.f >= 1) { if (s.done) return; s.done = true; } else s.done = false;
    s.time += dt; s.hov = lerp(s.hov, s.over ? 1 : 0, e * .8);
    const tx = s.over ? (s.mx - s.cx) / .84 : Math.cos(s.time * .62) * S * .62, ty = s.over ? (s.my - s.cy) / .84 : Math.sin(s.time * .47) * S * (mPhone.matches ? .42 : .9);
    const calm = 1 - prog(0, .1, P0); s.fx = lerp(s.fx, clamp(-S * 1.7, S * 1.7, tx) * calm, e); s.fy = lerp(s.fy, clamp(-S * 2.1, S * 2.1, ty) * calm, e);
    const hi = 1.13 + .17 * s.hov, lo = .74 - .1 * s.hov, R = S * 2.7; let mx = 0, my = 0, best = null, bd = 1e9;
    for (const o of it) { const bx = o.gx * S * 1.1, by_ = o.gy * S * .965, dx = bx - s.fx, dy = by_ - s.fy, q = Math.hypot(dx, dy), u = q / R, g = q ? (lo * q + (hi - lo) * R * F(u)) / q : 0;
      o.x = s.fx * .84 + dx * g; o.y = s.fy * .84 + dy * g; o.k = lo + (hi - lo) * W(u); mx += o.x; my += o.y; if (s.over) { const z = Math.hypot(s.cx + o.x - s.mx, s.cy + o.y - s.my); if (z < bd) { bd = z; best = o; } } }
    mx /= N; my /= N; const c = it[mid], c0x = c.x - mx * .45, c0y = c.y - my * .45;
    /* zum: sve ide od srednje ikone, kao kad se na satu otvori aplikacija */
    const E = P0 < 1 ? P0 * P0 * (1.6 - .6 * P0) : 1, a0 = S * c.k, cover = Math.max(VW, stage.offsetHeight) * 1.32, z = Math.exp(Math.log(cover / a0) * E), mv = smooth(prog(0, .72, P0));
    const X0 = lerp(s.cx + c0x, VW / 2, mv), Y0 = lerp(s.cy + c0y, VH / 2, mv), fade = 1 - smooth(prog(.34, .66, P0)), zi = Math.min(z, 2.6), base = S * 1.3;
    it.forEach((o, i) => { if (i === mid) { o.a.style.visibility = P0 > .001 ? 'hidden' : ''; if (P0 > .001) return; }
      const x = X0 + (o.x - c.x) * z, y = Y0 + (o.y - c.y) * z; o.sx = x; o.sy = y; o.a.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${(o.k * S * zi / base).toFixed(4)})`; if (P0 > .3 || o.o !== 1) { o.o = P0 > .3 ? fade : 1; o.a.style.opacity = o.o; o.a.style.visibility = o.o < .01 ? 'hidden' : ''; } });
    const vis = P0 > .001 ? 'visible' : 'hidden'; plate.style.visibility = vis; face.style.visibility = P0 > .001 && s.f < .999 ? 'visible' : 'hidden';
    if (P0 > .001) { const sz = a0 * z; plate.style.transform = `translate3d(${X0.toFixed(2)}px,${Y0.toFixed(2)}px,0) scale(${(sz / 800).toFixed(5)})`; veil.style.opacity = smooth(prog(.6, 1, P0));
      const fm = Math.min(VW, VH) * .74; let fs = Math.min(sz, fm - (fm - Math.min(sz, fm)) * .35), fx = X0, fy = Y0;
      if (s.f > 0 && s.ic) { const f = s.f; fs = Math.exp(lerp(Math.log(fs), Math.log(s.ic.w), f)); fx = lerp(fx, s.ic.x, f); fy = lerp(fy, s.ic.y, f) - Math.sin(f * Math.PI) * VH * .05; }
      face.style.transform = `translate3d(${fx.toFixed(2)}px,${fy.toFixed(2)}px,0) rotate(${(Math.sin(s.f * Math.PI) * -14).toFixed(2)}deg) scale(${(fs / s.fw).toFixed(5)})`;
      const lx = s.touch ? Math.cos(s.time * .9) : clamp(-1, 1, (s.mx - fx) / 400), ly = s.touch ? Math.sin(s.time * 1.3) * .6 : clamp(-1, 1, (s.my - fy) / 300); s.px = lerp(s.px, lx * 4.4, e); s.py = lerp(s.py, ly * 4.2, e); pup.setAttribute('transform', `translate(${(s.px - 2.4).toFixed(2)} ${(s.py - 1.4).toFixed(2)})`); }
    root.style.pointerEvents = P0 > .04 ? 'none' : ''; for (const o of it) o.a.style.pointerEvents = P0 > .04 ? 'none' : '';
    /* ime ispod ikone na koju pokazuješ */
    const hit = best && bd < S * best.k * .62 && P0 < .02 ? best : null;
    if (hit) { if (s.last !== hit.id) { tip.textContent = any(hit.id).name; s.last = hit.id; gsap.to(tip, { opacity: 1, duration: .2, overwrite: true }); } tip.style.transform = `translate3d(${hit.sx.toFixed(1)}px,${(hit.sy + S * hit.k * .5 + 12).toFixed(1)}px,0) translateX(-50%)`; }
    else if (s.last) { s.last = ''; gsap.to(tip, { opacity: 0, duration: .2, overwrite: true }); }
  }
  s.touch = !mFine.matches;
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; s.mx = e.clientX; s.my = e.clientY; s.over = mFine.matches && Math.abs(s.mx - s.cx) < s.S * 2.5 && Math.abs(s.my - s.cy) < s.S * 2.9 && s.p < .05; }, { passive: true });
  d.addEventListener('pointerleave', () => { s.over = false; });
  const blink = () => { gsap.timeline().to(eyes, { scaleY: .08, transformOrigin: '50% 50%', svgOrigin: '64 38', duration: .08, ease: 'power2.in' }).to(eyes, { scaleY: 1, duration: .16 }); };
  const happy = () => { blink(); const ic = $('.l-de .lock .icn'); if (ic) gsap.fromTo(ic, { rotate: -12, scale: 1.12 }, { rotate: 0, scale: 1, duration: .9, ease: 'elastic.out(1.1,.35)', clearProps: 'transform' }); };
  return { s, measure, render, blink, happy, it, root };
})();

/* ---------- let dronom ----------
   Pri brzom skrolu nema pretapanja, da obruč ne ostavlja duplu sliku.
   Svi kadrovi se skinu, ali raspakovani stoje samo oni oko trenutnog i svaki osmi.
   Raspakivanje ide van glavne niti, pa skrol nikad ne čeka sliku, a telefon ne troši memoriju. */
const drone = (() => {
  const c = $('.sky'), x = c.getContext('2d', { alpha: false }), D = window.LET || {}; let bmp = 'createImageBitmap' in window && location.protocol !== 'file:';
  let kind = '', n = 0, im = [], raw = [], busy = [], data = [], shown = -1, want = 0, cur = 0, last = 0, idle = 0, dir = 1, jobs = 0, at = -1, brz = 0;
  const file = i => 'store/let/' + kind + '/' + String(i).padStart(2, '0') + '.webp', wait = i => Math.abs(i - cur) * ((i - cur) * dir < 0 ? 1.7 : 1);
  const near = i => i % 8 === 0 || i === n - 1 || (i >= cur - (dir > 0 ? 5 : 12) && i <= cur + (dir > 0 ? 12 : 5));
  function put(i, b) { im[i] = b; if (shown < 0 || Math.abs(i - cur) < Math.abs(shown - cur)) draw(true); }
  function pump() { if (!bmp) return; for (let i = 0; i < n; i++) if (im[i] && !near(i)) { if (im[i].close) im[i].close(); im[i] = null; }
    while (jobs < 3) { let i = -1, bd = 1e9; for (let q = 0; q < n; q++) if (raw[q] && !im[q] && !busy[q] && near(q) && wait(q) < bd) { bd = wait(q); i = q; } if (i < 0) return;
      const my = kind; busy[i] = 1; jobs++; createImageBitmap(raw[i]).then(b => { jobs--; if (kind !== my) return b.close(); busy[i] = 0; put(i, b); pump(); }, () => { jobs--; if (kind === my) raw[i] = null; }); } }
  async function get(i, my) { if (bmp) { try { const r = await fetch(file(i)); if (!r.ok) throw 0; const b = await r.blob(); if (kind === my) { raw[i] = b; pump(); } return; } catch (e) { bmp = false; } }
    const g = new Image(); g.src = file(i); await g.decode(); if (kind === my) put(i, g); }
  function load() { const k = VW / VH < .8 ? 'p' : 'l'; if (k === kind) return; im.forEach(b => b && b.close && b.close()); kind = k; n = k === 'p' ? 72 : 104; data = D[k] || []; im = new Array(n).fill(null); raw = new Array(n).fill(null); busy = []; shown = at = -1; c.width = k === 'p' ? 600 : 1280; c.height = k === 'p' ? 1200 : 800;
    const ord = [], seen = new Set(); if (!ANIM) ord.push(5); else for (const st of [n - 1, 16, 8, 4, 2, 1]) for (let i = 0; i < n; i += st) if (!seen.has(i)) { seen.add(i); ord.push(i); }
    let j = 0; const next = async () => { while (kind === k && j < ord.length) { try { await get(ord[j++], k); } catch (e) {} } }; for (let q = 0; q < 6; q++) next(); }
  function draw(force) { if (!n) return; const f = clamp(0, n - 1, cur), a = Math.floor(f), b = Math.min(n - 1, a + 1), fr = f - a; let i = fr < .5 ? a : b;
    if (!im[i]) { let best = -1; for (let q = 1; q < n; q++) { if (im[i - q]) { best = i - q; break; } if (im[i + q]) { best = i + q; break; } } if (best < 0) return; i = best; }
    const mix = brz < .18 && im[a] && im[b] && a !== b ? smooth(prog(.42, .58, fr)) : -1, key = mix > 0 && mix < 1 ? f : i; if (!force && key === shown) return; shown = key;
    if (mix > 0 && mix < 1) { x.globalAlpha = 1; x.drawImage(im[a], 0, 0); x.globalAlpha = mix; x.drawImage(im[b], 0, 0); x.globalAlpha = 1; } else x.drawImage(im[i], 0, 0);
    const q = data[Math.round(f)]; if (q) { const hh = $('#hudH'), kk = $('#hudK'), v = q.v.toFixed(1).replace('.', L === 'en' ? '.' : ',') + ' m', g = q.k + '/4'; if (hh.textContent !== v) hh.textContent = v; if (kk.textContent !== g) { kk.textContent = g; if (ANIM) gsap.fromTo(kk, { scale: 1.45 }, { scale: 1, duration: .7, ease: 'back.out(2)', transformOrigin: '0 60%' }); } } }
  return { load, set(p) { want = p * (n - 1); }, tick(dt) { idle = Math.abs(want - last) < .01 ? idle + dt : 0; if (want !== last) dir = want > last ? 1 : -1; last = want; const g = idle > .07 ? Math.round(want) : want, c0 = cur; if (Math.abs(g - cur) < .004) cur = g; else cur = lerp(cur, g, 1 - Math.exp(-dt * 16)); brz = Math.abs(cur - c0); const r = Math.round(cur); if (r !== at) { at = r; pump(); } draw(); }, still() { cur = want = 5; load(); }, info: () => ({ kind, n, shown, imam: im.filter(Boolean).length, bmp }) };
})();

/* ---------- soba: zidovi od tlocrta ---------- */
const room = (() => {
  const el = $('#room'), PT = [[150, 110], [840, 110], [840, 395], [600, 395], [600, 620], [340, 620], [220, 620], [150, 620]], HH = 205, walls = [];
  const win = { 0: 1, 1: 1 };
  PT.forEach((a, i) => { const b = PT[(i + 1) % PT.length]; if (i === 5) return; const L_ = Math.hypot(b[0] - a[0], b[1] - a[1]), an = Math.atan2(a[1] - b[1], a[0] - b[0]) * 180 / Math.PI, w = d.createElement('div'); w.className = 'wall' + (win[i] ? ' win' : ''); w.style.width = L_ + 'px'; w.style.height = HH + 'px'; w._t = `translate3d(${b[0]}px,${b[1]}px,0) rotateZ(${an}deg) rotateX(90deg)`; w.style.transform = w._t + ' scaleY(0)'; el.append(w); walls.push(w); });
  const st = { rx: 0, rz: 0, k: 1, x: 0, y: 0, h: 0, b: 0 }, bulb = $('.bulb', el), sw = $('#switch'), dark = d.createElement('div'), rad = Math.PI / 180; let on = false; $('.cam').append(bulb);
  dark.style.cssText = 'position:absolute;inset:0;background:#04145A;opacity:0;pointer-events:none;will-change:opacity'; $('.s-el .stage').prepend(dark);
  function render() { el.style.transform = `translate3d(${st.x.toFixed(2)}px,${st.y.toFixed(2)}px,0) scale(${st.k.toFixed(4)}) rotateX(${st.rx.toFixed(3)}deg) rotateZ(${st.rz.toFixed(3)}deg)`; const v = st.h > .002 ? 'visible' : 'hidden'; for (const w of walls) { w.style.visibility = v; w.style.transform = `${w._t} scaleY(${st.h.toFixed(4)})`; }
    bulb.style.visibility = st.b > .002 ? 'visible' : 'hidden'; const X_ = 400 - 495, Y_ = 300 - 365, Z_ = 58 + 170 * (1 - st.b), cz = Math.cos(st.rz * rad), sz = Math.sin(st.rz * rad), cx = Math.cos(st.rx * rad), sx = Math.sin(st.rx * rad), y1 = X_ * sz + Y_ * cz, pf = 2600 / (2600 - (y1 * sx + Z_ * cx)); bulb.style.transform = `translate3d(${(((X_ * cz - Y_ * sz) * st.k + st.x) * pf).toFixed(2)}px,${(((y1 * cx - Z_ * sx) * st.k + st.y) * pf).toFixed(2)}px,0) scale(${((.4 + .6 * st.b) * st.k).toFixed(4)})`; bulb.style.opacity = st.b; }
  function light(v, fast) { if (on === v) return; on = v; sw.setAttribute('aria-checked', v); const q = { duration: fast ? .01 : v ? .5 : .3, ease: v ? 'power2.out' : 'power2.in', overwrite: 'auto' };
    gsap.to(el, { '--lit': v ? 1 : 0, ...q }); gsap.to('.pl-lit', { opacity: v ? 1 : 0, ...q }); gsap.to('.bulb i', { opacity: v ? 1 : 0, scale: v ? 1 : .4, ...q }); gsap.to('.bulb .gl', { fill: v ? '#FFE27A' : 'rgba(255,255,255,.22)', ...q }); gsap.to(dark, { opacity: v ? .62 : 0, ...q }); }
  sw.addEventListener('click', () => { light(!on); if (ANIM) gsap.fromTo(sw, { scale: .93 }, { scale: 1, duration: .6, ease: 'elastic.out(1.2,.4)' }); });
  gsap.set('.pl-lit,.bulb i', { opacity: 0 });
  return { st, render, light, isOn: () => on };
})();

/* ---------- kocka i trkači ---------- */
const play = (() => {
  const die = $('#die'), pips = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
  const face = [[1, 'rotateY(0deg)'], [6, 'rotateY(180deg)'], [2, 'rotateX(-90deg)'], [5, 'rotateX(90deg)'], [3, 'rotateY(90deg)'], [4, 'rotateY(-90deg)']];
  die.innerHTML = face.map(([v, r]) => `<div style="transform:${r} translateZ(calc(var(--d)/2))">${pips[v].map(n => `<i style="grid-area:${Math.ceil(n / 3)}/${(n - 1) % 3 + 1}"></i>`).join('')}</div>`).join('');
  const r1 = $('.run1 img'), r2 = $('.run2 img'); let f = 0;
  return { die, tick(dt, v) { f += dt * (9 + Math.min(26, Math.abs(v) * .011)); const a = Math.floor(f) % 12, b = Math.floor(f + 5) % 12; r1.style.transform = `translate3d(${-a * 100 / 12}%,0,0)`; r2.style.transform = `translate3d(${-b * 100 / 12}%,0,0)`; } };
})();

/* ---------- za biznis: narudžba od stola do kuhinje ---------- */
const biz = (() => {
  const el = $('#biz'); let tl = null, auto = false; const price = ['9,00', '4,50', '2,00'];
  function render() { if (tl) tl.kill(); tl = null; const eur = li === 0 ? 'KM' : '€', pr = p => li === 2 ? '€' + p.replace(',', '.') : p + ' ' + eur, D = T.dish.map(x => x[li]);
    el.innerHTML = `<div class="tab"><div class="tab-s"><h4>${t('bzKit')}</h4><div class="cols"><div>${t('bzN')}</div><div>${t('bzW')}</div><div>${t('bzR')}</div></div></div></div>
      <div class="gph ph"><div class="scr"><h4>${t('bzTable')}</h4>${D.map((x, i) => `<div class="dish"><span>${esc(x)}<small>${pr(price[i])}</small></span><i>${i === 2 ? 2 : 1}</i></div>`).join('')}<div class="sum"><span>${t('bzSum')}</span><span>${pr('17,50')}</span></div><button type="button">${t('bzSend')}</button></div></div>
      <div class="tick"><b><span>${t('bzTable')}</span><span>19:42</span></b>1× ${esc(D[0])}<br>1× ${esc(D[1])}<br>2× ${esc(D[2])}</div>`;
    $('button', el).addEventListener('click', run); if (!ANIM) gsap.set($('.tick', el), at(2)); }
  function at(i) { const r = el.getBoundingClientRect(), k = $('.tick', el), c = $$('.cols>div', el)[i].getBoundingClientRect(); return { x: c.left - r.left + (c.width - k.offsetWidth) / 2, y: c.top - r.top + (mPhone.matches ? 26 : 38), left: 0, top: 0, autoAlpha: 1, scale: 1, rotate: 0 }; }
  function run() { if (tl && tl.isActive()) return; const b = $('button', el), k = $('.tick', el), r = el.getBoundingClientRect(), q = b.getBoundingClientRect(), W = $$('.cols>div', el);
    b.classList.remove('ok'); b.textContent = t('bzSend');
    tl = gsap.timeline().set(k, { left: 0, top: 0, x: q.left - r.left + 6, y: q.top - r.top - 30, scale: .5, autoAlpha: 0, rotate: -6 }).to(b, { scale: .94, duration: .12, yoyo: true, repeat: 1 })
      .to(k, { autoAlpha: 1, duration: .15 }, .16).to(k, { ...at(0), duration: .95, ease: 'power3.inOut' }, .18).fromTo(k, { rotate: -6 }, { rotate: 4, duration: .5, ease: 'power1.inOut' }, .18).to(k, { rotate: 0, duration: .6, ease: 'elastic.out(1,.5)' }, .9)
      .fromTo(W[0], { backgroundColor: '#e7ece3' }, { backgroundColor: '#FFE0A8', duration: .2, yoyo: true, repeat: 1 }, 1.05).add(() => { b.textContent = t('bzSent'); }, .5)
      .to(k, { ...at(1), duration: .75, ease: 'power3.inOut' }, 2.1).to(k, { ...at(2), duration: .75, ease: 'power3.inOut' }, 3.5).fromTo(W[2], { backgroundColor: '#e7ece3' }, { backgroundColor: '#B5F0CE', duration: .35 }, 4.05).to(W[2], { backgroundColor: '#e7ece3', duration: 1.2 }, 5).add(() => { b.textContent = t('bzR'); b.classList.add('ok'); }, 4.05); }
  return { render, run, auto() { if (!auto) { auto = true; run(); } }, reset() { auto = false; } };
})();

/* ---------- jedan store, tri ekrana ---------- */
const dev = (() => {
  const el = $('#dev'), ids = window.DEV; el.innerHTML = `<div class="dvc"><i class="dvc-b1"></i><i class="dvc-b2"></i><i class="dvc-c"></i><i class="dvc-k"></i><div class="dvc-s">${ids.map(icon).join('')}</div></div>`;
  const box = $('.dvc', el), scr = $('.dvc-s', el), im = $$('img', scr), kb = $('.dvc-k', el), bd = $$('.dvc-b1,.dvc-b2,.dvc-c', el); let S = null; const st = { q: 0, t: 0 };
  function measure() { const w = el.clientWidth, h = el.clientHeight, ph = mPhone.matches, lw = Math.min(w * .79, h * 1.08, 860), pH = Math.min(h * (ph ? .96 : VH <= 520 ? .74 : .8), 760), sw = Math.min(w * .6, h * (ph ? .46 : .42), 320);
    const cell = (W_, H_, i, m) => { const r = i / 3 | 0, c = i % 3, sh = r === 1 ? .5 : r === 3 ? -.5 : 0;
      if (m === 0) { const k = Math.min(W_ / 6.1, H_ / 3.9), cc = i % 5, rr = i / 5 | 0; return [(cc - 2) * k * 1.17, (rr - 1) * k * 1.17, k]; }
      if (m === 1) { const k = W_ / 3.75; return [(c - 1) * k * 1.16, (r - 2) * k * 1.2, k]; }
      const k = W_ / 3.05, bx = (c - 1 + sh) * k * 1.08, by_ = (r - 2) * k * .96, q = Math.hypot(bx, by_), R = W_ * .86, u = q / R, W1 = u < 1 ? (1 + Math.cos(Math.PI * u)) / 2 : 0, F1 = u < 1 ? u / 2 + Math.sin(Math.PI * u) / (2 * Math.PI) : .5, g = q ? (.34 * q + .74 * R * F1) / q : 0; return [bx * g, by_ * g, k * (.34 + .74 * W1)]; };
    const mk = (W_, H_, r, pad, m) => ({ w: W_, h: H_, r, pad, c: ids.map((_, i) => cell(W_ - pad * 2, H_ - pad * 2, i, m)) });
    S = [mk(lw, lw * .64, 24, 13, 0), mk(pH * .485, pH, pH * .082, 10, 1), mk(sw, sw * 1.2, sw * .3, 11, 2)]; render(0); }
  function render(dt) { if (!S) return; st.t += dt; const i = st.q < 1 ? 0 : 1, f = gsap.parseEase('power2.inOut')(clamp(0, 1, st.q - i)), a = S[i], b = S[i + 1], w = lerp(a.w, b.w, f), h = lerp(a.h, b.h, f), r = lerp(a.r, b.r, f), p = lerp(a.pad, b.pad, f);
    box.style.cssText = `width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;border-radius:${r.toFixed(1)}px;transform:translate(-50%,-50%) rotate(${(Math.sin(f * Math.PI) * (i ? 5 : -5)).toFixed(2)}deg)`; scr.style.cssText = `left:${p}px;top:${p}px;right:${p}px;bottom:${p}px;border-radius:${Math.max(4, r - p).toFixed(1)}px;background:${st.q > 1.5 ? '#000' : ''}`;
    kb.style.opacity = 1 - prog(0, .35, st.q); bd.forEach(x => { x.style.opacity = prog(1.62, 1.9, st.q); });
    const cw = (w - p * 2) / 2, ch = (h - p * 2) / 2, nj = 1.6 * prog(1.5, 2, st.q); im.forEach((x, k) => { const A = a.c[k], B = b.c[k], dl = clamp(0, 1, f * 1.35 - (k % 5) * .07), e = smooth(dl), jx = Math.sin(st.t * .8 + k) * nj, jy = Math.cos(st.t * .7 + k * 1.7) * nj; x.style.transform = `translate3d(${(cw + lerp(A[0], B[0], e) + jx).toFixed(2)}px,${(ch + lerp(A[1], B[1], e) + jy).toFixed(2)}px,0) scale(${(lerp(A[2], B[2], e) / 120).toFixed(4)})`; }); }
  return { st, measure, render };
})();

/* ---------- skrol: mekan točkić na računaru, prirodan dodir na telefonu ---------- */
const scroll = (() => {
  let on = false, cur = 0, tgt = 0, lock = 0; const max = () => H.scrollHeight - innerHeight;
  if (ANIM) addEventListener('wheel', e => { if (lock || e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; if (e.target.closest && e.target.closest('.sheet,.pal,textarea')) return;
    const wheel = e.deltaMode === 1 || (e.wheelDeltaY && Math.abs(e.wheelDeltaY) % 120 === 0 && Math.abs(e.deltaY) >= 50); if (!wheel) { on = false; return; }
    e.preventDefault(); if (!on) { cur = tgt = scrollY; on = true; } tgt = clamp(0, max(), tgt + e.deltaY * (e.deltaMode === 1 ? 36 : 1)); }, { passive: false });
  addEventListener('keydown', () => { on = false; }); addEventListener('pointerdown', () => { on = false; }); addEventListener('touchstart', () => { on = false; gsap.killTweensOf(go_); }, { passive: true });
  const go_ = { y: 0 };
  function to(y, fast) { on = false; y = clamp(0, max(), y); const dist = Math.abs(y - scrollY); if (!ANIM || fast) { scrollTo(0, y); ScrollTrigger.update(); return; }
    if (dist > VH * 4.5) { const m = $('#sadrzaj'); gsap.timeline().to(m, { opacity: 0, duration: .16, ease: 'none' }).add(() => { scrollTo(0, y); ScrollTrigger.update(); }).to(m, { opacity: 1, duration: .42, ease: 'power2.out', clearProps: 'opacity' }, '+=.04'); return; }
    go_.y = scrollY; gsap.to(go_, { y, duration: clamp(.7, 1.5, dist / 1500), ease: 'power3.inOut', overwrite: true, onUpdate: () => { scrollTo(0, go_.y); ScrollTrigger.update(); } }); }
  return { to, tick(dt) { if (!on) return; cur = lerp(cur, tgt, 1 - Math.exp(-dt * 8.5)); if (Math.abs(tgt - cur) < .5) { cur = tgt; on = false; } scrollTo(0, cur); ScrollTrigger.update(); }, lock(v) { lock += v ? 1 : -1; if (lock < 0) lock = 0; H.classList.toggle('noscroll', lock > 0); if (lock) on = false; } };
})();
const topOf = el => el.getBoundingClientRect().top + scrollY;
const pos = (() => { const ids = ['danas', 'let', 'struja', 'sve-igre', 'novosti', 'novo', 'polica', 'sve', 'ekrani', 'biznis', 'omeni', 'kontakt'], T_ = {}; let ok = false; const old = () => { ok = false; }; new ResizeObserver(old).observe($('main')); addEventListener('resize', old); return { ids, old, get(i) { if (!ok) { ok = true; let nx = H.scrollHeight; for (let k = ids.length - 1; k >= 0; k--) { const e = d.getElementById(ids[k]); if (e.getClientRects().length) nx = topOf(e); T_[ids[k]] = nx; } } return T_[i]; } }; })();
function goTo(id) { const el = d.getElementById(id); if (!el || !el.getClientRects().length) return; let y = id === 'danas' ? 0 : topOf(el); if (id === 'sve-igre' && ANIM) y += VH * (mPhone.matches ? +el.dataset.lenM : +el.dataset.len) / 100 * .74; else if (id === 'sve') y += parseFloat(getComputedStyle(el).paddingTop) - (mPhone.matches ? 84 : 110); else if (id === 'biznis') y += parseFloat(getComputedStyle(el).paddingTop) - (mPhone.matches ? 70 : 84); else if (id === 'omeni' || id === 'kontakt' || id === 'novo' || id === 'novosti') y += parseFloat(getComputedStyle(el).paddingTop) - (mPhone.matches ? 84 : 130); scroll.to(y); }

/* ---------- scene ---------- */
/* root: dokument, da učitavanje unaprijed radi i kad je sajt otvoren u okviru druge stranice */
const ioM = m => { try { new IntersectionObserver(() => {}, { root: d }); return { root: d, rootMargin: m }; } catch (e) { return { rootMargin: m }; } };
let mm = null; const vis = {}; const io = new IntersectionObserver(es => es.forEach(e => { vis[e.target.id] = e.isIntersecting; if (e.isIntersecting && e.target.id === 'let') drone.load(); if (e.isIntersecting && e.target.id === 'biznis' && ANIM) setTimeout(() => biz.auto(), 700); }), ioM('0px'));
const near = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { drone.load(); near.disconnect(); } }), ioM('160% 0px'));
['danas', 'let', 'struja', 'sve-igre', 'polica', 'ekrani', 'biznis', 'kraj'].forEach(i => io.observe(d.getElementById(i))); const soon = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { $$('img[loading=lazy]', e.target).forEach(i => { i.loading = 'eager'; }); soon.unobserve(e.target); } }), ioM('260% 0px')); soon.observe($('#polica')); near.observe($('#let'));

function scenes() {
  mm = gsap.matchMedia();
  mm.add({ big: '(min-width:1024.02px),(min-width:760.02px) and (orientation:landscape),(max-height:520.98px) and (orientation:landscape)', small: TEL }, ctx => {
    const sm = ctx.conditions.small, low = !sm && VH <= 520, mid = !sm && VW < 1240, vh = v => () => VH * v / 100;
    $$('.scene').forEach(s => { s.style.setProperty('--len', s.dataset.len); s.style.setProperty('--len-m', s.dataset.lenM); });
    const lines = (sel, o) => SplitText.create(sel, { type: 'lines', reduceWhiteSpace: false, mask: 'lines', linesClass: 'ln', ...o }).lines;
    const scene = (id, build) => { const el = d.getElementById(id), stage = $('.stage', el), len = +(sm ? el.dataset.lenM : el.dataset.len), tl = gsap.timeline({ defaults: { ease: 'none' } }); build(tl, stage, el, len); tl.set({}, {}, len);
      ScrollTrigger.create({ trigger: el, start: 'top top', end: () => '+=' + VH * len / 100, animation: tl, scrub: true });
      const nx = el.nextElementSibling; if (nx) { const dim = d.createElement('i'); dim.className = 'dim'; dim.style.cssText = 'position:absolute;inset:0;z-index:20;background:#000;opacity:0;pointer-events:none;will-change:opacity'; stage.append(dim); ctx.add(() => () => dim.remove());
        const R = sm ? 34 : 44, nst = $('.stage', nx) || nx; gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: nx, start: 'top bottom', end: 'top top', scrub: true, onToggle: q => { stage.style.willChange = q.isActive ? 'transform' : ''; } } }).fromTo(stage, { scale: 1 }, { scale: sm ? .94 : .92, duration: 1 }, 0).fromTo(dim, { opacity: 0 }, { opacity: .34, duration: 1 }, 0).fromTo(stage, { borderRadius: '0px' }, { borderRadius: R + 'px', duration: .12, immediateRender: false }, 0).fromTo(nst, { borderTopLeftRadius: R, borderTopRightRadius: R }, { borderTopLeftRadius: nst === nx ? R : 0, borderTopRightRadius: nst === nx ? R : 0, duration: .1 }, .9); } };

    /* 1. košnica u Deutsch */
    scene('danas', (tl, st) => { const h = lines('.hero-t .h1'), dh = lines('.l-de .h2'), s = hive.s;
      tl.to(h, { yPercent: -128, duration: 26, stagger: 4, ease: 'power2.in' }, 0).to('.hero-b', { y: -50, opacity: 0, duration: 20, ease: 'power1.in' }, 0).set('.l-hero', { visibility: 'hidden' }, 46)
        .fromTo(s, { p: 0 }, { p: 1, duration: 92 }, 0).set('.l-de', { visibility: 'visible' }, 74)
        .fromTo(s, { f: 0 }, { f: 1, duration: 46, ease: 'power3.inOut' }, 80).fromTo('.l-de .lock .icn', { opacity: 0 }, { opacity: 1, duration: 1 }, 125.5)
        .fromTo('.l-de .lock .nm,.l-de .lock .pill', { x: 40, opacity: 0 }, { x: 0, opacity: 1, duration: 22, stagger: 5, ease: 'power3.out' }, 114)
        .fromTo(dh, { yPercent: 128 }, { yPercent: 0, duration: 30, stagger: 6, ease: 'power3.out' }, 107).fromTo('.de-t .p', { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 24, ease: 'power3.out' }, 126);
      if (sm) tl.fromTo('.de-v .ph-c', { y: vh(70), rotationZ: 5 }, { y: 0, rotationZ: 0, duration: 58, ease: 'power3.out' }, 86).fromTo('.de-v .ph-l', { y: vh(80), x: 0 }, { y: 34, x: () => -VW * .33, rotationZ: -9, scale: .86, duration: 60, ease: 'power3.out' }, 94).fromTo('.de-v .ph-r', { y: vh(80), x: 0 }, { y: 34, x: () => VW * .33, rotationZ: 9, scale: .86, duration: 60, ease: 'power3.out' }, 100)
        .fromTo('.quiz', { y: vh(50), scale: .8 }, { y: 0, scale: 1, duration: 40, ease: 'back.out(1.3)' }, 138).to('.de-v .ph-c', { y: -26, duration: 100 }, 170).to('.de-v .ph-l,.de-v .ph-r', { y: -4, duration: 100 }, 170);
      else tl.fromTo('.de-v .ph-c', { y: vh(110), rotationY: -28, rotationX: 24, rotationZ: 6 }, { y: 0, rotationY: -9, rotationX: 5, rotationZ: 0, duration: 74, ease: 'power3.out' }, 84).fromTo('.de-v .ph-l', { y: vh(120), x: 0, rotationZ: 0 }, { y: () => VH * .05, x: () => -VW * .148, rotationZ: -8, rotationY: 14, scale: .85, duration: 74, ease: 'power3.out' }, 94).fromTo('.de-v .ph-r', { y: vh(120), x: 0, rotationZ: 0 }, { y: () => VH * .03, x: () => VW * .148, rotationZ: 8, rotationY: -22, scale: .85, duration: 74, ease: 'power3.out' }, 102)
        .fromTo('.quiz', { y: vh(60), x: 60, rotationZ: 10 }, { y: 0, x: 0, rotationZ: -2, duration: 52, ease: 'back.out(1.25)' }, 142)
        .to('.de-v .ph-c', { y: () => -VH * .045, rotationY: 6, duration: 150 }, 180).to('.de-v .ph-l', { y: () => -VH * .03, rotationZ: -11, duration: 150 }, 180).to('.de-v .ph-r', { y: () => VH * .1, rotationZ: 11, duration: 150 }, 180).to('.quiz', { y: () => -VH * .035, rotationZ: 1, duration: 140 }, 194); });

    /* 2. let */
    scene('let', (tl, st, el, len) => { const a = lines('.cap-a .h2'), b = lines('.cap-b .h2'), c = lines('.cap-c .h2'), q = { p: 0 }, k = len / 340;
      tl.fromTo(q, { p: 0 }, { p: 1, duration: len - 8, onUpdate: () => drone.set(q.p) }, 0).to(a, { yPercent: -128, duration: 17 * k, stagger: 3, ease: 'power2.in' }, 26 * k)
        .set('.cap-b', { visibility: 'visible' }, 124 * k).fromTo(b, { yPercent: 128 }, { yPercent: 0, duration: 26 * k, stagger: 4, ease: 'power3.out' }, 126 * k).to(b, { yPercent: -128, duration: 17 * k, stagger: 3, ease: 'power2.in' }, 168 * k)
        .set('.cap-c', { visibility: 'visible' }, 266 * k).fromTo(c, { yPercent: 128 }, { yPercent: 0, duration: 28 * k, stagger: 4, ease: 'power3.out' }, 268 * k);
      gsap.fromTo('.s-fpv .lock-card,.s-fpv .hud', { y: 130 }, { y: 0, stagger: sm ? 0 : .1, duration: 1, ease: 'back.out(1.2)', scrollTrigger: { trigger: el, start: 'top 45%', toggleActions: 'play none none reverse' } }); });

    /* 3. tlocrt, kablovi, soba, svjetlo */
    scene('struja', (tl, st, el, len) => { const s = room.st, k = len / 420, v = $('.el-v'), fit = () => Math.min(v.clientWidth / (sm ? 772 : 1090), v.clientHeight / (sm ? 800 : 850)), g = $$('.pl-dim g'), stp = $$('.steps li'), ar = { v: 0 }, at = $('.pl-area'), cab = $$('.cab path'), W = $$('.wago .w'); let auto = false; if (sm) v.style.setProperty('--et', Math.max(...stp.map(x => x.offsetTop + x.offsetHeight)) + $('.steps').offsetTop + $('.el-t').offsetTop + 4 + 'px');
      const zoom = () => fit() * (sm ? 1.62 : 1.95), focus = [325, 440], to = (x, y, z) => ({ x: () => (495 - x) * z(), y: () => (365 - y) * z() }), z1 = to(focus[0], focus[1], zoom);
      gsap.set(s, { rx: 0, rz: 0, h: 0, b: 0, x: 0, y: 0, k: fit() });
      const pl = $('.pl-line'), pen = { a: 0, b: 0 }, ink = () => { const v = clamp(0, 1, pen.a + pen.b); pl.style.strokeDasharray = v + ' 2'; pl.style.strokeDashoffset = (v - 1) / 2; }; ink();
      gsap.to(pen, { a: .34, ease: 'none', onUpdate: ink, scrollTrigger: { trigger: el, start: 'top 60%', end: 'top top', scrub: true } });
      tl.fromTo(pen, { b: 0 }, { b: .66, duration: 52 * k, ease: 'power1.out', onUpdate: ink }, 0).fromTo('.pl-fill,.pl-win,.pl-door', { opacity: 0 }, { opacity: 1, duration: 20 * k, stagger: 8 * k }, 44 * k)
        .fromTo(g, { opacity: 0, scale: .7, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, duration: 14 * k, stagger: 6 * k, ease: 'back.out(2)' }, 26 * k)
        .fromTo(at, { opacity: 0 }, { opacity: 1, duration: 8 * k }, 60 * k).fromTo(ar, { v: 0 }, { v: 13.24, duration: 34 * k, onUpdate: () => { at.textContent = ar.v.toFixed(2).replace('.', L === 'en' ? '.' : ',') + ' m²'; } }, 60 * k)
        .fromTo(s, { x: 0, y: 0, k: fit }, { ...z1, k: zoom, duration: 46 * k, ease: 'power2.inOut' }, 112 * k).to([g, at], { opacity: 0, duration: 16 * k }, 112 * k)
        .fromTo('.box', { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, duration: 26 * k, ease: 'back.out(1.7)' }, 124 * k).fromTo('.panel,.sock,.swi', { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, duration: 22 * k, stagger: 8 * k, ease: 'back.out(2)' }, 118 * k)
        .fromTo(cab, { strokeDashoffset: 1.01 }, { strokeDashoffset: 0, duration: 40 * k, stagger: 9 * k, ease: 'power1.inOut' }, 140 * k).fromTo('.cores', { opacity: 0 }, { opacity: 1, duration: 16 * k }, 168 * k)
        .fromTo(W, { y: -46, opacity: 0 }, { y: 0, opacity: 1, duration: 16 * k, stagger: 8 * k, ease: 'bounce.out' }, 160 * k)
        .to(s, { x: () => fit() * (sm ? 30 : mid ? 92 : -10), y: () => fit() * (sm ? 40 : 104), k: () => fit() * (sm ? .88 : mid ? 1.02 : 1.12), rx: 57, rz: -36, duration: 66 * k, ease: 'power2.inOut' }, 246 * k).to('.box,.panel,.sock,.swi', { opacity: .9, duration: 10 }, 260 * k)
        .to(s, { h: 1, duration: 50 * k, ease: 'back.out(1.15)' }, 284 * k).to(s, { b: 1, duration: 28 * k, ease: 'back.out(1.6)' }, 322 * k).fromTo('.switch', { scale: 0, rotate: -30 }, { scale: 1, rotate: 0, duration: 22 * k, ease: 'back.out(1.8)' }, 326 * k)
        .to(s, { rz: -46, duration: 78 * k }, 342 * k);
      const lamp = 362 * k; tl.eventCallback('onUpdate', () => { room.render(); const n = tl.time() > lamp; if (n !== auto) { auto = n; room.light(n); } });
      tl.fromTo(stp[0], { opacity: 1 }, { opacity: sm ? 0 : .5, duration: 14 * k }, 108 * k).fromTo(stp[1], { opacity: sm ? 0 : .5 }, { opacity: 1, duration: 14 * k }, (sm ? 122 : 110) * k).to(stp[1], { opacity: sm ? 0 : .5, duration: 14 * k }, 240 * k).fromTo(stp[2], { opacity: sm ? 0 : .5 }, { opacity: 1, duration: 14 * k }, (sm ? 254 : 242) * k);
      if (sm) { tl.fromTo(stp[1], { y: 30 }, { y: 0, duration: 16 * k, ease: 'power2.out' }, 122 * k).fromTo(stp[2], { y: 30 }, { y: 0, duration: 16 * k, ease: 'power2.out' }, 254 * k).set(stp[0], { visibility: 'hidden' }, 122 * k).set(stp[1], { visibility: 'visible' }, 122 * k).set(stp[1], { visibility: 'hidden' }, 254 * k).set(stp[2], { visibility: 'visible' }, 254 * k); gsap.set([stp[1], stp[2]], { visibility: 'hidden' }); }
      room.render(); });

    /* 4. igre */
    scene('sve-igre', (tl, st, el, len) => { const k = len / 300, g = $$('.gtw'), W = lines('.ig-t .h1');
      tl.fromTo('.die-w', { y: () => -VH * .95 }, { y: 0, duration: 62 * k, ease: 'bounce.out' }, -8).fromTo(play.die, { rotationX: 640, rotationY: -560, rotationZ: 90 }, { rotationX: -22, rotationY: 214, rotationZ: 0, duration: 78 * k, ease: 'power2.out' }, 0)
        .fromTo('.pn', { y: () => VH * .5, rotationZ: i => [-30, 24, -20, 30][i] }, { y: 0, rotationZ: 0, duration: 34 * k, stagger: 6 * k, ease: 'back.out(1.5)' }, 6)
        .fromTo('.run1', { x: () => -VW * .1 }, { x: () => VW * 1.1, duration: 104 * k }, 0).fromTo('.run2', { x: () => -VW * (sm ? .62 : .42) }, { x: () => VW * (sm ? 1.04 : 1.02), duration: 118 * k }, 0)
        .to('.pn', { y: i => [-60, -110, -110, -60][i], duration: 14 * k, stagger: 5 * k, ease: 'power2.out', yoyo: true, repeat: 1 }, 62 * k)
        .to('.ig-t .lock,.ig-t .p', { opacity: 0, y: -30, duration: 18 * k, ease: 'power1.in' }, 104 * k).to('.ig-t .h1', { scale: sm ? .62 : .5, y: () => -$('.ig-t .h1').offsetTop + $('.ig-t').offsetTop + (sm ? 66 : 88), transformOrigin: '50% 0', opacity: low ? 0 : 1, duration: 50 * k, ease: 'power2.inOut' }, 108 * k)
        .to('.die-w', { y: () => -VH * .3, scale: .3, opacity: 0, duration: 30 * k, ease: 'power2.in' }, 110 * k).to('.pn', { y: () => VH * .4, duration: 26 * k, stagger: 3 * k, ease: 'power2.in' }, 108 * k)
        .set('.ig-g', { visibility: 'visible' }, 118 * k).fromTo(g, { y: () => VH * .9, rotationZ: i => (i % 2 ? 7 : -7), scale: .9 }, { y: 0, rotationZ: 0, scale: 1, duration: 54 * k, stagger: { each: 6 * k, from: 'start' }, ease: 'power3.out' }, 120 * k)
        .fromTo('.scr', { strokeDasharray: 420, strokeDashoffset: 420 }, { strokeDashoffset: 0, duration: 60 * k }, 190 * k); });

    /* 5. polica: na računaru ide postrance, na telefonu je pravi prst-skrol */
    const shelf = $('#polica'), rail = $('#rail'), cards = $$('.card', rail), par = () => { const c = VW / 2; for (const e of cards) { const r = e._x - rail._o - c, u = clamp(-1.3, 1.3, r / VW), p = e._ph; if (p) p.style.transform = `translate3d(${(u * -34).toFixed(1)}px,${(Math.abs(u) * 60).toFixed(1)}px,0) rotate(${(u * 7).toFixed(2)}deg)`; } };
    const mes = () => { const b = rail.getBoundingClientRect().left; cards.forEach(e => { const r = e.getBoundingClientRect(); e._x = r.left - b + r.width / 2 + (sm ? rail.scrollLeft : 0); e._ph = $('.ph', e); }); };
    rail._o = 0;
    if (!sm) { shelf.classList.add('pin'); const over = () => Math.max(0, rail.scrollWidth - VW); mes(); shelf.style.height = VH + over() + 'px';
      gsap.fromTo(rail, { x: 0 }, { x: () => -over(), ease: 'none', scrollTrigger: { trigger: shelf, start: 'top top', end: () => '+=' + over(), scrub: true, invalidateOnRefresh: true, onUpdate: s => { rail._o = s.progress * over(); par(); } } }); par(); ctx.add(() => () => { shelf.classList.remove('pin'); shelf.style.height = ''; }); }
    else { mes(); const f = () => { rail._o = rail.scrollLeft; par(); }; rail.addEventListener('scroll', f, { passive: true }); f(); ctx.add(() => () => rail.removeEventListener('scroll', f)); }
    gsap.from(cards.slice(0, 5), { y: 120, opacity: 0, duration: 1, stagger: .07, ease: 'power3.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: shelf, start: 'top 72%' } });

    /* naslovi u običnom toku */
    $$('.nv').forEach((e, i) => { gsap.from(e, { y: sm ? 70 : 110 + (i % 2) * 50, scale: sm ? .94 : .9, ease: 'none', scrollTrigger: { trigger: e, start: 'top bottom', end: sm ? 'top 70%' : 'top 58%', scrub: true } }); const v = $('.nv-v>*', e); gsap.fromTo(v, { scale: 1.16 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: e, start: 'top bottom', end: 'bottom 55%', scrub: true } }); });
    ['#novo .h2', '#polica .h2', '#sve .h2', '#biznis .h2', '#omeni .h2', '#kontakt .h1'].forEach(q => { gsap.from(lines(q), { yPercent: 128, duration: 1.05, stagger: .08, ease: 'power4.out', scrollTrigger: { trigger: q, start: 'top 88%' } }); });
    ScrollTrigger.batch('#list .row', { start: 'top bottom+=60', once: true, interval: .05, batchMax: sm ? 4 : 6, onEnter: b => gsap.fromTo(b, { y: 34, opacity: 0 }, { y: 0, opacity: 1, duration: .55, stagger: .03, clearProps: 'transform,opacity' }) });

    /* 7. računar, telefon, sat */
    const dl = $$('.dev-l li'); if (sm) $('.dev-v').style.setProperty('--dt', $('.dev-t').offsetTop + $('.dev-l').offsetTop + Math.max(...dl.map(e => e.offsetHeight)) + 14 + 'px'); dev.measure(); const dsec = $('#ekrani'), dlen = +dsec.dataset.len; dsec.style.setProperty('--len', dlen); gsap.set(dl, { visibility: 'hidden' });
    const dt = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: dsec, start: 'top top', end: 'bottom bottom', scrub: true, invalidateOnRefresh: true, onRefresh: () => dev.measure(), onUpdate: () => dev.render(0) } });
    dt.fromTo(dev.st, { q: 0 }, { q: 1, duration: 30 }, 16).to(dev.st, { q: 2, duration: 30 }, 60).set({}, {}, 100);
    dl.forEach((e, i) => { const a = [0, 34, 78][i], z = [22, 66, 101][i]; dt.set(e, { visibility: 'visible' }, a).fromTo(e, { y: i ? 40 : 0, opacity: i ? 0 : 1 }, { y: 0, opacity: 1, duration: 8, ease: 'power2.out' }, a); if (i < 2) dt.to(e, { y: -40, opacity: 0, duration: 7, ease: 'power2.in' }, z).set(e, { visibility: 'hidden' }, z + 7); });

    /* 8-11 */
    gsap.from('.biz-c', { scale: .9, y: 90, ease: 'none', scrollTrigger: { trigger: '.biz-c', start: 'top bottom', end: 'top 35%', scrub: true } });
    const say = SplitText.create('.about .say', { type: 'words', reduceWhiteSpace: false }); gsap.fromTo(say.words, { opacity: .13 }, { opacity: 1, duration: 1, stagger: .5, ease: 'none', scrollTrigger: { trigger: '.about .say', start: 'top 80%', end: 'bottom 62%', scrub: true } });
    $$('.about [data-n]').forEach(e => { const n = +e.dataset.n, o = { v: n > 100 ? 1990 : 0 }; gsap.to(o, { v: n, duration: 1.6, ease: 'power3.out', scrollTrigger: { trigger: e, start: 'top 90%' }, onUpdate: () => { e.textContent = Math.round(o.v); }, onStart: () => { e.textContent = Math.round(o.v); } }); });
    gsap.from('.con .chan,.form', { y: 70, opacity: 0, duration: 1, stagger: .09, clearProps: 'transform,opacity', scrollTrigger: { trigger: '.con', start: 'top 62%' } });
    const fw = SplitText.create('.foot-w', { type: 'chars', mask: 'chars', charsClass: 'ch' }), ft = { trigger: '.con', start: 'bottom bottom', end: () => '+=' + Math.min($('.foot').offsetHeight, H.scrollHeight), scrub: true };
    gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: ft }).fromTo('.liq', { y: 53 }, { y: 24, duration: 1 }, 0).fromTo(fw.chars, { yPercent: 105 }, { yPercent: 0, duration: .5, stagger: .06, ease: 'power3.out' }, .1).fromTo('.tikva', { rotate: -14, y: 60 }, { rotate: 0, y: 0, duration: 1, ease: 'power2.out' }, 0);
    const vode = [gsap.to('.tikva .w1', { x: -20, duration: 2.6, repeat: -1, ease: 'none', paused: true }), gsap.fromTo('.tikva .w2', { x: -20 }, { x: 0, duration: 3.4, repeat: -1, ease: 'none', paused: true }), ...$$('.bub circle').map((b, i) => gsap.fromTo(b, { y: 4, opacity: 0 }, { y: -24, opacity: 1, duration: 2.2 + i * .5, delay: i * .6, repeat: -1, ease: 'power1.in', paused: true }))], nap = s => { const z = s.progress <= 0; if (z === nap.z) return; nap.z = z; $('.foot').classList.toggle('spava', z); vode.forEach(q => q.paused(z)); }; ScrollTrigger.create({ trigger: '#kontakt', start: 'top bottom', onUpdate: nap, onRefresh: nap });
    hive.measure();
    ScrollTrigger.addEventListener('refresh', hive.measure); ctx.add(() => () => ScrollTrigger.removeEventListener('refresh', hive.measure)); if (uv) ctx.ignore(uvod);
  });
  ScrollTrigger.sort(); ScrollTrigger.refresh();
}
/* uvod: košnica se skupi iz velike ikone, pa uđu naslov, tekst i traka. Ako se ekran u međuvremenu promijeni, nastavlja se od istog trenutka. */
let uv = null, uv0 = 0;
function uvod() { const t = uv ? gsap.ticker.time - uv0 : 0; if (uv) uv.kill(); else uv0 = gsap.ticker.time; gsap.set('.hero-t .lead,.hero-t .cta,.bar,.tabs', { clearProps: 'transform,opacity' }); uv = gsap.timeline({ onComplete: () => { uv = null; } });
  uv.fromTo(hive.s, { intro: .62 }, { intro: 0, duration: 1.75, ease: 'expo.inOut' }, 0).fromTo($$('.hero-t .ln'), { y: (i, e) => e.offsetHeight * 1.3 }, { y: 0, duration: 1.15, stagger: .09, ease: 'power4.out' }, .72)
    .fromTo('.hero-t .lead,.hero-t .cta', { y: 34, opacity: 0 }, { y: 0, opacity: 1, duration: .9, stagger: .1, ease: 'power3.out' }, 1.15).from('.bar', { y: -90, duration: 1, ease: 'power4.out', clearProps: 'transform' }, .9).from('.tabs', { y: 120, duration: 1, ease: 'power4.out', clearProps: 'transform' }, 1); if (t) uv.time(t); }
/* nova verzija podataka (admin, poruka uživo) ili prijava admina: isti ekran, novi sadržaj */
SJ.render = () => { if (!ready) return texts(); rebuild(texts); bars.on(); if (sheet.id) { if (by[sheet.id]) sheet.refresh(); else sheet.close(); } javi(); };
const javi = () => d.dispatchEvent(new CustomEvent('bl:render'));
let adm = H.classList.contains('is-admin'); new MutationObserver(() => { const a = H.classList.contains('is-admin'); if (a !== adm) { adm = a; SJ.render(); } }).observe(H, { attributes: true, attributeFilter: ['class'] });
function rebuild(fn) { const y = scrollY / Math.max(1, H.scrollHeight); if (mm) mm.revert(); mm = null; measureView(); if (fn) fn(); if (ANIM) { room.light(false, true); scenes(); scrollTo(0, y * H.scrollHeight); ScrollTrigger.update(); } else still(); }
function still() { /* mirna verzija: iste scene u završnoj pozi, bez kretanja */
  const sm = mPhone.matches, mid = !sm && VW < 1240, v = $('.el-v'), f = Math.min(v.clientWidth / (sm ? 772 : 1090), v.clientHeight / (sm ? 800 : 850)); hive.measure(); hive.s.time = 0; hive.render(0); drone.still();
  Object.assign(room.st, { x: f * (sm ? 30 : mid ? 92 : -10), y: f * (sm ? 40 : 104), k: f * (sm ? .88 : mid ? 1.02 : 1.12), rx: 57, rz: -43, h: 1, b: 1 }); gsap.set('.pl-dim g,.pl-area', { opacity: 0 }); room.render(); room.light(true, true);
  dev.st.q = sm ? 1 : 0; dev.measure(); }

/* ---------- otkucaj ---------- */
let lastY = scrollY, vel = 0;
gsap.ticker.add((time, ms) => { const dt = Math.min(.05, ms / 1000); if (!ANIM) return; scroll.tick(dt); const y = scrollY; vel = lerp(vel, (y - lastY) / Math.max(.001, dt), .2); lastY = y;
  const live = (a, b) => y + VH > pos.get(a) && y < pos.get(b); if (live('danas', 'let')) hive.render(dt); if (live('let', 'struja')) drone.tick(dt); if (live('sve-igre', 'polica')) play.tick(dt, vel); if (live('ekrani', 'biznis')) dev.render(dt); });
setInterval(() => { if (ANIM && vis.danas && !d.hidden && hive.s.p > .4 && hive.s.f < .98) hive.blink(); }, 3200);

/* ---------- traka i kartice pri dnu ---------- */
const bars = (() => {
  const map = { let: 'danas', struja: 'danas', novosti: 'danas', novo: 'sve', polica: 'sve', ekrani: 'sve' }, tabs = $('#tabs'), ti = $('.tabs-i'); let cur = '', dir = 0, lastS = 0;
  function set(id) { if (id === cur) return; cur = id; $$('.nav a,.tabs a').forEach(a => { const on = a.dataset.go === id; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); }); const i = $$('.tabs a').findIndex(a => a.dataset.go === id); ti.style.opacity = i < 0 ? 0 : 1; if (i >= 0) ti.style.transform = `translateX(${i * 100}%)`; }
  /* chat dugme se na telefonu skloni dok traju scene, osim kad je razgovor otvoren ili ima novih poruka */
  function chat(y) { const c = $('bash-chat'), r = c && c.shadowRoot; if (!r) return; const p = $('.panel', r), n = $('.bd', r), v = ANIM && mPhone.matches && y > VH * .3 && y < pos.get('novo') - VH * .5 && (!p || p.hidden) && (!n || n.hidden) ? 'hidden' : ''; if (c.style.visibility !== v) c.style.visibility = v; }
  function on() { const y = scrollY, m = VH * .5; let now = 'danas'; for (const s of pos.ids) { if (pos.get(s) - y <= m) now = s; } set(map[now] || now); chat(y); if (!ANIM || !mPhone.matches) return; const dd = y - lastS; if (Math.abs(dd) < 8) return; lastS = y; const n = dd > 0 && y > 200 ? 1 : 0; if (n !== dir) { dir = n; gsap.to(tabs, { scale: n ? .86 : 1, y: n ? 6 : 0, duration: .5, ease: 'power3.out', overwrite: true }); } }
  let q = false; addEventListener('scroll', () => { if (!q) { q = true; requestAnimationFrame(() => { q = false; on(); }); } }, { passive: true }); return { on };
})();

/* ---------- stranica aplikacije ---------- */
const sheet = (() => {
  let el = null, from = null, cur = '', back = null, busy = false, run = null; const over = $('#over');
  async function news(p, box) { const x = await SJ.info(p); if (!x || !box.isConnected) return; const f = v => { const q = new Date(v); return L === 'bs' ? `${q.getDate()}. ${q.getMonth() + 1}. ${q.getFullYear()}.` : q.toLocaleDateString(L === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
    if (x.log.length) box.innerHTML = `<h3>${t('sNews')}</h3><ul class="nw">${x.log.slice(0, 4).map(c => `<li><time>${f(c.d)}</time><span>${esc(c.m)}</span></li>`).join('')}</ul>`;
    const fx = $('.sh-f', el), add = (a, b) => fx.insertAdjacentHTML('beforeend', `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`); if (x.version && !p.version) add(t('iVer'), x.version); if (x.size) add(t('iSize'), (x.size / 1048576).toFixed(1).replace('.', L === 'en' ? '.' : ',') + ' MB'); if (x.updated) add(t('iUpd'), f(x.updated)); }
  function html(p) { const lk = SJ.locked(p), x = p.t[L], a = [], b = (h, at, l) => a.push(`<a class="btn${a.length ? ' ghost' : ''}" href="${esc(h)}"${at}>${esc(l)}</a>`), q = k => SJ[k](p), v = window.VIDEO[p.id], ok = (window.OKRUGLE || {})[p.id] || [];
    if (!lk) { if (p.web) b(p.web, ext(p.web), t(p.cat === 'games' ? 'play' : 'open')); if (p.apk) b(q('apk').h, q('apk').a, p.exe ? 'Android' : t('get') + ' APK'); if (p.exe) b(q('exe').h, q('exe').a, p.apk ? 'Windows' : t('get')); if (p.alt) b(p.alt.href, '', p.alt.label[L] || p.alt.label.bs); if (p.page) b(p.page, '', t('sPage')); }
    const film = !lk && v !== undefined ? `<div class="sh-v${svijetlo(v)}"${v ? ` style="--vb:${v}"` : ''}>${video(p.id)}${v ? `<b>${esc(x.sub)}</b>` : ''}</div>` : '', gal = lk ? '' : ok.map(s => `<div class="ok"><img src="${esc(shot(s))}" alt="" width="480" height="480" loading="lazy" decoding="async"></div>`).join('') + p.shots.map(s => p.wide ? `<div class="w"><img src="${esc(shot(s))}" alt="${esc(p.name)}" loading="lazy" decoding="async"></div>` : phone(s, false)).join('');
    const rel = P.filter(z => z.id !== p.id && !SJ.locked(z) && z.status !== 'soon').map(z => [z, (z.cat === p.cat ? 2 : 0) + (z.group === p.group ? 1 : 0)]).sort((m, n) => n[1] - m[1]).slice(0, 3).map(z => z[0]);
    return `<button class="sh-x" type="button" aria-label="${t('close')}">${ico('x')}</button><div class="sh-s"><header class="sh-h"><span class="icn">${icon(p.id)}</span><div><h2 id="sh-n">${esc(p.name)}</h2><p>${esc(sub(p))}</p>${a.length ? `<div class="sh-a">${a.join('')}</div>` : ''}</div></header>
      <dl class="sh-f"><div><dt>${t('iCat')}</dt><dd>${esc(cat(p))}</dd></div><div><dt>${t('iPlat')}</dt><dd>${esc(plat(p.platform))}</dd></div>${lk ? '' : `<div><dt>${t('iPrice')}</dt><dd>${p.status === 'soon' ? t('soon') : t('free')}</dd></div>`}${p.version && !lk ? `<div><dt>${t('iVer')}</dt><dd>${esc(p.version)}</dd></div>` : ''}</dl>
      ${film}${gal ? `<div class="sh-g">${gal}</div>` : ''}<div class="sh-b">${lk ? `<form class="lk" id="lkF">${ico('lock')}<label for="lkP">${t('lockH')}</label><div><input type="password" id="lkP" placeholder="${t('lockPh')}" autocomplete="current-password" required><button class="btn" type="submit">${t('lockedGo')}</button></div><p class="f-s bad" role="status" aria-live="polite"></p></form>`
        : `<p class="say">${esc(x.long)}</p>${x.more ? `<p class="mr">${esc(x.more)}</p>` : ''}${(x.feats || []).length ? `<h3>${t('sFeat')}</h3><ul class="ft">${x.feats.map(f => `<li>${ico('check')}<span>${esc(f)}</span></li>`).join('')}</ul>` : ''}<div class="sh-n"></div>`}
      ${lk || p.status === 'soon' ? '' : `<div class="qr" hidden><svg shape-rendering="crispEdges" aria-hidden="true"><path/></svg><div><b>${t('sQr')}</b><span>${t('sQrP')}</span></div></div>`}
      ${lk ? '' : `<button class="btn ghost sh-q" type="button" data-ask="${esc(p.name)}">${ico('chat')}${t('sAsk')}</button>`}
      <h3>${t('sRel')}</h3><ul class="rl">${rel.map(z => `<li class="row" data-app="${z.id}"><a class="icn" href="${esc(SJ.adr(z))}" tabindex="-1" aria-hidden="true">${icon(z.id)}</a><div class="nm"><a href="${esc(SJ.adr(z))}"><b>${esc(z.name)}</b><span class="sb">${esc(sub(z))}</span></a></div></li>`).join('')}</ul></div></div>`; }
  const fokus = () => (kbd ? $('.sh-x', el) : el).focus({ preventScroll: true });
  function open(id, src) { const p = by[id]; if (!p) return; if (busy && run) run.progress(1); if (el) { cur = id; el.setAttribute('style', look(id)); el.classList.toggle('dk', dark(id)); el.innerHTML = html(p); wire(p); if (ANIM) gsap.from($('.sh-s', el), { opacity: 0, y: 30, duration: .5, clearProps: 'transform,opacity' }); return; }
    cur = id; from = src || null; back = d.activeElement; scroll.lock(true); over.innerHTML = `<div class="scrim"></div><article class="sheet${dark(id) ? ' dk' : ''}" role="dialog" aria-modal="true" aria-labelledby="sh-n" tabindex="-1" style="${look(id)}">${html(p)}</article>`; el = $('.sheet', over); wire(p); d.title = p.name + ' · bashlab · basaofficial'; gsap.set(el, { willChange: 'clip-path' });
    const sc = $('.scrim', over); if (!ANIM) { sc.style.opacity = 1; fokus(); return; }
    busy = true; const R = el.getBoundingClientRect(), box = src && (src.closest('.card') || src.closest('.nv') || src.closest('.gt')), sr = (box || (src && ($('.icn', src) || src)) || el).getBoundingClientRect(), ok = src && sr.width && sr.bottom > 0 && sr.top < innerHeight, rad = mPhone.matches ? 0 : 44, ic = $('.sh-h .icn', el), a = ic.getBoundingClientRect(), si = src && (src.closest('.card,.nv') ? $('.icn', src.closest('.card,.nv')) : $('.icn', src) || src).getBoundingClientRect();
    const tl = run = gsap.timeline({ onComplete: () => { busy = false; run = null; gsap.set(el, { clearProps: 'clipPath,willChange,transform' }); } }); tl.to(sc, { opacity: 1, duration: .4, ease: 'none' }, 0);
    if (ok) { const ins = `inset(${(sr.top - R.top).toFixed(1)}px ${(R.right - sr.right).toFixed(1)}px ${(R.bottom - sr.bottom).toFixed(1)}px ${(sr.left - R.left).toFixed(1)}px round ${box ? 38 : sr.width * .23}px)`; tl.fromTo(el, { clipPath: ins }, { clipPath: `inset(0px 0px 0px 0px round ${rad}px)`, duration: .72, ease: 'expo.inOut' }, 0); el.classList.add('morph'); tl.fromTo($('.sh-s', el), { opacity: 0 }, { opacity: 1, duration: .28, ease: 'none', clearProps: 'opacity' }, .34).add(() => el && el.classList.remove('morph'), .72);
      const f = d.createElement('div'); f.className = 'fly'; f.innerHTML = icon(id); f.style.width = f.style.height = a.width + 'px'; $('img', f).style.cssText = 'width:100%;height:100%'; over.append(f); ic.style.opacity = 0; if (src.closest('.hive')) src.style.opacity = 0; tl.fromTo(f, { x: si.left, y: si.top, scale: si.width / a.width }, { x: a.left, y: a.top, scale: 1, duration: .72, ease: 'expo.inOut' }, 0).add(() => { ic.style.opacity = ''; f.remove(); }, .73); }
    else tl.fromTo(el, { y: innerHeight }, { y: 0, duration: .7, ease: 'expo.out' }, 0);
    tl.from($$('.sh-h>div>*', el), { y: 34, opacity: 0, duration: .55, stagger: .05, clearProps: 'transform,opacity' }, .38).from($$('.sh-v,.sh-g>*', el).slice(0, 4), { y: 90, opacity: 0, duration: .75, stagger: .07, clearProps: 'transform,opacity' }, .44).from('.sh-x', { scale: 0, duration: .5, ease: 'back.out(2)', clearProps: 'transform' }, .55); fokus(); }
  function wire(p) { const me = el; $('.sh-x', el).onclick = () => leave(); const n = $('.sh-n', el), q = $('.qr', el), f = $('#lkF', el); if (n) news(p, n); $$('.sh-h', el).forEach(h => swipe(h)); videos(el);
    /* slika položena, a okvir uspravan (npr. aplikaciju dodao admin): pokaži je široku */
    $$('.sh-g .ph img', el).forEach(i => { const z = () => { if (i.naturalWidth > i.naturalHeight * 1.05) i.parentElement.className = 'w'; }; i.complete ? z() : i.addEventListener('load', z, { once: true }); });
    if (q) SJ.qr(SJ.adr(p)).then(([k, w]) => { if (el !== me) return; const v = $('svg', q); v.setAttribute('viewBox', `0 0 ${k} ${k}`); $('path', v).setAttribute('d', w); q.hidden = false; }).catch(() => {});
    if (f) f.addEventListener('submit', async e => { e.preventDefault(); const i = $('input', f); if (await SJ.unlock(p, i.value)) { SJ.render(); if (ANIM) gsap.from($$('.sh-v,.sh-g>*,.sh-b>*', el), { y: 40, opacity: 0, duration: .6, stagger: .05, clearProps: 'transform,opacity' }); } else { $('.f-s', f).textContent = t('lockBad'); i.select(); if (ANIM) gsap.fromTo(i.parentElement, { x: -9 }, { x: 0, duration: .5, ease: 'elastic.out(1.6,.22)' }); } }); }
  function refresh() { const p = by[cur]; if (!el || !p || busy) return; const y = $('.sh-s', el).scrollTop; el.setAttribute('style', look(cur)); el.innerHTML = html(p); wire(p); $('.sh-s', el).scrollTop = y; }
  function swipe(h) { if (!ANIM) return; let y0 = null, dy = 0; h.addEventListener('touchstart', e => { y0 = $('.sh-s', el).scrollTop < 4 ? e.touches[0].clientY : null; dy = 0; }, { passive: true }); h.addEventListener('touchmove', e => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); gsap.set(el, { y: dy * .7, scale: 1 - dy / 4200 }); }, { passive: true }); h.addEventListener('touchend', () => { if (y0 === null) return; y0 = null; if (dy > 110) leave(); else gsap.to(el, { y: 0, scale: 1, duration: .5, clearProps: 'transform' }); }); }
  function leave() { if (location.hash.length > 1) { try { if (history.state && history.state.bl) return history.back(); history.replaceState(null, '', location.pathname + location.search); } catch (e) {} } close(); }
  function close() { if (!el) return; if (busy) { if (!run) return; run.progress(1); } const e = el, sc = $('.scrim', over), end = () => { run = null; over.innerHTML = ''; scroll.lock(false); busy = false; if (from && from.style) from.style.opacity = ''; if (back && back.focus) back.focus({ preventScroll: true }); }; el = null; cur = ''; d.title = TITLE; if (!ANIM) return end(); busy = true;
    const s = from && (from.closest('.card,.nv') || $('.icn', from) || from), r = s && s.isConnected && s.getBoundingClientRect(), R = e.getBoundingClientRect(), tl = run = gsap.timeline({ onComplete: end }); tl.to(sc, { opacity: 0, duration: .45, ease: 'none' }, .05);
    if (r && r.width && r.bottom > 0 && r.top < innerHeight && R.top < 60) { const f = d.createElement('div'), a = $('.sh-h .icn', e).getBoundingClientRect(), si = (from.closest('.card,.nv') ? $('.icn', from.closest('.card,.nv')) : $('.icn', from) || from).getBoundingClientRect(); f.className = 'fly'; f.innerHTML = icon(from.dataset.app || from.dataset.id); f.style.width = f.style.height = a.width + 'px'; $('img', f).style.cssText = 'width:100%;height:100%'; over.append(f); $('.sh-h .icn', e).style.opacity = 0; e.classList.add('morph'); tl.to($('.sh-s', e), { opacity: 0, duration: .2, ease: 'none' }, 0).to('.sh-x', { opacity: 0, duration: .12 }, 0);
      tl.fromTo(e, { clipPath: `inset(0px 0px 0px 0px round ${mPhone.matches ? 0 : 44}px)` }, { clipPath: `inset(${r.top - R.top}px ${R.right - r.right}px ${R.bottom - r.bottom}px ${r.left - R.left}px round ${r.width > 200 ? 38 : r.width * .23}px)`, duration: .56, ease: 'expo.inOut' }, 0).fromTo(f, { x: a.left, y: a.top, scale: 1 }, { x: si.left, y: si.top, scale: si.width / a.width, duration: .56, ease: 'expo.inOut' }, 0).to(e, { opacity: 0, duration: .14 }, .44); }
    else tl.to(e, { y: innerHeight * 1.05, duration: .5, ease: 'power3.in' }, 0); }
  return { open, close, leave, refresh, get id() { return cur; } };
})();

/* adresa: #deutsch otvara aplikaciju; rade i stari oblici #/p/deutsch, #/projekti, #/o-meni */
let click = null; const STARO = { projekti: 'sve', 'o-meni': 'omeni' };
const route = () => { let h = location.hash.replace(/^#\/?(p\/)?/, ''); h = STARO[h] || h; if (by[h]) { if (sheet.id !== h) sheet.open(h, click); } else { sheet.close(); if (h && d.getElementById(h) && !click) goTo(h); } click = null; };
addEventListener('hashchange', route); addEventListener('popstate', route);
function openApp(id, src) { if (!by[id]) return; pal.close(); click = src; try { history.pushState({ bl: 1 }, '', '#' + id); } catch (e) {} if (sheet.id !== id) sheet.open(id, src); click = null; }

/* ---------- pretraga ---------- */
const pal = (() => {
  let el = null, i = 0, back = null; const root = d.createElement('div'); d.body.append(root); const norm = s => s.toLowerCase().replace(/\u00a0/g, ' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const items = q => { const n = norm(q.trim()), A = SJ.list().map(id => by[id]).filter(p => !n || n.split(/\s+/).every(w => norm([p.name, p.id, sub(p), short(p), cat(p), ...(SJ.locked(p) ? [] : [p.platform, p.apk ? 'apk android' : '', p.exe ? 'exe windows pc' : '', ...p.t[L].feats || []])].join(' ')).includes(w))).sort((a, b) => n ? norm(b.name).includes(n) - norm(a.name).includes(n) : 0).map(p => ({ id: p.id, h: `<span class="icn">${icon(p.id)}</span><span><b>${esc(p.name)}</b><span class="sb">${esc(sub(p))}</span></span>` })), red = (i, b, s) => `<span class="go">${ico(i)}</span><span><b>${esc(b)}</b><span class="sb">${esc(s)}</span></span>`, S = [['novo', 'nvH'], ['sve-igre', 'navGames'], ['biznis', 'navBiz'], ['omeni', 'navAbout'], ['kontakt', 'navContact']].filter(x => n && (x[0] !== 'biznis' || H.classList.contains('is-admin')) && norm(t(x[1])).includes(n)).map(x => ({ go: x[0], h: red('arrow', t(x[1]), t('pGo')) }));
    if (n && norm(t('acc') + ' login prijava konto').includes(n)) S.push({ href: 'racun/', h: red('user', t('acc'), t('pGo')) }); if (/^(sudo|admin)/.test(n)) S.push({ adm: 1, h: red('lock', 'sudo su', 'admin') }); return [...S, ...A]; };
  function draw() { if (!el) return; const q = $('input', el).value, r = items(q); i = clamp(0, Math.max(0, r.length - 1), i); $('ul', el).innerHTML = r.length ? r.map((x, k) => `<li><a href="${esc(x.href || (x.id ? SJ.adr(by[x.id]) : '#' + (x.go || '')))}" class="${k === i ? 'on' : ''}"${x.id ? ` data-app="${x.id}"` : x.go ? ` data-go="${x.go}"` : x.adm ? ' data-adm' : ''}>${x.h}</a></li>`).join('') : `<li class="none">${t('pNone')} „${esc(q)}“</li>`; }
  function open() { if (el) return; back = d.activeElement; i = 0; scroll.lock(true); root.innerHTML = `<div class="scrim" style="z-index:80"></div><div class="pal" role="dialog" aria-modal="true" aria-label="${t('search')}"><div class="pal-i">${ico('search')}<input type="search" placeholder="${t('pPh')}" aria-label="${t('search')}" autocomplete="off" spellcheck="false"><button class="ib" type="button" aria-label="${t('close')}">${ico('x')}</button></div><ul></ul></div>`; el = $('.pal', root); draw(); const inp = $('input', el); inp.focus({ preventScroll: true });
    inp.oninput = () => { i = 0; draw(); }; $('.ib', el).onclick = close; $('.scrim', root).onclick = close; el.addEventListener('keydown', e => { const n = $$('li a', el).length; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); i = (i + (e.key === 'ArrowDown' ? 1 : -1) + n) % Math.max(1, n); draw(); const o = $('.on', el); if (o) o.scrollIntoView({ block: 'nearest' }); } if (e.key === 'Enter') { e.preventDefault(); const o = $('.on', el); if (o) o.click(); } });
    if (ANIM) { gsap.to($('.scrim', root), { opacity: 1, duration: .25, ease: 'none' }); gsap.fromTo(el, { y: mPhone.matches ? -60 : -30, scale: .94, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: .55, ease: 'back.out(1.5)', clearProps: 'transform,opacity' }); gsap.from($$('li', el).slice(0, 8), { y: 26, opacity: 0, stagger: .025, duration: .45, clearProps: 'transform,opacity' }); } else $('.scrim', root).style.opacity = 1; }
  function close() { if (!el) return; const e = el; el = null; scroll.lock(false); const end = () => { root.innerHTML = ''; }; if (back && back.focus) back.focus({ preventScroll: true }); if (!ANIM) return end(); gsap.to(e, { y: -16, scale: .97, opacity: 0, duration: .18, ease: 'power2.in', onComplete: end }); gsap.to($('.scrim', root), { opacity: 0, duration: .18 }); }
  return { open, close, get on() { return !!el; } };
})();

/* ---------- događaji ---------- */
const toast = SJ.toast;
d.addEventListener('click', e => {
  const q = s => e.target.closest(s); let x;
  if ((x = q('[data-search]'))) return pal.open(); if ((x = q('[data-lang]'))) return setLang(x.dataset.lang); if (q('[data-theme-btn]')) return theme(); if ((x = q('[data-motion]'))) { store.set('bl_motion', x.dataset.motion); scrollTo(0, 0); return location.reload(); } if (q('.scrim') && !pal.on) return sheet.leave();
  if ((x = q('[data-mail]'))) { const m = 'wbash.dev@gmail.com', ok = () => toast(t('copied')); if (navigator.clipboard) navigator.clipboard.writeText(m).then(ok, () => { location.href = 'mailto:' + m; }); else location.href = 'mailto:' + m; return; }
  if ((x = q('[data-f]'))) return setFilter(x.dataset.f);
  if ((x = q('[data-gh]'))) { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); return SJ.get(by[x.dataset.id], x.dataset.gh); }
  if (q('[data-inst]')) return SJ.install(); if (q('[data-adm]')) { e.preventDefault(); pal.close(); return SJ.admin(); } if (q('[data-more]')) { svePs = true; objave(); ScrollTrigger.refresh(); return javi(); }
  if ((x = q('[data-ask]'))) { e.preventDefault(); const n = x.dataset.ask, u = () => { $('#fApp').value = n; goTo('kontakt'); setTimeout(() => $('#form').elements.poruka.focus({ preventScroll: true }), ANIM ? 1500 : 50); }; if (!sheet.id) return u(); sheet.leave(); return setTimeout(u, ANIM ? 750 : 60); }
  if ((x = q('[data-go]'))) { e.preventDefault(); pal.close(); return goTo(x.dataset.go); }
  if (e.ctrlKey || e.metaKey || e.shiftKey || q('.adm-tools') || q('.pill[href]:not([data-app])') || q('.btn')) return;
  if ((x = q('[data-app]'))) { e.preventDefault(); openApp(x.dataset.app, x); } });
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); pal.on ? pal.close() : pal.open(); } else if (e.key === 'Escape') { if (pal.on) pal.close(); else if (sheet.id) sheet.leave(); } else if (e.key === '/' && !/input|textarea/i.test(d.activeElement.tagName) && !pal.on) { e.preventDefault(); pal.open(); }
  else if (e.key === 'Tab' && $('.sheet,.pal')) { const f = $$('a[href],button,input', $('.pal') || $('.sheet')).filter(n => n.tabIndex >= 0 && n.offsetParent); if (!f.length) return; const a = f[0], z = f[f.length - 1], van = !f.includes(d.activeElement); if (e.shiftKey && (van || d.activeElement === a)) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && (van || d.activeElement === z)) { e.preventDefault(); a.focus(); } } });

function setLang(l) { if (l === L) return; L = l; li = { bs: 0, de: 1, en: 2 }[l]; H.lang = l; store.set('bl_lang', l); rebuild(texts); bars.on(); }
function theme() { const dark = H.dataset.theme ? H.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches, v = dark ? 'light' : 'dark', go = () => { H.dataset.theme = v; store.set('bl_theme', v); }; if (ANIM && d.startViewTransition) d.startViewTransition(go); else go(); }

/* filter: redovi klize na novo mjesto (FLIP) */
function setFilter(f) { if (f === filter) return; filter = f; $$('#chips button').forEach(b => { const on = b.dataset.f === f; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); if (on) b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: ANIM ? 'smooth' : 'auto' }); });
  const rows = $$('#list .row'), list = $('#list'), h0 = list.offsetHeight; rows.forEach(r => { gsap.killTweensOf(r); gsap.set(r, { clearProps: 'transform,opacity' }); }); const a = new Map(rows.filter(r => !r.hidden).map(r => [r, r.getBoundingClientRect()])); rows.forEach(r => { r.hidden = !(f === 'all' || r.dataset.cat === f); });
  if (ANIM) { const h1 = list.offsetHeight; gsap.fromTo(list, { height: h0 }, { height: h1, duration: .6, ease: 'expo.inOut', clearProps: 'height', onComplete: () => ScrollTrigger.refresh() }); let k = 0; rows.filter(r => !r.hidden).forEach(r => { const o = a.get(r), n = r.getBoundingClientRect(); if (o) { if (o.left !== n.left || o.top !== n.top) gsap.fromTo(r, { x: o.left - n.left, y: o.top - n.top }, { x: 0, y: 0, duration: .65, ease: 'expo.inOut', clearProps: 'transform' }); } else gsap.fromTo(r, { scale: .8, opacity: 0 }, { scale: 1, opacity: 1, duration: .5, delay: .16 + .025 * k++, ease: 'back.out(1.5)', clearProps: 'transform,opacity' }); }); } }
$$('#list').forEach(() => 0);

/* pogled na aplikaciju dok mišem prelaziš listu */
if (ANIM && mFine.matches) { const pk = d.createElement('div'); pk.className = 'peek ph'; pk.setAttribute('aria-hidden', 'true'); pk.innerHTML = '<img alt="">'; d.body.append(pk); const im = $('img', pk), xT = gsap.quickTo(pk, 'x', { duration: .55, ease: 'power3' }), yT = gsap.quickTo(pk, 'y', { duration: .55, ease: 'power3' }), rT = gsap.quickTo(pk, 'rotation', { duration: .7, ease: 'power3' }); let on = '', lx = 0;
  $('#list').addEventListener('pointermove', e => { const r = e.target.closest('.row'), p = r && by[r.dataset.id], s = p && !p.wide && p.shots[0]; const x = e.clientX + 34, y = clamp(20, innerHeight - 392, e.clientY - 190); rT(clamp(-9, 9, (e.clientX - lx) * .9)); lx = e.clientX; if (!s) { if (on) { on = ''; gsap.to(pk, { autoAlpha: 0, scale: .7, duration: .25, overwrite: 'auto' }); } return; } if (on !== s) { if (!on) gsap.set(pk, { x, y }); on = s; im.src = shot(s); gsap.to(pk, { autoAlpha: 1, scale: 1, duration: .4, ease: 'back.out(1.5)', overwrite: 'auto' }); } xT(x + 172 > innerWidth - 10 ? e.clientX - 206 : x); yT(y); });
  $('#list').addEventListener('pointerleave', () => { on = ''; gsap.to(pk, { autoAlpha: 0, scale: .7, duration: .25, overwrite: 'auto' }); }); gsap.set(pk, { scale: .7 }); }

/* kontakt */
$('#form').addEventListener('submit', async e => { e.preventDefault(); const f = e.target, st = $('.f-s', f), b = $('button[type=submit]', f), v = n => (f.elements[n].value || '').trim(); st.className = 'f-s'; if (f.elements._honey.value) return; if (!v('kontakt') || !v('poruka')) { st.classList.add('bad'); st.textContent = t('fReq'); (v('kontakt') ? f.elements.poruka : f.elements.kontakt).focus(); return; }
  b.disabled = true; b.textContent = t('fSending'); const app = f.elements.app.value, body = { Ime: v('ime') || '-', Kontakt: v('kontakt'), Vrsta: f.elements.vrsta.value, Aplikacija: app || 'Nova ideja', Poruka: v('poruka'), Jezik: L, _subject: `bashlab upit: ${f.elements.vrsta.value}${app ? ' – ' + app : ''}`, _template: 'table', _captcha: 'false' }; if (/@.+\./.test(v('kontakt')) && v('kontakt')[0] !== '@') body._replyto = v('kontakt');
  try { const r = await fetch('https://formsubmit.co/ajax/wbash.dev@gmail.com', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) }), j = await r.json().catch(() => ({})); if (!r.ok || String(j.success) !== 'true') throw 0; st.textContent = t('fOk'); f.reset(); }
  catch (x) { st.classList.add('bad'); st.innerHTML = `${t('fErr')} <a href="mailto:wbash.dev@gmail.com?subject=${encodeURIComponent(body._subject)}&body=${encodeURIComponent(body.Poruka)}">wbash.dev@gmail.com</a>`; } b.disabled = false; b.textContent = t('fSend'); });

let rw = innerWidth, rt, ready = false; addEventListener('resize', () => { if (!ready || innerWidth === rw && (mPhone.matches || !mFine.matches)) return; rw = innerWidth; clearTimeout(rt); rt = setTimeout(() => rebuild(), 160); });

/* ---------- početak ---------- */
texts();
$$('.l-de .ph img').forEach(i => { if (i.decode) i.decode().catch(() => {}); });
if (ANIM && 'scrollRestoration' in history) history.scrollRestoration = 'auto';
/* u okviru bez veličine (skriven) čeka da postane vidljiv */
const boot = () => { if (!innerWidth || !innerHeight) return addEventListener('resize', boot, { once: true }); rw = innerWidth; ready = true; measureView(); if (!ANIM) { still(); bars.on(); route(); return javi(); }
  const top = scrollY < 40 && !location.hash; hive.s.intro = top ? .62 : 0; scenes(); bars.on();
  if (top) uvod();
  route(); javi(); };
const fonts = d.fonts && d.fonts.load ? Promise.race([Promise.all([d.fonts.load('760 40px Inter'), d.fonts.load('450 16px Inter')]), new Promise(r => setTimeout(r, 900))]) : Promise.resolve();
/* izmjene iz admin panela: ako stignu prije početka, sajt odmah krene s njima */
const nov = SJ.fresh.then(ch => { if (!ch) return; if (ready) SJ.render(); else texts(); });
Promise.all([fonts, Promise.race([nov, new Promise(r => setTimeout(r, 500))])]).then(boot, boot);
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.STORE_DBG = { hive, drone, room, dev, scroll, sheet, pal, biz, goTo };
})();
