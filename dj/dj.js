/* Bash DJ — jedan DJ za pultom, ostali u publici, red ide u krug.
   Povezivanje: isti MQTT sistem kao #Bash igre (../igre/net.js, objekat BUS).
   Jedan učesnik u sobi je "domaćin" (najduže u sobi): on vodi red i šalje stanje svima.
   Ako domaćin izađe, sljedeći najstariji preuzme. Muzika: YouTube player, svi na istoj sekundi. */
'use strict';
(function () {
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = {
  get(k, d) { try { const v = localStorage.getItem('bashdj.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('bashdj.' + k, JSON.stringify(v)); } catch (e) {} }
};
const uid = () => Math.random().toString(36).slice(2, 10);
const hash = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
const fmt = s => { s = Math.max(0, Math.floor(s || 0)); const m = Math.floor(s / 60); return m + ':' + String(s % 60).padStart(2, '0'); };
let toastT;
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2600); }

/* ---------------- likovi (crtani, vlastiti) ---------------- */
const AV = [
  { nm: 'Mrki', skin: '#b4733f', hood: '#ff3df2', k: 'bear' },
  { nm: 'Zeka', skin: '#f6f2ea', hood: '#2de2ff', k: 'bunny' },
  { nm: 'Robo', skin: '#a9bccf', hood: '#ff8a00', k: 'robot' },
  { nm: 'Zox', skin: '#8dff3a', hood: '#7a3cff', k: 'alien' },
  { nm: 'Maco', skin: '#ff9d3a', hood: '#1f1f27', k: 'cat' },
  { nm: 'Kapa', skin: '#f1c08f', hood: '#e8173a', k: 'cap' },
  { nm: 'Afro', skin: '#7a4a2a', hood: '#ffd400', k: 'afro' },
  { nm: 'Punk', skin: '#ffdcc6', hood: '#24242c', k: 'mohawk' },
  { nm: 'Žabac', skin: '#3fcf6a', hood: '#ff5c9a', k: 'frog' },
  { nm: 'Panda', skin: '#ffffff', hood: '#00c2a8', k: 'panda' },
  { nm: 'Lina', skin: '#f2c7a5', hood: '#8a5cff', k: 'buns' },
  { nm: 'Lija', skin: '#ff6a2b', hood: '#2b5bff', k: 'fox' }
];
const O = 'stroke="#111" stroke-width="3" stroke-linejoin="round"';
function eyes(y = 50, dx = 10, big = false) {
  const rx = big ? 7 : 5.5, ry = big ? 8 : 6.5;
  return `<ellipse cx="${50 - dx}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" stroke="#111" stroke-width="2"/><ellipse cx="${50 + dx}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" stroke="#111" stroke-width="2"/>` +
    `<circle cx="${50 - dx + 1}" cy="${y + 1}" r="${big ? 3.4 : 2.7}" fill="#111"/><circle cx="${50 + dx + 1}" cy="${y + 1}" r="${big ? 3.4 : 2.7}" fill="#111"/>` +
    `<circle cx="${50 - dx + 2.2}" cy="${y - .6}" r="1" fill="#fff"/><circle cx="${50 + dx + 2.2}" cy="${y - .6}" r="1" fill="#fff"/>`;
}
const smile = (y = 64, w = 9) => `<path d="M${50 - w} ${y} Q50 ${y + 9} ${50 + w} ${y}" fill="none" stroke="#111" stroke-width="3" stroke-linecap="round"/>`;
const cheeks = (y = 60) => `<ellipse cx="33" cy="${y}" rx="4.5" ry="2.8" fill="#ff7aa8" opacity=".55"/><ellipse cx="67" cy="${y}" rx="4.5" ry="2.8" fill="#ff7aa8" opacity=".55"/>`;
function avatarSVG(i, dj) {
  const c = AV[((i % AV.length) + AV.length) % AV.length], s = c.skin, h = c.hood;
  const disc = `<circle cx="50" cy="52" r="28" fill="${s}" ${O}/>`;
  let back = '', head = disc, face = eyes() + smile(), top = '', neck = '';
  switch (c.k) {
    case 'bear':
      back = `<circle cx="27" cy="30" r="10" fill="${s}" ${O}/><circle cx="73" cy="30" r="10" fill="${s}" ${O}/><circle cx="27" cy="30" r="4.5" fill="#6d3f1d"/><circle cx="73" cy="30" r="4.5" fill="#6d3f1d"/>`;
      face = eyes(46) + `<ellipse cx="50" cy="63" rx="13" ry="9.5" fill="#e8c39c" stroke="#111" stroke-width="2"/><ellipse cx="50" cy="59.5" rx="4.6" ry="3.1" fill="#111"/><path d="M45 65.5 Q50 70 55 65.5" fill="none" stroke="#111" stroke-width="2.4" stroke-linecap="round"/>`;
      break;
    case 'bunny':
      back = `<ellipse cx="38" cy="14" rx="7.5" ry="21" fill="${s}" ${O} transform="rotate(-8 38 14)"/><ellipse cx="62" cy="14" rx="7.5" ry="21" fill="${s}" ${O} transform="rotate(8 62 14)"/><ellipse cx="38" cy="16" rx="3.2" ry="14" fill="#ffb3cf" transform="rotate(-8 38 16)"/><ellipse cx="62" cy="16" rx="3.2" ry="14" fill="#ffb3cf" transform="rotate(8 62 16)"/>`;
      face = eyes(49) + cheeks(61) + `<path d="M47 59 L53 59 L50 62 Z" fill="#ff7aa8" stroke="#111" stroke-width="1.5"/><path d="M50 62 V65 M44 64 Q50 70 56 64" fill="none" stroke="#111" stroke-width="2.4" stroke-linecap="round"/><rect x="47" y="65" width="6" height="5" rx="1" fill="#fff" stroke="#111" stroke-width="1.6"/>`;
      break;
    case 'robot':
      head = `<line x1="50" y1="25" x2="50" y2="12" stroke="#111" stroke-width="3"/><circle cx="50" cy="10" r="4.5" fill="#ff3df2" ${O} stroke-width="2.5"/><rect x="23" y="25" width="54" height="52" rx="10" fill="${s}" ${O}/><rect x="17" y="42" width="7" height="16" rx="3" fill="#7d8ea0" ${O} stroke-width="2.5"/><rect x="76" y="42" width="7" height="16" rx="3" fill="#7d8ea0" ${O} stroke-width="2.5"/>`;
      face = `<rect x="30" y="38" width="40" height="17" rx="8" fill="#0c1a24" stroke="#111" stroke-width="2.5"/><circle cx="41" cy="46.5" r="4" fill="#2de2ff"/><circle cx="59" cy="46.5" r="4" fill="#2de2ff"/><rect x="38" y="62" width="24" height="7" rx="2" fill="#5b6b7c" stroke="#111" stroke-width="2"/><path d="M44 62v7M50 62v7M56 62v7" stroke="#111" stroke-width="1.6"/>`;
      break;
    case 'alien':
      back = `<path d="M38 28 Q32 14 26 10" fill="none" stroke="#111" stroke-width="3"/><path d="M62 28 Q68 14 74 10" fill="none" stroke="#111" stroke-width="3"/><circle cx="26" cy="10" r="4.5" fill="#ff3df2" ${O} stroke-width="2.5"/><circle cx="74" cy="10" r="4.5" fill="#ff3df2" ${O} stroke-width="2.5"/>`;
      head = `<path d="M50 22 C74 22 82 40 78 56 C74 72 62 80 50 80 C38 80 26 72 22 56 C18 40 26 22 50 22 Z" fill="${s}" ${O}/>`;
      face = `<ellipse cx="38" cy="52" rx="9" ry="6.5" fill="#111" transform="rotate(20 38 52)"/><ellipse cx="62" cy="52" rx="9" ry="6.5" fill="#111" transform="rotate(-20 62 52)"/><circle cx="35" cy="50" r="2" fill="#fff"/><circle cx="59" cy="50" r="2" fill="#fff"/>` + smile(66, 6);
      break;
    case 'cat':
      back = `<path d="M26 36 L28 14 L44 27 Z" fill="${s}" ${O}/><path d="M74 36 L72 14 L56 27 Z" fill="${s}" ${O}/><path d="M30 30 L31 20 L38 26 Z" fill="#ffb3cf"/><path d="M70 30 L69 20 L62 26 Z" fill="#ffb3cf"/>`;
      face = `<rect x="29" y="42" width="18" height="11" rx="5" fill="#111"/><rect x="53" y="42" width="18" height="11" rx="5" fill="#111"/><path d="M47 46 H53" stroke="#111" stroke-width="3"/><path d="M32 45 L37 45" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/><path d="M56 45 L61 45" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/>` +
        `<path d="M47 59 L53 59 L50 62 Z" fill="#ff7aa8" stroke="#111" stroke-width="1.5"/><path d="M50 62 Q46 67 43 64 M50 62 Q54 67 57 64" fill="none" stroke="#111" stroke-width="2.2" stroke-linecap="round"/><path d="M24 58 H35 M24 63 L35 61 M76 58 H65 M76 63 L65 61" stroke="#111" stroke-width="1.6"/>` +
        `<path d="M33 40 Q50 30 67 40" fill="none" stroke="#c56a1e" stroke-width="3" opacity=".6"/>`;
      break;
    case 'cap':
      top = `<path d="M23 46 C22 27 36 20 50 20 C66 20 78 28 77 44 Z" fill="${h}" ${O}/><path d="M23 44 C30 41 40 40 50 40" fill="none" stroke="#111" stroke-width="2.5"/><path d="M74 40 Q86 40 92 46 Q84 49 75 47 Z" fill="${h}" ${O} stroke-width="2.5"/><circle cx="50" cy="21" r="2.6" fill="#111"/>`;
      face = eyes(52) + `<path d="M50 56 L48 61 L51 61" fill="none" stroke="#111" stroke-width="2" stroke-linecap="round"/>` + smile(66, 7);
      break;
    case 'afro':
      back = `<g fill="#1b1410" ${O}><circle cx="30" cy="34" r="15"/><circle cx="50" cy="24" r="17"/><circle cx="70" cy="34" r="15"/><circle cx="24" cy="52" r="12"/><circle cx="76" cy="52" r="12"/></g>`;
      face = eyes(52) + smile(65, 8);
      top = `<path d="M30 36 Q50 26 70 36" fill="none" stroke="#2a1f19" stroke-width="10" stroke-linecap="round"/>`;
      neck = `<path d="M38 80 Q50 96 62 80" fill="none" stroke="#ffd400" stroke-width="3"/><circle cx="50" cy="91" r="4.5" fill="#ffd400" stroke="#111" stroke-width="2"/>`;
      break;
    case 'mohawk':
      top = `<path d="M40 30 L36 6 L46 22 L50 2 L54 22 L64 6 L60 30 Z" fill="#ff3df2" ${O} stroke-width="2.5"/>`;
      face = eyes(51) + `<path d="M41 64 Q50 70 59 63" fill="none" stroke="#111" stroke-width="3" stroke-linecap="round"/><circle cx="22.5" cy="58" r="2.6" fill="none" stroke="#c0c0c8" stroke-width="2"/><path d="M38 41 L45 43 M62 41 L55 43" stroke="#111" stroke-width="2.6" stroke-linecap="round"/>`;
      break;
    case 'frog':
      back = `<circle cx="35" cy="32" r="11" fill="${s}" ${O}/><circle cx="65" cy="32" r="11" fill="${s}" ${O}/>`;
      head = `<ellipse cx="50" cy="56" rx="31" ry="23" fill="${s}" ${O}/>`;
      face = `<circle cx="35" cy="31" r="6.5" fill="#fff" stroke="#111" stroke-width="2"/><circle cx="65" cy="31" r="6.5" fill="#fff" stroke="#111" stroke-width="2"/><circle cx="36" cy="32" r="3.2" fill="#111"/><circle cx="66" cy="32" r="3.2" fill="#111"/>` +
        `<path d="M30 58 Q50 74 70 58" fill="none" stroke="#111" stroke-width="3" stroke-linecap="round"/>` + cheeks(60);
      break;
    case 'panda':
      back = `<circle cx="28" cy="30" r="9.5" fill="#111"/><circle cx="72" cy="30" r="9.5" fill="#111"/>`;
      face = `<ellipse cx="39" cy="50" rx="7" ry="9" fill="#111" transform="rotate(25 39 50)"/><ellipse cx="61" cy="50" rx="7" ry="9" fill="#111" transform="rotate(-25 61 50)"/><circle cx="40" cy="49" r="3" fill="#fff"/><circle cx="60" cy="49" r="3" fill="#fff"/><ellipse cx="50" cy="60" rx="4.5" ry="3" fill="#111"/>` + smile(65, 6);
      break;
    case 'buns':
      back = `<circle cx="27" cy="27" r="10" fill="#2a1a12" ${O}/><circle cx="73" cy="27" r="10" fill="#2a1a12" ${O}/>`;
      top = `<path d="M22.5 52 C21 30 34 23 50 23 C66 23 79 30 77.5 52 C72 40 62 36 50 38 C40 36 30 40 22.5 52 Z" fill="#2a1a12" ${O} stroke-width="2.5"/>`;
      face = eyes(53) + cheeks(62) + smile(66, 6);
      break;
    case 'fox':
      back = `<path d="M24 40 L22 12 L44 28 Z" fill="${s}" ${O}/><path d="M76 40 L78 12 L56 28 Z" fill="${s}" ${O}/><path d="M27 32 L26 19 L37 27 Z" fill="#111"/><path d="M73 32 L74 19 L63 27 Z" fill="#111"/>`;
      face = `<path d="M23 56 Q36 54 50 70 Q64 54 77 56 Q72 78 50 80 Q28 78 23 56 Z" fill="#fff" opacity=".95"/>` + eyes(48) + `<ellipse cx="50" cy="63" rx="4.2" ry="3" fill="#111"/>` + smile(67, 5);
      break;
  }
  const phones = dj ? `<path d="M22 52 C20 24 80 24 78 52" fill="none" stroke="#111" stroke-width="5"/><path d="M22 52 C20 24 80 24 78 52" fill="none" stroke="#2de2ff" stroke-width="2.4"/><rect x="15" y="44" width="11" height="17" rx="5" fill="#1d1d24" ${O} stroke-width="2.5"/><rect x="74" y="44" width="11" height="17" rx="5" fill="#1d1d24" ${O} stroke-width="2.5"/>` : '';
  const arm = (x1, x2) => `<path d="M${x1} 88 L${x2} 116" stroke="#111" stroke-width="14" stroke-linecap="round"/><path d="M${x1} 88 L${x2} 116" stroke="${h}" stroke-width="8.5" stroke-linecap="round"/><circle cx="${x2}" cy="118" r="5.6" fill="${s}" stroke="#111" stroke-width="2.5"/>`;
  return `<svg class="av" viewBox="0 0 100 150" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<ellipse cx="50" cy="146.5" rx="25" ry="4" fill="rgba(0,0,0,.45)"/>
<g class="bd">
<rect x="36" y="114" width="11" height="29" rx="4" fill="#23263a" ${O}/><rect x="53" y="114" width="11" height="29" rx="4" fill="#23263a" ${O}/>
<ellipse cx="40" cy="144" rx="9" ry="4.6" fill="#f3f3f3" stroke="#111" stroke-width="2.5"/><ellipse cx="60" cy="144" rx="9" ry="4.6" fill="#f3f3f3" stroke="#111" stroke-width="2.5"/>
<g class="al">${arm(31, 22)}</g><g class="ar">${arm(69, 78)}</g>
<rect x="28" y="78" width="44" height="42" rx="15" fill="${h}" ${O}/>
<path d="M40 80 Q50 91 60 80" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="3"/><rect x="39" y="101" width="22" height="10" rx="4" fill="rgba(0,0,0,.18)"/>
${neck}
<g class="hd">${back}${head}${top}${face}${phones}</g>
</g></svg>`;
}

/* ---------------- stanje ---------------- */
const qs = new URLSearchParams(location.search);
const cleanRoom = s => (s || '').toLowerCase().replace(/đ/g, 'dj').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9-]/g, '').slice(0, 24);
let ROOM = cleanRoom(qs.get('soba')) || cleanRoom(LS.get('room', '')) || 'bashlab';
let TOPIC = '';
const ME = { id: uid() + uid().slice(0, 3), n: LS.get('name', ''), a: LS.get('av', Math.floor(Math.random() * AV.length)), s: 0 };
let playlist = LS.get('pl', []).map(p => Object.assign({ s: 'yt' }, p));   // [{s:'yt'|'mp3', v, p?, t, d}]
let wantQ = false, myVote = null;
let joined = false, joinedAt = 0;
const members = new Map();
let st = { wl: [], cur: null, hist: [] };   // cur: {k,id,s,vid,ti,d,lat,p0,r,fx}
let amHost = false, hostId = null, hostSeen = 0, offBest = -Infinity, lastBC = 0, lastHello = 0, lastCurK = null, rotatedK = null;
const FX0 = { b: 0, m: 0, h: 0, p: 0, f: 0, e: 0 };

const nextTrack = () => { const p = playlist.find(x => !x.up); return p ? { s: p.s, v: p.v, t: p.t || '', d: p.d || 0 } : null; };
const selfRec = () => ({ id: ME.id, n: ME.n, a: ME.a, s: ME.s, nx: nextTrack(), q: wantQ, v: myVote, seen: Date.now() });
const mem = id => id === ME.id ? selfRec() : members.get(id);
const all = () => [selfRec(), ...members.values()];
const nameOf = id => { const m = mem(id); return m ? m.n : 'Neko'; };
const less = (a, b) => a.s < b.s || (a.s === b.s && a.id < b.id);
const posOf = (c, now = Date.now()) => c ? (c.p0 || 0) + (now - c.lat) / 1000 * (c.r || 1) : 0;   // sekunda u pjesmi
function votes() {
  const r = { woot: 0, meh: 0 }; if (!st.cur) return r;
  all().forEach(m => { if (m.v && m.v.k === st.cur.k && m.id !== st.cur.id) { if (m.v.val > 0) r.woot++; else r.meh++; } });
  return r;
}
const savePL = () => LS.set('pl', playlist.filter(p => !p.up));

/* ---------------- mreža ---------------- */
function pub(o) { if (joined && typeof BUS !== 'undefined') BUS.pub(TOPIC, o); }
function hello() { lastHello = Date.now(); pub({ t: 'hi', id: ME.id, n: ME.n, a: ME.a, s: ME.s, nx: nextTrack(), q: wantQ, v: myVote }); }
const lastSfx = new Map();

function onMsg(o) {
  if (!o || o.id === ME.id || o.from === ME.id) return;
  switch (o.t) {
    case 'hi': {
      const isNew = !members.has(o.id);
      members.set(o.id, { id: o.id, n: String(o.n || 'Gost').slice(0, 16), a: o.a | 0, s: +o.s || 0, nx: o.nx || null, q: !!o.q, v: o.v || null, seen: Date.now() });
      if (isNew) { sysMsg(`<b>${esc(o.n)}</b> je ušao u klub`); if (amHost) broadcast(); }
      dirty(); break;
    }
    case 'ask': if (amHost) broadcast(); break;
    case 'bye': if (members.has(o.id)) { sysMsg(`<b>${esc(nameOf(o.id))}</b> je izašao`); members.delete(o.id); if (amHost) hostTick(true); dirty(); } break;
    case 'st': onState(o); break;
    case 'chat': addMsg(o, false); break;
    case 'meta':
      if (amHost && st.cur && st.cur.k === o.k) {
        let ch = false;
        if (+o.d > (st.cur.d || 0) + 2 && +o.d < 4 * 3600) { st.cur.d = +o.d; ch = true; }   // najveće javljeno trajanje (reklama je kraća)
        if (!st.cur.ti && o.ti) { st.cur.ti = String(o.ti).slice(0, 140); ch = true; }
        if (ch) broadcast();
      }
      break;
    case 'bad': if (amHost && st.cur && st.cur.k === o.k) { sysMsg('Ova pjesma se ne može pustiti, ide sljedeća'); advance(); } break;
    case 'skip': if (amHost && st.cur && st.cur.k === o.k && o.id === st.cur.id) advance(); break;
    case 'fx': if (amHost && st.cur && st.cur.k === o.k && o.id === st.cur.id) { setFx(o.fx); broadcast(); } break;
    case 'sfx': {
      if (!st.cur || o.id !== st.cur.id || !SFX[o.x]) break;              // zvučne efekte pušta samo DJ
      const l = lastSfx.get(o.id) || 0; if (Date.now() - l < 350) break; lastSfx.set(o.id, Date.now());
      playSfx(o.x); break;
    }
    case 'rx': {
      const l = lastSfx.get('rx' + o.id) || 0; if (Date.now() - l < 300) break; lastSfx.set('rx' + o.id, Date.now());
      if (typeof o.e === 'string' && RX.includes(o.e)) floatRx(o.id, o.e); break;
    }
  }
}

function onState(o) {
  if (amHost) {
    if (less({ s: o.s, id: o.from }, { s: ME.s, id: ME.id })) amHost = false;
    else { broadcast(); return; }
  }
  if (hostId !== o.from) { hostId = o.from; offBest = -Infinity; }
  hostSeen = Date.now();
  const est = o.now - Date.now(); if (est > offBest) offBest = est;
  const prev = st.cur;
  st = { wl: Array.isArray(o.wl) ? o.wl : [], hist: Array.isArray(o.hist) ? o.hist : [],
    cur: o.cur ? Object.assign({ s: 'yt', p0: 0, r: 1 }, o.cur, { lat: o.cur.at - offBest, fx: Object.assign({}, FX0, o.cur.fx || {}) }) : null };
  // DJ-u ne vraćaj klizače unazad dok ih pomjera
  if (st.cur && prev && prev.k === st.cur.k && st.cur.id === ME.id && Date.now() - fxTouched < 1500) { st.cur.fx = prev.fx; st.cur.p0 = prev.p0; st.cur.lat = prev.lat; st.cur.r = prev.r; }
  if (Array.isArray(o.mem)) o.mem.forEach(x => { if (x && x.id && x.id !== ME.id && !members.has(x.id)) members.set(x.id, { id: x.id, n: String(x.n || 'Gost').slice(0, 16), a: x.a | 0, s: +x.s || 0, nx: null, q: false, v: null, seen: Date.now() - 6000 }); });
  curChanged(); dirty(); syncPlayer(); applyFx();
}

function computeHost() {
  const now = Date.now();
  if (now - joinedAt < 4000) return false;
  if (!BUS.ready()) return amHost;
  if (hostId && hostId !== ME.id && now - hostSeen < 8000) return false;
  let best = selfRec();
  for (const m of members.values()) if (now - m.seen < 9000 && less(m, best)) best = m;
  return best.id === ME.id;
}

function broadcast() {
  lastBC = Date.now(); hostId = ME.id; hostSeen = lastBC;
  const c = st.cur;
  pub({ t: 'st', from: ME.id, s: ME.s, now: lastBC, wl: st.wl, hist: st.hist,
    cur: c ? { k: c.k, id: c.id, s: c.s, vid: c.vid, ti: c.ti, d: c.d, at: c.lat, p0: c.p0, r: c.r, fx: c.fx } : null,
    mem: all().map(m => ({ id: m.id, n: m.n, a: m.a, s: m.s })) });
  curChanged(); dirty(); syncPlayer(); applyFx();
}

function hostTick(force) {
  const now = Date.now(), A = all(), by = new Map(A.map(m => [m.id, m]));
  const isDJ = id => st.cur && st.cur.id === id;
  const before = st.wl.join(',');
  st.wl = st.wl.filter(id => { const m = by.get(id); return m && m.q && m.nx && !isDJ(id); });
  A.slice().sort((a, b) => less(a, b) ? -1 : 1).forEach(m => { if (m.q && m.nx && !isDJ(m.id) && !st.wl.includes(m.id)) st.wl.push(m.id); });
  const ch = force || st.wl.join(',') !== before;
  if (st.cur) {
    const d = by.get(st.cur.id);
    if (!d || !d.q) { advance(); return; }
    const pos = posOf(st.cur, now), dur = st.cur.d > 0 ? st.cur.d : 15 * 60;
    if (pos > dur + 2.5) { advance(); return; }
    const v = votes(), aud = A.length - 1;
    if (aud >= 2 && v.meh * 2 > aud) { sysMsg('Publika je rekla <b>meh</b>, ide sljedeći DJ'); advance(); return; }
  } else if (st.wl.length) { advance(); return; }
  if (ch || now - lastBC > 2000) broadcast();
}

function advance() {
  const now = Date.now(), A = all(), by = new Map(A.map(m => [m.id, m]));
  if (st.cur) {
    const v = votes(), p = by.get(st.cur.id);
    st.hist.unshift({ ti: st.cur.ti || 'Pjesma', n: p ? p.n : 'Neko', w: v.woot, m: v.meh, s: st.cur.s, vid: st.cur.vid, d: st.cur.d });
    st.hist = st.hist.slice(0, 20);
    if (p && p.q && p.nx && !st.wl.includes(p.id)) st.wl.push(p.id);   // DJ ide na kraj reda (u krug)
  }
  st.cur = null;
  while (st.wl.length) {
    const id = st.wl.shift(), m = by.get(id);
    if (m && m.q && m.nx && m.nx.v) { st.cur = { k: uid(), id, s: m.nx.s === 'mp3' ? 'mp3' : 'yt', vid: m.nx.v, ti: m.nx.t || '', d: m.nx.d || 0, lat: now + 1500, p0: 0, r: 1, fx: Object.assign({}, FX0) }; break; }
  }
  broadcast();
}

/* efekti DJ-a: bas, sredina, visoki, pitch, filter, eho */
const clampN = (v, a, b) => Math.max(a, Math.min(b, Math.round(+v || 0)));
function setFx(fx) {
  const c = st.cur; if (!c || !fx) return;
  const n = { b: clampN(fx.b, -12, 12), m: clampN(fx.m, -12, 12), h: clampN(fx.h, -12, 12), p: clampN(fx.p, -16, 16), f: clampN(fx.f, -100, 100), e: clampN(fx.e, 0, 100) };
  if (c.s !== 'mp3') n.p = 0;
  if (n.p !== (c.fx ? c.fx.p : 0)) { const now = Date.now(); c.p0 = posOf(c, now); c.lat = now; c.r = 1 + n.p / 100; }
  c.fx = n;
}

function curChanged() {
  const k = st.cur ? st.cur.k : null;
  if (k === lastCurK) return;
  lastCurK = k;
  if (myVote && myVote.k !== k) myVote = null;
  grabbed = false;
  if (st.cur) {
    sysMsg(`<b>${esc(nameOf(st.cur.id))}</b> pušta: ${esc(st.cur.ti || 'novu pjesmu')}`);
    if (st.cur.id === ME.id && rotatedK !== k) {
      rotatedK = k;
      const i = playlist.findIndex(p => p.v === st.cur.vid);
      if (i >= 0) { const [p] = playlist.splice(i, 1); playlist.push(p); savePL(); renderPL(); hello(); }
      toast('Ti si DJ! Pušta se tvoja pjesma');
    }
  }
  fillFxUI();
}

function tick() {
  if (!joined) return;
  const now = Date.now();
  if (now - lastHello > 3000) hello();
  for (const [id, m] of members) if (now - m.seen > 14000) { members.delete(id); dirty(); }
  const was = amHost; amHost = computeHost();
  if (amHost && !was) broadcast();
  if (amHost) hostTick();
  syncPlayer(); progress();
}

/* ---------------- audio motor (MP3 + efekti) ---------------- */
const AE = { ctx: null };
function initAudio() {
  if (AE.ctx) { if (AE.ctx.state !== 'running') AE.ctx.resume().catch(() => {}); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  const ctx = new AC(); AE.ctx = ctx;
  const el = new Audio(); el.crossOrigin = 'anonymous'; el.preload = 'auto'; el.playsInline = true;
  ['preservesPitch', 'mozPreservesPitch', 'webkitPreservesPitch'].forEach(k => { try { el[k] = false; } catch (e) {} });
  AE.el = el;
  const g = () => ctx.createGain(), bq = (type, f, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; return b; };
  AE.src = ctx.createMediaElementSource(el);
  AE.bass = bq('lowshelf', 110); AE.mid = bq('peaking', 1000, .9); AE.high = bq('highshelf', 5500);
  AE.filt = bq('allpass', 1000, .7);
  AE.dry = g(); AE.wet = g(); AE.wet.gain.value = 0;
  AE.delay = ctx.createDelay(2); AE.delay.delayTime.value = .32; AE.fb = g(); AE.fb.gain.value = 0;
  AE.music = g(); AE.master = g(); AE.sfx = g(); AE.sfx.gain.value = .9;
  AE.an = ctx.createAnalyser(); AE.an.fftSize = 256; AE.an.smoothingTimeConstant = .78; AE.bins = new Uint8Array(AE.an.frequencyBinCount);
  AE.src.connect(AE.bass); AE.bass.connect(AE.mid); AE.mid.connect(AE.high); AE.high.connect(AE.filt);
  AE.filt.connect(AE.dry); AE.dry.connect(AE.music);
  AE.filt.connect(AE.delay); AE.delay.connect(AE.fb); AE.fb.connect(AE.delay); AE.delay.connect(AE.wet); AE.wet.connect(AE.music);
  AE.music.connect(AE.an); AE.music.connect(AE.master); AE.sfx.connect(AE.master); AE.master.connect(ctx.destination);
  AE.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const nd = AE.noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  el.addEventListener('error', () => { const c = st.cur; if (c && c.s === 'mp3' && mpK === c.k) { if (amHost) { sysMsg('MP3 se ne može učitati, ide sljedeća'); advance(); } else pub({ t: 'bad', id: ME.id, k: c.k }); } });
  el.addEventListener('loadedmetadata', () => { const c = st.cur; if (c && c.s === 'mp3' && mpK === c.k && !c.d && isFinite(el.duration)) { const d = Math.round(el.duration); if (amHost) { c.d = d; broadcast(); } else pub({ t: 'meta', k: c.k, d }); } });
  // otključaj zvuk na iOS-u: tišina u istom dodiru
  try { const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0); } catch (e) {}
  el.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';
  el.play().then(() => el.pause()).catch(() => {});
  setMaster(); applyFx();
}
function setMaster() { if (AE.ctx) AE.master.gain.setTargetAtTime(muted ? 0 : vol / 100, AE.ctx.currentTime, .03); }
function applyFx() {
  const c = st.cur, fx = c && c.s === 'mp3' ? c.fx || FX0 : FX0;
  renderFxChips();
  if (!AE.ctx) return;
  const t = AE.ctx.currentTime, set = (p, v) => p.setTargetAtTime(v, t, .04);
  set(AE.bass.gain, fx.b); set(AE.mid.gain, fx.m); set(AE.high.gain, fx.h);
  if (fx.f < -3) { AE.filt.type = 'lowpass'; set(AE.filt.frequency, 18000 * Math.pow(250 / 18000, -fx.f / 100)); AE.filt.Q.value = 6; }
  else if (fx.f > 3) { AE.filt.type = 'highpass'; set(AE.filt.frequency, 40 * Math.pow(6000 / 40, fx.f / 100)); AE.filt.Q.value = 6; }
  else { AE.filt.type = 'allpass'; AE.filt.Q.value = .7; }
  set(AE.wet.gain, fx.e / 100 * .7); set(AE.fb.gain, fx.e / 100 * .55);
  if (c && c.s === 'mp3') { const r = c.r || 1; if (Math.abs(AE.el.playbackRate - r) > .001) AE.el.playbackRate = r; }
}

/* zvučni efekti (sintetizovani, bez fajlova) */
function env(t, a, peak, hold, rel) { const g = AE.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setValueAtTime(peak, t + a + hold); g.gain.exponentialRampToValueAtTime(.0001, t + a + hold + rel); g.connect(AE.sfx); return g; }
function osc(type, f, t, d, dest) { const o = AE.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(dest); o.start(t); o.stop(t + d); return o; }
function noise(t, d, dest) { const s = AE.ctx.createBufferSource(); s.buffer = AE.noise; s.loop = true; s.connect(dest); s.start(t); s.stop(t + d); return s; }
function bqf(type, f, q, dest) { const b = AE.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q || 1; b.connect(dest); return b; }
const SFX = {
  horn(t) { [[0, .13], [.17, .13], [.34, .6]].forEach(([o, d]) => { const g = env(t + o, .01, .32, d, .08), lp = bqf('lowpass', 2600, .8, g); [466, 470, 700].forEach(f => { const x = osc('sawtooth', f * .9, t + o, d + .1, lp); x.frequency.linearRampToValueAtTime(f, t + o + .05); }); }); },
  siren(t) { const g = env(t, .05, .16, 1.9, .2), lp = bqf('lowpass', 3200, .7, g), o = osc('square', 650, t, 2.2, lp); for (let i = 0; i < 4; i++) { o.frequency.linearRampToValueAtTime(1350, t + i * .5 + .25); o.frequency.linearRampToValueAtTime(650, t + i * .5 + .5); } },
  scratch(t) { const g = env(t, .005, .5, .55, .05), bp = bqf('bandpass', 400, 3, g); noise(t, .65, bp); [[0, 300], [.12, 2600], [.22, 500], [.34, 2300], [.46, 350], [.6, 1800]].forEach(([o, f]) => bp.frequency.linearRampToValueAtTime(f, t + o)); },
  laser(t) { for (let i = 0; i < 3; i++) { const s = t + i * .15, g = env(s, .005, .22, .02, .22), o = osc('square', 2400, s, .3, bqf('lowpass', 4000, .7, g)); o.frequency.exponentialRampToValueAtTime(140, s + .24); } },
  clap(t) { for (let i = 0; i < 46; i++) { const s = t + Math.random() * 1.6, g = env(s, .002, .12 + Math.random() * .1, .005, .06); noise(s, .1, bqf('bandpass', 1200 + Math.random() * 1400, 1.2, g)); } },
  drop(t) { const g = env(t, .005, .95, .05, 1.4), o = osc('sine', 95, t, 1.6, g); o.frequency.exponentialRampToValueAtTime(32, t + 1.2);
    const g2 = env(t, .002, .5, .01, .3); noise(t, .35, bqf('lowpass', 900, .7, g2));
    const g3 = env(t, .002, .25, .01, .9); osc('triangle', 55, t, 1, g3); }
};
function playSfx(x) {
  if (AE.ctx && SFX[x]) { if (AE.ctx.state !== 'running') AE.ctx.resume().catch(() => {}); try { SFX[x](AE.ctx.currentTime + .02); } catch (e) {} }
  const stg = $('#stage'), cls = 'fx-' + x;
  stg.classList.remove(cls); void stg.offsetWidth; stg.classList.add(cls);
  clearTimeout(playSfx['t' + x]); playSfx['t' + x] = setTimeout(() => stg.classList.remove(cls), 2100);
  if (x === 'drop') confetti();
}
function confetti() {
  const stg = $('#stage'), cols = ['#ff3df2', '#2de2ff', '#7cff01', '#ffd400', '#ff8a00', '#fff'];
  for (let i = 0; i < 46; i++) {
    const c = document.createElement('i'); c.className = 'confetti';
    c.style.left = Math.random() * 100 + '%'; c.style.background = cols[i % cols.length];
    c.style.setProperty('--dx', (Math.random() * 30 - 15) + 'cqw'); c.style.setProperty('--r', (Math.random() * 900 - 450) + 'deg'); c.style.setProperty('--t', (1.8 + Math.random() * 1.4) + 's');
    c.style.animationDelay = Math.random() * .4 + 's';
    stg.appendChild(c); setTimeout(() => c.remove(), 4000);
  }
}

/* reakcije publike */
const RX = ['🔥', '❤️', '😂', '👏', '🙌', '💃', '🤯'];
function floatRx(id, e) {
  const stg = $('#stage'), el = (st.cur && st.cur.id === id) ? $('#djslot .fig') : figs.get(id);
  const sr = stg.getBoundingClientRect();
  let x = 50, y = 60;
  if (el) { const r = el.getBoundingClientRect(); x = (r.left + r.width / 2 - sr.left) / sr.width * 100; y = (r.top + r.height * .15 - sr.top) / sr.height * 100; }
  const s = document.createElement('span'); s.textContent = e;
  s.style.left = x + '%'; s.style.top = y + '%'; s.style.setProperty('--dx', (Math.random() * 40 - 20) + 'px');
  $('#rxl').appendChild(s); setTimeout(() => s.remove(), 2300);
}

/* ---------------- YouTube player ---------------- */
let ytLoadAt = 0, ytStart = 0, ytOk = false, ytSeekAt = 0, ytPlayAt = 0, ytMetaAt = 0;
let player = null, pReady = false, ytK = null, mpK = null, metaK = null, muted = LS.get('muted', false), vol = LS.get('vol', 80), checkT = 0, grabbed = false;
let aonly = LS.get('aonly', false);
function loadYT() {
  window.onYouTubeIframeAPIReady = () => {
    player = new YT.Player('yt', {
      host: 'https://www.youtube.com', width: '100%', height: '100%',
      playerVars: { playsinline: 1, controls: 0, disablekb: 1, rel: 0, fs: 0, iv_load_policy: 3, modestbranding: 1, origin: location.origin },
      events: {
        onReady: () => { pReady = true; try { player.setVolume(vol); muted ? player.mute() : player.unMute(); } catch (e) {} syncPlayer(); },
        onStateChange: e => { if (e.data === 1) onPlaying(); },
        onError: e => { if (st.cur && st.cur.s === 'yt' && ytK === st.cur.k && [2, 5, 100, 101, 150].includes(e.data)) { if (amHost) { sysMsg('Ova pjesma se ne može pustiti, ide sljedeća'); advance(); } else pub({ t: 'bad', id: ME.id, k: st.cur.k, code: e.data }); } }
      }
    });
  };
  const s = document.createElement('script');
  s.src = 'https://www.youtube.com/iframe_api';
  s.onerror = () => toast('YouTube se ne može učitati. MP3 pjesme i dalje rade.');
  document.head.append(s);
}
function onPlaying() {
  if (!st.cur || st.cur.s !== 'yt' || ytK !== st.cur.k) return;
  let d = 0, ti = '';
  try { d = Math.round(player.getDuration() || 0); ti = (player.getVideoData() || {}).title || ''; } catch (e) {}
  if (!ytOk) d = 0;   // dok ne znamo da ide prava pjesma (a ne reklama), ne javljaj trajanje
  if (ti && !st.cur.ti) { st.cur.ti = ti; renderNow(); }
  if (st.cur.id === ME.id) {
    const p = playlist.find(x => x.v === st.cur.vid);
    if (p && ((!p.t && ti) || (!p.d && d))) { if (ti && !p.t) p.t = ti; if (d && !p.d) p.d = d; savePL(); renderPL(); }
  }
  if (((d > (st.cur.d || 0) + 2) || (ti && !st.cur.ti)) && (metaK !== st.cur.k || Date.now() - ytMetaAt > 5000)) {
    metaK = st.cur.k; ytMetaAt = Date.now();
    if (amHost) { if (d > (st.cur.d || 0)) st.cur.d = d; broadcast(); } else pub({ t: 'meta', k: st.cur.k, d, ti });
  }
}
function syncPlayer() {
  const stg = $('#stage'), c = st.cur;
  stg.classList.toggle('has-track', !!c);
  stg.classList.toggle('mode-mp3', !!c && c.s === 'mp3');
  stg.classList.toggle('mode-yt', !!c && c.s === 'yt');
  if (!joined) return;
  const pos = posOf(c);
  // YouTube
  if (pReady) try {
    if (!c || c.s !== 'yt') { if (ytK) { player.stopVideo(); ytK = null; } }
    else if (pos < 0) { clearTimeout(checkT); checkT = setTimeout(syncPlayer, -pos * 1000 + 30); }
    else if (ytK !== c.k) { ytK = c.k; ytLoadAt = Date.now(); ytStart = pos; ytOk = false; player.loadVideoById({ videoId: c.vid, startSeconds: pos }); muted ? player.mute() : player.unMute(); }
    else {
      // Dok traje reklama ne diramo player: svako premotavanje ili ponovno pokretanje može dovesti novu reklamu.
      const ps = player.getPlayerState(), now = Date.now();
      let t = 0, dur = 0; try { t = player.getCurrentTime() || 0; dur = player.getDuration() || 0; } catch (e) {}
      const durOk = c.d ? Math.abs(dur - c.d) <= 4 : true;
      if (ps === 1 && durOk && t >= ytStart - 1.5) ytOk = true;         // ide prava pjesma
      if (ps === 1 && c.d && dur > 0 && Math.abs(dur - c.d) > 4) ytOk = false;   // reklama usred pjesme
      const live = !c.d || pos < c.d - 1;
      if (ytOk && live) {
        if (ps === 1 && Math.abs(t - pos) > 3 && now - ytSeekAt > 10000) { ytSeekAt = now; player.seekTo(pos, true); }
        else if ((ps === 2 || ps === 5 || ps === -1) && now - ytPlayAt > 5000) { ytPlayAt = now; player.playVideo(); }
      } else if (!ytOk && live && (ps === 2 || ps === 5) && now - ytLoadAt > 4000 && now - ytPlayAt > 8000) { ytPlayAt = now; player.playVideo(); }
    }
    $('#stage').classList.toggle('ytwait', !!c && c.s === 'yt' && !ytOk && Date.now() - ytLoadAt > 1500);
  } catch (e) {}
  // MP3
  if (AE.ctx) try {
    const el = AE.el;
    if (!c || c.s !== 'mp3') { if (mpK) { el.pause(); mpK = null; } }
    else if (pos < 0) { if (mpK !== c.k) { mpK = c.k; el.src = c.vid; el.load(); } clearTimeout(checkT); checkT = setTimeout(syncPlayer, -pos * 1000 + 30); }
    else {
      if (mpK !== c.k) { mpK = c.k; el.src = c.vid; el.load(); }
      if (c.d && pos > c.d) { el.pause(); return; }
      if (el.readyState >= 1 && Math.abs(el.currentTime - pos) > .45) el.currentTime = pos;
      if (el.paused) { if (AE.ctx.state !== 'running') AE.ctx.resume().catch(() => {}); el.play().catch(() => {}); }
      applyFx();
    }
  } catch (e) {}
  updateCover();
}
function setSound(m) {
  muted = m; LS.set('muted', m);
  try { if (pReady) { if (m) player.mute(); else { player.unMute(); player.setVolume(vol); if (st.cur && st.cur.s === 'yt') player.playVideo(); } } } catch (e) {}
  if (!m && joined) initAudio();
  setMaster();
  $('#sound').classList.toggle('off', m);
  $('#sound').innerHTML = m
    ? '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 5M22 9l-5 5"/></svg>'
    : '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19.5 6a9 9 0 0 1 0 12"/></svg>';
}
function setAonly(v) { aonly = v; LS.set('aonly', v); $('#stage').classList.toggle('aonly', v); $('#aonly').classList.toggle('on', v); }
function updateCover() {
  const c = st.cur;
  $('#coverTi').textContent = c ? (c.ti || 'Pjesma') : '';
  $('#coverSrc').textContent = c ? (c.s === 'mp3' ? 'MP3 · ' + nameOf(c.id) : 'Samo audio · ' + nameOf(c.id)) : '';
  const v = $('#vinyl i'), bg = c && c.s === 'yt' ? `url(https://i.ytimg.com/vi/${encodeURIComponent(c.vid)}/mqdefault.jpg)` : '';
  if (v.dataset.bg !== bg) { v.dataset.bg = bg; v.style.backgroundImage = bg || ''; }
}

/* vizualizer na LED ekranu + svjetla prema basu */
function vizLoop() {
  requestAnimationFrame(vizLoop);
  const stg = $('#stage'), c = st.cur, cv = $('#viz');
  const show = c && (c.s === 'mp3' || aonly) && stg.classList.contains('playing');
  const live = !!(c && c.s === 'mp3' && AE.ctx && AE.el && !AE.el.paused);
  stg.classList.toggle('live', live);
  if (!show) return;
  const W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
  if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const g = cv.getContext('2d'), n = 40; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  let vals = [];
  if (live) { AE.an.getByteFrequencyData(AE.bins); for (let i = 0; i < n; i++) vals.push(AE.bins[Math.floor(Math.pow(i / n, 1.6) * AE.bins.length * .85)] / 255); }
  else { const t = performance.now() / 1000, beat = Math.pow(Math.abs(Math.sin(t * Math.PI / .48)), 6); for (let i = 0; i < n; i++) vals.push(Math.max(.05, (.35 + .35 * Math.sin(t * 3 + i * .55) * Math.sin(t * 1.3 + i * .21)) * (1 - i / n * .5) + beat * .35 * (1 - i / n))); }
  if (live) { const bass = (vals[0] + vals[1] + vals[2]) / 3; stg.style.setProperty('--pulse', Math.max(0, (bass - .45) / .55).toFixed(3)); }
  const bw = W / n, grad = g.createLinearGradient(0, H, 0, 0); grad.addColorStop(0, '#ff3df2'); grad.addColorStop(1, '#2de2ff');
  g.fillStyle = grad; g.globalAlpha = .85;
  vals.forEach((v, i) => { const h = Math.max(2, v * H * .78); g.fillRect(i * bw + bw * .18, H - h, bw * .64, h); });
  g.globalAlpha = .18; vals.forEach((v, i) => { const h = v * H * .25; g.fillRect(i * bw + bw * .18, 0, bw * .64, h); });
  g.globalAlpha = 1;
}

/* ---------------- prikaz ---------------- */
let rq = 0;
function dirty() { if (!rq) rq = requestAnimationFrame(() => { rq = 0; render(); }); }
function render() { renderStage(); renderNow(); renderQueue(); renderHist(); $('#cnt').textContent = joined ? all().length : 0; }

const ROWS = [{ y: 71, s: .64, n: 6 }, { y: 79, s: .76, n: 7 }, { y: 88.5, s: .88, n: 7 }, { y: 99, s: 1, n: 6 }];
const SLOTS = [];
ROWS.forEach((r, ri) => { for (let j = 0; j < r.n; j++) { const x = 9 + (j + .5) / r.n * 82 + (ri % 2 ? 2.5 : -2.5); SLOTS.push({ x, y: r.y, s: r.s, ri, z: 10 + ri, c: Math.abs(x - 50) }); } });
SLOTS.sort((a, b) => b.ri - a.ri || a.c - b.c);
const figs = new Map();
let djKey = '';
function renderStage() {
  const stage = $('#stage'), crowd = $('#crowd');
  const c = st.cur;
  stage.classList.toggle('playing', !!c && Date.now() >= c.lat);
  const dj = c ? mem(c.id) : null;
  const key = dj ? dj.id + ':' + dj.a + ':' + dj.n : '';
  if (key !== djKey) {
    djKey = key;
    $('#djslot').innerHTML = dj ? `<div class="fig dj${dj.id === ME.id ? ' me' : ''}"><span class="nm">${esc(dj.n)}</span>${avatarSVG(dj.a, true)}</div>` : '';
  }
  const aud = joined ? all().filter(m => !c || m.id !== c.id).sort((a, b) => less(a, b) ? -1 : 1) : [];
  const keep = new Set();
  aud.slice(0, SLOTS.length).forEach((m, i) => {
    const sl = SLOTS[i]; keep.add(m.id);
    let el = figs.get(m.id);
    if (!el || el.dataset.a !== String(m.a)) {
      if (el) el.remove();
      el = document.createElement('div');
      el.className = 'fig enter'; el.dataset.a = String(m.a);
      el.innerHTML = `<span class="nm"></span>${avatarSVG(m.a)}`;
      el.style.setProperty('--d', -(hash(m.id) % 480) / 1000 + 's');
      el.addEventListener('click', () => { el.classList.add('shownm'); setTimeout(() => el.classList.remove('shownm'), 2500); });
      el.addEventListener('animationend', () => el.classList.remove('enter'), { once: true });
      figs.set(m.id, el); crowd.appendChild(el);
    }
    el.querySelector('.nm').textContent = m.id === ME.id ? m.n + ' (ti)' : m.n;
    el.style.setProperty('--x', sl.x); el.style.setProperty('--y', sl.y); el.style.setProperty('--s', sl.s); el.style.setProperty('--z', sl.z);
    el.classList.toggle('me', m.id === ME.id);
    const v = c && m.v && m.v.k === c.k ? m.v.val : 0;
    el.classList.toggle('woot', v > 0); el.classList.toggle('meh', v < 0);
  });
  for (const [id, el] of figs) if (!keep.has(id)) { el.remove(); figs.delete(id); }
  const extra = aud.length - SLOTS.length;
  $('#more').textContent = extra > 0 ? '+' + extra + ' u publici' : '';
}
function renderNow() {
  const c = st.cur, v = votes();
  $('#npTitle').textContent = c ? (c.ti || 'Učitava se…') : 'Tišina u klubu';
  $('#npDj').innerHTML = c ? `DJ <b>${esc(nameOf(c.id))}</b>${c.id === ME.id ? ' (ti)' : ''}${c.s === 'mp3' ? ' · MP3' : ''}` : (st.wl.length ? 'DJ se sprema…' : 'Niko ne pušta');
  $('#wc').textContent = v.woot; $('#mc').textContent = v.meh;
  const mine = c && c.id === ME.id;
  $('#woot').disabled = $('#meh').disabled = !c || mine;
  $('#grab').disabled = !c || mine;
  $('#woot').classList.toggle('on', !!(myVote && c && myVote.k === c.k && myVote.val > 0));
  $('#meh').classList.toggle('on', !!(myVote && c && myVote.k === c.k && myVote.val < 0));
  $('#grab').classList.toggle('on', grabbed);
  $('#skip').hidden = !mine;
  const pnl = $('#djpanel'), wasHidden = pnl.hidden;
  pnl.hidden = !mine;
  if (mine) { pnl.classList.toggle('yt', c.s !== 'mp3'); $('#fxnote').textContent = c.s === 'mp3' ? 'Svi čuju tvoje efekte' : 'EQ i pitch rade na MP3 pjesmama. Zvučni efekti rade uvijek.'; if (wasHidden) fillFxUI(); }
  const qb = $('#qbtn'), qi = $('#qinfo'), pos = st.wl.indexOf(ME.id);
  qb.classList.toggle('in', wantQ && !mine); qb.classList.toggle('dj', !!mine);
  if (mine) { qb.textContent = 'Siđi s pulta'; qi.innerHTML = 'Ti si DJ. Kad pjesma završi, ideš na kraj reda.'; }
  else if (wantQ) { qb.textContent = 'Izađi iz reda'; qi.innerHTML = pos >= 0 ? `Ti si <b>${pos + 1}.</b> u redu` : 'Ulaziš u red…'; }
  else { qb.textContent = 'Uđi u red za DJ-a'; qi.innerHTML = 'Kad dođe tvoj red, pušta se prva pjesma iz tvoje liste.'; }
  $('#wlc').textContent = st.wl.length || '';
  renderFxChips();
}
function renderFxChips() {
  const c = st.cur, el = $('#fxchips');
  if (!c || c.s !== 'mp3' || !c.fx) { el.innerHTML = ''; return; }
  const f = c.fx, ch = [], sg = v => (v > 0 ? '+' : '') + v;
  if (f.p) ch.push('Pitch ' + sg(f.p) + '%');
  if (f.b) ch.push('Bas ' + sg(f.b));
  if (f.m) ch.push('Sredina ' + sg(f.m));
  if (f.h) ch.push('Visoki ' + sg(f.h));
  if (f.f < -3) ch.push('Filter LP'); else if (f.f > 3) ch.push('Filter HP');
  if (f.e) ch.push('Eho ' + f.e + '%');
  el.innerHTML = ch.map(x => `<span>${x}</span>`).join('');
}
function progress() {
  const c = st.cur;
  if (!c) { $('#pbar').style.width = '0'; $('#ptime').textContent = '0:00 / 0:00'; return; }
  const p = Math.max(0, posOf(c));
  $('#pbar').style.width = c.d ? Math.min(100, p / c.d * 100) + '%' : '0';
  $('#ptime').textContent = fmt(p) + ' / ' + (c.d ? fmt(c.d) : '–:––');
  $('#stage').classList.toggle('playing', Date.now() >= c.lat);
}
const mini = a => `<span class="mini">${avatarSVG(a)}</span>`;
const thumb = (s, v) => s === 'mp3' ? '<span class="thumb mp3">♪</span>' : `<img class="thumb" loading="lazy" alt="" src="https://i.ytimg.com/vi/${esc(v)}/mqdefault.jpg">`;
function renderQueue() {
  const ul = $('#wl'); let h = '';
  if (st.cur) { const d = mem(st.cur.id); h += `<li class="dj${st.cur.id === ME.id ? ' me' : ''}"><span class="n">♪</span>${mini(d ? d.a : 0)}<span class="tx"><b>${esc(nameOf(st.cur.id))}</b><small>${esc(st.cur.ti || 'pušta')}</small></span><span class="tag">DJ</span></li>`; }
  st.wl.forEach((id, i) => { const m = mem(id); if (!m) return; h += `<li class="${id === ME.id ? 'me' : ''}"><span class="n">${i + 1}</span>${mini(m.a)}<span class="tx"><b>${esc(m.n)}${id === ME.id ? ' (ti)' : ''}</b><small>${esc(m.nx && m.nx.t ? m.nx.t : 'čeka red')}</small></span>${i === 0 ? '<span class="tag g">sljedeći</span>' : ''}</li>`; });
  ul.innerHTML = h || '<li class="empty" style="background:none;border:0;justify-content:center">Red je prazan. Budi prvi DJ!</li>';
}
function renderPL() {
  const ul = $('#pl');
  $('#plc').textContent = playlist.length || '';
  if (!playlist.length) { ul.innerHTML = '<li class="empty" style="background:none;border:0;justify-content:center">Još nemaš pjesama. Zalijepi YouTube link ili dodaj MP3.</li>'; return; }
  const first = playlist.findIndex(p => !p.up);
  ul.innerHTML = playlist.map((p, i) => `<li class="${p.up ? 'up' : ''}">${thumb(p.s, p.v)}<span class="tx"><b>${esc(p.t || (p.s === 'mp3' ? 'MP3' : 'YouTube video'))}</b><small>${p.s === 'mp3' ? 'MP3 · ' : ''}${i === first ? 'ide sljedeća' : (p.d ? fmt(p.d) : '')}</small></span>${p.up ? '' : (i ? `<button class="ib" data-up="${i}" title="Na vrh" aria-label="Na vrh">↑</button>` : '') + `<button class="ib" data-del="${i}" title="Obriši" aria-label="Obriši">✕</button>`}</li>`).join('');
}
function renderHist() {
  $('#hist').innerHTML = st.hist.length ? st.hist.map((h, i) => `<li>${thumb(h.s, h.vid)}<span class="tx"><b>${esc(h.ti)}</b><small>${esc(h.n)} · 🔥 ${h.w | 0} · 👎 ${h.m | 0}</small></span><button class="ib" data-take="${i}" title="Uzmi u moje pjesme" aria-label="Uzmi">＋</button></li>`).join('')
    : '<li class="empty" style="background:none;border:0;justify-content:center">Još ništa nije puštano.</li>';
}

/* DJ pult: klizači */
let fxTouched = 0, fxSendT = 0, fxLastSend = 0;
const FXK = ['b', 'm', 'h', 'p', 'f', 'e'];
function fxLabel(k, v) { if (k === 'p') return (v > 0 ? '+' : '') + v + '%'; if (k === 'f') return v < -3 ? 'LP ' + (-v) : v > 3 ? 'HP ' + v : 'isklj.'; if (k === 'e') return v + ''; return (v > 0 ? '+' : '') + v; }
function fillFxUI() { const f = (st.cur && st.cur.fx) || FX0; FXK.forEach(k => { const i = $('#fx-' + k); if (i) { i.value = f[k] || 0; $('#fv-' + k).textContent = fxLabel(k, f[k] || 0); } }); }
function onFxInput() {
  const c = st.cur; if (!c || c.id !== ME.id) return;
  const fx = {}; FXK.forEach(k => { fx[k] = +$('#fx-' + k).value; $('#fv-' + k).textContent = fxLabel(k, fx[k]); });
  if (Math.abs(fx.f) <= 3 && fx.f !== 0) { /* blizu sredine = isključeno */ }
  fxTouched = Date.now();
  setFx(fx); applyFx(); renderFxChips();
  const send = () => { fxLastSend = Date.now(); if (amHost) broadcast(); else pub({ t: 'fx', id: ME.id, k: c.k, fx: c.fx }); };
  clearTimeout(fxSendT);
  if (Date.now() - fxLastSend > 140) send(); else fxSendT = setTimeout(send, 140);
}

/* chat */
let unread = 0;
function addLine(html, cls) {
  const box = $('#msgs'), stick = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
  const d = document.createElement('div'); d.className = 'msg ' + (cls || ''); d.innerHTML = html; box.appendChild(d);
  while (box.children.length > 120) box.firstChild.remove();
  if (stick) box.scrollTop = box.scrollHeight;
  if (!$('#t-chat').classList.contains('on') && cls !== 'sys') { unread++; $('#chc').textContent = unread; }
}
function sysMsg(html) { if (joined) addLine(`<span>${html}</span>`, 'sys'); }
function addMsg(o, me) { addLine(`${mini(o.a | 0)}<div class="bb"><b>${esc(String(o.n || '').slice(0, 16))}</b>${esc(String(o.x || '').slice(0, 200))}</div>`, me ? 'me' : ''); }

/* ---------------- YouTube link ---------------- */
function ytId(s) {
  s = (s || '').trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s.startsWith('http') ? s : 'https://' + s);
    if (/youtu\.be$/.test(u.hostname)) return (u.pathname.split('/')[1] || '').slice(0, 11) || null;
    if (/youtube\.com$|youtube-nocookie\.com$/.test(u.hostname)) {
      if (u.searchParams.get('v')) return u.searchParams.get('v').slice(0, 11);
      const m = u.pathname.match(/\/(shorts|embed|live|v)\/([\w-]{11})/); if (m) return m[2];
    }
  } catch (e) {}
  const m = s.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/); return m ? m[1] : null;
}
async function addSong(raw) {
  const v = ytId(raw);
  if (!v) { toast('To nije YouTube link'); return false; }
  if (playlist.some(p => p.v === v)) { toast('Ta pjesma je već u tvojoj listi'); return false; }
  const item = { s: 'yt', v, t: '', d: 0 };
  playlist.push(item); savePL(); renderPL(); hello();
  toast('Pjesma dodana');
  try {
    const r = await fetch('https://noembed.com/embed?url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + v));
    const j = await r.json();
    if (j && j.title) { item.t = String(j.title).slice(0, 140); savePL(); renderPL(); hello(); }
  } catch (e) {}
  return true;
}

/* ---------------- MP3 (Supabase spremište "dj") ---------------- */
const loadScript = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.append(s); });
async function ensureBash() {
  for (let i = 0; i < 25 && !window.Bash; i++) await new Promise(r => setTimeout(r, 120));
  if (window.Bash) return window.Bash;
  if (!window.supabase) await loadScript('../assets/vendor/supabase-js-2.120.0.min.js');
  if (!window.BASH_SUPABASE) await loadScript('../assets/js/supabase-config.js?v=1');
  if (!window.Bash) await loadScript('../assets/js/auth.js?v=3');
  return window.Bash;
}
function fileDuration(file) {
  return new Promise(res => {
    const a = new Audio(), u = URL.createObjectURL(file); let done = false;
    const fin = d => { if (done) return; done = true; URL.revokeObjectURL(u); res(d); };
    a.preload = 'metadata'; a.onloadedmetadata = () => fin(isFinite(a.duration) ? Math.round(a.duration) : 0); a.onerror = () => fin(0);
    setTimeout(() => fin(0), 6000); a.src = u;
  });
}
async function addMp3s(files) {
  let B;
  try { B = await ensureBash(); } catch (e) { toast('Veza sa serverom nije dostupna'); return; }
  const m = B && B.sb ? await B.me().catch(() => null) : null;
  const uidS = m && (m.user ? m.user.id : m.id);
  if (!uidS) { toast('Za MP3 se prijavi na bashlab nalog'); setTimeout(() => { location.href = (B && B.RACUN || '../racun/') + '?next=' + encodeURIComponent(location.pathname + location.search); }, 1400); return; }
  for (const f of files) {
    if (!/^audio\//.test(f.type) && !/\.(mp3|m4a|aac|ogg|wav|flac)$/i.test(f.name)) { toast(f.name + ' nije audio fajl'); continue; }
    if (f.size > 20 * 1024 * 1024) { toast(f.name + ' je veći od 20 MB'); continue; }
    const t = f.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim().slice(0, 140);
    const item = { s: 'mp3', v: '', t, d: 0, up: true };
    playlist.push(item); renderPL();
    try {
      item.d = await fileDuration(f);
      const ext = (f.name.match(/\.([a-z0-9]{2,4})$/i) || [, 'mp3'])[1].toLowerCase();
      const slug = t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'pjesma';
      const path = `${uidS}/${Date.now()}-${slug}.${ext}`;
      const { error } = await B.sb.storage.from('dj').upload(path, f, { contentType: f.type || 'audio/mpeg', cacheControl: '31536000', upsert: false });
      if (error) throw error;
      item.v = B.sb.storage.from('dj').getPublicUrl(path).data.publicUrl; item.p = path; delete item.up;
      savePL(); renderPL(); hello(); toast('MP3 dodan: ' + t);
    } catch (e) {
      playlist.splice(playlist.indexOf(item), 1); renderPL();
      const msg = String((e && e.message) || e);
      toast(/bucket|not found/i.test(msg) ? 'MP3 spremište još nije podešeno' : /row-level|policy|permission/i.test(msg) ? 'Nemaš dozvolu za slanje MP3' : 'Slanje nije uspjelo: ' + msg.slice(0, 60));
    }
  }
}
async function removeMp3File(p) {
  try { const B = await ensureBash(); const m = await B.me(); const id = m && (m.user ? m.user.id : m.id); if (id && p.startsWith(id + '/')) await B.sb.storage.from('dj').remove([p]); } catch (e) {}
}

/* ---------------- akcije ---------------- */
function vote(val) {
  if (!st.cur || st.cur.id === ME.id) return;
  myVote = myVote && myVote.k === st.cur.k && myVote.val === val ? null : { k: st.cur.k, val };
  hello(); dirty();
}
function toggleQueue() {
  const mine = st.cur && st.cur.id === ME.id;
  if (!wantQ && !nextTrack()) { toast('Prvo dodaj bar jednu pjesmu'); showTab('pjesme'); setTimeout(() => $('#url').focus(), 50); return; }
  wantQ = !wantQ;
  if (mine && !wantQ) toast('Sišao si s pulta');
  else toast(wantQ ? 'Ušao si u red' : 'Izašao si iz reda');
  hello(); if (amHost) hostTick(true); dirty();
}
function showTab(t) {
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('on', x.id === 't-' + t));
  if (t === 'chat') { unread = 0; $('#chc').textContent = ''; const b = $('#msgs'); b.scrollTop = b.scrollHeight; }
}
function takeTrack(o) {
  if (!o || !o.v) return;
  if (playlist.some(p => p.v === o.v)) { toast('Već je u tvojim pjesmama'); return false; }
  playlist.push({ s: o.s === 'mp3' ? 'mp3' : 'yt', v: o.v, t: o.t || '', d: o.d || 0 }); savePL(); renderPL(); hello(); toast('Dodano u tvoje pjesme'); return true;
}

function join() {
  const n = $('#nick').value.trim().replace(/\s+/g, ' ').slice(0, 16);
  if (!n) { toast('Upiši nadimak'); $('#nick').focus(); return; }
  ME.n = n; LS.set('name', n); LS.set('av', ME.a);
  ROOM = cleanRoom($('#room').value) || 'bashlab'; LS.set('room', ROOM);
  if (cleanRoom(qs.get('soba')) !== ROOM) history.replaceState(null, '', ROOM === 'bashlab' ? location.pathname : '?soba=' + ROOM);
  $('#roomName').textContent = '#' + ROOM;
  TOPIC = 'bashdj/v1/r/' + ROOM;
  ME.s = Date.now(); joined = true; joinedAt = Date.now();
  $('#welcome').classList.add('hide');
  initAudio();       // dodir na "Uđi" otključava zvuk (i za MP3 i za efekte)
  setSound(false);
  try { if (pReady) { player.unMute(); player.setVolume(vol); } } catch (e) {}
  if (typeof BUS === 'undefined') { toast('Veza nije dostupna'); return; }
  BUS.init(); BUS.sub(TOPIC, onMsg);
  BUS.whenReady(() => { hello(); pub({ t: 'ask', id: ME.id }); });
  sysMsg(`Dobro došao u <b>#${esc(ROOM)}</b>`);
  setInterval(tick, 1000);
  dirty();
}
window.onNetState = (ok) => { $('#net').classList.toggle('ok', ok > 0); $('#net').title = ok > 0 ? 'Povezano' : 'Povezivanje…'; };

/* ---------------- start ---------------- */
function initUI() {
  const g = $('#avgrid');
  g.innerHTML = AV.map((a, i) => `<button type="button" data-av="${i}" title="${esc(a.nm)}" aria-label="${esc(a.nm)}"${i === ME.a ? ' class="on"' : ''}>${avatarSVG(i)}</button>`).join('');
  g.addEventListener('click', e => { const b = e.target.closest('[data-av]'); if (!b) return; ME.a = +b.dataset.av; g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); });
  $('#nick').value = ME.n; $('#room').value = ROOM;
  $('#enter').addEventListener('click', join);
  $('#nick').addEventListener('keydown', e => { if (e.key === 'Enter') join(); });
  $('#room').addEventListener('keydown', e => { if (e.key === 'Enter') join(); });

  $('#woot').onclick = () => vote(1);
  $('#meh').onclick = () => vote(-1);
  $('#grab').onclick = () => { if (!st.cur) return; takeTrack({ s: st.cur.s, v: st.cur.vid, t: st.cur.ti, d: st.cur.d }); grabbed = true; dirty(); };
  $('#skip').onclick = () => { if (!st.cur || st.cur.id !== ME.id) return; if (amHost) advance(); else pub({ t: 'skip', id: ME.id, k: st.cur.k }); toast('Preskačeš svoju pjesmu'); };
  $('#qbtn').onclick = toggleQueue;
  $('#sound').onclick = () => setSound(!muted);
  $('#aonly').onclick = () => { setAonly(!aonly); toast(aonly ? 'Samo audio: video je sakriven' : 'Video je uključen'); };
  $('#vol').value = vol;
  $('#vol').oninput = e => { vol = +e.target.value; LS.set('vol', vol); try { if (pReady) player.setVolume(vol); } catch (er) {} setMaster(); if (muted && vol > 0) setSound(false); };
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => showTab(b.dataset.tab));

  // DJ pult
  FXK.forEach(k => $('#fx-' + k).addEventListener('input', onFxInput));
  $('#fx-f').addEventListener('dblclick', () => { $('#fx-f').value = 0; onFxInput(); });
  $('#fxreset').onclick = () => { FXK.forEach(k => $('#fx-' + k).value = 0); onFxInput(); };
  $('#djpanel').addEventListener('click', e => {
    const b = e.target.closest('[data-sfx]'); if (!b || !st.cur || st.cur.id !== ME.id) return;
    const l = lastSfx.get(ME.id) || 0; if (Date.now() - l < 350) return; lastSfx.set(ME.id, Date.now());
    initAudio(); playSfx(b.dataset.sfx); pub({ t: 'sfx', id: ME.id, x: b.dataset.sfx });
  });
  // reakcije
  $('#rxbar').addEventListener('click', e => {
    const b = e.target.closest('[data-rx]'); if (!b || !joined) return;
    const l = lastSfx.get('rx' + ME.id) || 0; if (Date.now() - l < 300) return; lastSfx.set('rx' + ME.id, Date.now());
    floatRx(ME.id, b.dataset.rx); pub({ t: 'rx', id: ME.id, e: b.dataset.rx });
  });

  $('#addf').addEventListener('submit', async e => { e.preventDefault(); const i = $('#url'); if (await addSong(i.value)) i.value = ''; });
  $('#url').addEventListener('input', () => {
    const v = $('#url').value.trim();
    $('#ytsearch').href = v && !ytId(v) ? 'https://www.youtube.com/results?search_query=' + encodeURIComponent(v) : 'https://www.youtube.com';
  });
  $('#mp3btn').onclick = () => $('#mp3in').click();
  $('#mp3in').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) addMp3s(f); };
  $('#pl').addEventListener('click', e => {
    const up = e.target.closest('[data-up]'), del = e.target.closest('[data-del]');
    if (up) { const i = +up.dataset.up; const [p] = playlist.splice(i, 1); playlist.unshift(p); }
    else if (del) {
      const [p] = playlist.splice(+del.dataset.del, 1);
      if (p && p.s === 'mp3' && p.p) removeMp3File(p.p);
      if (!nextTrack() && wantQ && !(st.cur && st.cur.id === ME.id)) { wantQ = false; toast('Lista je prazna, izašao si iz reda'); }
    }
    else return;
    savePL(); renderPL(); hello(); dirty();
  });
  $('#hist').addEventListener('click', e => {
    const b = e.target.closest('[data-take]'); if (!b) return;
    const h = st.hist[+b.dataset.take]; if (h) takeTrack({ s: h.s, v: h.vid, t: h.ti, d: h.d });
  });
  $('#chatf').addEventListener('submit', e => {
    e.preventDefault(); const i = $('#chatin'), x = i.value.trim().slice(0, 200);
    if (!x || !joined) return;
    if (Date.now() - (window.__lastChat || 0) < 700) return; window.__lastChat = Date.now();
    const o = { t: 'chat', id: ME.id, n: ME.n, a: ME.a, x }; pub(o); addMsg(o, true); i.value = '';
  });
  $('#invite').onclick = async () => {
    const url = location.origin + location.pathname + '?soba=' + ROOM;
    try { if (navigator.share) { await navigator.share({ title: 'Bash DJ', text: 'Dođi u moj klub na Bash DJ', url }); return; } } catch (e) { return; }
    try { await navigator.clipboard.writeText(url); toast('Link sobe je kopiran'); } catch (e) { toast(url); }
  };
  addEventListener('pagehide', () => { if (joined) pub({ t: 'bye', id: ME.id }); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && AE.ctx && AE.ctx.state !== 'running') AE.ctx.resume().catch(() => {}); });
  setSound(muted); setAonly(aonly);
  renderPL(); render();
  setInterval(() => { if (joined) progress(); }, 500);
  requestAnimationFrame(vizLoop);
}
initUI();
loadYT();
})();
