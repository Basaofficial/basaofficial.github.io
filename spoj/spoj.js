/* Bash Spoj — radna ploča za testiranje elektro spojeva (kutije, kablovi, Wago, žile, DALI, melderi, BMA).
   Sve radi lokalno u pregledniku. Svijet je SVG; simulacija je mreža čvorova (union-find) s izvorima iz razdjelnika. */
(() => {
'use strict';
const $ = s => document.querySelector(s);
const app = $('#app'), sv = $('#sv'), world = $('#world');
const TB = 54, KEY = 'bashspoj_v1', PX_M = 40; // 40 jedinica = 1 m (prijedlog dužine)
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, d = 1) => (Math.round(n * 10 ** d) / 10 ** d).toString().replace('.', ',');

/* ───────── katalog ───────── */
const COL = { br: ['#8b5a2b', 'smeđa'], bl: ['#2d7dff', 'plava'], ge: ['#2fbf4a', 'zeleno-žuta'], bk: ['#1b1b1b', 'crna'], gr: ['#9ba1a8', 'siva'],
  rd: ['#ff3b30', 'crvena'], wh: ['#efefef', 'bijela'], ye: ['#ffd60a', 'žuta'], vi: ['#a25cff', 'ljubičasta'] };
const CAB = {
  n3x15: { n: 'NYM-J 3×1,5', a: 1.5, c: ['ge', 'bl', 'br'], sh: '#cfd3d7', k: '230' },
  n3x25: { n: 'NYM-J 3×2,5', a: 2.5, c: ['ge', 'bl', 'br'], sh: '#cfd3d7', k: '230' },
  n5x15: { n: 'NYM-J 5×1,5', a: 1.5, c: ['ge', 'bl', 'br', 'bk', 'gr'], sh: '#cfd3d7', k: '230' },
  n5x25: { n: 'NYM-J 5×2,5', a: 2.5, c: ['ge', 'bl', 'br', 'bk', 'gr'], sh: '#cfd3d7', k: '230' },
  o3x15: { n: 'NYM-O 3×1,5', a: 1.5, c: ['br', 'bk', 'gr'], sh: '#cfd3d7', k: '230' },
  dali: { n: 'DALI 2×1,5', a: 1.5, c: ['vi', 'gr'], sh: '#a77cff', k: 'dali' },
  e3x15: { n: 'NHXH-J 3×1,5 E30', a: 1.5, c: ['ge', 'bl', 'br'], sh: '#ff8c1a', k: '230', e30: 1 },
  e5x15: { n: 'NHXH-J 5×1,5 E30', a: 1.5, c: ['ge', 'bl', 'br', 'bk', 'gr'], sh: '#ff8c1a', k: '230', e30: 1 },
  bma: { n: 'J-Y(St)Y 2×2×0,8 BMA', a: 0.5, c: ['rd', 'bk', 'wh', 'ye'], sh: '#ff5a4e', k: 'fire' },
};
const IZ = { 0.5: 0, 1.5: 19.5, 2.5: 27, 4: 36, 6: 46 }; // Iz [A], polaganje C
const WAGO = { '221-412': 2, '221-413': 3, '221-415': 5, '2273-208': 8 };
const g4 = (fx, fy, nx, ny) => [fx, fy, nx, ny];
const BOX = {
  dozna: { n: 'Mala kutija 85×85', w: 230, h: 190, g: [g4(.3, 0, 0, 1), g4(.7, 0, 0, 1), g4(0, .5, 1, 0), g4(1, .5, -1, 0), g4(.5, 1, 0, -1)] },
  box: { n: 'Razvodna kutija 100×100', w: 340, h: 250, g: [g4(.22, 0, 0, 1), g4(.5, 0, 0, 1), g4(.78, 0, 0, 1), g4(.22, 1, 0, -1), g4(.5, 1, 0, -1), g4(.78, 1, 0, -1), g4(0, .33, 1, 0), g4(0, .67, 1, 0), g4(1, .33, -1, 0), g4(1, .67, -1, 0)] },
  big: { n: 'Velika kutija 160×130', w: 470, h: 320, g: [g4(.17, 0, 0, 1), g4(.39, 0, 0, 1), g4(.61, 0, 0, 1), g4(.83, 0, 0, 1), g4(.17, 1, 0, -1), g4(.39, 1, 0, -1), g4(.61, 1, 0, -1), g4(.83, 1, 0, -1), g4(0, .25, 1, 0), g4(0, .5, 1, 0), g4(0, .75, 1, 0), g4(1, .25, -1, 0), g4(1, .5, -1, 0), g4(1, .75, -1, 0)] },
};
const DEV = {
  lamp: { n: 'Lampa', lb: 'Lampa', t: [['L', 'L'], ['N', 'N'], ['PE', 'PE']], c1: true },
  socket: { n: 'Utičnica šuko', lb: 'Utičnica', t: [['L', 'L'], ['N', 'N'], ['PE', 'PE']], c1: true },
  sw1: { n: 'Prekidač', lb: 'Prekidač', t: [['L', 'L'], ['1', '↗']], sw: true },
  sw2: { n: 'Naizmjenični', lb: 'Prekidač naizm.', t: [['P', 'P'], ['1', '1'], ['2', '2']], sw: true },
  swx: { n: 'Križni', lb: 'Križni', t: [['1', '1'], ['2', '2'], ['3', '3'], ['4', '4']], sw: true },
  tast: { n: 'Taster', lb: 'Taster', t: [['L', 'L'], ['1', '↗']], sw: true },
  rel: { n: 'Relej', lb: 'Relej', t: [['A1', 'A1'], ['A2', 'A2'], ['11', '11'], ['14', '14']], sw: true },
  pm: { n: 'Presence master', lb: 'Melder', t: [['L', 'L'], ['N', 'N'], ['Lo', 'L↗'], ['S', 'S']], sw: true },
  pms: { n: 'Presence slave', lb: 'Melder slave', t: [['L', 'L'], ['N', 'N'], ['Lo', '↗S']], sw: true },
  dlamp: { n: 'DALI lampa', lb: 'DALI lampa', t: [['L', 'L'], ['N', 'N'], ['PE', 'PE'], ['D1', 'DA'], ['D2', 'DA']], c1: true },
  dtast: { n: 'DALI taster', lb: 'DALI taster', t: [['D1', 'DA'], ['D2', 'DA']] },
  dpm: { n: 'DALI presence', lb: 'DALI melder', t: [['D1', 'DA'], ['D2', 'DA']] },
  herd: { n: 'Štednjak 400 V', lb: 'Štednjak', t: [['L1', 'L1'], ['L2', 'L2'], ['L3', 'L3'], ['N', 'N'], ['PE', 'PE']], c1: true },
  sibe: { n: 'SiBe svjetiljka', lb: 'SiBe', t: [['L', 'L'], ['N', 'N'], ['PE', 'PE'], ['Ls', 'Ls']], c1: true },
  sibeE: { n: 'SiBe Einzelbatterie', lb: 'SiBe akku', t: [['L', 'L'], ['N', 'N'], ['PE', 'PE'], ['Ls', 'Ls']], c1: true },
  nw: { n: 'Netzwächter', lb: 'Netzwächter', t: [['L', 'L'], ['N', 'N'], ['a', 'S+'], ['b', 'S−']] },
  smoke: { n: 'Javljač požara', lb: 'Javljač', t: [['a', '+'], ['b', '−'], ['c', '+'], ['d', '−']] },
};
const PANEL = {
  av: { name: 'AV', rows: [{ t: '230', n: 'F1.1', b: 16, ch: 'B', ph: 'L1', fi: 'FI1' }, { t: '230', n: 'F2.1', b: 16, ch: 'B', ph: 'L2', fi: 'FI2' }, { t: '400', n: 'F3.1 3~', b: 16, ch: 'B', ph: 'L1', fi: 'FI1' }] },
  asp: { name: 'ASP', rows: [{ t: 'dali', n: 'DA1' }] },
  bmz: { name: 'BMZ', rows: [{ t: 'bmz', n: 'Linija 1' }] },
  zb: { name: 'ZB', rows: [{ t: 'sibe', n: 'SK1', b: 6, ch: 'B', ph: 'L1', fi: 'SiBe' }, { t: 'nw', n: 'NW petlja' }] },
};
const LABELS = ['Zul (dovod)', 'Lampa', 'Prekidač', 'Most dalje', 'DALI', 'SiBe', 'Netzwächter', 'Utičnica', 'Melder', 'Vatrodojava', 'Rezerva'];
const MODES = [['ds', 'Trajni spoj (Dauerlicht)'], ['bs', 'Pripravni spoj (Bereitschaft)'], ['gs', 'Geschaltetes Dauerlicht (Ls)']];

/* ───────── stanje ───────── */
const blank = () => ({ v: 1, n: 1, auto: true, view: { x: 30, y: 40, k: 1 }, H: [], W: [], C: [], J: [] });
let S = load() || blank();
function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1 && Array.isArray(s.H)) return s; } catch (e) {} return null; }
let saveT = 0;
function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }, 150); }
const uid = p => p + (S.n++);
const H = id => S.H.find(h => h.id === id);
const undoSt = [];
function snap() { undoSt.push(JSON.stringify({ ...S, view: undefined })); if (undoSt.length > 80) undoSt.shift(); }
function undo() {
  const s = undoSt.pop(); if (!s) return toast('Nema više koraka nazad');
  const v = S.view; S = JSON.parse(s); S.view = v; SEL = null; refresh(); closeInsp();
}
function mut(fn, noSnap) { if (!noSnap) snap(); fn(); prune(); save(); refresh(); }

/* ───────── geometrija ───────── */
function size(h) {
  if (h.kind === 'box') return BOX[h.type];
  if (h.kind === 'panel') return { w: 340, h: 46 + h.rows.length * 48 + 12 };
  return { w: Math.max(156, DEV[h.type].t.length * 36 + 26), h: 128 };
}
function glands(h) {
  const s = size(h); let L;
  if (h.kind === 'box') L = BOX[h.type].g;
  else if (h.kind === 'panel') { const n = Math.max(4, h.rows.length + 2); L = []; for (let i = 0; i < n; i++) L.push([1, (40 + (i + .5) * (s.h - 46) / n) / s.h, -1, 0]); }
  else L = [[0, .42, 1, 0], [1, .42, -1, 0], [.5, 0, 0, 1]];
  return L.map(([fx, fy, nx, ny]) => ({ x: h.x + fx * s.w, y: h.y + fy * s.h, nx, ny }));
}
let T = new Map(), CIR = new Map();
function layout() {
  T = new Map(); CIR = new Map();
  for (const h of S.H) {
    const s = size(h);
    if (h.kind === 'dev') {
      const t = DEV[h.type].t, n = t.length;
      t.forEach(([k, lb], i) => T.set(h.id + ':' + k, { x: h.x + (n === 1 ? s.w / 2 : 22 + i * (s.w - 44) / (n - 1)), y: h.y + s.h - 24, h: h.id, lb, k, dx: 0, dy: -1, cap: 2 }));
    } else if (h.kind === 'panel') {
      h.rows.forEach((r, i) => {
        const cid = h.id + ':' + r.id, tri = r.t === '400';
        CIR.set(cid, { h, r, ph: tri ? 'L1' : r.ph, lt: cid + (tri ? ':L1' : ':L'), nt: cid + ':N' });
        if (tri) { CIR.set(cid + '#L2', { h, r, ph: 'L2', lt: cid + ':L2', nt: cid + ':N' }); CIR.set(cid + '#L3', { h, r, ph: 'L3', lt: cid + ':L3', nt: cid + ':N' }); }
        const ks = tri ? [['L1', 'L1', 'L', cid], ['L2', 'L2', 'L', cid + '#L2'], ['L3', 'L3', 'L', cid + '#L3'], ['N', 'N', 'N', cid], ['PE', 'PE', 'PE', cid]]
          : (r.t === '230' || r.t === 'sibe' ? [['L', 'L', 'L'], ['N', 'N', 'N'], ['PE', 'PE', 'PE']] : r.t === 'nw' ? [['S+', 'S+', 'S+'], ['S-', 'S−', 'S-']] : r.t === 'dali' ? [['D+', 'DA+', 'D+'], ['D-', 'DA−', 'D-']] : [['F+', '+', 'F+'], ['F-', '−', 'F-']]).map(x => [...x, cid]);
        const sp = ks.length > 3 ? 32 : 44, x0 = ks.length > 3 ? 196 : 206;
        ks.forEach(([k, lb, src, c2], j) => T.set(cid + ':' + k, { x: h.x + x0 + j * sp, y: h.y + 46 + i * 48 + 31, h: h.id, lb, k, src, dx: 0, dy: 1, cap: k === 'PE' ? 6 : 4, cid: c2, row: r }));
      });
    }
  }
  for (const w of S.W) {
    const h = H(w.h); if (!h) continue; const n = WAGO[w.type];
    for (let i = 0; i < n; i++) T.set(w.id + ':' + i, { x: h.x + w.x + 7 + i * 16 + 8, y: h.y + w.y + 50, h: h.id, w: w.id, lb: '', k: 'w', dx: 0, dy: 1, cap: 1 });
  }
}
function endPos(c, i, side) {
  const core = c.cores[i], e = core[side], end = c[side], h = H(end.h);
  if (e.t && T.has(e.t)) { const t = T.get(e.t); return { x: t.x, y: t.y, dx: t.dx, dy: t.dy, att: true }; }
  const g = glands(h)[end.g]; if (!g) return { x: h.x, y: h.y };
  if (e.x != null) return { x: h.x + e.x, y: h.y + e.y, dx: -g.nx, dy: -g.ny };
  const n = c.cores.length, off = i - (n - 1) / 2, tx = -g.ny, ty = g.nx;
  return { x: g.x + g.nx * 34 + tx * off * SP, y: g.y + g.ny * 34 + ty * off * SP, dx: -g.nx, dy: -g.ny };
}
const inside = (h, p, pad = 0) => { const s = size(h); return p.x >= h.x - pad && p.x <= h.x + s.w + pad && p.y >= h.y - pad && p.y <= h.y + s.h + pad; };

/* ───────── simulacija ───────── */
let RT = {}, NET = null, FAULTS = [], EVENTS = [], STATS = {};
const RTM = {}, RTL = {}, PREVCOIL = {}; // tajmeri meldera, DALI linija, prethodna zavojnica
const now = () => performance.now();
const motion = d => (RTM[d.id] || 0) > now();
const fiKey = cid => { const c = CIR.get(cid); return c ? c.h.id + ':' + c.r.fi : cid; };
const cname = cid => { const c = CIR.get(cid); return c ? c.r.n + (c.r.t === '400' ? ' ' + c.ph : '') : '?'; };
const is230 = r => r.t === '230' || r.t === '400';
const live = r => (is230(r) && r.on !== false && !r.tr && !r.fiT && !S.blackout) || (r.t === 'sibe' && r.on !== false && !r.tr);
const isSb = cid => { const c = CIR.get(cid); return !!c && c.r.t === 'sibe'; };
const lineOn = cid => { const c = CIR.get(cid); return c && !c.r.dead && (c.r.on || (RTL[cid] || 0) > now()); };

function build(contacts) {
  const P = new Map();
  const f = x => { let p = P.get(x); if (p === undefined) { P.set(x, x); return x; } if (p === x) return x; const r = f(p); P.set(x, r); return r; };
  const u = (a, b) => { a = f(a); b = f(b); if (a !== b) P.set(a, b); };
  for (const w of S.W) for (let i = 0; i < WAGO[w.type]; i++) u(w.id + ':' + i, w.id);
  for (const c of S.C) for (const k of c.cores) if (k.a.t && k.b.t) u(k.a.t, k.b.t);
  for (const j of S.J) u(j.a, j.b);
  for (const [a, b] of contacts) u(a, b);
  for (const h of S.H) if (h.type === 'smoke') { u(h.id + ':a', h.id + ':c'); u(h.id + ':b', h.id + ':d'); }
  const nodes = new Map();
  const nd = r => { let n = nodes.get(r); if (!n) { n = { Lt: new Set(), L: new Set(), N: new Set(), PE: false, DA: [], F: [], terms: [] }; nodes.set(r, n); } return n; };
  for (const [id, t] of T) {
    const n = nd(f(id)); n.terms.push(id);
    if (!t.cid) continue;
    const r = t.row, k = t.src;
    if (k === 'L') { n.Lt.add(t.cid); if (live(r)) n.L.add(t.cid); }
    else if (k === 'N') n.N.add(t.cid);
    else if (k === 'PE') n.PE = true;
    else if (k === 'D+' || k === 'D-') n.DA.push({ l: t.cid, p: k[1] });
    else if (k === 'F+' || k === 'F-') n.F.push({ l: t.cid, p: k[1] });
    else if (k === 'S+' || k === 'S-') n.NW = true;
  }
  return { f, nodes, node: id => nd(f(id)) };
}
const powered = (net, a, b) => { const x = net.node(a), y = net.node(b); return x.L.size > 0 && y.N.size > 0 && x !== y; };

function contactsOf(d, net, out) {
  const t = k => d.id + ':' + k, st = d.st || (d.st = {});
  switch (d.type) {
    case 'sw1': if (st.on) out.push([t('L'), t('1')]); break;
    case 'tast': if (st.press) out.push([t('L'), t('1')]); break;
    case 'sw2': out.push([t('P'), t(st.pos ? '2' : '1')]); break;
    case 'swx': if (st.x) out.push([t('1'), t('4')], [t('2'), t('3')]); else out.push([t('1'), t('3')], [t('2'), t('4')]); break;
    case 'pm': if (powered(net, t('L'), t('N')) && (motion(d) || net.node(t('S')).L.size)) out.push([t('L'), t('Lo')]); break;
    case 'pms': if (powered(net, t('L'), t('N')) && motion(d)) out.push([t('L'), t('Lo')]); break;
    case 'nw': if (powered(net, t('L'), t('N'))) out.push([t('a'), t('b')]); break;
    case 'rel': { const coil = powered(net, t('A1'), t('A2')); if (st.mode === 'i' ? st.on : coil) out.push([t('11'), t('14')]); } break;
  }
}
function converge() {
  const devs = S.H.filter(h => h.kind === 'dev');
  let contacts = [], key = '', net;
  for (let it = 0; it < 12; it++) {
    net = build(contacts);
    const nc = []; for (const d of devs) contactsOf(d, net, nc);
    const k = nc.map(p => p.join('|')).join(',');
    if (k === key) break;
    contacts = nc; key = k;
  }
  net.contacts = contacts;
  return net;
}
const SWC = { sw1: [['L', '1']], tast: [['L', '1']], sw2: [['P', '1'], ['P', '2']], swx: [['1', '3'], ['1', '4'], ['2', '3'], ['2', '4']], pm: [['L', 'Lo']], pms: [['L', 'Lo']], rel: [['11', '14']] };
function buildAll() { const c = []; for (const d of S.H) if (SWC[d.type]) for (const [a, b] of SWC[d.type]) c.push([d.id + ':' + a, d.id + ':' + b]); return build(c); }
// naziv potencijala na stezaljci: L1/L2/L3, N, PE, L1↗ (preko prekidača), DA±, BMA±, SiBe, NW
const NORD = ['PE', 'N', 'L1', 'L2', 'L3', '↗', 'SiBe', 'DA', 'BMA', 'NW', '?'];
const NCOL = { L1: '#a8672c', L2: '#2a2a2a', L3: '#8e959c', N: '#2d7dff', PE: '#2fbf4a', '↗': '#ff8a00', SiBe: '#19c46a', DA: '#a25cff', BMA: '#ff3b30', NW: '#d4b000', '?': '#5d6a73' };
function potName(tid, net, all) {
  if (!tid || !net || !T.has(tid)) return null;
  const n = net.node(tid), lt = [...n.Lt];
  if (lt.length) { const c = CIR.get(lt[0]); if (c.r.t === 'sibe') return { nm: 'L', g: 'SiBe', full: 'SiBe L · ' + cname(lt[0]) }; return { nm: c.ph, g: c.ph, full: c.ph + ' · ' + c.r.n }; }
  if (n.N.size) { const c = [...n.N][0]; return isSb(c) ? { nm: 'N', g: 'SiBe', full: 'SiBe N · ' + cname(c) } : { nm: 'N', g: 'N', full: 'N · ' + CIR.get(c).r.n }; }
  if (n.PE) return { nm: 'PE', g: 'PE', full: 'PE' };
  if (n.DA.length) { const x = n.DA[0], p = x.p === '+' ? '+' : '−'; return { nm: 'DA' + p, g: 'DA', full: 'DA' + p + ' · ' + cname(x.l) }; }
  if (n.F.length) { const x = n.F[0], p = x.p === '+' ? '+' : '−'; return { nm: 'BMA' + p, g: 'BMA', full: 'BMA' + p + ' · ' + cname(x.l) }; }
  if (n.NW) return { nm: 'NW', g: 'NW', full: 'NW petlja' };
  if (all) { const a = all.node(tid); if (a.Lt.size) { const c = CIR.get([...a.Lt][0]); return { nm: c.ph + '↗', g: '↗', full: c.ph + '↗ · ' + c.r.n + ' (preko prekidača)' }; } if (a.N.size) return { nm: 'N↗', g: 'N', full: 'N preko prekidača!' }; }
  return null;
}
const coreName = (k, net, all) => potName(k.a.t || k.b.t, net || (NET && NET.net), all || (NET && NET.all));
function sim() {
  layout();
  EVENTS = EVENTS.slice(-30);
  let res;
  for (let pass = 0; pass < 6; pass++) {
    let net = converge();
    // impulsni relej: okida na rastući brid zavojnice
    for (let g = 0; g < 4; g++) {
      let flip = false;
      for (const d of S.H) if (d.type === 'rel') {
        const coil = powered(net, d.id + ':A1', d.id + ':A2');
        if (d.st.mode === 'i' && coil && !PREVCOIL[d.id]) { d.st.on = !d.st.on; flip = true; }
        PREVCOIL[d.id] = coil;
      }
      if (!flip) break; net = converge();
    }
    res = analyze(net, buildAll());
    if (!res.trips.length) break;
    res.trips.sort((x, y) => y.fi - x.fi);
    for (const tr of res.trips) applyTrip(tr);
  }
  NET = res; FAULTS = res.F; RT = res.RT; STATS = res.stats;
}
function applyTrip(tr) {
  const c = CIR.get(tr.cid); if (!c) return;
  if (tr.fi) { for (const r of c.h.rows) if (is230(r) && r.fi === c.r.fi && live(r)) r.fiT = true; logEv(`${c.h.name} ${c.r.fi} ISPAO — ${tr.why}`); }
  else if (live(c.r)) { c.r.tr = true; logEv(`${c.h.name} ${c.r.n} (${c.r.ch}${c.r.b}) ISPAO — ${tr.why}`); }
  save();
}
function logEv(m) {
  const t = new Date(); EVENTS.push({ t: t.toTimeString().slice(0, 8), m }); toast('⚡ ' + m, true);
}

function analyze(net, all) {
  const F = [], trips = [], RTo = {}, stats = { circ: {}, dali: {} };
  const add = (sev, msg, ref) => { if (!F.some(x => x.msg === msg)) F.push({ sev, msg, ref }); };
  const trip = (cid, fi, why) => { const c = CIR.get(cid); if (c && live(c.r)) trips.push({ cid, fi, why }); };
  const termH = id => { const t = T.get(id); return t ? t.h : null; };
  const refOf = n => { for (const id of n.terms) { const t = T.get(id); if (t && !t.cid) return t.h; } return n.terms[0] ? termH(n.terms[0]) : null; };
  const hn = id => { const h = H(id); return h ? h.name : '?'; };
  const swTerm = id => { const t = T.get(id); if (!t) return false; const h = H(t.h); return h && h.kind === 'dev' && DEV[h.type].sw && !(h.type === 'rel' && (t.k === 'A1' || t.k === 'A2')) && !((h.type === 'pm' || h.type === 'pms') && (t.k === 'N' || t.k === 'S')); };

  // čvorovi
  for (const n of net.nodes.values()) {
    const Lt = [...n.Lt], N = [...n.N], ref = refOf(n);
    const sbL = Lt.filter(isSb), nmL = Lt.filter(c => !isSb(c)), sbN = N.filter(isSb), nmN = N.filter(c => !isSb(c));
    if ((sbL.length || sbN.length) && (nmL.length || nmN.length)) {
      add('err', `SiBe krug ${[...new Set(sbL.concat(sbN))].map(cname).join(',')} spojen s općim krugom ${[...new Set(nmL.concat(nmN))].map(cname).join(',')} — SiBe mora biti potpuno odvojena (VDE 0100-560)`, ref);
      if (sbL.length && nmL.length) sbL.forEach(c => trip(c, false, 'SiBe izlaz spojen s mrežnom fazom'));
    }
    if (Lt.length > 1 && !(sbL.length && nmL.length)) {
      const ph = new Set(Lt.map(c => CIR.get(c).ph));
      const nm = Lt.map(cname).join(' + ');
      if (ph.size > 1) { add('err', `Kratki spoj faza–faza ${[...ph].join('–')} (${nm}) — 400 V!`, ref); Lt.forEach(c => trip(c, false, `kratki spoj ${[...ph].join('–')}`)); }
      else add('err', `Premošteni krugovi ${nm} na istoj fazi ${[...ph][0]} — zabranjeno (osigurači paralelno, nema isključenja kruga)`, ref);
    }
    if (Lt.length && N.length) { add('err', `Kratki spoj L–N (${Lt.map(cname).join(', ')})`, ref); Lt.forEach(c => trip(c, false, 'kratki spoj L–N')); }
    if (Lt.length && n.PE) { add('err', `Zemljospoj L–PE (${Lt.map(cname).join(', ')})`, ref); Lt.forEach(c => { trip(c, false, 'zemljospoj L–PE'); trip(c, true, 'zemljospoj L–PE'); }); }
    if (N.length && n.PE && !Lt.length) add('err', `N spojen s PE iza FI-ja (${N.map(cname).join(', ')}) — FI ispada čim teče struja`, ref);
    if (N.length > 1 && !(sbN.length && nmN.length)) {
      const fis = new Set(N.map(fiKey));
      if (fis.size > 1) add('err', `Spojene nule iz različitih FI-jeva (${N.map(c => cname(c) + '/' + CIR.get(c).r.fi).join(', ')}) — FI ispada pri opterećenju`, ref);
      else add('warn', `Spojene nule krugova ${N.map(cname).join(' + ')} — svaki krug mora imati svoj N`, ref);
    }
    if (n.DA.length) {
      const lines = [...new Set(n.DA.map(x => x.l))];
      if (Lt.length || N.length) { add('err', `230 V na DALI liniji ${lines.map(cname).join(', ')}! DALI napajanje / gateway oštećen`, ref); for (const l of lines) { const c = CIR.get(l); if (c && !c.r.dead) { c.r.dead = true; logEv(`${c.h.name} ${c.r.n}: 230 V na DALI sabirnici — gateway oštećen`); } } }
      if (lines.length > 1) add('err', `Spojene dvije DALI linije (${lines.map(cname).join(' + ')})`, ref);
      for (const l of lines) if (n.DA.some(x => x.l === l && x.p === '+') && n.DA.some(x => x.l === l && x.p === '-')) { add('err', `Kratki spoj DALI linije ${cname(l)} (DA+ i DA− zajedno)`, ref); stats.dali[l] = Object.assign(stats.dali[l] || {}, { short: true }); }
      if (n.PE) add('warn', `DALI linija spojena na PE`, ref);
    }
    if (n.F.length) {
      const lines = [...new Set(n.F.map(x => x.l))];
      if (Lt.length || N.length) add('err', `230 V na liniji vatrodojave ${lines.map(cname).join(', ')}! Centrala oštećena`, ref);
      if (n.DA.length) add('err', `Vatrodojava spojena s DALI`, ref);
      for (const l of lines) if (n.F.some(x => x.l === l && x.p === '+') && n.F.some(x => x.l === l && x.p === '-')) add('err', `Kratki spoj linije vatrodojave ${cname(l)}`, ref);
    }
  }

  // kablovi: presjek, BMA, slobodni krajevi
  const boxKinds = {};
  for (const c of S.C) {
    const ct = CAB[c.type]; let maxIn = 0, maxC = null, has230 = false, hasSb = false;
    c.cores.forEach((k, i) => {
      for (const side of ['a', 'b']) if (k[side].t) {
        const n = net.node(k[side].t);
        for (const cid of n.Lt) { has230 = true; if (isSb(cid)) hasSb = true; const r = CIR.get(cid).r; if (r.b > maxIn) { maxIn = r.b; maxC = r; } }
        if (n.N.size) has230 = true;
      }
      const o = k.a.t ? 'a' : k.b.t ? 'b' : null, fr = o === 'a' ? 'b' : 'a';
      if (o && !k[fr].t) {
        const n = net.node(k[o].t);
        if (n.L.size) add('warn', `Slobodan kraj žile (${COL[k.c][1]}, ${ct.n}) pod naponom ${[...n.L].map(cname).join(',')} u ${hn(c[fr].h)} — izoluj ili spoji`, c[fr].h);
      }
    });
    if (hasSb && !ct.e30) add('warn', `SiBe krug u kablu ${ct.n} — za funkcionalni integritet treba NHXH FE180/E30 (osim unutar istog požarnog odjeljka)`, c.id);
    if (ct.k === 'fire' && has230) add('err', `230 V u kablu za vatrodojavu (${ct.n}) — 0,8 mm nije za mrežni napon`, c.id);
    if (ct.k === 'dali' && has230) add('warn', `DALI kabal ${ct.n} koristiš za 230 V`, c.id);
    if (maxC && ct.a < 1) add('err', `${ct.n} nosi ${maxC.n}`, c.id);
    else if (maxC && IZ[ct.a] && maxIn > IZ[ct.a]) add('err', `${ct.n}: ${fmt(ct.a)} mm² premalo za ${maxC.ch}${maxIn} (${maxC.n}) — Iz ≈ ${IZ[ct.a]} A`, c.id);
    for (const s of ['a', 'b']) { const h = H(c[s].h); if (h && h.kind === 'box') { const o = boxKinds[h.id] || (boxKinds[h.id] = {}); o[ct.k === 'fire' ? 'fire' : has230 || ct.k === '230' ? 'p' : 'x'] = 1; if (hasSb) o.sb = 1; else if (has230) o.gen = 1; } }
  }
  for (const id in boxKinds) if (boxKinds[id].sb && boxKinds[id].gen) add('warn', `SiBe i opća instalacija u istoj kutiji ${hn(id)} — SiBe ide u zasebnu E30 kutiju`, id);
  for (const id in boxKinds) if (boxKinds[id].fire && boxKinds[id].p) add('warn', `Vatrodojava i 230 V u istoj kutiji ${hn(id)} — razdvoji (zasebna kutija / pregrada)`, id);
  // boje i oznake žila (VDE: zeleno-žuta samo PE, plava N; druga upotreba mora biti označena)
  for (const c of S.C) {
    const ct = CAB[c.type]; if (ct.k === 'fire' || ct.k === 'dali') continue;
    for (const k of c.cores) {
      const nm = potName(k.a.t || k.b.t, net, all); const col = COL[k.c][1], where = `${ct.n} (${hn(c.a.h)}–${hn(c.b.h)})`;
      if (k.nm && nm && ['L1', 'L2', 'L3', 'N', 'PE'].includes(k.nm) && nm.g !== 'SiBe' && k.nm !== nm.nm.replace('↗', '')) add('err', `Žila označena ${k.nm} nosi ${nm.nm} — ${col}, ${where}`, c.id);
      if (k.nm === 'rezerva' && nm && /L|N/.test(nm.g)) add('warn', `Rezervna žila (${col}) je spojena na ${nm.nm} — ${where}`, c.id);
      if (!nm) continue;
      if (k.c === 'ge' && nm.g !== 'PE') add('err', `Zeleno-žuta žila koristi se kao ${nm.nm} — zeleno-žuta smije biti SAMO PE (${where})`, c.id);
      if (k.c !== 'ge' && nm.g === 'PE') add('warn', `${col} žila koristi se kao PE — PE mora biti zeleno-žuta (${where})`, c.id);
      if (k.c === 'bl' && /^L|↗/.test(nm.nm) && !k.nm) add('warn', `Plava žila kao fazni vodič ${nm.nm} — označi je (crna/smeđa traka) ili joj daj naziv (${where})`, c.id);
      if (k.c !== 'bl' && nm.nm === 'N' && nm.g === 'N' && !k.nm) add('info', `${col} žila koristi se kao N — uobičajeno je plava (${where})`, c.id);
    }
  }
  for (const j of S.J) { const nm = potName(j.a, net, all); if (nm && j.col === 'ge' && nm.g !== 'PE') add('err', `Zeleno-žuti most koristi se kao ${nm.nm} — samo PE`, (T.get(j.a) || {}).h); }

  // otpor puta za pad napona (Dijkstra po vodičima)
  const adj = new Map();
  const ae = (a, b, r, l) => { (adj.get(a) || adj.set(a, []).get(a)).push([b, r, l]); (adj.get(b) || adj.set(b, []).get(b)).push([a, r, l]); };
  for (const c of S.C) { const ct = CAB[c.type]; for (const k of c.cores) if (k.a.t && k.b.t) ae(k.a.t, k.b.t, c.len / (56 * ct.a), c.len); }
  for (const j of S.J) ae(j.a, j.b, 0.002, 0.1);
  for (const w of S.W) for (let i = 0; i < WAGO[w.type]; i++) ae(w.id + ':' + i, w.id, 0, 0);
  for (const [a, b] of net.contacts) ae(a, b, 0, 0);
  for (const h of S.H) if (h.type === 'smoke') { ae(h.id + ':a', h.id + ':c', 0, 0); ae(h.id + ':b', h.id + ':d', 0, 0); }
  const path = (from, to) => {
    const D = new Map([[from, [0, 0]]]), done = new Set(), q = [from];
    while (q.length) {
      let bi = 0; for (let i = 1; i < q.length; i++) if (D.get(q[i])[0] < D.get(q[bi])[0]) bi = i;
      const u = q.splice(bi, 1)[0]; if (done.has(u)) continue; done.add(u);
      if (u === to) return { r: D.get(u)[0], len: D.get(u)[1] };
      for (const [v, r, l] of adj.get(u) || []) { const nr = D.get(u)[0] + r; if (!D.has(v) || nr < D.get(v)[0]) { D.set(v, [nr, D.get(u)[1] + l]); q.push(v); } }
    }
    return null;
  };

  // ZB (centralna baterija): nužni pogon kod nestanka struje ili otvorene Netzwächter petlje
  stats.zb = {};
  for (const h of S.H) if (h.kind === 'panel' && h.rows.some(r => r.t === 'sibe')) {
    const z = stats.zb[h.id] = { em: !!S.blackout, why: S.blackout ? 'nestanak mreže' : '' };
    for (const r of h.rows) if (r.t === 'nw') {
      const a = net.node(`${h.id}:${r.id}:S+`), b = net.node(`${h.id}:${r.id}:S-`);
      const wired = a.terms.length > 1 || b.terms.length > 1;
      if (!wired) add('info', `${h.name} ${r.n}: Netzwächter petlja nije spojena — ZB ne vidi nestanak opće rasvjete`, h.id);
      else if (a !== b) { z.em = true; z.why = z.why || 'Netzwächter petlja otvorena'; }
    }
  }
  const zbOf = cid => { const c = CIR.get(cid); return c && stats.zb[c.h.id]; };
  // uređaji
  const daliDev = {};
  for (const d of S.H) {
    if (d.kind !== 'dev') continue;
    const t = k => d.id + ':' + k, rt = RTo[d.id] = {}, def = DEV[d.type];
    const hasLN = def.t.some(x => x[0] === 'N') && d.type !== 'herd';
    if (d.type === 'herd') {
      const ls = ['L1', 'L2', 'L3'].map(k => [...net.node(t(k)).L]), nn = net.node(t('N'));
      const phs = ls.map(l => l.length ? CIR.get(l[0]).ph : null), got = phs.filter(Boolean);
      rt.pow = got.length === 3 && new Set(got).size === 3 && nn.N.size > 0; rt.phs = phs;
      if (got.length && got.length < 3) add('warn', `${d.name}: nedostaje faza na ${['L1', 'L2', 'L3'].filter((k, i) => !phs[i]).join(', ')}`, d.id);
      if (new Set(got).size < got.length) add('err', `${d.name}: ista faza dvaput (${phs.map((p, i) => 'L' + (i + 1) + '=' + (p || '—')).join(', ')}) — nema 400 V`, d.id);
      phs.forEach((p, i) => { if (p && p !== 'L' + (i + 1)) add('warn', `${d.name}: na stezaljci L${i + 1} je ${p} — fazni redoslijed zamijenjen (bitno za motore)`, d.id); });
      if (got.length && !nn.N.size) add('warn', `${d.name}: N nije spojen`, d.id);
      if (!net.node(t('PE')).PE) add('warn', `${d.name}: PE nije spojen`, d.id);
    }
    if (hasLN) {
      const nl = net.node(t('L')), nn = net.node(t('N')), lv = [...nl.L], ns = [...nn.N];
      const pow = lv.length > 0 && ns.length > 0 && nl !== nn;
      rt.pow = pow; rt.lv = lv;
      const lt = [...nl.Lt].filter(x => nl !== nn);
      if (lt.length && ns.length) { // statički: vrijedi i kad je krug već ispao
        const cid = lt[0], cr = CIR.get(cid).r, fk = fiKey(cid);
        const foreign = ns.filter(x => fiKey(x) !== fk);
        if (foreign.length) { add('err', `${d.name}: L iz ${cr.n} (${cr.fi}), N iz ${foreign.map(x => cname(x) + ' (' + CIR.get(x).r.fi + ')').join(', ')} → FI ispada`, d.id); if (pow) { trip(cid, true, `${d.name}: N iz drugog FI-ja`); foreign.forEach(x => trip(x, true, `${d.name}: struja se vraća kroz drugi FI`)); } }
        else if (!ns.includes(cid)) add('warn', `${d.name}: faza iz ${cr.n}, nula iz ${ns.map(cname).join(', ')} — N mora biti iz istog kruga`, d.id);
        if (nn.PE) { add('err', `${d.name}: N je na PE → FI ispada`, d.id); if (pow) trip(cid, true, `${d.name}: N–PE spoj`); }
      }
      if (pow) {
        const cid = lv[0], cr = CIR.get(cid).r;
        // pad napona / uslov isključenja
        const pc = CIR.get(cid), pL = path(pc.lt, t('L')), nc = ns.includes(cid) ? cid : ns[0], pN = path(t('N'), CIR.get(nc).nt);
        if (pL && pN) {
          const R = pL.r + pN.r, In = cr.b, du = In * R / 230 * 100, zs = 0.3 + R, zmax = 230 / ((cr.ch === 'C' ? 10 : 5) * In);
          rt.du = du; rt.len = pL.len; rt.zs = zs; rt.zmax = zmax;
          const cs = stats.circ[cid] || (stats.circ[cid] = { du: 0, len: 0, name: cr.n, p: pc.h.name });
          if (du > cs.du) { cs.du = du; cs.len = pL.len; cs.dev = d.name; }
          if (zs > zmax) add('err', `${d.name}: predugačko (${fmt(pL.len, 0)} m od ${cr.n}) — Zs ≈ ${fmt(zs, 2)} Ω > ${fmt(zmax, 2)} Ω, ${cr.ch}${In} ne isključuje na vrijeme`, d.id);
          else if (du > 3) add('warn', `${d.name}: pad napona ${fmt(du)} % (> 3 %) pri ${cr.ch}${In} — ${fmt(pL.len, 0)} m od ${cr.n}`, d.id);
        }
      }
      if (d.type === 'sibe' || d.type === 'sibeE') {
        const mode = d.st.mode || 'bs', ls = net.node(t('Ls')).L.size > 0, cid = rt.pow && lv[0];
        if (d.type === 'sibe') {
          const z = cid && isSb(cid) && zbOf(cid), em = !!(z && z.em);
          rt.em = em; rt.on = !!rt.pow && (em || mode === 'ds' || (mode === 'gs' && ls));
          if (rt.pow && !isSb(cid)) add('warn', `${d.name}: napaja se iz općeg kruga ${cname(cid)} — kod nestanka struje neće svijetliti (treba SiBe krug iz ZB)`, d.id);
          if (!rt.pow && ![...nl.Lt].length) add('info', `${d.name}: nije spojena na SiBe krug`, d.id);
        } else {
          const wired = nl.terms.length > 1;
          rt.em = wired && !rt.pow; rt.on = rt.em || (!!rt.pow && (mode === 'ds' || (mode === 'gs' && ls)));
          if (rt.pow && isSb(cid)) add('warn', `${d.name}: Einzelbatterie svjetiljka na SiBe krugu — ide na nefiltrirani L opće rasvjete`, d.id);
          if (nl.terms.some(swTerm)) add('err', `${d.name}: L je iza prekidača — kad ugasiš svjetlo ide na akku i isprazni se (treba nepreklopljena faza)`, d.id);
          if (!wired) add('info', `${d.name}: nije spojena`, d.id);
        }
        if (mode === 'gs' && net.node(t('Ls')).terms.length < 2) add('warn', `${d.name}: način „geschaltet” a Ls (Schaltabfrage) nije spojen`, d.id);
      }
      if (d.type === 'nw' && !rt.pow) add('info', `${d.name}: nema napona na mjernom ulazu → kontakt otvoren`, d.id);
      if (def.c1 && !net.node(t('PE')).PE) add('warn', `${d.name}: PE (zeleno-žuta) nije spojen`, d.id);
      if ((d.type === 'lamp' || d.type === 'dlamp' || d.type === 'socket') && nn.terms.some(swTerm)) add('err', `${d.name}: prekidač/melder je u N vodu — mora prekidati fazu (L), lampa ostaje pod naponom`, d.id);
      if (!pow && lv.length && !ns.length && !nn.terms.some(swTerm) && nn.terms.length > 1) add('info', `${d.name}: ima fazu, ali nema nulu`, d.id);
    }
    if (d.type === 'pm') {
      const sN = net.node(t('S')), own = rt.lv && rt.lv[0];
      const other = [...sN.L].filter(x => x !== own);
      if (rt.pow && other.length) add('err', `${d.name}: na S ulazu je ${other.map(cname).join(',')}, a master je na ${cname(own)} — slave i master moraju biti na istom krugu`, d.id);
      const ownS = [...net.node(t('L')).Lt][0];
      for (const id of sN.terms) { const tt = T.get(id), sh = tt && H(tt.h); if (sh && sh.type === 'pms' && tt.k === 'Lo') { const sc = [...net.node(sh.id + ':L').Lt][0]; if (sc && ownS && sc !== ownS) add('err', `${sh.name} (${cname(sc)}) je slave za ${d.name} (${cname(ownS)}) — različiti krugovi: na S ulazu bi bila druga faza/krug`, d.id); } }
      if (sN.N.size) add('warn', `${d.name}: S ulaz spojen na N`, d.id);
    }
    if (d.type === 'rel') rt.coil = powered(net, t('A1'), t('A2'));
    if (d.type === 'dlamp' || d.type === 'dtast' || d.type === 'dpm') {
      const a = net.node(t('D1')), b = net.node(t('D2'));
      let line = null, st = 'none';
      for (const x of a.DA) for (const y of b.DA) if (x.l === y.l && x.p !== y.p) { line = x.l; st = 'ok'; }
      if (!line && (a.DA.length || b.DA.length)) { st = 'one'; line = (a.DA[0] || b.DA[0]).l; if (a === b) st = 'short'; }
      rt.dl = line; rt.dst = st;
      if (st === 'one') add('warn', `${d.name}: DALI spojen samo jednom žilom (${cname(line)})`, d.id);
      if (st === 'ok') { (daliDev[line] || (daliDev[line] = [])).push(d); }
      if (d.type === 'dlamp') {
        const lr = line && CIR.get(line);
        if (!rt.pow) rt.lvl = 0;
        else if (st === 'ok' && lr && !lr.r.dead && !(stats.dali[line] || {}).short) rt.lvl = lineOn(line) ? (lr.r.lvl || 100) : 0;
        else { rt.lvl = 100; if (st === 'none') add('info', `${d.name}: DALI nije spojen — driver svijetli na power-on nivou (100 %)`, d.id); else if (st === 'ok') add('warn', `${d.name}: DALI linija u kvaru — driver ide na system-failure nivo (100 %)`, d.id); }
      }
    }
    if (d.type === 'smoke') {
      const a = net.node(t('a')), b = net.node(t('b'));
      let st = 'none', line = null;
      for (const x of a.F) for (const y of b.F) if (x.l === y.l) { line = x.l; st = x.p === '+' && y.p === '-' ? 'ok' : x.p === '-' && y.p === '+' ? 'rev' : st; }
      rt.fl = line; rt.fst = st;
      if (st === 'rev') add('warn', `${d.name}: obrnut polaritet (+/−) — javljač ne radi`, d.id);
    }
  }
  // DALI linije
  for (const [cid, c] of CIR) if (c.r.t === 'dali') {
    const devs = daliDev[cid] || [], drv = devs.filter(d => d.type === 'dlamp').length;
    let len = 0; for (const cb of S.C) if (cb.cores.some(k => ['a', 'b'].some(s => k[s].t && net.node(k[s].t).DA.some(x => x.l === cid)))) len += +cb.len || 0;
    stats.dali[cid] = Object.assign(stats.dali[cid] || {}, { n: devs.length, drv, len, name: c.r.n, p: c.h.name });
    if (devs.length > 64) add('err', `${c.r.n}: ${devs.length} DALI uređaja (max 64 adrese)`, c.h.id);
    if (len > 300) add('err', `${c.h.name} ${c.r.n}: DALI linija ${fmt(len, 0)} m (> 300 m) — pad napona > 2 V`, c.h.id);
    else if (len > 250) add('warn', `${c.h.name} ${c.r.n}: DALI linija ${fmt(len, 0)} m — blizu granice 300 m`, c.h.id);
    if (c.r.dead) add('err', `${c.h.name} ${c.r.n}: DALI napajanje oštećeno (230 V) — popravi spoj pa resetuj u razdjelniku`, c.h.id);
  }
  for (const [cid, c] of CIR) if (is230(c.r) || c.r.t === 'sibe') {
    if (c.r.t === 'sibe' && c.r.on === false) add('warn', `${c.h.name} ${c.r.n}: SiBe krug isključen`, c.h.id);
    if (c.r.tr) add('warn', `${c.h.name} ${c.r.n} je ispao — popravi grešku i dodirni osigurač za reset`, c.h.id);
    else if (c.r.fiT) add('warn', `${c.h.name} ${c.r.fi} je ispao (${c.r.n}) — dodirni za reset`, c.h.id);
  }
  return { F, trips, RT: RTo, stats, net, all };
}

/* ───────── renderovanje ───────── */
let SEL = null, G = null, MODE = { k: 'hand' };
const view = () => S.view;
function wirePath(s, p1, n, e, d) {
  const c1x = p1.x + n.x * 34, c1y = p1.y + n.y * 34, c2x = e.x + (d.dx || 0) * 40, c2y = e.y + (d.dy || 0) * 40;
  return `M${s.x} ${s.y}L${p1.x} ${p1.y}C${c1x} ${c1y} ${c2x} ${c2y} ${e.x} ${e.y}`;
}
function coreSvg(col, d, w = 3.2, extra = '') {
  const c = COL[col][0];
  let o = `<path d="${d}" stroke="#000" stroke-width="${w + 4}" fill="none" stroke-linejoin="round" ${extra}/>`;
  if (col === 'bk') return o + `<path d="${d}" stroke="#7a838b" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round" ${extra}/><path d="${d}" stroke="#141414" stroke-width="${w - 1.6}" fill="none" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
  if (col === 'ge') o += `<path d="${d}" stroke="#2fbf4a" stroke-width="${w}" fill="none" stroke-linecap="round" ${extra}/><path d="${d}" stroke="#ffd60a" stroke-width="${w}" fill="none" stroke-dasharray="7 7" ${extra}/>`;
  else o += `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" ${extra}/>`;
  return o;
}
// zaobljena pravougaona linija kroz tačke
function rpath(pts, r = 8) {
  const P = [];
  for (const p of pts) { const l = P[P.length - 1]; if (!l || Math.abs(l.x - p.x) > .5 || Math.abs(l.y - p.y) > .5) P.push({ x: p.x, y: p.y }); }
  if (P.length < 2) return `M${P[0].x} ${P[0].y}`;
  let d = `M${P[0].x} ${P[0].y}`;
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i - 1], b = P[i], c = P[i + 1];
    const l1 = Math.hypot(b.x - a.x, b.y - a.y), l2 = Math.hypot(c.x - b.x, c.y - b.y), rr = Math.min(r, l1 / 2, l2 / 2);
    const p1 = { x: b.x - (b.x - a.x) / l1 * rr, y: b.y - (b.y - a.y) / l1 * rr }, p2 = { x: b.x + (c.x - b.x) / l2 * rr, y: b.y + (c.y - b.y) / l2 * rr };
    d += `L${p1.x} ${p1.y}Q${b.x} ${b.y} ${p2.x} ${p2.y}`;
  }
  const z = P[P.length - 1]; return d + `L${z.x} ${z.y}`;
}
// ── raspoređivač traka: svaki segment dobije svoju traku, bez preklapanja ──
function segsOf(pts) { const o = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; if (Math.abs(a.x - b.x) < .5 && Math.abs(a.y - b.y) < .5) continue; o.push(Math.abs(a.y - b.y) < .5 ? { h: 1, c: a.y, a: Math.min(a.x, b.x), b: Math.max(a.x, b.x) } : Math.abs(a.x - b.x) < .5 ? { h: 0, c: a.x, a: Math.min(a.y, b.y), b: Math.max(a.y, b.y) } : null); } return o.filter(Boolean); }
function clash(pts, placed, tol) {
  let n = 0;
  for (const s of segsOf(pts)) for (const q of placed) if (q.h === s.h && Math.abs(q.c - s.c) < tol && Math.min(q.b, s.b) - Math.max(q.a, s.a) > 1) n += Math.min(q.b, s.b) - Math.max(q.a, s.a);
  return n;
}
const LANES = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8, -8];
function routeCables() {
  const R = new Map(), placed = [], st = 26;
  const list = S.C.map(c => { const ha = H(c.a.h), hb = H(c.b.h); if (!ha || !hb) return null; const ga = glands(ha)[c.a.g], gb = glands(hb)[c.b.g]; if (!ga || !gb) return null; return { c, ga, gb, d: Math.hypot(ga.x - gb.x, ga.y - gb.y) }; }).filter(Boolean).sort((x, y) => x.d - y.d);
  for (const { c, ga, gb } of list) {
    const A1 = { x: ga.x - ga.nx * st, y: ga.y - ga.ny * st }, B1 = { x: gb.x - gb.nx * st, y: gb.y - gb.ny * st };
    const hA = ga.nx !== 0, hB = gb.nx !== 0;
    const make = o => hA ? (() => { const X = (hB ? (A1.x + B1.x) / 2 : B1.x) + o; return [ga, A1, { x: X, y: A1.y }, { x: X, y: B1.y }, B1, gb]; })()
      : (() => { const Y = (!hB ? (A1.y + B1.y) / 2 : B1.y) + o; return [ga, A1, { x: A1.x, y: Y }, { x: B1.x, y: Y }, B1, gb]; })();
    let best = null, bc = Infinity;
    for (const l of LANES) { const pts = make(l * 14), k = clash(pts, placed, 11); if (k < bc) { bc = k; best = pts; } if (!k) break; }
    placed.push(...segsOf(best)); R.set(c.id, best);
  }
  return R;
}
// žile u holderu: svaka ima svoju traku (razmak SP), složene stepenasto — kraća žila bliže stezaljci, duža dalje
const SP = 9;
function routeCores() {
  const R = new Map(), placed = new Map(), items = [];
  for (const c of S.C) for (const side of ['a', 'b']) {
    const h = H(c[side].h); if (!h) continue; const g = glands(h)[c[side].g]; if (!g) continue;
    const n = c.cores.length, tx = -g.ny, ty = g.nx;
    const E = c.cores.map((k, i) => (G && G.k === 'end' && G.c === c.id && G.i === i && G.s === side) ? { x: G.p.x, y: G.p.y, free: 1 } : endPos(c, i, side));
    const order = E.map((e, i) => [i, (e.x - g.x) * tx + (e.y - g.y) * ty]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
    const dist = E.map(e => Math.abs(e.x - g.x) + Math.abs(e.y - g.y)), byD = dist.map((d, i) => [i, d]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
    c.cores.forEach((k, i) => {
      const r = order.indexOf(i), off = r - (n - 1) / 2, e = E[i];
      const G0 = { x: g.x + tx * off * 3, y: g.y + ty * off * 3 }, P0 = { x: g.x + g.nx * 12 + tx * off * SP, y: g.y + g.ny * 12 + ty * off * SP };
      items.push({ key: c.id + ':' + i + ':' + side, h: h.id, g, G0, P0, e, n, rk: byD.indexOf(i), att: !!k[side].t && !e.free, d: dist[i] });
    });
  }
  items.sort((a, b) => (b.att - a.att) || (a.d - b.d));
  for (const it of items) {
    const { g, G0, P0, e } = it, hz = g.nx !== 0, pl = placed.get(it.h) || placed.set(it.h, []).get(it.h);
    if (!it.att) { R.set(it.key, hz ? [G0, P0, { x: e.x, y: P0.y }, e] : [G0, P0, { x: P0.x, y: e.y }, e]); continue; }
    const pref = it.n - 1 - it.rk, ms = [pref]; for (let j = 1; j < 10; j++) { ms.push(pref + j); if (pref - j >= 0) ms.push(pref - j); }
    let best = null, bc = Infinity;
    outer: for (let k = 0; k < 16; k++) for (const m of (hz || !e.dy ? ms : [0])) {
      const ap = 10 + k * SP;
      let pts;
      if (e.dy) {
        const Y = e.y + e.dy * ap;
        if (!hz) pts = [G0, P0, { x: P0.x, y: Y }, { x: e.x, y: Y }, e];
        else { const X = P0.x + g.nx * (m * SP); pts = [G0, P0, { x: X, y: P0.y }, { x: X, y: Y }, { x: e.x, y: Y }, e]; }
      } else {
        const X = e.x + (e.dx || 0) * ap;
        if (hz) pts = [G0, P0, { x: X, y: P0.y }, { x: X, y: e.y }, e];
        else { const Y2 = P0.y + g.ny * (m * SP); pts = [G0, P0, { x: P0.x, y: Y2 }, { x: X, y: Y2 }, { x: X, y: e.y }, e]; }
      }
      const cl = clash(pts, pl, SP - 1);
      if (cl < bc) { bc = cl; best = pts; }
      if (!cl) break outer;
    }
    pl.push(...segsOf(best)); R.set(it.key, best);
  }
  return R;
}
function bez(a, c1, c2, b, t) { const m = 1 - t; return { x: m * m * m * a.x + 3 * m * m * t * c1.x + 3 * m * t * t * c2.x + t * t * t * b.x, y: m * m * m * a.y + 3 * m * m * t * c1.y + 3 * m * t * t * c2.y + t * t * t * b.y }; }

function devSym(d, rt, cx, cy) {
  const st = d.st || {}, on = '#7cff01', off = '#3b454d';
  switch (d.type) {
    case 'lamp': case 'dlamp': {
      const lv = d.type === 'lamp' ? (rt.pow ? 100 : 0) : (rt.lvl || 0), op = lv / 100;
      return (op ? `<circle cx="${cx}" cy="${cy}" r="${20 + 12 * op}" fill="#ffd34a" opacity="${.55 * op}" filter="url(#glow)"/>` : '') +
        `<circle cx="${cx}" cy="${cy}" r="17" fill="${op ? `rgba(255,214,90,${.25 + .7 * op})` : '#0c1013'}" stroke="${op ? '#ffe27a' : off}" stroke-width="2"/>` +
        `<path d="M${cx - 12} ${cy - 12}L${cx + 12} ${cy + 12}M${cx + 12} ${cy - 12}L${cx - 12} ${cy + 12}" stroke="${op ? '#5a4100' : off}" stroke-width="2"/>` +
        (d.type === 'dlamp' ? `<text x="${cx}" y="${cy + 31}" text-anchor="middle" font-size="9" fill="#a77cff" font-weight="700">DALI ${rt.pow ? lv + '%' : ''}</text>` : '');
    }
    case 'socket': return `<circle cx="${cx}" cy="${cy}" r="19" fill="#0c1013" stroke="${rt.pow ? on : off}" stroke-width="2"/><circle cx="${cx - 7}" cy="${cy}" r="3" fill="${rt.pow ? on : '#59636b'}"/><circle cx="${cx + 7}" cy="${cy}" r="3" fill="${rt.pow ? on : '#59636b'}"/><path d="M${cx - 3} ${cy - 17}h6M${cx - 3} ${cy + 17}h6" stroke="#2fbf4a" stroke-width="3"/>`;
    case 'sw1': case 'tast': {
      const a = d.type === 'sw1' ? st.on : st.press;
      return `<rect x="${cx - 16}" y="${cy - 20}" width="32" height="40" rx="${d.type === 'tast' ? 16 : 5}" fill="${a ? 'rgba(124,255,1,.18)' : '#0c1013'}" stroke="${a ? on : off}" stroke-width="2"/>` +
        `<text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="14" font-weight="800" fill="${a ? on : '#7b8790'}">${d.type === 'tast' ? '◉' : a ? 'I' : '0'}</text>`;
    }
    case 'sw2': return `<rect x="${cx - 18}" y="${cy - 20}" width="36" height="40" rx="5" fill="#0c1013" stroke="${on}" stroke-width="1.5"/><path d="M${cx - 10} ${cy + 10}L${cx + 10} ${st.pos ? cy + 8 : cy - 10}" stroke="${on}" stroke-width="3" stroke-linecap="round"/><text x="${cx + 13}" y="${cy - 9}" font-size="8" fill="${st.pos ? off : on}">1</text><text x="${cx + 13}" y="${cy + 15}" font-size="8" fill="${st.pos ? on : off}">2</text>`;
    case 'swx': return `<rect x="${cx - 18}" y="${cy - 20}" width="36" height="40" rx="5" fill="#0c1013" stroke="${on}" stroke-width="1.5"/>` + (st.x ? `<path d="M${cx - 10} ${cy - 10}L${cx + 10} ${cy + 10}M${cx + 10} ${cy - 10}L${cx - 10} ${cy + 10}" stroke="${on}" stroke-width="3"/>` : `<path d="M${cx - 10} ${cy - 8}H${cx + 10}M${cx - 10} ${cy + 8}H${cx + 10}" stroke="${on}" stroke-width="3"/>`);
    case 'rel': { const cl = st.mode === 'i' ? st.on : rt.coil; return `<rect x="${cx - 20}" y="${cy - 18}" width="40" height="36" rx="4" fill="${rt.coil ? 'rgba(124,255,1,.15)' : '#0c1013'}" stroke="${rt.coil ? on : off}" stroke-width="2"/><text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="10" font-weight="800" fill="${rt.coil ? on : '#7b8790'}">${st.mode === 'i' ? 'ES' : 'K'}</text><text x="${cx}" y="${cy + 12}" text-anchor="middle" font-size="9" fill="${cl ? on : '#7b8790'}">${cl ? '11-14 ●' : '11-14 ○'}</text>`; }
    case 'pm': case 'pms': case 'dpm': {
      const m = motion(d), p = d.type === 'dpm' ? rt.dst === 'ok' : rt.pow;
      return (m ? `<circle cx="${cx}" cy="${cy}" r="30" fill="none" stroke="${on}" stroke-width="1.5" opacity=".5"/><circle cx="${cx}" cy="${cy}" r="38" fill="none" stroke="${on}" stroke-width="1" opacity=".25"/>` : '') +
        `<path d="M${cx - 20} ${cy + 6}A20 20 0 0 1 ${cx + 20} ${cy + 6}Z" fill="${m ? 'rgba(124,255,1,.2)' : '#0c1013'}" stroke="${p ? on : off}" stroke-width="2"/>` +
        `<text x="${cx}" y="${cy + 21}" text-anchor="middle" font-size="9" font-weight="700" fill="${d.type === 'dpm' ? '#a77cff' : '#9aa6ae'}">${d.type === 'pm' ? 'MASTER' : d.type === 'pms' ? 'SLAVE' : 'DALI'}</text>` +
        (m ? `<text x="${cx}" y="${cy - 1}" text-anchor="middle" font-size="9" fill="${on}">${Math.ceil(((RTM[d.id] || 0) - now()) / 1000)}s</text>` : '');
    }
    case 'dtast': return `<rect x="${cx - 18}" y="${cy - 18}" width="36" height="36" rx="7" fill="#0c1013" stroke="${rt.dst === 'ok' ? '#a77cff' : off}" stroke-width="2"/><text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="12" font-weight="800" fill="#a77cff">D</text>`;
    case 'sibe': case 'sibeE': {
      const g = rt.on ? '#19e37a' : '#1f3b2c';
      return (rt.on ? `<rect x="${cx - 30}" y="${cy - 18}" width="60" height="36" rx="6" fill="#19e37a" opacity=".45" filter="url(#glow)"/>` : '') +
        `<rect x="${cx - 26}" y="${cy - 14}" width="52" height="28" rx="4" fill="${g}" stroke="${rt.on ? '#9dffc8' : off}" stroke-width="1.5"/>` +
        `<path d="M${cx - 15} ${cy}h16m-6 -6l6 6l-6 6" stroke="#fff" stroke-width="2.4" fill="none" opacity="${rt.on ? 1 : .35}"/><rect x="${cx + 6}" y="${cy - 9}" width="12" height="18" fill="none" stroke="#fff" stroke-width="1.6" opacity="${rt.on ? 1 : .35}"/>` +
        `<text x="${cx}" y="${cy + 28}" text-anchor="middle" font-size="8.5" font-weight="700" fill="${rt.em ? '#ffb020' : '#5fd49a'}">${rt.em ? (d.type === 'sibeE' ? 'AKKU' : 'NUŽDA') : ({ ds: 'DS', bs: 'BS', gs: 'GS' }[d.st.mode || 'bs'])}</text>`;
    }
    case 'herd': return `<rect x="${cx - 24}" y="${cy - 20}" width="48" height="40" rx="5" fill="#0c1013" stroke="${rt.pow ? '#ff6a3d' : off}" stroke-width="2"/>` + [[-11, -9], [11, -9], [-11, 9], [11, 9]].map(([dx, dy]) => `<circle cx="${cx + dx}" cy="${cy + dy}" r="7" fill="${rt.pow ? 'rgba(255,90,40,.55)' : 'none'}" stroke="${rt.pow ? '#ff6a3d' : off}" stroke-width="1.5"/>`).join('');
    case 'nw': return `<rect x="${cx - 22}" y="${cy - 16}" width="44" height="32" rx="5" fill="#0c1013" stroke="${rt.pow ? on : '#ffb020'}" stroke-width="2"/><text x="${cx}" y="${cy - 1}" text-anchor="middle" font-size="10" font-weight="800" fill="${rt.pow ? on : '#ffb020'}">NW</text><text x="${cx}" y="${cy + 11}" text-anchor="middle" font-size="8" fill="#9aa6ae">${rt.pow ? 'S+ ● S−' : 'S+ ○ S−'}</text>`;
    case 'smoke': { const c = CIR.get(rt.fl), al = c && c.r.al === d.name; return `<circle cx="${cx}" cy="${cy}" r="18" fill="${al ? 'rgba(255,59,48,.35)' : '#0c1013'}" stroke="${rt.fst === 'ok' ? '#ff5a4e' : off}" stroke-width="2"/><circle cx="${cx}" cy="${cy}" r="4" fill="${al ? '#ff3b30' : rt.fst === 'ok' ? '#5a1612' : off}"/><path d="M${cx - 9} ${cy - 9}a12 12 0 0 1 18 0" stroke="${off}" fill="none" stroke-width="1.5"/>`; }
  }
  return '';
}
function devStatus(d, rt) {
  const st = d.st || {};
  switch (d.type) {
    case 'lamp': return rt.pow ? ['SVIJETLI', '#ffd34a'] : ['ugašena', '#5d6a73'];
    case 'socket': return rt.pow ? ['230 V ✓', '#7cff01'] : ['bez napona', '#5d6a73'];
    case 'dlamp': return !rt.pow ? ['bez 230 V', '#5d6a73'] : rt.dst === 'ok' ? [rt.lvl ? `ON ${rt.lvl}%` : 'OFF (DALI)', rt.lvl ? '#ffd34a' : '#9aa6ae'] : ['bez DALI', '#ffb020'];
    case 'pm': case 'pms': return rt.pow ? [motion(d) ? 'prisutnost' : 'čeka', motion(d) ? '#7cff01' : '#9aa6ae'] : ['bez napona', '#5d6a73'];
    case 'dpm': case 'dtast': return rt.dst === 'ok' ? [cname(rt.dl), '#a77cff'] : ['nije na DALI', '#5d6a73'];
    case 'sibe': case 'sibeE': return rt.on ? [rt.em ? (d.type === 'sibeE' ? 'AKKU' : 'NUŽDA') : 'svijetli', rt.em ? '#ffb020' : '#19e37a'] : [rt.pow ? 'pripravno' : 'bez napona', '#5d6a73'];
    case 'herd': return rt.pow ? ['400 V ✓', '#ff6a3d'] : ['bez 3~', '#5d6a73'];
    case 'nw': return rt.pow ? ['napon OK', '#7cff01'] : ['NEMA NAPONA', '#ffb020'];
    case 'smoke': return rt.fst === 'ok' ? [cname(rt.fl), '#ff5a4e'] : rt.fst === 'rev' ? ['+/− obrnut', '#ffb020'] : ['nije spojen', '#5d6a73'];
    case 'rel': return rt.coil ? ['zavojnica ON', '#7cff01'] : ['zavojnica OFF', '#5d6a73'];
    case 'sw2': return ['pol. ' + (st.pos ? 2 : 1), '#9aa6ae'];
    case 'swx': return [st.x ? 'ukršteno' : 'ravno', '#9aa6ae'];
    case 'sw1': return [st.on ? 'uključen' : 'isključen', st.on ? '#7cff01' : '#5d6a73'];
    case 'tast': return [st.press ? 'pritisnut' : 'pusti', '#9aa6ae'];
  }
  return ['', '#fff'];
}

let TRACE_T = null, TRACE = null;
function cableCarry(c) {
  if (!NET || !NET.net) return '';
  const out = new Set();
  for (const k of c.cores) for (const s of ['a', 'b']) if (k[s].t) { const n = NET.net.node(k[s].t); n.Lt.forEach(x => out.add(cname(x))); n.DA.forEach(x => out.add(cname(x.l))); n.F.forEach(x => out.add(cname(x.l))); }
  return [...out].slice(0, 3).join('+');
}
let FILTER = null;
function chip(x, y, nm, op = 1) {
  const col = NCOL[nm.g] || '#5d6a73', w = nm.nm.length * 4.7 + 5, dark = nm.g === 'L2';
  return `<g class="nohit" opacity="${op}"><rect x="${x - w / 2}" y="${y - 6}" width="${w}" height="12" rx="3" fill="${dark ? '#111' : '#000'}" stroke="${dark ? '#9aa6ae' : col}" stroke-width="1.2"/><text x="${x}" y="${y + 3}" text-anchor="middle" font-size="7.5" font-weight="800" fill="${dark ? '#e8edf0' : col}">${esc(nm.nm)}</text></g>`;
}
function hlCore(c, k) { if (!TRACE && FILTER) { const nm = coreName(k); return !!nm && nm.g === FILTER; } if (TRACE) return TRACE.has(k.a.t) || TRACE.has(k.b.t); if (SEL && SEL.t === 'c') return SEL.id === c.id ? true : false; return null; }
function hlCab(c) { if (!TRACE && FILTER) return c.cores.some(k => { const nm = coreName(k); return nm && nm.g === FILTER; }); if (TRACE) return c.cores.some(k => TRACE.has(k.a.t) || TRACE.has(k.b.t)); if (SEL && SEL.t === 'c') return SEL.id === c.id; return null; }
function render() {
  TRACE = TRACE_T && T.has(TRACE_T) && NET && NET.net ? new Set(NET.net.node(TRACE_T).terms) : null;
  const v = view(); world.setAttribute('transform', `translate(${v.x} ${v.y}) scale(${v.k})`);
  const W = app.clientWidth, Hh = app.clientHeight - TB;
  const x0 = -v.x / v.k, y0 = -v.y / v.k, ww = W / v.k, hh = Hh / v.k;
  const flagged = new Set(FAULTS.filter(f => f.sev === 'err').map(f => f.ref));
  const warnd = new Set(FAULTS.filter(f => f.sev === 'warn').map(f => f.ref));
  let o = `<rect x="${x0}" y="${y0}" width="${ww}" height="${hh}" fill="url(#grid)" class="nohit"/><rect x="${x0}" y="${y0}" width="${ww}" height="${hh}" fill="url(#grid2)" class="nohit"/>`;
  const sel = (t, id) => SEL && SEL.t === t && SEL.id === id;
  const occG = new Map(); for (const c of S.C) for (const s of ['a', 'b']) occG.set(c[s].h + '#' + c[s].g, { c, s });
  const pickA = MODE.k === 'cable' && MODE.a;

  const bodyStart = o.length;
  // tijela
  for (const h of S.H) {
    const s = size(h), isSel = sel('h', h.id), stroke = isSel ? '#7cff01' : flagged.has(h.id) ? '#ff4d4d' : warnd.has(h.id) ? '#ffb020' : h.kind === 'panel' ? '#2d3a44' : '#262f36';
    const sw = isSel || pickA === h.id ? 2.5 : 1.5;
    if (h.kind === 'box') {
      const R = 22, W2 = 14, bs = isSel || pickA === h.id ? '#7cff01' : flagged.has(h.id) ? '#ff4d4d' : warnd.has(h.id) ? '#ffb020' : '#9aa4ab';
      const scr = (cx, cy) => `<circle cx="${cx}" cy="${cy}" r="8" fill="#f1f4f5" stroke="#a3acb3"/><circle cx="${cx}" cy="${cy}" r="4.5" fill="#dfe4e7" stroke="#8d979e" stroke-width=".8"/><path d="M${cx - 3} ${cy}h6M${cx} ${cy - 3}v6" stroke="#6c777f" stroke-width="1.3"/>`;
      o += `<g data-k="body" data-h="${h.id}"><rect x="${h.x}" y="${h.y}" width="${s.w}" height="${s.h}" rx="${R}" fill="url(#boxg)" stroke="${bs}" stroke-width="${bs === '#9aa4ab' ? 1.5 : 3}"/>` +
        `<rect x="${h.x + 3}" y="${h.y + 3}" width="${s.w - 6}" height="${s.h - 6}" rx="${R - 2}" fill="none" stroke="#ffffff" stroke-opacity=".7"/>` +
        `<rect x="${h.x + W2}" y="${h.y + W2}" width="${s.w - 2 * W2}" height="${s.h - 2 * W2}" rx="${R - 9}" fill="#d4dadf" stroke="#b3bcc2"/>` +
        `<rect x="${h.x + W2 + 2}" y="${h.y + W2 + 2}" width="${s.w - 2 * W2 - 4}" height="${s.h - 2 * W2 - 4}" rx="${R - 10}" fill="none" stroke="#c2cacf" stroke-width="3"/>` +
        scr(h.x + 27, h.y + 27) + scr(h.x + s.w - 27, h.y + 27) + scr(h.x + 27, h.y + s.h - 27) + scr(h.x + s.w - 27, h.y + s.h - 27) + `</g>` +
        `<text x="${h.x + s.w / 2}" y="${h.y + s.h / 2 + 14}" text-anchor="middle" font-size="${h.type === 'big' ? 46 : 36}" font-weight="800" fill="#c6cdd2">${esc(h.name)}</text>` +
        `<text x="${h.x + 42}" y="${h.y + 31}" font-size="13" font-weight="800" fill="#1d2830">${esc(h.name)}</text><text x="${h.x + 42}" y="${h.y + 42}" font-size="7.5" font-weight="700" fill="#7a8790">${BOX[h.type].n.toUpperCase()}</text>`;
    } else if (h.kind === 'panel') {
      o += `<g data-k="body" data-h="${h.id}"><rect x="${h.x}" y="${h.y}" width="${s.w}" height="${s.h}" rx="10" fill="#06090b" stroke="${pickA === h.id ? '#7cff01' : stroke}" stroke-width="${sw}"/><rect x="${h.x}" y="${h.y}" width="${s.w}" height="34" rx="10" fill="#0c1217"/></g>` +
        `<text x="${h.x + 12}" y="${h.y + 22}" font-size="14" font-weight="800" fill="#e8edf0">${esc(h.name)}</text><text x="${h.x + s.w - 40}" y="${h.y + 21}" text-anchor="end" font-size="8.5" fill="#5d6a73">RAZDJELNIK</text>`;
      h.rows.forEach((r, i) => {
        const y = h.y + 46 + i * 48, cid = h.id + ':' + r.id;
        let fill = '#151b20', tx = '0', tc = '#7b8790', l1 = r.n, l2 = '';
        if (is230(r)) { const lv = live(r); fill = r.tr || r.fiT ? '#5a1414' : lv ? '#1e4a0a' : '#151b20'; tx = r.tr || r.fiT ? '⚡' : lv ? 'I' : '0'; tc = r.tr || r.fiT ? '#ff6b6b' : lv ? '#7cff01' : '#7b8790'; l2 = `${r.ch}${r.b} · ${r.t === '400' ? '3~ L1 L2 L3' : r.ph} · ${r.fi}${r.fiT ? ' ISPAO' : ''}`; }
        else if (r.t === 'sibe') { const z = (STATS.zb || {})[h.id] || {}, lv = live(r); fill = r.tr ? '#5a1414' : !lv ? '#151b20' : z.em ? '#4a3606' : '#0d3b24'; tx = r.tr ? '⚡' : lv ? 'I' : '0'; tc = r.tr ? '#ff6b6b' : lv ? (z.em ? '#ffb020' : '#19e37a') : '#7b8790'; l2 = `SiBe ${r.b} A · ${z.em ? 'AKKU — ' + (z.why || '') : 'mrežni pogon'}`; }
        else if (r.t === 'nw') { const z = (STATS.zb || {})[h.id] || {}; fill = '#151b20'; tx = z.em && !S.blackout ? '!' : 'NW'; tc = z.em && !S.blackout ? '#ffb020' : '#7b8790'; l2 = 'Netzwächter petlja (S+ / S−)'; }
        else if (r.t === 'dali') { const on = lineOn(cid); fill = r.dead ? '#5a1414' : on ? '#2c1a50' : '#151b20'; tx = r.dead ? '✕' : on ? 'ON' : 'OFF'; tc = r.dead ? '#ff6b6b' : on ? '#c8a8ff' : '#7b8790'; const st = STATS.dali && STATS.dali[cid]; l2 = r.dead ? 'OŠTEĆENO' : `DALI · ${st ? st.n : 0} uređ. · ${st ? fmt(st.len, 0) : 0} m`; }
        else { fill = r.al ? '#5a1414' : '#151b20'; tx = r.al ? '🔥' : 'OK'; tc = r.al ? '#ff6b6b' : '#7b8790'; l2 = r.al ? 'POŽAR: ' + r.al : 'BMZ linija'; }
        o += `<g data-k="brk" data-h="${h.id}" data-r="${r.id}"><rect x="${h.x + 10}" y="${y + 6}" width="42" height="34" rx="7" fill="${fill}" stroke="#2d3a44"/><text x="${h.x + 31}" y="${y + 27}" text-anchor="middle" font-size="${tx.length > 2 ? 10 : 13}" font-weight="800" fill="${tc}">${tx}</text></g>` +
          `<text x="${h.x + 60}" y="${y + 20}" font-size="12.5" font-weight="800" fill="#e8edf0">${esc(l1)}</text><text x="${h.x + 60}" y="${y + 34}" font-size="8.5" fill="${r.tr || r.fiT || r.dead || r.al ? '#ff6b6b' : '#6b7882'}">${esc(l2)}</text>` +
          (i ? `<path d="M${h.x + 8} ${y}H${h.x + s.w - 8}" stroke="#11181d"/>` : '');
      });
    } else {
      const rt = RT[h.id] || {}, [stt, stc] = devStatus(h, rt), cx = h.x + s.w / 2, cy = h.y + 60;
      o += `<g data-k="body" data-h="${h.id}"><rect x="${h.x}" y="${h.y}" width="${s.w}" height="${s.h}" rx="12" fill="#06090b" stroke="${pickA === h.id ? '#7cff01' : stroke}" stroke-width="${sw}"/></g>` +
        `<text x="${h.x + 10}" y="${h.y + 16}" font-size="10" font-weight="800" fill="#cfd6db">${esc(h.name)}</text>` +
        `<text x="${h.x + 10}" y="${h.y + 28}" font-size="8.5" font-weight="700" fill="${stc}">${esc(stt)}</text>` +
        `<g data-k="act" data-h="${h.id}"><circle cx="${cx}" cy="${cy}" r="30" fill="transparent"/>${devSym(h, rt, cx, cy)}</g>`;
    }
  }
  // wago (crta se poslije žila, žile prolaze iza kleme)
  let wagoS = '', oSave = o; o = '';
  for (const w of S.W) {
    const h = H(w.h); if (!h) continue; const n = WAGO[w.type], x = h.x + w.x, y = h.y + w.y, wd = n * 16 + 14, is = sel('w', w.id);
    o += `<g data-k="wago" data-w="${w.id}"><rect x="${x}" y="${y}" width="${wd}" height="50" rx="4" fill="#aeb9c1" fill-opacity=".85" stroke="${is ? '#7cff01' : '#66737d'}" stroke-width="${is ? 2 : 1}"/>`;
    for (let i = 0; i < n; i++) { const sx = x + 7 + i * 16; o += `<rect x="${sx + 1}" y="${y + 3}" width="14" height="22" rx="2.5" fill="#ff8a00" stroke="#a55500"/><rect x="${sx + 4}" y="${y + 6}" width="8" height="5" rx="1" fill="#ffb560"/><rect x="${sx + 3}" y="${y + 30}" width="10" height="17" rx="2" fill="rgba(0,0,0,.55)" stroke="#55626c" stroke-width=".7"/>`; }
    const wn = S.names !== false && potName(w.id + ':0', NET && NET.net, NET && NET.all);
    const wc = wn && (wn.g === 'L2' ? '#d0d6db' : NCOL[wn.g]), sub = wn && wn.full.includes(' · ') ? wn.full.split(' · ')[1].replace(' (preko prekidača)', '') : '';
    o += wn ? `<g opacity="${FILTER && wn.g !== FILTER ? .3 : 1}"><rect x="${x + wd / 2 - Math.max(wd, sub.length * 4.6 + 8) / 2}" y="${y - (sub ? 25 : 15)}" width="${Math.max(wd, sub.length * 4.6 + 8)}" height="${sub ? 23 : 13}" rx="3" fill="#000" stroke="${wc}" stroke-width=".8"/><text x="${x + wd / 2}" y="${y - (sub ? 14 : 5)}" text-anchor="middle" font-size="10" font-weight="800" fill="${wc}">${esc(wn.nm)}</text>${sub ? `<text x="${x + wd / 2}" y="${y - 5}" text-anchor="middle" font-size="7" fill="#9aa6ae">${esc(sub)}</text>` : ''}</g></g>`
      : `<text x="${x + wd / 2}" y="${y - 4}" text-anchor="middle" font-size="7" fill="#5d6a73">${w.type}</text></g>`;
  }
  wagoS = o; o = oSave;
  let cabS = '', cabL = '';
  const CR = routeCables(), KR = routeCores();
  // kablovi (plašt) — ispod tijela, kao da idu iza kutija
  for (const c of S.C) {
    const ha = H(c.a.h), hb = H(c.b.h); if (!ha || !hb) continue;
    const ga = glands(ha)[c.a.g], gb = glands(hb)[c.b.g]; if (!ga || !gb) continue;
    const ct = CAB[c.type], is = sel('c', c.id);
    const pts = CR.get(c.id), pd = rpath(pts, 16);
    const segs = []; for (let i = 0; i < pts.length - 1; i++) segs.push([i, Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y)]);
    segs.sort((x, y) => y[1] - x[1]);
    let m = null, vert = false;
    for (const [i, L] of segs) { if (L < 60) break; for (const f of [.5, .35, .65, .2, .8]) { const q = { x: pts[i].x + (pts[i + 1].x - pts[i].x) * f, y: pts[i].y + (pts[i + 1].y - pts[i].y) * f }; if (!S.H.some(h => inside(h, q, 10))) { m = q; vert = Math.abs(pts[i].x - pts[i + 1].x) < 1; break; } } if (m) break; }
    if (!m) { const i = segs[0][0]; m = { x: (pts[i].x + pts[i + 1].x) / 2, y: (pts[i].y + pts[i + 1].y) / 2 }; vert = Math.abs(pts[i].x - pts[i + 1].x) < 1; }
    const bad = flagged.has(c.id), hot = hlCab(c), dim = hot === false;
    cabS += `<g data-k="cable" data-c="${c.id}" opacity="${dim ? .28 : 1}"><path d="${pd}" stroke="transparent" stroke-width="22" fill="none"/>` +
      (is || hot ? `<path d="${pd}" stroke="#7cff01" stroke-width="16" fill="none" opacity=".35" stroke-linejoin="round"/>` : '') +
      `<path d="${pd}" stroke="${is ? '#7cff01' : bad ? '#ff4d4d' : '#000'}" stroke-width="${is || bad ? 12 : 10}" fill="none" stroke-linejoin="round"/><path d="${pd}" stroke="${ct.sh}" stroke-width="7" fill="none" opacity=".95" stroke-linejoin="round"/>` +
      `<path d="${pd}" stroke="rgba(0,0,0,.22)" stroke-width="1" fill="none" stroke-dasharray="2 9"/></g>`;
    const carry = cableCarry(c), lbl = `${ct.n.replace('NYM-', '').replace('NHXH-', '')} · ${fmt(+c.len)} m${carry ? ' · ' + carry : ''}`;
    const lw = lbl.length * 5.6 + 12;
    cabL += `<g class="nohit" opacity="${dim ? .3 : 1}" transform="translate(${m.x} ${m.y})${vert ? ' rotate(-90)' : ''}"><rect x="${-lw / 2}" y="-7.5" width="${lw}" height="15" rx="7.5" fill="#000" stroke="${bad ? '#ff4d4d' : is || hot ? '#7cff01' : '#2c3740'}"/><text x="0" y="3.4" text-anchor="middle" font-size="9" font-weight="700" fill="${bad ? '#ff8a8a' : '#cfd6db'}">${esc(lbl)}</text></g>`;
  }
  o = o.slice(0, bodyStart) + cabS + o.slice(bodyStart) + cabL;
  // uvodnice
  for (const h of S.H) glands(h).forEach((g, i) => {
    const oc = occG.get(h.id + '#' + i);
    if (h.kind === 'box') {
      const ox2 = -g.nx, oy2 = -g.ny, tx2 = -g.ny, ty2 = g.nx, P = (a, b) => `${g.x + ox2 * a + tx2 * b} ${g.y + oy2 * a + ty2 * b}`;
      const cone = `M${P(-4, 14)}L${P(17, 8)}L${P(17, -8)}L${P(-4, -14)}Z`;
      o += `<g data-k="gland" data-h="${h.id}" data-g="${i}"><circle cx="${g.x + ox2 * 8}" cy="${g.y + oy2 * 8}" r="16" fill="transparent"/>` +
        `<path d="${cone}" fill="${oc ? '#c9d0d5' : '#dde2e5'}" stroke="#8f9aa2" stroke-width="1.2" stroke-linejoin="round"/>` +
        `<path d="M${P(4, 12)}L${P(4, -12)}M${P(10, 10.2)}L${P(10, -10.2)}" stroke="#a7b0b7" stroke-width="1.2"/>` +
        (oc ? `<path d="M${P(17, 7)}L${P(17, -7)}" stroke="#000" stroke-width="5" stroke-linecap="round"/><path d="M${P(17, 5)}L${P(17, -5)}" stroke="${CAB[oc.c.type].sh}" stroke-width="3.5" stroke-linecap="round"/>`
          : `<path d="M${P(17, 4)}L${P(17, -4)}" stroke="#b5bec4" stroke-width="2" stroke-linecap="round"/>`) + `</g>`;
    } else
    o += `<g data-k="gland" data-h="${h.id}" data-g="${i}"><circle cx="${g.x}" cy="${g.y}" r="10" fill="#0b0f12" stroke="${oc ? '#56636d' : '#2a333a'}" stroke-width="1.5"/>` +
      (oc ? `<circle cx="${g.x}" cy="${g.y}" r="5.5" fill="${CAB[oc.c.type].sh}"/>` : `<path d="M${g.x - 4} ${g.y}H${g.x + 4}M${g.x} ${g.y - 4}V${g.y + 4}" stroke="#2a333a"/>`) + `</g>`;
    if (oc && oc.c[oc.s].lb && h.kind === 'box') {
      const lb = esc(oc.c[oc.s].lb), ox = g.x - g.nx * 26, oy = g.y - g.ny * 26;
      if (g.ny === 1) o += `<text x="${ox}" y="${oy}" font-size="10" font-weight="700" fill="#e8edf0" transform="rotate(-32 ${ox} ${oy})">${lb}</text>`;
      else if (g.ny === -1) o += `<text x="${ox}" y="${oy + 6}" font-size="10" font-weight="700" fill="#e8edf0" transform="rotate(32 ${ox} ${oy})">${lb}</text>`;
      else o += `<text x="${ox}" y="${g.nx === 1 ? oy + 24 : oy - 14}" text-anchor="${g.nx === 1 ? 'end' : 'start'}" font-size="10" font-weight="700" fill="#e8edf0">${lb}</text>`;
    }
  });
  // žile kablova
  let ends = '';
  for (const c of S.C) {
    const ha = H(c.a.h), hb = H(c.b.h); if (!ha || !hb) continue;
    for (const side of ['a', 'b']) {
      const h = side === 'a' ? ha : hb, g = glands(h)[c[side].g]; if (!g) continue;
      c.cores.forEach((k, i) => {
        const pts = KR.get(c.id + ':' + i + ':' + side); if (!pts) return; const e = pts[pts.length - 1];
        const hot = hlCore(c, k), dim = hot === false;
        if (hot) o += `<path d="${rpath(pts, 7)}" stroke="#7cff01" stroke-width="9" fill="none" opacity=".35" class="nohit" stroke-linejoin="round"/>`;
        o += coreSvg(k.c, rpath(pts, 7), 3.2, `class="nohit"${dim ? ' opacity=".16"' : ''}`);
        const att = !!k[side].t, nm = S.names !== false && (k.nm ? { nm: k.nm, g: (coreName(k) || {}).g || '?' } : coreName(k));
        if (nm) { const pp = pts.length > 2 ? pts[pts.length - 2] : e, dx = Math.sign(pp.x - e.x), dy = Math.sign(pp.y - e.y), dd = att ? 14 : 16; ends += chip(e.x + dx * dd, e.y + dy * dd, nm, dim ? .2 : 1); }
        ends += `<g data-k="end" data-c="${c.id}" data-i="${i}" data-s="${side}"><circle cx="${e.x}" cy="${e.y}" r="13" fill="transparent"/>` +
          (att ? `<circle cx="${e.x}" cy="${e.y}" r="3.6" fill="url(#cu)" stroke="#000" stroke-width=".8"/>` : `<circle cx="${e.x}" cy="${e.y}" r="5" fill="url(#cu)" stroke="${COL[k.c][0] === '#1b1b1b' ? '#666' : COL[k.c][0]}" stroke-width="2"/>`) + `</g>`;
      });
    }
  }
  o += wagoS;
  // kratke žile (mostovi)
  for (const j of S.J) {
    const a = T.get(j.a), b = T.get(j.b); if (!a || !b) continue;
    const A = { x: a.x + a.dx * 16, y: a.y + a.dy * 16 }, B = { x: b.x + b.dx * 16, y: b.y + b.dy * 16 };
    let pts;
    if (a.dy && b.dy) { const my = a.dy > 0 && b.dy > 0 ? Math.max(A.y, B.y) : a.dy < 0 && b.dy < 0 ? Math.min(A.y, B.y) : (A.y + B.y) / 2; pts = [a, { x: a.x, y: my }, { x: b.x, y: my }, b]; }
    else if (a.dx && b.dx) { const mx = a.dx > 0 && b.dx > 0 ? Math.max(A.x, B.x) : a.dx < 0 && b.dx < 0 ? Math.min(A.x, B.x) : (A.x + B.x) / 2; pts = [a, { x: mx, y: a.y }, { x: mx, y: b.y }, b]; }
    else pts = a.dy ? [a, A, { x: A.x, y: B.y }, B, b] : [a, A, { x: B.x, y: A.y }, B, b];
    const d = rpath(pts, 7), hot = TRACE ? TRACE.has(j.a) || TRACE.has(j.b) : null;
    o += `<g data-k="jumper" data-j="${j.id}"${hot === false ? ' opacity=".16"' : ''}><path d="${d}" stroke="${sel('j', j.id) || hot ? '#7cff01' : 'transparent'}" stroke-width="12" fill="none" opacity=".4"/>${coreSvg(j.col, d, 3.2)}</g>`;
  }
  if (G && G.k === 'jw') { const a = T.get(G.from); if (a) o += coreSvg(MODE.col, `M${a.x} ${a.y}L${G.p.x} ${G.p.y}`, 3.2, 'class="nohit" opacity=".8"'); }
  // stezaljke
  const hl = G && (G.k === 'end' || G.k === 'jw') ? G.snap : MODE.k === 'wire' ? MODE.from : null;
  for (const [id, t] of T) {
    if (t.k === 'w') { o += `<g data-k="term" data-t="${id}"><circle cx="${t.x}" cy="${t.y}" r="9" fill="transparent"/>${hl === id || (TRACE && TRACE.has(id)) ? `<circle cx="${t.x}" cy="${t.y}" r="8" fill="none" stroke="#7cff01" stroke-width="2"/>` : ''}</g>`; continue; }
    const lc = t.k === 'L' ? '#c98a4b' : t.k === 'N' ? '#5c9bff' : t.k === 'PE' ? '#4cd964' : /D/.test(t.k) && t.cid ? '#b994ff' : /F/.test(t.k) ? '#ff6b61' : '#9aa6ae';
    const tr = TRACE && TRACE.has(id);
    o += `<g data-k="term" data-t="${id}"><circle cx="${t.x}" cy="${t.y}" r="12" fill="transparent"/>${tr ? `<circle cx="${t.x}" cy="${t.y}" r="10" fill="rgba(124,255,1,.25)"/>` : ''}<circle cx="${t.x}" cy="${t.y}" r="6" fill="#1a2026" stroke="${hl === id || tr ? '#7cff01' : '#5d6a73'}" stroke-width="${hl === id || tr ? 2.5 : 1.2}"/><path d="M${t.x - 3.5} ${t.y + 3.5}L${t.x + 3.5} ${t.y - 3.5}" stroke="#7b8790" stroke-width="1.2"/></g>` +
      `<text x="${t.x}" y="${t.y + (t.dy < 0 ? 18 : -10)}" text-anchor="middle" font-size="9" font-weight="800" fill="${lc}">${esc(t.lb)}</text>`;
  }
  o += ends;
  world.innerHTML = o;
  $('#hint').style.opacity = S.H.length ? 0 : 1;
}

function refresh() { sim(); render(); updFlt(); if (SEL) renderInsp(true); }

/* ───────── kreiranje ───────── */
function nextName(base, kind) {
  let i = 1; const names = new Set(S.H.map(h => h.name));
  while (names.has(base + (kind ? '' : ' ') + i)) i++;
  return base + (kind ? '' : ' ') + i;
}
function addHolder(kind, type, p) {
  const h = { id: uid('h'), kind, type, x: 0, y: 0, name: '', st: {} };
  if (kind === 'box') h.name = nextName('K', true);
  else if (kind === 'panel') { const t = PANEL[type]; h.name = S.H.some(x => x.name === t.name) ? nextName(t.name, true) : t.name; h.rows = t.rows.map(r => ({ ...r, id: uid('r'), on: is230(r) || r.t === 'sibe' })); }
  else { h.name = nextName(DEV[type].n); if (type === 'pm' || type === 'pms' || type === 'dpm') h.st.nach = 8; if (type === 'rel') h.st.mode = 'k'; if (type === 'sibe' || type === 'sibeE') h.st.mode = 'bs'; }
  const s = size(h); h.x = Math.round((p.x - s.w / 2) / 10) * 10; h.y = Math.round((p.y - s.h / 2) / 10) * 10;
  S.H.push(h); return h;
}
function rightSpot(w = 340) {
  // "sve ide desno": iza najdesnijeg elementa u vidljivoj visini
  const v = view(); let mx = -Infinity;
  for (const h of S.H) mx = Math.max(mx, h.x + size(h).w);
  const y = (-v.y + (app.clientHeight - TB) * .45) / v.k;
  return { x: (mx === -Infinity ? (-v.x + 80) / v.k : mx + 90) + w / 2, y };
}
function addWago(type, box, p) {
  const n = WAGO[type], wd = n * 16 + 14, s = size(box);
  const w = { id: uid('w'), h: box.id, type, x: Math.round(Math.max(14, Math.min(s.w - wd - 14, p.x - box.x - wd / 2))), y: Math.round(Math.max(30, Math.min(s.h - 66, p.y - box.y - 25))) };
  S.W.push(w); return w;
}
function freeGland(h, toward, used) {
  const gl = glands(h), occ = new Set(S.C.flatMap(c => [c.a.h + '#' + c.a.g, c.b.h + '#' + c.b.g]).concat(used || []));
  const s = size(toward), cx = toward.x + s.w / 2, cy = toward.y + s.h / 2;
  let best = -1, bd = Infinity;
  gl.forEach((g, i) => { if (occ.has(h.id + '#' + i)) return; const d = Math.hypot(g.x - cx, g.y - cy); if (d < bd) { bd = d; best = i; } });
  return best;
}
function defLabel(other, opt, self) {
  if (other.kind === 'panel') {
    const parts = []; if (opt.circ) parts.push(rowById(other, opt.circ)?.n); if (opt.dali) parts.push(rowById(other, opt.dali)?.n); if (opt.bmz) parts.push(rowById(other, opt.bmz)?.n);
    const ct = CAB[opt.type];
    if (opt.nw && !opt.circ) return 'NW petlja ' + other.name;
    return (ct.k === 'dali' || (!opt.circ && opt.dali) ? 'DALI ' : ct.k === 'fire' ? 'BMA ' : opt.circ && rowById(other, opt.circ)?.t === 'sibe' ? 'SiBe ' : 'Zul ') + other.name + (parts.length ? ' ' + parts.filter(Boolean).join('+') : '');
  }
  if (other.kind === 'box') return (self && self.kind === 'box' ? 'Most → ' : '→ ') + other.name;
  return other.name;
}
const rowById = (h, id) => h.rows && h.rows.find(r => r.id === id);
function addCable(type, ha, hb, len, opt = {}) {
  const ga = freeGland(ha, hb), gb = freeGland(hb, ha, ha === hb ? [ha.id + '#' + ga] : []);
  if (ga < 0 || gb < 0) { toast('Nema slobodne uvodnice na ' + (ga < 0 ? ha.name : hb.name), true); return null; }
  const c = { id: uid('c'), type, len: len || 1, a: { h: ha.id, g: ga, lb: opt.lbA ?? defLabel(hb, { ...opt.b, type }, ha) }, b: { h: hb.id, g: gb, lb: opt.lbB ?? defLabel(ha, { ...opt.a, type }, hb) },
    cores: CAB[type].c.map(col => ({ c: col, a: { t: null }, b: { t: null } })) };
  S.C.push(c); layout();
  autoWire(c, 'a', opt.a || {}); autoWire(c, 'b', opt.b || {});
  return c;
}
function occ(id, skip) {
  let n = 0;
  for (const c of S.C) for (const k of c.cores) for (const s of ['a', 'b']) if (k[s].t === id && k[s] !== skip) n++;
  for (const j of S.J) { if (j.a === id) n++; if (j.b === id) n++; }
  return n;
}
function attach(c, side, col, tid) {
  const k = c.cores.find(k => k.c === col && !k[side].t); if (!k || !T.has(tid)) return false;
  if (occ(tid) >= T.get(tid).cap) return false;
  k[side].t = tid; k[side].x = k[side].y = null; return true;
}
function autoWire(c, side, opt) {
  const h = H(c[side].h), ct = CAB[c.type];
  if (h.kind === 'panel') {
    const P = id => h.id + ':' + id;
    if (opt.circ && rowById(h, opt.circ)?.t === '400') { const r = P(opt.circ); attach(c, side, 'br', r + ':L1'); attach(c, side, 'bk', r + ':L2'); attach(c, side, 'gr', r + ':L3'); attach(c, side, 'bl', r + ':N'); attach(c, side, 'ge', r + ':PE'); }
    else if (opt.circ) { const r = P(opt.circ); attach(c, side, c.cores.some(k => k.c === 'br') ? 'br' : 'bk', r + ':L'); if (ct.c.includes('bl')) attach(c, side, 'bl', r + ':N'); attach(c, side, 'ge', r + ':PE'); }
    if (opt.dali) { const r = P(opt.dali); if (ct.k === 'dali') { attach(c, side, 'vi', r + ':D+'); attach(c, side, 'gr', r + ':D-'); } else if (ct.c.length === 3 && !opt.circ) { attach(c, side, 'br', r + ':D+'); attach(c, side, 'bl', r + ':D-'); } else if (ct.c.length === 5) { attach(c, side, 'gr', r + ':D+'); attach(c, side, 'bk', r + ':D-'); } }
    if (opt.nw) { const r = P(opt.nw), cs = ct.c.filter(x => x !== 'ge'); const used = new Set(c.cores.filter(k => k[side].t).map(k => k.c)); const fr = cs.filter(x => !used.has(x)); if (fr[0]) attach(c, side, fr[0], r + ':S+'); if (fr[1]) attach(c, side, fr[1], r + ':S-'); }
    if (opt.bmz) { const r = P(opt.bmz); attach(c, side, 'rd', r + ':F+'); attach(c, side, 'bk', r + ':F-'); }
    return;
  }
  if (h.kind !== 'dev' || !S.auto) return;
  const t = k => h.id + ':' + k, dk = ct.k === 'dali' ? { vi: 'D1', gr: 'D2' } : ct.c.length === 3 ? { br: 'D1', bl: 'D2' } : { gr: 'D1', bk: 'D2' };
  let map = {};
  if (h.type === 'lamp' || h.type === 'socket') map = { br: 'L', bl: 'N', ge: 'PE' };
  else if (h.type === 'dlamp') map = ct.k === 'dali' ? dk : ct.c.length === 3 ? { br: 'L', bl: 'N', ge: 'PE' } : { br: 'L', bl: 'N', ge: 'PE', ...dk };
  else if (h.type === 'dtast' || h.type === 'dpm') map = dk;
  else if (h.type === 'herd') map = { br: 'L1', bk: 'L2', gr: 'L3', bl: 'N', ge: 'PE' };
  else if (h.type === 'sibe' || h.type === 'sibeE') map = { br: 'L', bl: 'N', ge: 'PE' };
  else if (h.type === 'nw') { const o = H(c[side === 'a' ? 'b' : 'a'].h); map = o.kind === 'panel' && o.rows.some(r => r.t === 'nw') && !o.rows.some(r => r.t === '230') ? { br: 'a', bl: 'b' } : { br: 'L', bl: 'N' }; }
  else if (h.type === 'smoke') map = occ(t('a')) ? { rd: 'c', bk: 'd' } : { rd: 'a', bk: 'b' };
  for (const col in map) attach(c, side, col, t(map[col]));
}
function prune() {
  layout();
  const ids = new Set(S.H.map(h => h.id));
  S.W = S.W.filter(w => ids.has(w.h));
  S.C = S.C.filter(c => ids.has(c.a.h) && ids.has(c.b.h));
  layout();
  for (const c of S.C) for (const k of c.cores) for (const s of ['a', 'b']) if (k[s].t && !T.has(k[s].t)) { k[s].t = null; }
  S.J = S.J.filter(j => T.has(j.a) && T.has(j.b));
  if (SEL && !findSel()) SEL = null;
}
function findSel() {
  if (!SEL) return null;
  return SEL.t === 'h' ? H(SEL.id) : SEL.t === 'c' ? S.C.find(c => c.id === SEL.id) : SEL.t === 'w' ? S.W.find(w => w.id === SEL.id) : S.J.find(j => j.id === SEL.id);
}

/* ───────── traka s alatima ───────── */
const ic = {
  box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="8" cy="5" r="1.6"/><circle cx="16" cy="5" r="1.6"/><circle cx="3" cy="12" r="1.6"/></svg>',
  dozna: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="4" r="1.6"/><circle cx="4" cy="12" r="1.6"/></svg>',
  big: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="M6 4v-1M10 4v-1M14 4v-1M18 4v-1"/></svg>',
  panel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7v4M12 7v4M16 7v4M7 15h10"/></svg>',
  lamp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="7"/><path d="M7 7l10 10M17 7L7 17"/></svg>',
  socket: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="8"/><circle cx="9" cy="12" r="1.2" fill="currentColor"/><circle cx="15" cy="12" r="1.2" fill="currentColor"/></svg>',
  sw: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="6" cy="16" r="2"/><path d="M7.5 15L18 8"/><path d="M16 5l4 4"/></svg>',
  sw2: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="6" cy="14" r="2"/><path d="M7.5 13L18 7M18 7l2 2M15 18l3 2"/></svg>',
  swx: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M5 6l14 12M19 6L5 18"/><circle cx="12" cy="12" r="9"/></svg>',
  tast: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="5" y="5" width="14" height="14" rx="7"/><circle cx="12" cy="12" r="3"/></svg>',
  rel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="4" y="6" width="16" height="12" rx="2"/><path d="M8 10h8M8 14h5"/></svg>',
  pm: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 15a8 8 0 0 1 16 0z"/><path d="M8 19c1 1 7 1 8 0"/></svg>',
  dali: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="7" width="18" height="10" rx="3"/><path d="M7 10v4h1.5a2 2 0 0 0 0-4z"/></svg>',
  smoke: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/><path d="M8 8a6 6 0 0 1 8 0"/></svg>',
  hand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11V4.5a1.5 1.5 0 0 1 3 0V12M14 11V6.5a1.5 1.5 0 0 1 3 0V14c0 4-2.5 7-6 7-3 0-4.5-2-6-5l-1.5-3a1.5 1.5 0 0 1 2.6-1.4L8 13"/></svg>',
  sibe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 12h7m-3-3l3 3-3 3M15 9h3v6h-3"/></svg>',
  nw: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 12h2l1.5-3 2 6 1.5-3h1"/></svg>',
  netz: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/><path d="M3 3l18 18"/></svg>',
  undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
};
const cabIc = t => `<svg viewBox="0 0 24 24"><path d="M2 14C8 14 9 8 15 8h7" stroke="#000" stroke-width="7" fill="none"/><path d="M2 14C8 14 9 8 15 8h7" stroke="${CAB[t].sh}" stroke-width="5" fill="none"/>${CAB[t].c.map((c, i) => `<circle cx="${4 + i * 4}" cy="20" r="1.8" fill="${c === 'ge' ? '#2fbf4a' : COL[c][0]}" stroke="#555" stroke-width=".4"/>`).join('')}</svg>`;
const wagoIc = n => `<svg viewBox="0 0 24 24"><rect x="${12 - n * 1.6 - 1}" y="5" width="${n * 3.2 + 2}" height="14" rx="1.5" fill="rgba(190,205,215,.25)" stroke="#8a98a3" stroke-width=".8"/>${Array.from({ length: n }, (_, i) => `<rect x="${12 - n * 1.6 + i * 3.2 + .3}" y="6" width="2.6" height="7" rx=".6" fill="#ff8a00"/>`).join('')}</svg>`;
const TOOLS = [
  ['g', 'Alat'], ['hand', ic.hand, 'Ruka'], ['undo', ic.undo, 'Nazad'],
  ['g', 'Kutije'], ['box:dozna', ic.box, 'Mala'], ['box:box', ic.box, 'Razvodna'], ['box:big', ic.big, 'Velika'],
  ['g', 'Izvori'], ['panel:av', ic.panel, 'AV 230V'], ['panel:asp', ic.panel, 'ASP DALI'], ['panel:bmz', ic.panel, 'BMZ'], ['panel:zb', ic.panel, 'ZB SiBe'], ['netz', ic.netz, 'Nestanak'],
  ['g', 'Kablovi'], ...Object.keys(CAB).map(k => ['cable:' + k, cabIc(k), CAB[k].n.replace('NYM-', '').replace('J-Y(St)Y ', '').replace(' BMA', ' BMA')]),
  ['g', 'Wago'], ...Object.keys(WAGO).map(k => ['wago:' + k, wagoIc(WAGO[k]), k]),
  ['g', 'Žile'], ...['br', 'bl', 'ge', 'bk', 'gr'].map(c => ['wire:' + c, `<span class="sw" style="background:${c === 'ge' ? 'repeating-linear-gradient(90deg,#2fbf4a 0 6px,#ffd60a 6px 12px)' : COL[c][0]};${c === 'bk' ? 'box-shadow:0 0 0 1px #555' : ''}"></span>`, COL[c][1]]),
  ['g', 'Uređaji'], ['dev:lamp', ic.lamp, 'Lampa'], ['dev:socket', ic.socket, 'Šuko'], ['dev:sw1', ic.sw, 'Prekidač'], ['dev:sw2', ic.sw2, 'Naizmj.'], ['dev:swx', ic.swx, 'Križni'],
  ['dev:tast', ic.tast, 'Taster'], ['dev:rel', ic.rel, 'Relej'], ['dev:pm', ic.pm, 'PM master'], ['dev:pms', ic.pm, 'PM slave'],
  ['g', 'SiBe'], ['dev:sibe', ic.sibe, 'SiBe lampa'], ['dev:sibeE', ic.sibe, 'SiBe akku'], ['dev:nw', ic.nw, 'Netzwächter'],
  ['g', 'DALI · BMA'], ['dev:dlamp', ic.dali, 'DALI lampa'], ['dev:dtast', ic.dali, 'DALI taster'], ['dev:dpm', ic.pm, 'DALI PM'], ['dev:smoke', ic.smoke, 'Javljač'], ['dev:herd', ic.big, 'Štednjak 3~'],
];
function buildTb() {
  $('#tbs').innerHTML = TOOLS.map(t => t[0] === 'g' ? `<span class="tg">${t[1]}</span>` : `<button class="tl" type="button" data-tool="${t[0]}">${t[1]}<span>${esc(t[2])}</span></button>`).join('');
}
function markTb() {
  const cur = MODE.k === 'hand' ? 'hand' : MODE.tool;
  document.querySelectorAll('#tbs .tl').forEach(b => b.classList.toggle('on', b.dataset.tool === cur || (b.dataset.tool === 'netz' && !!S.blackout)));
  const m = $('#mode'), t = $('#modeT');
  let txt = '';
  if (MODE.k === 'place') txt = MODE.tool.startsWith('wago') ? `WAGO ${MODE.type}: dodirni unutar kutije` : `Dodirni papir gdje ide (ponovo dodirni alat = postavi desno)`;
  else if (MODE.k === 'cable') txt = MODE.a ? `${CAB[MODE.type].n}: sad dodirni drugi element` : `${CAB[MODE.type].n}: dodirni prvi element (kutija, razdjelnik, uređaj)`;
  else if (MODE.k === 'wire') txt = `Žila ${COL[MODE.col][1]}: povuci od stezaljke do stezaljke`;
  t.textContent = txt; m.classList.toggle('on', !!txt);
}
function setMode(m) { MODE = m; markTb(); render(); }
$('#tbs').addEventListener('click', e => {
  const b = e.target.closest('[data-tool]'); if (!b) return;
  const tool = b.dataset.tool, [k, type] = tool.split(':');
  if (tool === 'hand') return setMode({ k: 'hand' });
  if (tool === 'undo') return undo();
  if (tool === 'netz') { S.blackout = !S.blackout; save(); refresh(); markTb(); return toast(S.blackout ? '⚡ Nestanak mreže — opća rasvjeta bez napona, ZB na akku' : 'Mreža vraćena', S.blackout); }
  if (k === 'cable') return setMode({ k: 'cable', tool, type });
  if (k === 'wire') return setMode({ k: 'wire', tool, col: type });
  if (MODE.k === 'place' && MODE.tool === tool && k !== 'wago') { // drugi dodir: postavi desno
    mut(() => { const h = addHolder(k, type, rightSpot()); SEL = { t: 'h', id: h.id }; focusOn(h); });
    return setMode({ k: 'hand' });
  }
  setMode({ k: 'place', tool, kind: k, type });
});
$('#modeX').onclick = () => setMode({ k: 'hand' });

/* ───────── pogled / koordinate ───────── */
let ROT = false;
function fitApp() {
  const ae = document.activeElement; if (ae && /INPUT|SELECT|TEXTAREA/.test(ae.tagName) && fitApp.done) return;
  const w = innerWidth, h = innerHeight; ROT = h > w; fitApp.done = 1;
  app.classList.toggle('rot', ROT);
  app.style.width = (ROT ? h : w) + 'px'; app.style.height = (ROT ? w : h) + 'px';
  render();
}
const toApp = e => ROT ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY };
const toW = p => { const v = view(); return { x: (p.x - v.x) / v.k, y: (p.y - TB - v.y) / v.k }; };
function focusOn(h) {
  const v = view(), s = h.kind ? size(h) : { w: 0, h: 0 }, W = app.clientWidth, Hh = app.clientHeight - TB;
  const sx = h.x * v.k + v.x, sy = h.y * v.k + v.y;
  if (sx < 20 || sy < 10 || sx + s.w * v.k > W - 20 || sy + s.h * v.k > Hh - 10) { v.x = W / 2 - (h.x + s.w / 2) * v.k; v.y = Hh / 2 - (h.y + s.h / 2) * v.k; }
}
function fitAll() {
  if (!S.H.length) { S.view = { x: 30, y: 40, k: 1 }; return render(); }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const h of S.H) { const s = size(h); x0 = Math.min(x0, h.x - 60); y0 = Math.min(y0, h.y - 70); x1 = Math.max(x1, h.x + s.w + 60); y1 = Math.max(y1, h.y + s.h + 70); }
  const W = app.clientWidth, Hh = app.clientHeight - TB, k = Math.max(.2, Math.min(1.6, W / (x1 - x0), Hh / (y1 - y0)));
  S.view = { k, x: (W - (x1 - x0) * k) / 2 - x0 * k, y: (Hh - (y1 - y0) * k) / 2 - y0 * k }; save(); render();
}

/* ───────── pokazivač ───────── */
const ptrs = new Map();
function nearTerm(p, hid, skip, any) {
  let best = null, bd = 24 / Math.min(1, view().k) * .9;
  for (const [id, t] of T) {
    if (!any && t.h !== hid) continue;
    const d = Math.hypot(t.x - p.x, t.y - p.y);
    if (d < bd && occ(id, skip) < t.cap) { bd = d; best = id; }
  }
  return best;
}
sv.addEventListener('pointerdown', e => {
  closeMenu();
  try { sv.setPointerCapture(e.pointerId); } catch (_) {}
  const p = toApp(e); ptrs.set(e.pointerId, p);
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()], v = view(); G = { k: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y), k0: v.k, c0: toW({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }) }; return; }
  if (ptrs.size > 2) return;
  const el = e.target.closest('[data-k]'), kind = el ? el.dataset.k : null, w = toW(p);
  G = { k: 'tap', el, kind, ds: el ? { ...el.dataset } : {}, s: p, w0: w, p: w, moved: false };
  if (MODE.k === 'wire' && (kind === 'term' || kind === 'end')) {
    const tid = kind === 'term' ? el.dataset.t : (() => { const c = S.C.find(c => c.id === el.dataset.c); return c.cores[+el.dataset.i][el.dataset.s].t; })();
    if (tid) G = { k: 'jw', from: tid, p: w, s: p, moved: false };
  }
});
sv.addEventListener('pointermove', e => {
  if (!ptrs.has(e.pointerId)) return;
  const p = toApp(e); ptrs.set(e.pointerId, p);
  if (!G) return;
  if (G.k === 'pinch' && ptrs.size === 2) {
    const [a, b] = [...ptrs.values()], v = view(), k = Math.max(.2, Math.min(3, G.k0 * Math.hypot(a.x - b.x, a.y - b.y) / G.d0)), c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - TB };
    v.k = k; v.x = c.x - G.c0.x * k; v.y = c.y - G.c0.y * k; return schedule();
  }
  const w = toW(p);
  if (G.k === 'tap') {
    if (Math.hypot(p.x - G.s.x, p.y - G.s.y) < 7) return;
    G.moved = true;
    const kd = G.kind, ds = G.ds;
    if (kd === 'end' && MODE.k !== 'cable') { snap(); Object.assign(G, { k: 'end', c: ds.c, i: +ds.i, s: ds.s }); }
    else if (kd === 'wago' || (kd === 'term' && T.get(ds.t) && T.get(ds.t).w)) { if (kd === 'term') ds.w = T.get(ds.t).w; snap(); const wg = S.W.find(x => x.id === ds.w); Object.assign(G, { k: 'wago', w: wg, ox: wg.x, oy: wg.y }); }
    else if (['body', 'act', 'brk', 'gland', 'term'].includes(kd) && ds.h || (kd === 'term' && T.get(ds.t))) {
      const hid = ds.h || T.get(ds.t).h, h = H(hid); snap(); Object.assign(G, { k: 'move', h, ox: h.x, oy: h.y });
    } else { const v = view(); Object.assign(G, { k: 'pan', vx: v.x, vy: v.y }); }
  }
  if (G.k === 'pan') { const v = view(); v.x = G.vx + p.x - G.s.x; v.y = G.vy + p.y - G.s.y; return schedule(); }
  if (G.k === 'move') { G.h.x = Math.round((G.ox + w.x - G.w0.x) / 5) * 5; G.h.y = Math.round((G.oy + w.y - G.w0.y) / 5) * 5; layout(); return schedule(); }
  if (G.k === 'wago') { const h = H(G.w.h), s = size(h), wd = WAGO[G.w.type] * 16 + 14; G.w.x = Math.max(6, Math.min(s.w - wd - 6, G.ox + w.x - G.w0.x)); G.w.y = Math.max(6, Math.min(s.h - 56, G.oy + w.y - G.w0.y)); layout(); return schedule(); }
  if (G.k === 'end') { const c = S.C.find(c => c.id === G.c), core = c.cores[G.i]; G.p = w; G.snap = nearTerm(w, c[G.s].h, core[G.s]); return schedule(); }
  if (G.k === 'jw') { G.moved = G.moved || Math.hypot(p.x - G.s.x, p.y - G.s.y) > 7; G.p = w; G.snap = nearTerm(w, null, null, true); if (G.snap === G.from) G.snap = null; return schedule(); }
});
let raf = 0; const schedule = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(); }); };
function endPtr(e) {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.delete(e.pointerId);
  if (!G) return;
  if (G.k === 'pinch') { if (ptrs.size === 0) { G = null; save(); } else G = null; return; }
  const g = G; G = null;
  if (g.k === 'tap' && !g.moved) return tap(g);
  if (g.k === 'pan') { save(); return; }
  if (g.k === 'move' || g.k === 'wago') { save(); refresh(); return; }
  if (g.k === 'end') {
    const c = S.C.find(c => c.id === g.c), e2 = c.cores[g.i][g.s], h = H(c[g.s].h);
    if (g.snap) { e2.t = g.snap; e2.x = e2.y = null; }
    else { e2.t = null; const s = size(h), pad = 40; e2.x = Math.max(-pad, Math.min(s.w + pad, g.p.x - h.x)); e2.y = Math.max(-pad, Math.min(s.h + pad, g.p.y - h.y)); }
    save(); refresh(); return;
  }
  if (g.k === 'jw') {
    if (g.moved && g.snap) { MODE.from = null; mut(() => S.J.push({ id: uid('j'), col: MODE.col, a: g.from, b: g.snap })); }
    else if (!g.moved && MODE.from && MODE.from !== g.from) { const a = MODE.from; MODE.from = null; if (occ(g.from) >= T.get(g.from).cap) { toast('Stezaljka je puna', true); return render(); } mut(() => S.J.push({ id: uid('j'), col: MODE.col, a, b: g.from })); }
    else if (!g.moved) { MODE.from = g.from; toast('Sad dodirni drugu stezaljku'); render(); }
    else render();
  }
}
sv.addEventListener('pointerup', endPtr);
sv.addEventListener('pointercancel', endPtr);
sv.addEventListener('wheel', e => {
  e.preventDefault(); const v = view(), p = toApp(e), w = toW(p);
  const k = Math.max(.2, Math.min(3, v.k * Math.exp(-e.deltaY * .0015)));
  v.k = k; v.x = p.x - w.x * k; v.y = p.y - TB - w.y * k; schedule(); save();
}, { passive: false });

function tap(g) {
  const { kind, ds, w0 } = g;
  if (MODE.k === 'place') {
    if (MODE.kind === 'wago') {
      const box = [...S.H].reverse().find(h => h.kind === 'box' && inside(h, w0));
      if (!box) return toast('Wago kleme se postavljaju unutar kutije', true);
      mut(() => { const w = addWago(MODE.type, box, w0); SEL = { t: 'w', id: w.id }; });
      return; // ostaje u načinu postavljanja za više kleme
    }
    mut(() => { const h = addHolder(MODE.kind, MODE.type, w0); SEL = { t: 'h', id: h.id }; });
    setMode({ k: 'hand' }); renderInsp(); return;
  }
  if (MODE.k === 'cable') {
    const hid = ds.h || (kind === 'term' && T.get(ds.t)?.h) || (kind === 'wago' && S.W.find(x => x.id === ds.w)?.h) || (kind === 'end' && null);
    const h = hid && H(hid);
    if (!h) { if (MODE.a) { MODE.a = null; markTb(); render(); } return; }
    if (!MODE.a) { MODE.a = h.id; markTb(); render(); return; }
    if (MODE.a === h.id) { MODE.a = null; markTb(); render(); return; }
    return cableDlg(MODE.type, H(MODE.a), h);
  }
  if (MODE.k === 'wire') {
    const tid = kind === 'term' ? ds.t : null;
    if (MODE.from && tid && tid !== MODE.from) { if (occ(tid) >= T.get(tid).cap) return toast('Stezaljka je puna', true); const a = MODE.from; MODE.from = null; mut(() => S.J.push({ id: uid('j'), col: MODE.col, a, b: tid })); return; }
    if (kind === 'jumper') { SEL = { t: 'j', id: ds.j }; renderInsp(); render(); return; }
    MODE.from = null; return;
  }
  // ruka
  TRACE_T = null;
  if (kind === 'act') return devAct(H(ds.h));
  if (kind === 'brk') return rowAct(H(ds.h), ds.r);
  if (kind === 'body') SEL = { t: 'h', id: ds.h };
  else if (kind === 'gland') { const c = S.C.find(c => (c.a.h === ds.h && c.a.g === +ds.g) || (c.b.h === ds.h && c.b.g === +ds.g)); SEL = c ? { t: 'c', id: c.id, side: c.a.h === ds.h && c.a.g === +ds.g ? 'a' : 'b' } : { t: 'h', id: ds.h }; }
  else if (kind === 'cable') SEL = { t: 'c', id: ds.c };
  else if (kind === 'end') { SEL = { t: 'c', id: ds.c, side: ds.s }; const c = S.C.find(c => c.id === ds.c), tid = c.cores[+ds.i][ds.s].t; if (tid) { startTrace(tid); render(); renderInsp(); return; } }
  else if (kind === 'wago') SEL = { t: 'w', id: ds.w };
  else if (kind === 'jumper') SEL = { t: 'j', id: ds.j };
  else if (kind === 'term') { startTrace(ds.t); render(); closeInsp(); SEL = null; return; }
  else SEL = null;
  render(); SEL ? renderInsp() : closeInsp();
}

function startTrace(tid) {
  if (TRACE_T === tid) { TRACE_T = null; return; }
  TRACE_T = tid; if (!NET || !NET.net) return;
  const n = NET.net.node(tid), parts = [];
  n.Lt.forEach(c => parts.push('L ' + cname(c) + (n.L.has(c) ? '' : ' (isklj.)')));
  n.N.forEach(c => parts.push('N ' + cname(c)));
  if (n.PE) parts.push('PE');
  n.DA.forEach(x => parts.push('DA' + x.p + ' ' + cname(x.l)));
  n.F.forEach(x => parts.push('BMA' + x.p + ' ' + cname(x.l)));
  const cnt = n.terms.filter(id => !T.get(id) || T.get(id).k !== 'w' || occ(id)).length;
  toast(`Prati vod: ${parts.length ? parts.join(' · ') : 'nije spojen na izvor'} — ${cnt} tačaka`);
}

/* ───────── akcije uređaja ───────── */
function devAct(d) {
  const st = d.st || (d.st = {});
  switch (d.type) {
    case 'sw1': st.on = !st.on; break;
    case 'sw2': st.pos = st.pos ? 0 : 1; break;
    case 'swx': st.x = !st.x; break;
    case 'tast': st.press = true; refresh(); setTimeout(() => { st.press = false; refresh(); }, 450); save(); return;
    case 'pm': case 'pms': RTM[d.id] = now() + (st.nach || 8) * 1000; if (!(RT[d.id] || {}).pow) toast(`${d.name}: nema napajanja (L + N)`, true); tick(); break;
    case 'dpm': { const rt = RT[d.id] || {}; RTM[d.id] = now() + (st.nach || 8) * 1000; if (rt.dst === 'ok') RTL[rt.dl] = Math.max(RTL[rt.dl] || 0, RTM[d.id]); else toast(`${d.name}: nije spojen na DALI liniju`, true); tick(); break; }
    case 'dtast': { const rt = RT[d.id] || {}, c = rt.dst === 'ok' && CIR.get(rt.dl); if (!c) { toast(`${d.name}: nije spojen na DALI liniju`, true); break; } if (c.r.dead) { toast('DALI linija je oštećena', true); break; } const on = lineOn(rt.dl); c.r.on = !on; if (on) RTL[rt.dl] = 0; break; }
    case 'smoke': { const rt = RT[d.id] || {}; if (rt.fst === 'ok') { const c = CIR.get(rt.fl); c.r.al = d.name; logEv(`${c.h.name} ${c.r.n}: POŽAR — ${d.name}`); } else toast(rt.fst === 'rev' ? `${d.name}: obrnut polaritet — centrala ne vidi alarm` : `${d.name}: nije spojen na BMZ liniju`, true); break; }
    case 'rel': if (d.st.mode === 'i') { st.on = !st.on; } else toast('Relej se uključuje preko zavojnice A1–A2'); break;
    default: SEL = { t: 'h', id: d.id }; renderInsp(); render(); return;
  }
  save(); refresh();
}
function rowAct(h, rid) {
  const r = rowById(h, rid); if (!r) return;
  if (r.t === 'nw') return toast('Netzwächter petlja: S+ i S− idu kroz kontakte Netzwächtera (serijski)');
  if (is230(r) || r.t === 'sibe') {
    if (r.fiT) { for (const x of h.rows) if (x.fi === r.fi) x.fiT = false; toast(`${r.fi} resetovan`); }
    else if (r.tr) { r.tr = false; r.on = true; toast(`${r.n} resetovan`); }
    else r.on = r.on === false;
  } else if (r.t === 'dali') {
    const cid = h.id + ':' + r.id;
    if (r.dead) { r.dead = false; toast(`${r.n}: DALI napajanje zamijenjeno`); }
    else { const on = lineOn(cid); r.on = !on; if (on) RTL[cid] = 0; }
  } else { if (r.al) { r.al = null; toast('BMZ: alarm resetovan'); } }
  save(); refresh();
}
let tickI = 0, tickLast = false;
function tick() {
  if (tickI) return;
  tickI = setInterval(() => {
    const t = now(), act = Object.values(RTM).some(x => x > t - 400) || Object.values(RTL).some(x => x > t - 400);
    refresh();
    if (!act) { clearInterval(tickI); tickI = 0; }
  }, 400);
}

/* ───────── dijalog kabla ───────── */
function cableDlg(type, ha, hb) {
  const dist = (() => { const a = size(ha), b = size(hb); return Math.hypot(ha.x + a.w / 2 - hb.x - b.w / 2, ha.y + a.h / 2 - hb.y - b.h / 2); })();
  const len = Math.max(1, Math.round(dist / PX_M * 2) / 2);
  const rowsSel = (h, t, nm) => h.kind !== 'panel' ? '' : (() => {
    const rs = h.rows.filter(r => r.t === t || (t === '230' && (r.t === 'sibe' || r.t === '400'))); if (!rs.length) return '';
    const pre = t === '230' && CAB[type].k === '230' ? ((CAB[type].c.length === 5 && rs.find(r => r.t === '400')) || rs.find(r => r.t !== '400') || rs[0]).id : t === 'dali' && (CAB[type].k === 'dali' || !h.rows.some(r => r.t === '230' || r.t === '400' || r.t === 'sibe')) ? rs[0].id : t === 'bmz' && CAB[type].k === 'fire' ? rs[0].id : '';
    return `<label class="fl">${esc(h.name)} — ${t === '230' ? 'strujni krug' : t === 'dali' ? 'DALI linija' : t === 'nw' ? 'Netzwächter petlja' : 'BMZ linija'}</label><select class="in" data-o="${nm}">${['<option value="">— ništa —</option>'].concat(rs.map(r => `<option value="${r.id}" ${r.id === pre ? 'selected' : ''}>${esc(r.n)}${r.t === '230' ? ` (${r.ch}${r.b}, ${r.ph}, ${r.fi})` : r.t === '400' ? ` (3~ ${r.ch}${r.b}, ${r.fi})` : r.t === 'sibe' ? ` (SiBe ${r.b} A)` : ''}</option>`)).join('')}</select>`;
  })();
  const pSide = h => h.kind === 'panel' ? rowsSel(h, '230', h === ha ? 'a.circ' : 'b.circ') + rowsSel(h, 'dali', h === ha ? 'a.dali' : 'b.dali') + rowsSel(h, 'bmz', h === ha ? 'a.bmz' : 'b.bmz') + rowsSel(h, 'nw', h === ha ? 'a.nw' : 'b.nw') : '';
  const chips = n => `<div class="chips">${LABELS.map(l => `<span class="chip" data-l="${n}">${l}</span>`).join('')}</div>`;
  dlg(`<h2>${esc(CAB[type].n)}: ${esc(ha.name)} → ${esc(hb.name)}</h2>
    <div class="r2"><div><label class="fl">Tip kabla</label><select class="in" id="cT">${Object.keys(CAB).map(k => `<option value="${k}" ${k === type ? 'selected' : ''}>${CAB[k].n}</option>`).join('')}</select></div>
    <div><label class="fl">Dužina (m)</label><input class="in" id="cL" type="number" min="0.5" step="0.5" value="${len}" inputmode="decimal"></div></div>
    ${pSide(ha)}${pSide(hb)}
    <div class="grid2"><div><label class="fl">Oznaka na ${esc(ha.name)}</label><input class="in" id="cA" value="">${ha.kind === 'box' ? chips('cA') : ''}</div>
    <div><label class="fl">Oznaka na ${esc(hb.name)}</label><input class="in" id="cB" value="">${hb.kind === 'box' ? chips('cB') : ''}</div></div>
    <p>Prazna oznaka = automatski (npr. „Zul AV F1.1”, „Most → K1”, „Lampa”).</p>
    <div class="bts"><button class="btn p" id="cOk" type="button">Uvuci kabal</button><button class="btn" data-close type="button">Odustani</button></div>`);
  const B = $('#dlgB');
  B.onclick = e => { const c = e.target.closest('.chip'); if (c) { $('#' + c.dataset.l).value = c.textContent; } if (e.target.closest('[data-close]')) closeDlg(); };
  $('#cOk').onclick = () => {
    const opt = { a: {}, b: {} };
    B.querySelectorAll('[data-o]').forEach(s => { const [side, k] = s.dataset.o.split('.'); if (s.value) opt[side][k] = s.value; });
    const t = $('#cT').value, l = Math.max(.1, parseFloat(String($('#cL').value).replace(',', '.')) || len);
    if ($('#cA').value.trim()) opt.lbA = $('#cA').value.trim();
    if ($('#cB').value.trim()) opt.lbB = $('#cB').value.trim();
    closeDlg();
    mut(() => { const c = addCable(t, ha, hb, l, opt); if (c) SEL = { t: 'c', id: c.id }; });
    MODE.a = null; markTb(); renderInsp();
  };
}

/* ───────── inspektor ───────── */
const insp = $('#insp');
function closeInsp() { insp.classList.remove('open'); }
function opts(list, cur) { return list.map(x => { const [v, l] = Array.isArray(x) ? x : [x, x]; return `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${l}</option>`; }).join(''); }
function renderInsp(soft) {
  const o = findSel(); if (!o) return closeInsp();
  if (soft && insp.contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName)) return;
  let h = '';
  const head = (t, s) => `<div class="dh"><div style="flex:1"><h3>${esc(t)}</h3><small>${esc(s)}</small></div><button class="x" data-a="close" type="button">✕</button></div>`;
  if (SEL.t === 'h') {
    const x = o;
    if (x.kind === 'box') {
      const cabs = S.C.filter(c => c.a.h === x.id || c.b.h === x.id);
      h = head(x.name, BOX[x.type].n) + `<label class="fl">Naziv</label><input class="in" data-f="name" value="${esc(x.name)}">` +
        `<label class="fl">Uvodnice (${cabs.length}/${BOX[x.type].g.length})</label>` +
        (cabs.length ? cabs.map(c => { const s = c.a.h === x.id ? 'a' : 'b'; return `<div class="prow"><div style="font:600 11px var(--mono);color:var(--t2)">${esc(CAB[c.type].n)} · ${fmt(+c.len)} m</div><input class="in" style="margin-top:4px" data-f="lb" data-c="${c.id}" data-s="${s}" value="${esc(c[s].lb)}"></div>`; }).join('') : '<div class="st">Još nema kablova. Izaberi kabal gore pa dodirni ovu kutiju i drugi element.</div>') +
        `<div class="st">Wago u kutiji: <b>${S.W.filter(w => w.h === x.id).map(w => { const n = potName(w.id + ':0', NET && NET.net, NET && NET.all); return w.type + (n ? ' (' + n.nm + ')' : ''); }).join(', ') || '—'}</b></div>` +
        (S.W.some(w => w.h === x.id) ? `<div class="bts"><button class="btn s" data-a="sortw" type="button">Složi Wago po nazivima (PE · N · L1 · L2 · L3 · ↗ · DA)</button></div>` : '');
    } else if (x.kind === 'panel') {
      h = head(x.name, 'Razdjelnik / izvor') + `<label class="fl">Naziv</label><input class="in" data-f="name" value="${esc(x.name)}"><label class="fl">Krugovi i linije</label>` +
        x.rows.map(r => `<div class="prow"><div class="r2"><input class="in" data-f="rn" data-r="${r.id}" value="${esc(r.n)}"><select class="in" data-f="rt" data-r="${r.id}">${opts([['230', '230 V'], ['400', '400 V 3~'], ['sibe', 'SiBe krug'], ['nw', 'NW petlja'], ['dali', 'DALI'], ['bmz', 'BMZ']], r.t)}</select><button class="x" data-a="rdel" data-r="${r.id}" type="button" style="flex:none">🗑</button></div>` +
          (r.t === 'sibe' ? `<div class="r2"><span style="font-size:11px;color:var(--t3)">Osigurač</span><select class="in" data-f="rb" data-r="${r.id}">${opts([2, 4, 6, 10], r.b)}</select></div>` : '') +
          (r.t === '400' ? `<div class="r2"><select class="in" data-f="rch" data-r="${r.id}">${opts(['B', 'C'], r.ch)}</select><select class="in" data-f="rb" data-r="${r.id}">${opts([10, 13, 16, 20, 25, 32], r.b)}</select><select class="in" data-f="rfi" data-r="${r.id}">${opts(['FI1', 'FI2', 'FI3', 'FI4'], r.fi)}</select></div>` : '') +
          (r.t === '230' ? `<div class="r2"><select class="in" data-f="rch" data-r="${r.id}">${opts(['B', 'C'], r.ch)}</select><select class="in" data-f="rb" data-r="${r.id}">${opts([6, 10, 13, 16, 20, 25, 32], r.b)}</select><select class="in" data-f="rph" data-r="${r.id}">${opts(['L1', 'L2', 'L3'], r.ph)}</select><select class="in" data-f="rfi" data-r="${r.id}">${opts(['FI1', 'FI2', 'FI3', 'FI4'], r.fi)}</select></div>` : '') + `</div>`).join('') +
        `<div class="bts"><button class="btn s" data-a="radd" data-t="230" type="button">+ 230 V krug</button><button class="btn s" data-a="radd" data-t="400" type="button">+ 400 V 3~</button><button class="btn s" data-a="radd" data-t="dali" type="button">+ DALI</button><button class="btn s" data-a="radd" data-t="bmz" type="button">+ BMZ</button><button class="btn s" data-a="radd" data-t="sibe" type="button">+ SiBe krug</button><button class="btn s" data-a="radd" data-t="nw" type="button">+ NW petlja</button><button class="btn s" data-a="reset" type="button">Reset svega</button></div>`;
      const cs = Object.values(STATS.circ || {}).filter(c => c.p === x.name);
      if (cs.length) h += `<div class="st">${cs.map(c => `<b>${esc(c.name)}</b>: najdalje ${fmt(c.len, 0)} m (${esc(c.dev)}), ΔU ${'<span class="' + (c.du > 3 ? 'wr' : 'ok') + '">' + fmt(c.du) + ' %</span>'}`).join('<br>')}</div>`;
    } else {
      const rt = RT[x.id] || {}, d = DEV[x.type];
      h = head(x.name, d.n) + `<label class="fl">Naziv</label><input class="in" data-f="name" value="${esc(x.name)}">`;
      if (x.type === 'pm' || x.type === 'pms' || x.type === 'dpm') h += `<label class="fl">Vrijeme gašenja (s)</label><input class="in" type="number" min="1" data-f="nach" value="${x.st.nach || 8}">`;
      if (x.type === 'sibe' || x.type === 'sibeE') h += `<label class="fl">Način rada</label><select class="in" data-f="smode">${opts(MODES, x.st.mode || 'bs')}</select>`;
      if (x.type === 'rel') h += `<label class="fl">Vrsta</label><select class="in" data-f="rmode">${opts([['k', 'Koppelrelais (drži dok ima napona)'], ['i', 'Impulsni (Eltako, taster)']], x.st.mode)}</select>`;
      const lines = [];
      if ('pow' in rt) lines.push(`Napajanje: ${rt.pow ? `<span class="ok">230 V iz ${esc(rt.lv.map(cname).join(','))}</span>` : '<span class="er">nema</span>'}`);
      if (rt.len != null) lines.push(`Kabel do razdjelnika: <b>${fmt(rt.len)} m</b>`, `ΔU pri In: <span class="${rt.du > 3 ? 'wr' : 'ok'}">${fmt(rt.du, 2)} %</span>`, `Zs ≈ <span class="${rt.zs > rt.zmax ? 'er' : 'ok'}">${fmt(rt.zs, 2)} Ω</span> (max ${fmt(rt.zmax, 2)})`);
      if (rt.dst) lines.push(`DALI: ${rt.dst === 'ok' ? `<span class="ok">${esc(cname(rt.dl))}</span>` : rt.dst === 'one' ? '<span class="wr">samo 1 žila</span>' : '<span class="wr">nije spojen</span>'}`);
      if (rt.fst) lines.push(`BMZ: ${rt.fst === 'ok' ? `<span class="ok">${esc(cname(rt.fl))}</span>` : rt.fst === 'rev' ? '<span class="wr">obrnut + / −</span>' : '<span class="wr">nije spojen</span>'}`);
      const hint = { sw1: 'Dodirni simbol za uklj./isklj.', sw2: 'P = zajednička; 1 i 2 = putne žile (Korrespondierende). Dodirni za prebacivanje.', swx: 'Križni ide između dva naizmjenična: 1-2 ulaz, 3-4 izlaz.', tast: 'Dodirni = kratki impuls (za impulsni relej).', pm: 'Dodirni = simuliraj prisutnost. S = ulaz za slave (↗S).', pms: 'Spoji ↗S na S ulaz mastera. Dodirni = prisutnost.', dpm: 'Dodirni = prisutnost na DALI liniji.', dtast: 'Dodirni = DALI linija ON/OFF.', sibe: 'Centralna baterija: L/N/PE iz SiBe kruga (ZB). DS = uvijek svijetli, BS = samo u nuždi, GS = svijetli i kad je Ls (Schaltabfrage) pod naponom opće rasvjete. Probaj „Nestanak” gore.', sibeE: 'Einzelbatterie: L = NEPREKINUTA faza opće rasvjete tog prostora. Kad nestane napona (ispadne osigurač ili „Nestanak”) ide na akku.', nw: 'Netzwächter mjeri L/N opće rasvjete. Kontakt S+–S− je zatvoren dok ima napona; više NW-a vežeš serijski u petlju do ZB. Otvorena petlja = ZB pali SiBe.', smoke: 'Dodirni = test alarma. + / − ulaz i izlaz za liniju.', rel: 'A1-A2 zavojnica 230 V; 11-14 radni kontakt (galvanski odvojen — za drugi krug).' }[x.type];
      if (lines.length) h += `<div class="st">${lines.join('<br>')}</div>`;
      if (hint) h += `<div class="st" style="color:var(--t3)">${hint}</div>`;
    }
    h += `<div class="bts"><button class="btn d" data-a="del" type="button">Obriši</button></div>`;
  } else if (SEL.t === 'c') {
    const c = o, ha = H(c.a.h), hb = H(c.b.h), ct = CAB[c.type];
    const chips = s => `<div class="chips">${LABELS.map(l => `<span class="chip" data-a="lbl" data-s="${s}">${l}</span>`).join('')}</div>`;
    h = head(ct.n, `${ha.name} ↔ ${hb.name}`) +
      `<div class="r2"><div><label class="fl">Dužina (m)</label><input class="in" type="number" min="0.1" step="0.5" data-f="len" value="${c.len}"></div><div><label class="fl">Presjek</label><div class="in" style="opacity:.7">${fmt(ct.a)} mm²</div></div></div>` +
      `<label class="fl">Oznaka na ${esc(ha.name)}</label><input class="in" data-f="lb" data-c="${c.id}" data-s="a" value="${esc(c.a.lb)}" ${SEL.side === 'a' ? 'autofocus' : ''}>${ha.kind === 'box' ? chips('a') : ''}` +
      `<label class="fl">Oznaka na ${esc(hb.name)}</label><input class="in" data-f="lb" data-c="${c.id}" data-s="b" value="${esc(c.b.lb)}">${hb.kind === 'box' ? chips('b') : ''}` +
      `<label class="fl">Žile — naziv / oznaka</label>${c.cores.map((k, i) => { const an = coreName(k); return `<div class="r2" style="margin-top:5px"><span style="flex:none;display:inline-block;width:12px;height:12px;border-radius:6px;background:${k.c === 'ge' ? 'linear-gradient(90deg,#2fbf4a 50%,#ffd60a 50%)' : COL[k.c][0]};border:1px solid #666"></span><span style="flex:1.2;font:600 11px var(--mono);color:var(--t2)">${COL[k.c][1]}</span><select class="in" style="flex:1.6;padding:4px 6px;font-size:12px" data-f="knm" data-i="${i}">${opts([['', 'auto' + (an ? ': ' + an.nm : '')], 'L1', 'L2', 'L3', 'N', 'PE', 'L↗', 'kor. 1', 'kor. 2', 'DA+', 'DA−', 'rezerva'], k.nm || '')}</select></div>`; }).join('')}` +
      `<div class="st" style="color:var(--t3)">„auto” = naziv po onome što žila stvarno nosi. Ručni naziv je kao oznaka trakom: ako se ne slaže sa stvarnim, test javlja grešku.</div>` +
      `<div class="bts"><button class="btn s" data-a="free" type="button">Odspoji sve žile</button><button class="btn d" data-a="del" type="button">Izvuci kabal</button></div>`;
  } else if (SEL.t === 'w') {
    h = head('WAGO ' + o.type, `${WAGO[o.type]} pola · u ${H(o.h)?.name || '?'}`) + `<label class="fl">Vrsta</label><select class="in" data-f="wtype">${opts(Object.keys(WAGO).filter(k => WAGO[k] >= Math.max(...[...Array(WAGO[o.type]).keys()].filter(i => occ(o.id + ':' + i) > 0).map(i => i + 1), 0)), o.type)}</select>` +
      `<div class="st">Uvuci žilu: povuci bakarni kraj žile na otvor kleme. Izvuci: povuci ga van.</div><div class="bts"><button class="btn d" data-a="del" type="button">Obriši klemu</button></div>`;
  } else if (SEL.t === 'j') {
    h = head('Žila (most)', COL[o.col][1]) + `<label class="fl">Boja</label><select class="in" data-f="jcol">${opts(Object.keys(COL).map(k => [k, COL[k][1]]), o.col)}</select><div class="bts"><button class="btn d" data-a="del" type="button">Obriši žilu</button></div>`;
  }
  insp.innerHTML = h; insp.classList.add('open');
}
insp.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, o = findSel();
  if (a === 'close') { SEL = null; closeInsp(); render(); return; }
  if (!o) return;
  if (a === 'del') { mut(() => { if (SEL.t === 'h') S.H = S.H.filter(x => x !== o); else if (SEL.t === 'c') S.C = S.C.filter(x => x !== o); else if (SEL.t === 'w') S.W = S.W.filter(x => x !== o); else S.J = S.J.filter(x => x !== o); SEL = null; }); closeInsp(); return; }
  if (a === 'sortw') return mut(() => { sortWagos(o); toast('Wago složene po nazivima'); });
  if (a === 'free') return mut(() => o.cores.forEach(k => { k.a = { t: null }; k.b = { t: null }; }));
  if (a === 'lbl') { const s = b.dataset.s; return mut(() => { o[s].lb = b.textContent; }); }
  if (a === 'rdel') return mut(() => { o.rows = o.rows.filter(r => r.id !== b.dataset.r); });
  if (a === 'radd') return mut(() => { const t = b.dataset.t, n = o.rows.filter(r => r.t === t).length + 1; o.rows.push(t === '400' ? { id: uid('r'), t, n: 'F' + n + '.1 3~', b: 16, ch: 'B', ph: 'L1', fi: 'FI1', on: true } : t === '230' ? { id: uid('r'), t, n: 'F' + (n) + '.1', b: 16, ch: 'B', ph: ['L1', 'L2', 'L3'][(n - 1) % 3], fi: 'FI1', on: true } : t === 'dali' ? { id: uid('r'), t, n: 'DA' + n } : t === 'sibe' ? { id: uid('r'), t, n: 'SK' + n, b: 6, ch: 'B', ph: 'L1', fi: 'SiBe', on: true } : t === 'nw' ? { id: uid('r'), t, n: 'NW petlja ' + n } : { id: uid('r'), t, n: 'Linija ' + n }); });
  if (a === 'reset') return mut(() => o.rows.forEach(r => { r.tr = r.fiT = r.dead = false; r.al = null; if (is230(r)) r.on = true; }));
});
insp.addEventListener('change', e => {
  const f = e.target.dataset.f; if (!f) return; const o = findSel(), v = e.target.value; if (!o) return;
  mut(() => {
    if (f === 'name') o.name = v.trim() || o.name;
    else if (f === 'lb') { const c = S.C.find(c => c.id === e.target.dataset.c); if (c) c[e.target.dataset.s].lb = v; }
    else if (f === 'len') o.len = Math.max(.1, parseFloat(v.replace(',', '.')) || o.len);
    else if (f === 'nach') o.st.nach = Math.max(1, +v || 8);
    else if (f === 'smode') o.st.mode = v;
    else if (f === 'knm') { const k = o.cores[+e.target.dataset.i]; if (v) k.nm = v; else delete k.nm; }
    else if (f === 'rmode') { o.st.mode = v; o.st.on = false; }
    else if (f === 'wtype') o.type = v;
    else if (f === 'jcol') o.col = v;
    else if (f[0] === 'r') { const r = rowById(o, e.target.dataset.r); if (!r) return; if (f === 'rn') r.n = v; if (f === 'rt') { r.t = v; Object.assign(r, v === '230' || v === '400' ? { b: 16, ch: 'B', ph: 'L1', fi: 'FI1', on: true } : v === 'sibe' ? { b: 6, ch: 'B', ph: 'L1', fi: 'SiBe', on: true } : {}); } if (f === 'rch') r.ch = v; if (f === 'rb') r.b = +v; if (f === 'rph') r.ph = v; if (f === 'rfi') r.fi = v; }
  });
  renderInsp();
});

/* ───────── greške / test ───────── */
const flt = $('#flt');
function updFlt() {
  const e = FAULTS.filter(f => f.sev === 'err').length, w = FAULTS.filter(f => f.sev === 'warn').length, b = $('#bFlt');
  b.className = 'tl ' + (e ? 'err' : w ? 'warn' : S.H.length ? 'ok' : '');
  b.querySelector('b').textContent = e + w || '✓'; b.querySelector('span').textContent = e ? 'Greške' : w ? 'Upozor.' : 'Test OK';
  if (flt.classList.contains('open')) renderFlt();
}
function renderFlt() {
  const ord = { err: 0, warn: 1, info: 2 }, L = [...FAULTS].sort((a, b) => ord[a.sev] - ord[b.sev]);
  const nm = { err: 'Greška', warn: 'Upozorenje', info: 'Info' };
  const lamps = S.H.filter(h => h.type === 'lamp' || h.type === 'dlamp'), on = lamps.filter(h => (RT[h.id] || {}).pow && (h.type === 'lamp' || (RT[h.id].lvl > 0))).length;
  flt.innerHTML = `<div class="dh"><div style="flex:1"><h3>Test sistema</h3><small>${S.H.length} elemenata · ${S.C.length} kablova · ${on}/${lamps.length} svjetala gori</small></div><button class="x" data-a="close" type="button">✕</button></div>` +
    (L.length ? L.map((f, i) => `<div class="fi ${f.sev}" data-i="${i}"><i>${nm[f.sev]}</i>${esc(f.msg)}</div>`).join('') : `<div class="fi ok"><i>OK</i>${S.H.length ? 'Nema grešaka u spoju. Okidaj prekidače, meldere i tastere i gledaj šta svijetli.' : 'List je prazan.'}</div>`) +
    (EVENTS.length ? `<label class="fl" style="margin-top:14px">Događaji</label>` + EVENTS.slice().reverse().slice(0, 12).map(e => `<div class="ev">${e.t} · ${esc(e.m)}</div>`).join('') : '') +
    `<div class="st" style="color:var(--t3)">Provjerava: kratki spoj L–N / L–PE / faza–faza, premošćene krugove, N iz drugog kruga i FI-ja, N–PE iza FI-ja, prekidač u N vodu, PE na lampama, presjek prema osiguraču, pad napona (> 3 %) i uslov isključenja (Zs), DALI 230 V / kratki spoj / 64 uređaja / 300 m, slave na drugom krugu, BMA s 230 V u istoj kutiji, slobodne žile pod naponom.</div>`;
  flt._L = L;
}
$('#bFlt').onclick = () => { closeMenu(); if (flt.classList.toggle('open')) renderFlt(); };
flt.addEventListener('click', e => {
  if (e.target.closest('[data-a="close"]')) return flt.classList.remove('open');
  const it = e.target.closest('.fi[data-i]'); if (!it) return; const f = flt._L[+it.dataset.i]; if (!f || !f.ref) return;
  const h = H(f.ref), c = S.C.find(c => c.id === f.ref);
  if (h) { SEL = { t: 'h', id: h.id }; focusOn(h); } else if (c) { SEL = { t: 'c', id: c.id }; focusOn(H(c.a.h)); }
  if (innerWidth < 900 || ROT) flt.classList.remove('open');
  render(); renderInsp();
});

/* ───────── metraža ───────── */
function bom() {
  const by = {}; let tot = 0;
  for (const c of S.C) { const o = by[c.type] || (by[c.type] = { n: 0, m: 0 }); o.n++; o.m += +c.len || 0; tot += +c.len || 0; }
  const wg = {}; for (const w of S.W) wg[w.type] = (wg[w.type] || 0) + 1;
  const dv = {}; for (const h of S.H) { const k = h.kind === 'dev' ? DEV[h.type].n : h.kind === 'box' ? BOX[h.type].n : 'Razdjelnik ' + h.name; dv[k] = (dv[k] || 0) + 1; }
  const circ = Object.values(STATS.circ || {}), dali = Object.values(STATS.dali || {}).filter(d => d.name);
  const boxes = S.H.filter(h => h.kind === 'box');
  const txt = [];
  let h = `<h2>Metraža i materijal</h2><table><tr><th>Kabal</th><th class="n">kom</th><th class="n">m</th><th class="n">+10 %</th></tr>` +
    (Object.keys(by).length ? Object.keys(by).map(k => { txt.push(`${CAB[k].n}: ${fmt(by[k].m)} m (${by[k].n} kom)`); return `<tr><td>${CAB[k].n}</td><td class="n">${by[k].n}</td><td class="n">${fmt(by[k].m)}</td><td class="n">${Math.ceil(by[k].m * 1.1)}</td></tr>`; }).join('') : '<tr><td colspan="4">nema kablova</td></tr>') +
    `<tr><th>Ukupno</th><th></th><th class="n">${fmt(tot)}</th><th class="n">${Math.ceil(tot * 1.1)}</th></tr></table>`;
  if (circ.length) h += `<table><tr><th>Krug</th><th class="n">najdalje</th><th class="n">ΔU pri In</th><th class="n">max za 3 %</th></tr>` + circ.map(c => {
    const cid = [...CIR.keys()].find(k => CIR.get(k).r.n === c.name && CIR.get(k).h.name === c.p), r = cid && CIR.get(cid).r;
    const lt = (CIR.get(cid) || {}).lt, cab = S.C.find(x => x.cores.some(k => [k.a.t, k.b.t].includes(lt))), a = cab ? CAB[cab.type].a : 1.5;
    const lmax = r ? 0.03 * 230 * 56 * a / (2 * r.b) : 0;
    return `<tr><td>${esc(c.p)} ${esc(c.name)}</td><td class="n">${fmt(c.len, 0)} m</td><td class="n" style="color:${c.du > 3 ? 'var(--w)' : 'var(--g)'}">${fmt(c.du)} %</td><td class="n">≈ ${fmt(lmax, 0)} m (${fmt(a)} mm²)</td></tr>`;
  }).join('') + `</table>`;
  if (dali.length) h += `<table><tr><th>DALI linija</th><th class="n">uređaja</th><th class="n">dužina</th></tr>` + dali.map(d => `<tr><td>${esc(d.p)} ${esc(d.name)}</td><td class="n">${d.n || 0} / 64</td><td class="n" style="color:${d.len > 300 ? 'var(--e)' : 'inherit'}">${fmt(d.len || 0, 0)} / 300 m</td></tr>`).join('') + `</table>`;
  h += `<table><tr><th>Wago / oprema</th><th class="n">kom</th></tr>` + Object.keys(wg).map(k => { txt.push(`WAGO ${k}: ${wg[k]} kom`); return `<tr><td>WAGO ${k}</td><td class="n">${wg[k]}</td></tr>`; }).join('') + Object.keys(dv).map(k => { txt.push(`${k}: ${dv[k]} kom`); return `<tr><td>${esc(k)}</td><td class="n">${dv[k]}</td></tr>`; }).join('') + `</table>`;
  if (boxes.length) h += `<table><tr><th>Kutija</th><th>Uvodnice</th></tr>` + boxes.map(b => { const l = S.C.filter(c => c.a.h === b.id || c.b.h === b.id).map(c => { const s = c.a.h === b.id ? 'a' : 'b'; return `${c[s].lb || '?'} (${CAB[c.type].n.replace('NYM-J ', '')})`; }); txt.push(`${b.name}: ${l.join(', ')}`); return `<tr><td>${esc(b.name)}</td><td>${esc(l.join(' · ') || '—')}</td></tr>`; }).join('') + `</table>`;
  h += `<div class="bts"><button class="btn p" id="bCopy" type="button">Kopiraj kao tekst</button><button class="btn" data-close type="button">Zatvori</button></div>`;
  dlg(h);
  $('#dlgB').onclick = e => { if (e.target.closest('[data-close]')) closeDlg(); };
  $('#bCopy').onclick = () => { const s = 'Bash Spoj — metraža\n' + txt.join('\n') + `\nUkupno kabla: ${fmt(tot)} m`; (navigator.clipboard ? navigator.clipboard.writeText(s) : Promise.reject()).then(() => toast('Kopirano'), () => toast('Kopiranje nije uspjelo', true)); };
}
$('#bBom').onclick = () => { closeMenu(); bom(); };

/* ───────── dijalog / toast / meni ───────── */
function dlg(html) { $('#dlgB').innerHTML = html; $('#dlg').classList.add('on'); }
function closeDlg() { $('#dlg').classList.remove('on'); $('#dlgB').onclick = null; }
$('#dlg').addEventListener('pointerdown', e => { if (e.target.id === 'dlg') closeDlg(); });
let toT = 0;
function toast(m, err) { const t = $('#toast'); t.textContent = m; t.className = 'on' + (err ? ' e' : ''); clearTimeout(toT); toT = setTimeout(() => t.className = '', 2600); }
const menu = $('#menu');
function closeMenu() { menu.classList.remove('on'); }
$('#bMenu').onclick = () => { $('#autoT').textContent = S.auto ? 'UKLJ.' : 'ISKLJ.'; menu.classList.toggle('on'); };
menu.addEventListener('click', e => {
  const b = e.target.closest('[data-m]'); if (!b) return; const m = b.dataset.m; closeMenu();
  if (m === 'new') { if (S.H.length && !confirm('Obrisati sve s lista?')) return; snap(); const a = S.auto; S = blank(); S.auto = a; SEL = null; closeInsp(); save(); refresh(); }
  if (m === 'ex3') { if (S.H.length && !confirm('Zamijeniti list primjerom?')) return; snap(); example3(); }
  if (m === 'exs') { if (S.H.length && !confirm('Zamijeniti list primjerom?')) return; snap(); exampleSibe(); }
  if (m === 'ex') { if (S.H.length && !confirm('Zamijeniti list primjerom?')) return; snap(); example(); }
  if (m === 'auto') { S.auto = !S.auto; save(); toast('Auto-spajanje uređaja: ' + (S.auto ? 'uključeno' : 'isključeno')); }
  if (m === 'fit') fitAll();
  if (m === 'fs') goFull(true);
  if (m === 'exp') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' })); a.download = 'spoj-' + new Date().toISOString().slice(0, 10) + '.json'; a.click(); }
  if (m === 'imp') $('#file').click();
  if (m === 'help') help();
});
$('#file').onchange = e => {
  const f = e.target.files[0]; if (!f) return; const r = new FileReader();
  r.onload = () => { try { const s = JSON.parse(r.result); if (s.v !== 1 || !Array.isArray(s.H)) throw 0; snap(); S = s; SEL = null; save(); refresh(); fitAll(); toast('Otvoreno'); } catch (_) { toast('Neispravna datoteka', true); } };
  r.readAsText(f); e.target.value = '';
};
function help() {
  dlg(`<h2>Kako radi Bash Spoj</h2>
  <ul>
  <li><b>Postavi</b>: gore izaberi kutiju, razdjelnik (AV, ASP DALI, BMZ) ili uređaj pa dodirni papir. Dvaput dodirni isti alat = stavi desno od zadnjeg.</li>
  <li><b>Kabal</b>: izaberi tip (NYM-J 3×1,5 / 5×1,5 / DALI / BMA…), dodirni prvi pa drugi element. Kabal ulazi u slobodnu <b>uvodnicu</b>; upišeš dužinu i oznaku (Zul, Lampa, Prekidač, Most dalje, DALI…). Kod razdjelnika biraš krug (F1.1…) i DALI liniju.</li>
  <li><b>Wago</b>: izaberi 221-412/413/415 ili 2273 pa dodirni unutar kutije. Povuci bakarni kraj žile na otvor kleme da je uvučeš.</li>
  <li><b>Žile</b>: izaberi boju (plava, zeleno-žuta, smeđa, crna, siva) i povuci od stezaljke do stezaljke — most između kleme, prekidača…</li>
  <li><b>Test</b>: dodirni simbol prekidača, tastera, meldera, DALI tastera ili javljača. Osigurač u razdjelniku dodirni za uklj./isklj./reset. Kad nešto ne valja, osigurač ili FI ispadne kao u stvarnosti.</li>
  <li><b>Metraža</b>: zbir kablova po tipu (+10 %), najdalji potrošač po krugu, pad napona i dužina DALI linije.</li>
  <li><b>Nazivi žila</b>: svaka žila sama dobije naziv po onome što stvarno nosi — <b>L1 / L2 / L3</b> (po fazi kruga), <b>N</b>, <b>PE</b>, <b>L1↗</b> (faza preko prekidača), <b>DA±</b>, SiBe. Vidi se na Wago klemi i na kraju svake žile. Dole izaberi L1, N, PE… da vidiš samo te žile. U kablu žili možeš dati svoj naziv (kao traka) — ako se ne slaže sa stvarnim, test javi grešku. Kutija → „Složi Wago po nazivima”.</li>
  <li><b>Praćenje voda</b>: dodirni kraj žile ili stezaljku — zeleno se istakne sve što je s njom spojeno (kroz Wago, mostove i zatvorene prekidače), ostalo se zatamni. Dodir na prazno = poništi.</li>
  <li><b>Pogled</b>: vuci prazan papir = pomjeranje, dva prsta / točkić = zum. Element pomjeraš vučenjem.</li>
  </ul>
  <p>Pad napona se računa pri nazivnoj struji osigurača (najgori slučaj), granica 3 % (DIN 18015). Uslov isključenja: Zs ≤ 230 V / (5·In) za B, (10·In) za C, uz pretpostavljenu impedansu mreže 0,3 Ω. Ovo je alat za provjeru ideje — ne zamjenjuje mjerenje i propise.</p>
  <div class="bts"><button class="btn p" data-close type="button">Razumijem</button></div>`);
  $('#dlgB').onclick = e => { if (e.target.closest('[data-close]')) closeDlg(); };
}
function goFull(force) {
  const d = document.documentElement;
  if (!document.fullscreenElement && d.requestFullscreen) d.requestFullscreen({ navigationUI: 'hide' }).then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (_) {} setTimeout(fitApp, 300); }).catch(() => force && toast('Cijeli ekran nije dozvoljen', true));
  else if (force && document.fullscreenElement) document.exitFullscreen();
}
// telefon: prvi dodir → cijeli ekran + vodoravno
let fsTried = false;
app.addEventListener('pointerdown', () => { if (fsTried) return; fsTried = true; if (matchMedia('(pointer:coarse)').matches) goFull(false); }, true);
addEventListener('resize', fitApp);
addEventListener('orientationchange', () => setTimeout(fitApp, 200));
addEventListener('keydown', e => {
  if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
  if (e.key === 'Escape') { setMode({ k: 'hand' }); closeDlg(); SEL = null; TRACE_T = null; closeInsp(); render(); }
  if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undo(); }
  if ((e.key === 'Delete' || e.key === 'Backspace') && SEL) insp.querySelector('[data-a="del"]')?.click();
});

/* ───────── primjer: AV → K2, DALI iz ASP u K2, most K2 → K1, K1 ima samo zul iz AV ───────── */
function example() {
  const a = S.auto; S = blank(); S.auto = a; SEL = null; closeInsp();
  const av = addHolder('panel', 'av', { x: 210, y: 115 }); av.x = 40; av.y = 40;
  const asp = addHolder('panel', 'asp', { x: 0, y: 0 }); asp.x = 40; asp.y = 290;
  const k2 = addHolder('box', 'big', { x: 0, y: 0 }); k2.name = 'K2'; k2.x = 480; k2.y = 90;
  const k1 = addHolder('box', 'big', { x: 0, y: 0 }); k1.name = 'K1'; k1.x = 1060; k1.y = 90;
  const d2 = addHolder('dev', 'dlamp', { x: 0, y: 0 }); d2.name = 'DALI lampa K2'; d2.x = 620; d2.y = 560;
  const d1 = addHolder('dev', 'dlamp', { x: 0, y: 0 }); d1.name = 'DALI lampa K1'; d1.x = 1140; d1.y = 560;
  const pm = addHolder('dev', 'dpm', { x: 0, y: 0 }); pm.name = 'DALI melder'; pm.x = 1380; pm.y = 560;
  const tst = addHolder('dev', 'dtast', { x: 0, y: 0 }); tst.name = 'DALI taster'; tst.x = 1640; tst.y = 150;
  layout();
  const F11 = av.rows[0].id, F21 = av.rows[1].id, DA1 = asp.rows[0].id;
  const zul2 = addCable('n3x15', av, k2, 14, { a: { circ: F11 } });
  const dali2 = addCable('n3x15', asp, k2, 22, { a: { dali: DA1 } });
  const most = addCable('n3x15', k2, k1, 7);
  const zul1 = addCable('n3x15', av, k1, 12, { a: { circ: F21 } });
  const l2 = addCable('n5x15', k2, d2, 3); const l1 = addCable('n5x15', k1, d1, 3);
  const lpm = addCable('n3x15', k1, pm, 4); const lt = addCable('n3x15', k1, tst, 5);
  for (const c of [dali2, most, lpm, lt]) c.cores.find(k => k.c === 'ge').nm = 'rezerva';
  const wg = (box, type, x, y) => addWago(type, box, { x: box.x + x, y: box.y + y });
  layout();
  const put = (c, side, col, w, i) => { const k = c.cores.find(k => k.c === col && !k[side].t); k[side].t = w.id + ':' + i; };
  // K2
  let wL = wg(k2, '221-412', 70, 110), wN = wg(k2, '221-412', 130, 110), wP = wg(k2, '221-412', 190, 110), wD1 = wg(k2, '221-413', 90, 175), wD2 = wg(k2, '221-413', 170, 175); layout();
  put(zul2, 'b', 'br', wL, 0); put(l2, 'a', 'br', wL, 1); put(zul2, 'b', 'bl', wN, 0); put(l2, 'a', 'bl', wN, 1); put(zul2, 'b', 'ge', wP, 0); put(l2, 'a', 'ge', wP, 1);
  put(dali2, 'b', 'br', wD1, 0); put(most, 'a', 'br', wD1, 1); put(l2, 'a', 'gr', wD1, 2); put(dali2, 'b', 'bl', wD2, 0); put(most, 'a', 'bl', wD2, 1); put(l2, 'a', 'bk', wD2, 2);
  // K1
  wL = wg(k1, '221-412', 60, 105); wN = wg(k1, '221-412', 115, 105); wP = wg(k1, '221-412', 170, 105); wD1 = wg(k1, '221-415', 60, 175); wD2 = wg(k1, '221-415', 175, 175); layout();
  put(zul1, 'b', 'br', wL, 0); put(l1, 'a', 'br', wL, 1); put(zul1, 'b', 'bl', wN, 0); put(l1, 'a', 'bl', wN, 1); put(zul1, 'b', 'ge', wP, 0); put(l1, 'a', 'ge', wP, 1);
  put(most, 'b', 'br', wD1, 0); put(l1, 'a', 'gr', wD1, 1); put(lpm, 'a', 'br', wD1, 2); put(lt, 'a', 'br', wD1, 3);
  put(most, 'b', 'bl', wD2, 0); put(l1, 'a', 'bk', wD2, 1); put(lpm, 'a', 'bl', wD2, 2); put(lt, 'a', 'bl', wD2, 3);
  layout(); sortWagos(k2); sortWagos(k1); save(); refresh(); fitAll();
  toast('Primjer: dodirni DALI melder ili taster. Probaj premjestiti žile i vidi šta pukne.');
}

function exampleSibe() {
  const a = S.auto; S = blank(); S.auto = a; SEL = null; closeInsp();
  const av = addHolder('panel', 'av', { x: 0, y: 0 }); av.x = 40; av.y = 40; av.rows = [av.rows[0]];
  const zb = addHolder('panel', 'zb', { x: 0, y: 0 }); zb.x = 40; zb.y = 300;
  const k1 = addHolder('box', 'box', { x: 0, y: 0 }); k1.name = 'K1'; k1.x = 520; k1.y = 40;
  const k2 = addHolder('box', 'dozna', { x: 0, y: 0 }); k2.name = 'K2 E30'; k2.x = 560; k2.y = 470;
  const lamp = addHolder('dev', 'lamp', { x: 0, y: 0 }); lamp.name = 'Opća rasvjeta'; lamp.x = 960; lamp.y = 20;
  const ak = addHolder('dev', 'sibeE', { x: 0, y: 0 }); ak.name = 'SiBe akku WC'; ak.x = 960; ak.y = 190;
  const nw = addHolder('dev', 'nw', { x: 0, y: 0 }); nw.name = 'NW hodnik'; nw.x = 960; nw.y = 360; nw.st = {};
  const sl = addHolder('dev', 'sibe', { x: 0, y: 0 }); sl.name = 'SiBe izlaz'; sl.x = 960; sl.y = 560;
  layout();
  const F11 = av.rows[0].id, SK1 = zb.rows[0].id, NW = zb.rows[1].id;
  const zul = addCable('n3x15', av, k1, 12, { a: { circ: F11 } });
  const cl = addCable('n3x15', k1, lamp, 4), ca = addCable('n3x15', k1, ak, 5), cn = addCable('n3x15', k1, nw, 3);
  const loop = addCable('n3x15', zb, nw, 20, { a: { nw: NW } });
  const sz = addCable('e3x15', zb, k2, 18, { a: { circ: SK1 } }), sc = addCable('e3x15', k2, sl, 3);
  layout();
  const wg = (box, type, x, y) => addWago(type, box, { x: box.x + x, y: box.y + y });
  const put = (c, side, col, w, i) => { const k = c.cores.find(k => k.c === col && !k[side].t); k[side].t = w.id + ':' + i; };
  const wL = wg(k1, '221-415', 80, 110), wN = wg(k1, '221-415', 170, 110), wP = wg(k1, '221-415', 120, 180); layout();
  [zul, cl, ca, cn].forEach((c, i) => { const s = c === zul ? 'b' : 'a'; put(c, s, 'br', wL, i); put(c, s, 'bl', wN, i); if (c !== cn) put(c, s, 'ge', wP, i); });
  const eL = wg(k2, '221-412', 30, 60), eN = wg(k2, '221-412', 90, 60), eP = wg(k2, '221-412', 150, 60); layout();
  put(sz, 'b', 'br', eL, 0); put(sc, 'a', 'br', eL, 1); put(sz, 'b', 'bl', eN, 0); put(sc, 'a', 'bl', eN, 1); put(sz, 'b', 'ge', eP, 0); put(sc, 'a', 'ge', eP, 1);
  save(); refresh(); fitAll();
  toast('SiBe primjer: dodirni „Nestanak” gore ili isključi F1.1 u AV.');
}

function sortWagos(o) {
  sim();
  const sz = size(o), ws = S.W.filter(w => w.h === o.id).map(w => { const n = potName(w.id + ':0', NET.net, NET.all); return { w, k: NORD.indexOf(n ? n.g : '?') * 10 + (n && /−/.test(n.nm) ? 1 : 0) + (n && n.g === '↗' ? ['L1', 'L2', 'L3'].indexOf(n.nm.slice(0, 2)) : 0) }; }).sort((a, b) => a.k - b.k);
  let x = 26, y = 76; for (const { w } of ws) { const wd = WAGO[w.type] * 16 + 14; if (x + wd > sz.w - 26) { x = 26; y += 112; } w.x = x; w.y = Math.min(y, sz.h - 70); x += wd + 14; }
}
function example3() {
  const a = S.auto; S = blank(); S.auto = a; SEL = null; closeInsp();
  const av = addHolder('panel', 'av', { x: 0, y: 0 }); av.x = 40; av.y = 60;
  const k1 = addHolder('box', 'big', { x: 0, y: 0 }); k1.name = 'K1'; k1.x = 520; k1.y = 40;
  const sw = addHolder('dev', 'sw1', { x: 0, y: 0 }); sw.name = 'Prekidač'; sw.x = 560; sw.y = 480;
  const la = addHolder('dev', 'lamp', { x: 0, y: 0 }); la.name = 'Lampa'; la.x = 1100; la.y = 30;
  const so = addHolder('dev', 'socket', { x: 0, y: 0 }); so.name = 'Utičnica'; so.x = 1100; so.y = 220;
  const he = addHolder('dev', 'herd', { x: 0, y: 0 }); he.name = 'Štednjak'; he.x = 1100; he.y = 410;
  layout();
  const [F1, F2, F3] = av.rows.map(r => r.id);
  const zL = addCable('n3x15', av, k1, 9, { a: { circ: F1 } }), zS = addCable('n3x25', av, k1, 15, { a: { circ: F2 } }), zH = addCable('n5x25', av, k1, 12, { a: { circ: F3 } });
  const cSw = addCable('o3x15', k1, sw, 3), cLa = addCable('n3x15', k1, la, 3), cSo = addCable('n3x25', k1, so, 3), cHe = addCable('n5x25', k1, he, 3);
  layout();
  const W = t => addWago(t, k1, { x: k1.x + 60, y: k1.y + 100 });
  const put = (c, side, col, w, i) => { const k = c.cores.find(k => k.c === col && !k[side].t); k[side].t = w.id + ':' + i; };
  const pe = W('2273-208'); const n1 = W('221-412'), n2 = W('221-412'), n3 = W('221-412'), l1 = W('221-412'), l1s = W('221-412'), l2 = W('221-412'), h1 = W('221-412'), h2 = W('221-412'), h3 = W('221-412');
  layout();
  [[zL, 'b'], [zS, 'b'], [zH, 'b'], [cLa, 'a'], [cSo, 'a'], [cHe, 'a']].forEach(([c, s], i) => put(c, s, 'ge', pe, i));
  put(zL, 'b', 'bl', n1, 0); put(cLa, 'a', 'bl', n1, 1); put(zS, 'b', 'bl', n2, 0); put(cSo, 'a', 'bl', n2, 1); put(zH, 'b', 'bl', n3, 0); put(cHe, 'a', 'bl', n3, 1);
  put(zL, 'b', 'br', l1, 0); put(cSw, 'a', 'br', l1, 1); put(cSw, 'a', 'bk', l1s, 0); put(cLa, 'a', 'br', l1s, 1);
  put(zS, 'b', 'br', l2, 0); put(cSo, 'a', 'br', l2, 1);
  put(zH, 'b', 'br', h1, 0); put(cHe, 'a', 'br', h1, 1); put(zH, 'b', 'bk', h2, 0); put(cHe, 'a', 'bk', h2, 1); put(zH, 'b', 'gr', h3, 0); put(cHe, 'a', 'gr', h3, 1);
  cSw.cores.find(k => k.c === 'br').b.t = sw.id + ':L'; cSw.cores.find(k => k.c === 'bk').b.t = sw.id + ':1';
  layout(); sortWagos(k1); save(); refresh(); fitAll();
  toast('Primjer L1/L2/L3: dole izaberi L1, N ili PE da vidiš samo te žile. Dodirni prekidač.');
}
/* ───────── filter po nazivima ───────── */
function buildFlb() {
  const G = [['', 'Sve', '#7cff01'], ['L1', 'L1'], ['L2', 'L2', '#c9cfd4'], ['L3', 'L3'], ['N', 'N'], ['PE', 'PE'], ['↗', 'L↗'], ['SiBe', 'SiBe'], ['DA', 'DALI'], ['BMA', 'BMA']];
  $('#flb').innerHTML = G.map(([g, l, c]) => `<button type="button" data-g="${g}" style="--c:${c || NCOL[g]};${g && g !== 'L2' ? '--tc:' + NCOL[g] : ''}" class="${(FILTER || '') === g ? 'on' : ''}">${l}</button>`).join('') +
    `<span class="sep"></span><button type="button" data-g="#nm" class="${S.names !== false ? 'on' : ''}" title="Nazivi na žilama">Aa</button>`;
}
$('#flb').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const g = b.dataset.g;
  if (g === '#nm') { S.names = S.names === false; save(); }
  else { FILTER = g && FILTER !== g ? g : null; TRACE_T = null; if (FILTER) { const n = S.C.reduce((a, c) => a + c.cores.filter(k => { const m = coreName(k); return m && m.g === FILTER; }).length, 0); toast(`${b.textContent}: ${n} žila`); } }
  buildFlb(); render();
});

/* ───────── start ───────── */
window.__spoj = { S: () => S, refresh, faults: () => FAULTS, rt: () => RT, ev: () => EVENTS, T: () => T, devAct: id => devAct(H(id)), rowAct: (h, r) => rowAct(H(h), r) };
buildTb(); buildFlb(); markTb(); fitApp(); refresh();
if (!S.H.length && !localStorage.getItem(KEY + '_seen')) { try { localStorage.setItem(KEY + '_seen', '1'); } catch (_) {} setTimeout(help, 400); }
})();
