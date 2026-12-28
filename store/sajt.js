/* bashlab store: veza sa sajtom.
   Aplikacije dolaze iz assets/projects.js, a izmjene, objave i sakrivene aplikacije iz data/site.json (admin panel).
   Ovdje su i preuzimanja, zaključane aplikacije, QR kodovi, poruke uživo, instalacija sajta i ulaz za admina. */
(function () {
'use strict';
const d = document, H = d.documentElement, SAT = H.classList.contains('sat'), SITE = 'https://basaofficial.github.io/', BASE = window.PROJECTS || [], P = [], by = {}, T = window.T, X = window.LOOK;
const $ = s => d.querySelector(s), li = () => ({ bs: 0, de: 1, en: 2 }[H.lang] || 0), t = k => T[k][li()];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mem = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const lib = (src, ok) => { let p; return () => p || (p = ok() ? Promise.resolve() : new Promise((res, rej) => { const s = d.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; d.head.append(s); })); };

/* ---------- podaci: osnovni spisak + izmjene iz admin panela ---------- */
let DATA = { v: 0, posts: [], apps: [], hidden: [], edits: {} };
const own = u => typeof u === 'string' ? u.replace(/^https:\/\/basaofficial\.github\.io\//, '') : u;
function norm(p) { const q = Object.assign({ tags: [], shots: [], c: ['#30d985', '#0b3d2a'], icon: 'bolt', platform: 'Web', status: 'live', group: 'apps', cat: 'tools' }, p); q.shots = q.shots || []; q.web = own(q.web); q.page = own(q.page); const b = Object.assign({ sub: '', short: '', long: '', feats: [] }, p.t && p.t.bs); q.t = {}; ['bs', 'de', 'en'].forEach(l => { q.t[l] = Object.assign({}, b, p.t && p.t[l]); }); Object.keys(q.t.bs).forEach(k => { q.t.bs[k] = window.vezi(q.t.bs[k]); }); return q; }
function merge(x) { Object.keys(X).forEach(k => { if (X[k].bez) delete X[k]; }); DATA = Object.assign({ v: 0, posts: [], apps: [], hidden: [], edits: {} }, x); const hid = new Set(DATA.hidden || []);
  const all = BASE.filter(p => !hid.has(p.id)).map(p => { const e = DATA.edits && DATA.edits[p.id]; if (!e) return norm(p); const q = Object.assign({}, p, e.f), z = {}; ['bs', 'de', 'en'].forEach(l => { z[l] = Object.assign({}, p.t && (p.t[l] || p.t.bs), e.t && e.t[l]); }); q.t = z; return norm(q); }).concat((DATA.apps || []).filter(a => a && a.id && !hid.has(a.id)).map(norm));
  P.length = 0; P.push(...all); Object.keys(by).forEach(k => { delete by[k]; }); P.forEach(p => { by[p.id] = p; }); }
/* scene imaju svoje aplikacije, pa rade i ako je admin neku sakrio iz spiska */
const any = id => by[id] || norm(BASE.find(p => p.id === id) || { id, name: id });
/* redoslijed: nove aplikacije koje dizajn još ne poznaje idu prve */
const list = () => { const k = new Set(window.RED); return P.filter(p => !k.has(p.id)).map(p => p.id).concat(window.RED.filter(id => by[id])); };

const KEY = 'bl_data'; let had = false; try { const c = JSON.parse(mem.get(KEY)); if (c) { merge(c); had = true; } } catch (e) {} if (!had) merge();
const fresh = (window.__sj || fetch('data/site.json?t=' + Date.now(), { cache: 'no-store' }).then(r => { if (!r.ok) throw r.status; return r.json(); })).then(x => { if ((x.v || 0) < (DATA.v || 0)) return false; const ch = (x.v || 0) !== (DATA.v || 0); if (ch) merge(x); mem.set(KEY, JSON.stringify(x)); return ch; }).catch(() => false);

/* ---------- boje i ikone ---------- */
const IC = {"pad":"<path d=\"M6.5 8h11a4 4 0 0 1 3.9 4.8l-.8 4a2.6 2.6 0 0 1-4.6 1l-1.5-2H9.5l-1.5 2a2.6 2.6 0 0 1-4.6-1l-.8-4A4 4 0 0 1 6.5 8z\"/><path d=\"M8 11v3M6.5 12.5h3\"/><circle cx=\"15.5\" cy=\"11.5\" r=\".8\" fill=\"currentColor\"/><circle cx=\"17.2\" cy=\"13.6\" r=\".8\" fill=\"currentColor\"/>","shield":"<path d=\"M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5z\"/><path d=\"M9.5 15l2.5-7 2.5 7M10.4 12.6h3.2\"/>","dice":"<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"4\"/><circle cx=\"8.5\" cy=\"8.5\" r=\"1.3\" fill=\"currentColor\"/><circle cx=\"15.5\" cy=\"15.5\" r=\"1.3\" fill=\"currentColor\"/><circle cx=\"15.5\" cy=\"8.5\" r=\"1.3\" fill=\"currentColor\"/><circle cx=\"8.5\" cy=\"15.5\" r=\"1.3\" fill=\"currentColor\"/>","apple":"<path d=\"M12 7c-2-3-7-2-7 3 0 6 4 11 7 11s7-5 7-11c0-5-5-6-7-3z\"/><path d=\"M12 7c0-2 1-4 3-4\"/>","radio":"<rect x=\"7\" y=\"2\" width=\"10\" height=\"20\" rx=\"3\"/><path d=\"M12 6v3M10 13h4M10 16h4\"/><path d=\"M3 9a6 6 0 0 0 0 6M21 9a6 6 0 0 1 0 6\"/>","bolt":"<path d=\"M13 2L4 14h7l-1 8 9-12h-7z\"/>","battery":"<rect x=\"2\" y=\"7\" width=\"17\" height=\"10\" rx=\"2.5\"/><path d=\"M22 11v2\"/><path d=\"M6 10v4M9.5 10v4M13 10v4\"/>","hand":"<path d=\"M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8\"/><path d=\"M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.4l-3.6-3.6a2 2 0 0 1 2.8-2.8L7 15\"/>","ruler":"<path d=\"M3 16.5L16.5 3 21 7.5 7.5 21z\"/><path d=\"M7 12.5l2 2M9.8 9.7l1.4 1.4M12.5 7l2 2M15.3 4.2l1.4 1.4\"/>","book":"<path d=\"M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z\"/><path d=\"M4 21.5A2.5 2.5 0 0 1 6.5 19H20M9 7h7M9 11h5\"/>","car":"<path d=\"M5 17h14v-5l-2-5H7l-2 5z\"/><path d=\"M5 12h14\"/><circle cx=\"8\" cy=\"15\" r=\"1.2\" fill=\"currentColor\"/><circle cx=\"16\" cy=\"15\" r=\"1.2\" fill=\"currentColor\"/><path d=\"M6 17v2M18 17v2\"/>","speaker":"<path d=\"M4 9h3l5-4v14l-5-4H4z\"/><path d=\"M15.5 9a4 4 0 0 1 0 6M18.5 6a8 8 0 0 1 0 12\"/>","drone":"<circle cx=\"5.5\" cy=\"5.5\" r=\"2.5\"/><circle cx=\"18.5\" cy=\"5.5\" r=\"2.5\"/><circle cx=\"5.5\" cy=\"18.5\" r=\"2.5\"/><circle cx=\"18.5\" cy=\"18.5\" r=\"2.5\"/><path d=\"M7.5 7.5l2.5 2.5M16.5 7.5L14 10M7.5 16.5l2.5-2.5M16.5 16.5L14 14\"/><rect x=\"9.5\" y=\"9.5\" width=\"5\" height=\"5\" rx=\"1.2\"/>","music":"<path d=\"M9 18V5l12-2v13\"/><circle cx=\"6\" cy=\"18\" r=\"3\"/><circle cx=\"18\" cy=\"16\" r=\"3\"/>","watch":"<rect x=\"6.5\" y=\"6\" width=\"11\" height=\"12\" rx=\"3.5\"/><path d=\"M9 6l.6-3.5h4.8L15 6M9 18l.6 3.5h4.8L15 18\"/><path d=\"M10.4 9.6l4 1.6-1.7.8-.8 1.7z\"/>","frame":"<rect x=\"2.5\" y=\"4\" width=\"19\" height=\"13\" rx=\"2.5\"/><path d=\"M5.5 14l4-4.5 3 3 2-2 4 3.5M8.5 20.5h7\"/><circle cx=\"16\" cy=\"7.8\" r=\"1\"/>","clock":"<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7v5l3.5 2\"/>","wrench":"<path d=\"M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z\"/>","food":"<path d=\"M7 2v9M4 2v5a3 3 0 0 0 6 0V2M7 11v11M17 22V2c-2.5 1.5-4 4-4 8h4\"/>","tablet":"<rect x=\"4\" y=\"2\" width=\"16\" height=\"20\" rx=\"3\"/><path d=\"M11 18h2\"/>","pen":"<path d=\"M15.5 4.5l4 4L9 19l-5 1 1-5z\"/><path d=\"M13.5 6.5l4 4\"/>","cloud":"<path d=\"M7 18a5 5 0 0 1-.6-10A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z\"/><path d=\"M3 3l18 18\"/>"};
const lum = h => { const n = parseInt(String(h).slice(1), 16), f = v => { v /= 255; return v <= .04 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(n >> 16 & 255) + .7152 * f(n >> 8 & 255) + .0722 * f(n & 255); };
const look = id => { if (X[id]) return X[id]; const p = any(id), c = p.c, dark = (lum(c[0]) + lum(c[1])) / 2 < .3; return X[id] = { c, ink: dark ? '#ffffff' : '#0a0f0c', dark: dark ? 1 : 0, bez: 1 }; };
const icon = id => { if (!look(id).bez) return 'store/icons/' + id + '.svg'; const p = any(id), q = 'M64 0C124 0 128 4 128 64S124 128 64 128 0 124 0 64 4 0 64 0Z';
  return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g" x1=".25" y1="0" x2=".7" y2="1"><stop stop-color="${p.c[0]}"/><stop offset="1" stop-color="${p.c[1]}"/></linearGradient></defs><path fill="url(#g)" d="${q}"/><g transform="translate(26 26) scale(3.17)" color="#fff" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${IC[p.icon] || IC.bolt}</g></svg>`); };
const shot = s => /[/.]/.test(s) ? s : 'assets/shots/' + s + '.webp';

/* ---------- zaključane aplikacije (p.lock = sha256 šifre malim slovima) ---------- */
const locked = p => !!p.lock && mem.get('bl_unlock_' + p.id) !== '1';
async function unlock(p, pass) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pass.trim().toLowerCase())), h = [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); if (h !== p.lock) return false; mem.set('bl_unlock_' + p.id, '1'); return true; }

/* ---------- GitHub: verzija, veličina i šta je novo (bez vidljivog linka) ---------- */
const run = {};
async function gh(path, ttl) { const k = 'bl_gh:' + path; if (run[k] && Date.now() - run[k].t < ttl) return run[k].d; let c = null; try { c = JSON.parse(mem.get(k)); } catch (e) {} if (c && Date.now() - c.t < ttl) return c.d;
  const p = fetch('https://api.github.com/' + path, { headers: { Accept: 'application/vnd.github+json' } }).then(r => { if (!r.ok) throw r.status; return r.json(); }).then(x => { mem.set(k, JSON.stringify({ t: Date.now(), d: x })); return x; }).catch(() => c && c.d); run[k] = { t: Date.now(), d: p }; return p; }
const fileVer = async u => { try { const r = await fetch(u, { cache: 'no-cache' }); return r.ok ? ((await r.text()).match(/VERSION = "(.+?)"/) || [])[1] : null; } catch (e) { return null; } };
async function info(p) { if (!p.gh || !p.gh.repo) return null; const { repo, path, release, tag, ver } = p.gh, T_ = 6e4;
  const [cm, rl, fv] = await Promise.all([gh(`repos/${repo}/commits?per_page=6${path ? '&path=' + encodeURIComponent(path) : ''}`, T_), release ? gh(`repos/${repo}/releases?per_page=${tag ? 20 : 1}`, T_) : null, ver ? fileVer(ver) : null]), o = { log: [], updated: null, version: null, size: null, file: null };
  if (Array.isArray(cm)) { o.log = cm.map(c => ({ m: (c.commit.message || '').split('\n')[0], d: c.commit.author && c.commit.author.date })).filter(c => !/^merge /i.test(c.m)); o.updated = o.log[0] && o.log[0].d; }
  const r = Array.isArray(rl) && (tag ? rl.find(x => x.tag_name.startsWith(tag)) : rl[0]); if (r) { const a = (r.assets || []).find(x => /\.(apk|exe)$/i.test(x.name)); o.version = r.name && /\d/.test(r.name) ? r.name : r.tag_name; if (a) { o.size = a.size; o.file = a.browser_download_url; } if (!o.updated || new Date(r.published_at) > new Date(o.updated)) o.updated = r.published_at; }
  const vm = o.log.map(c => (c.m.match(/^v?(\d+\.\d+(?:\.\d+)?)\b/) || [])[1]).find(Boolean); if (vm) o.version = 'v' + vm; if (fv) o.version = 'v' + fv; return o; }

/* ---------- preuzimanja: klik odmah skida najnoviji fajl ---------- */
const rel = u => /github\.com\/.+\/releases\//i.test(u || ''), last = u => (u || '').split('/').pop(), adr = p => p.page || p.web || '#' + p.id;
const direct = p => rel(p.apk) && p.gh && p.gh.asset ? `https://github.com/${p.gh.repo}/releases/latest/download/${p.gh.asset}` : null, name = p => (p.gh && p.gh.asset) || last(p.apk);
const apk = p => /\.apk$/i.test(p.apk) ? { h: p.apk, a: ` download type="application/vnd.android.package-archive" data-dl="${esc(name(p))}"` } : direct(p) ? { h: direct(p), a: ` data-dl="${esc(name(p))}" rel="noopener"` } : rel(p.apk) ? { h: adr(p), a: ` data-gh="apk" data-id="${p.id}"` } : { h: p.apk, a: ' target="_blank" rel="noopener"' };
const exe = p => rel(p.exe) ? { h: adr(p), a: ` data-gh="exe" data-id="${p.id}"` } : { h: p.exe, a: ' download' };
async function get(p, k) { const u = p[k]; if (window.blDownload) window.blDownload(k === 'apk' ? name(p) : last(u)); if (/\/releases\/latest\/download\//i.test(u)) { location.href = u; return; } const x = await info(p); location.href = (x && x.file) || u; }

/* ---------- QR kod ---------- */
const qrLib = lib('assets/vendor/qrcode.js', () => window.qrcode), qrMem = {};
const qr = async u => { u = new URL(u, SITE).href; if (qrMem[u]) return qrMem[u]; await qrLib(); const q = window.qrcode(0, 'M'); q.addData(u); q.make(); const n = q.getModuleCount(); let s = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) { const a = x; while (x < n && q.isDark(y, x)) x++; s += `M${a} ${y}h${x - a}v1h-${x - a}z`; } return qrMem[u] = [n, s]; };

const toast = m => { const e = $('#toast'); if (!e) return; e.textContent = m; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2400); };
const SJ = window.SAJT = { P, by, any, list, look, icon, shot, locked, unlock, info, apk, exe, adr, get, qr, toast, esc, lib, fresh, IC, get data() { return DATA; }, render() {}, install: null };
if (SAT) return;

/* ---------- ono što admin panel očekuje od početne ---------- */
const redraw = () => SJ.render();
const BL = window.BL = { get data() { return DATA; }, get base() { return BASE; }, apply(x) { merge(x); redraw(); }, rerender: redraw, toast, esc, IC, t: k => T[k] ? t(k) : k };
const admLib = lib('assets/admin.js?v=2', () => window.BLAdmin);
const openAdmin = SJ.admin = BL.openAdmin = () => admLib().then(() => window.BLAdmin && window.BLAdmin.open()).catch(() => toast('admin: offline'));
let buf = '', taps = [];
addEventListener('keydown', e => { if (/input|textarea|select/i.test(d.activeElement.tagName) || e.key.length !== 1) return; buf = (buf + e.key.toLowerCase()).slice(-4); if (buf === 'sudo') { buf = ''; openAdmin(); } });
d.addEventListener('click', e => { if (!e.target.closest('.bar .logo')) return; const n = Date.now(); taps = taps.filter(x => n - x < 1600); taps.push(n); if (taps.length >= 5) { taps = []; e.preventDefault(); openAdmin(); } });
if (/^#\/admin/.test(location.hash)) { history.replaceState(null, '', location.pathname); setTimeout(openAdmin, 400); }
try { if (localStorage.getItem('bl_admin_k') || sessionStorage.getItem('bl_admin_k')) setTimeout(() => { BL.autoAdmin = true; openAdmin(); }, 600); } catch (e) {}

/* ---------- poruke uživo: potpisane, vide ih svi koji su na sajtu ---------- */
let pub; const seen = new Set(); let shown = null;
async function getPub() { if (pub !== undefined) return pub; try { const j = await (await fetch('data/admin.json?t=' + Date.now(), { cache: 'no-store' })).json(); pub = await crypto.subtle.importKey('jwk', j.pub, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']); } catch (e) { pub = null; } return pub; }
const dead = m => (m.ts || 0) <= (DATA.liveClear || 0) || (m.post && (DATA.deadPosts || []).includes(m.post));
const rich = s => esc(s).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/\n/g, '<br>'); SJ.rich = rich;
function liveCheck() { const n = $('#live'); if (n && shown && dead(shown)) { n.classList.remove('on'); shown = null; } }
function liveMsg(m) { if (m.text && dead(m)) return; try { if (sessionStorage.getItem('bl_live_x') === String(m.id)) return; } catch (e) {} let n = $('#live'); if (!n) { n = d.createElement('aside'); n.id = 'live'; n.setAttribute('role', 'status'); d.body.append(n); } if (!m.text) { n.classList.remove('on'); shown = null; return; } shown = m;
  n.innerHTML = `<div class="lh"><i></i><b>${t('liveL')}</b><span>${esc(t('liveF'))}</span><button type="button" aria-label="${esc(t('close'))}"><svg class="ico" aria-hidden="true"><use href="#i-x"/></svg></button></div><p>${rich(m.text)}</p><time>${new Date(m.ts).toLocaleTimeString(H.lang === 'bs' ? 'hr' : H.lang, { hour: '2-digit', minute: '2-digit' })}</time>`;
  n.querySelector('button').onclick = () => { n.classList.remove('on'); try { sessionStorage.setItem('bl_live_x', String(m.id)); } catch (e) {} }; requestAnimationFrame(() => n.classList.add('on')); }
async function onLive(raw) { let m; try { m = JSON.parse(raw); } catch (e) { return; } if (!m || typeof m.p !== 'string' || typeof m.s !== 'string' || seen.has(m.s)) return; seen.add(m.s); const k = await getPub(); if (!k) return; let ok = false; try { ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, Uint8Array.from(atob(m.s), c => c.charCodeAt(0)), new TextEncoder().encode(m.p)); } catch (e) {} if (!ok) return;
  const x = JSON.parse(m.p), age = Date.now() - (x.ts || 0); if (x.k === 'msg' && age < 432e5) { await fresh; liveMsg(x); } else if (x.k === 'data' && age < 9e5 && x.d && (x.d.v || 0) > (DATA.v || 0)) { merge(x.d); mem.set(KEY, JSON.stringify(x.d)); redraw(); liveCheck(); toast(t('updC')); } }
function liveStart() { if (BL.mq) return; const s = d.createElement('script'); s.src = 'assets/js/mqtt-mini.js'; s.onload = () => { BL.mq = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'].map(u => { const c = window.mqtt.connect(u, { keepalive: 45, reconnectPeriod: 8000 }); c.on('connect', () => c.subscribe('bashlab/live/v1/#')); c.on('message', (tp, u8) => onLive(new TextDecoder().decode(u8))); return c; }); }; d.head.append(s); }
Object.assign(BL, { onLive, liveCheck, liveStart, resetPub() { pub = undefined; } });
const idle = f => (window.requestIdleCallback || (g => setTimeout(g, 1)))(f);
if (location.protocol === 'https:') setTimeout(() => idle(() => getPub().then(k => { if (k) liveStart(); })), 2500);

/* ---------- sajt kao aplikacija ---------- */
let ask = null; const inst = () => H.classList.toggle('moze-inst', !!ask);
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; inst(); });
SJ.install = async () => { if (!ask) return; const a = ask; ask = null; a.prompt(); await a.userChoice; inst(); };
addEventListener('appinstalled', () => toast(t('instD'))); addEventListener('offline', () => toast(t('offl')));
if ('serviceWorker' in navigator && location.protocol === 'https:') addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
})();
