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
let playlist = LS.get('pl', []);           // [{v, t, d}]
let wantQ = false, myVote = null;           // myVote = {k, val}
let joined = false, joinedAt = 0;
const members = new Map();                  // id -> {id,n,a,s,nx,q,v,seen}
let st = { wl: [], cur: null, hist: [] };   // cur.lat = lokalno vrijeme početka (ms)
let amHost = false, hostId = null, hostSeen = 0, offBest = -Infinity, lastBC = 0, lastHello = 0, lastCurK = null, rotatedK = null;

const nextTrack = () => playlist[0] ? { v: playlist[0].v, t: playlist[0].t || '', d: playlist[0].d || 0 } : null;
const selfRec = () => ({ id: ME.id, n: ME.n, a: ME.a, s: ME.s, nx: nextTrack(), q: wantQ, v: myVote, seen: Date.now() });
const mem = id => id === ME.id ? selfRec() : members.get(id);
const all = () => [selfRec(), ...members.values()];
const nameOf = id => { const m = mem(id); return m ? m.n : 'Neko'; };
const less = (a, b) => a.s < b.s || (a.s === b.s && a.id < b.id);
function votes() {
  const r = { woot: 0, meh: 0 }; if (!st.cur) return r;
  all().forEach(m => { if (m.v && m.v.k === st.cur.k && m.id !== st.cur.id) { if (m.v.val > 0) r.woot++; else r.meh++; } });
  return r;
}
const savePL = () => LS.set('pl', playlist);

/* ---------------- mreža ---------------- */
function pub(o) { if (joined && typeof BUS !== "undefined") BUS.pub(TOPIC, o); }
function hello() { lastHello = Date.now(); pub({ t: 'hi', id: ME.id, n: ME.n, a: ME.a, s: ME.s, nx: nextTrack(), q: wantQ, v: myVote }); }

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
        if (!st.cur.d && o.d > 0) { st.cur.d = +o.d; ch = true; }
        if (!st.cur.ti && o.ti) { st.cur.ti = String(o.ti).slice(0, 140); ch = true; }
        if (ch) broadcast();
      }
      break;
    case 'bad': if (amHost && st.cur && st.cur.k === o.k) { sysMsg('Ova pjesma se ne može pustiti, ide sljedeća'); advance(); } break;
    case 'skip': if (amHost && st.cur && st.cur.k === o.k && o.id === st.cur.id) advance(); break;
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
  st = { wl: Array.isArray(o.wl) ? o.wl : [], hist: Array.isArray(o.hist) ? o.hist : [], cur: o.cur ? Object.assign({}, o.cur, { lat: o.cur.at - offBest }) : null };
  if (Array.isArray(o.mem)) o.mem.forEach(x => { if (x && x.id && x.id !== ME.id && !members.has(x.id)) members.set(x.id, { id: x.id, n: String(x.n || 'Gost').slice(0, 16), a: x.a | 0, s: +x.s || 0, nx: null, q: false, v: null, seen: Date.now() - 6000 }); });
  curChanged(); dirty(); syncPlayer();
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
    cur: c ? { k: c.k, id: c.id, vid: c.vid, ti: c.ti, d: c.d, at: c.lat } : null,
    mem: all().map(m => ({ id: m.id, n: m.n, a: m.a, s: m.s })) });
  curChanged(); dirty(); syncPlayer();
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
    const el = now - st.cur.lat, dur = st.cur.d > 0 ? st.cur.d * 1000 : 15 * 60000;
    if (el > dur + 2500) { advance(); return; }
    const v = votes(), aud = A.length - 1;
    if (aud >= 2 && v.meh * 2 > aud) { sysMsg('Publika je rekla <b>meh</b>, ide sljedeći DJ'); advance(); return; }
  } else if (st.wl.length) { advance(); return; }
  if (ch || now - lastBC > 2000) broadcast();
}

function advance() {
  const now = Date.now(), A = all(), by = new Map(A.map(m => [m.id, m]));
  if (st.cur) {
    const v = votes(), p = by.get(st.cur.id);
    st.hist.unshift({ ti: st.cur.ti || 'YouTube video', n: p ? p.n : 'Neko', w: v.woot, m: v.meh, vid: st.cur.vid });
    st.hist = st.hist.slice(0, 20);
    if (p && p.q && p.nx && !st.wl.includes(p.id)) st.wl.push(p.id);   // DJ ide na kraj reda (u krug)
  }
  st.cur = null;
  while (st.wl.length) {
    const id = st.wl.shift(), m = by.get(id);
    if (m && m.q && m.nx && m.nx.v) { st.cur = { k: uid(), id, vid: m.nx.v, ti: m.nx.t || '', d: m.nx.d || 0, lat: now + 1500 }; break; }
  }
  broadcast();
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

/* ---------------- YouTube player ---------------- */
let player = null, pReady = false, loadedK = null, metaK = null, muted = LS.get('muted', false), vol = LS.get('vol', 80), checkT = 0, grabbed = false;
function loadYT() {
  window.onYouTubeIframeAPIReady = () => {
    player = new YT.Player('yt', {
      host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%',
      playerVars: { playsinline: 1, controls: 0, disablekb: 1, rel: 0, fs: 0, iv_load_policy: 3, modestbranding: 1, origin: location.origin },
      events: {
        onReady: () => { pReady = true; try { player.setVolume(vol); muted ? player.mute() : player.unMute(); } catch (e) {} syncPlayer(); },
        onStateChange: e => { if (e.data === 1) onPlaying(); },
        onError: e => { if (st.cur && loadedK === st.cur.k && [2, 5, 100, 101, 150].includes(e.data)) { if (amHost) { sysMsg('Ova pjesma se ne može pustiti, ide sljedeća'); advance(); } else pub({ t: 'bad', id: ME.id, k: st.cur.k, code: e.data }); } }
      }
    });
  };
  const s = document.createElement('script');
  s.src = 'https://www.youtube.com/iframe_api';
  s.onerror = () => toast('YouTube se ne može učitati. Provjeri internet.');
  document.head.append(s);
}
function onPlaying() {
  if (!st.cur || loadedK !== st.cur.k) return;
  let d = 0, ti = '';
  try { d = Math.round(player.getDuration() || 0); ti = (player.getVideoData() || {}).title || ''; } catch (e) {}
  if (ti && !st.cur.ti) { st.cur.ti = ti; renderNow(); }
  if (st.cur.id === ME.id) {     // zapamti naslov i trajanje u svojoj listi
    const p = playlist.find(x => x.v === st.cur.vid);
    if (p && ((!p.t && ti) || (!p.d && d))) { if (ti && !p.t) p.t = ti; if (d && !p.d) p.d = d; savePL(); renderPL(); }
  }
  if (metaK !== st.cur.k && ((d > 0 && !st.cur.d) || (ti && !st.cur.ti))) {
    metaK = st.cur.k;
    if (amHost) { if (!st.cur.d) st.cur.d = d; broadcast(); } else pub({ t: 'meta', k: st.cur.k, d, ti });
  }
}
function syncPlayer() {
  $('#stage').classList.toggle('has-track', !!st.cur);
  if (!pReady || !joined) return;
  const c = st.cur;
  try {
    if (!c) { if (loadedK) { player.stopVideo(); loadedK = null; } return; }
    const el = (Date.now() - c.lat) / 1000;
    if (el < 0) { clearTimeout(checkT); checkT = setTimeout(syncPlayer, -el * 1000 + 30); return; }
    if (loadedK !== c.k) {
      loadedK = c.k;
      player.loadVideoById({ videoId: c.vid, startSeconds: el });
      muted ? player.mute() : player.unMute();
      return;
    }
    const ps = player.getPlayerState();
    if (ps === 1) { const t = player.getCurrentTime(); if (Math.abs(t - el) > 2.5 && (!c.d || el < c.d - 1)) player.seekTo(el, true); }
    else if ((ps === 2 || ps === 5 || ps === -1) && (!c.d || el < c.d - 1)) { player.seekTo(el, true); player.playVideo(); }
  } catch (e) {}
}
function setSound(m) {
  muted = m; LS.set('muted', m);
  try { if (pReady) { if (m) player.mute(); else { player.unMute(); player.setVolume(vol); player.playVideo(); } } } catch (e) {}
  $('#sound').classList.toggle('off', m);
  $('#sound').innerHTML = m
    ? '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 5M22 9l-5 5"/></svg>'
    : '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19.5 6a9 9 0 0 1 0 12"/></svg>';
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
  // DJ
  const dj = c ? mem(c.id) : null;
  const key = dj ? dj.id + ':' + dj.a + ':' + dj.n : '';
  if (key !== djKey) {
    djKey = key;
    $('#djslot').innerHTML = dj ? `<div class="fig dj${dj.id === ME.id ? ' me' : ''}"><span class="nm">${esc(dj.n)}</span>${avatarSVG(dj.a, true)}</div>` : '';
  }
  // publika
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
  $('#npDj').innerHTML = c ? `DJ <b>${esc(nameOf(c.id))}</b>${c.id === ME.id ? ' (ti)' : ''}` : (st.wl.length ? 'DJ se sprema…' : 'Niko ne pušta');
  $('#wc').textContent = v.woot; $('#mc').textContent = v.meh;
  const mine = c && c.id === ME.id;
  $('#woot').disabled = $('#meh').disabled = !c || mine;
  $('#grab').disabled = !c || mine;
  $('#woot').classList.toggle('on', !!(myVote && c && myVote.k === c.k && myVote.val > 0));
  $('#meh').classList.toggle('on', !!(myVote && c && myVote.k === c.k && myVote.val < 0));
  $('#grab').classList.toggle('on', grabbed);
  $('#skip').hidden = !mine;
  // dugme za red
  const qb = $('#qbtn'), qi = $('#qinfo'), pos = st.wl.indexOf(ME.id);
  qb.classList.toggle('in', wantQ && !mine); qb.classList.toggle('dj', !!mine);
  if (mine) { qb.textContent = 'Siđi s pulta'; qi.innerHTML = 'Ti si DJ. Kad pjesma završi, ideš na kraj reda.'; }
  else if (wantQ) { qb.textContent = 'Izađi iz reda'; qi.innerHTML = pos >= 0 ? `Ti si <b>${pos + 1}.</b> u redu` : 'Ulaziš u red…'; }
  else { qb.textContent = 'Uđi u red za DJ-a'; qi.innerHTML = 'Kad dođe tvoj red, pušta se prva pjesma iz tvoje liste.'; }
  $('#wlc').textContent = st.wl.length || '';
}
function progress() {
  const c = st.cur;
  if (!c) { $('#pbar').style.width = '0'; $('#ptime').textContent = '0:00 / 0:00'; return; }
  const el = Math.max(0, (Date.now() - c.lat) / 1000);
  $('#pbar').style.width = c.d ? Math.min(100, el / c.d * 100) + '%' : '0';
  $('#ptime').textContent = fmt(el) + ' / ' + (c.d ? fmt(c.d) : '–:––');
  $('#stage').classList.toggle('playing', Date.now() >= c.lat);
}
const mini = a => `<span class="mini">${avatarSVG(a)}</span>`;
function renderQueue() {
  const ul = $('#wl'); let h = '';
  if (st.cur) { const d = mem(st.cur.id); h += `<li class="dj${st.cur.id === ME.id ? ' me' : ''}"><span class="n">♪</span>${mini(d ? d.a : 0)}<span class="tx"><b>${esc(nameOf(st.cur.id))}</b><small>${esc(st.cur.ti || 'pušta')}</small></span><span class="tag">DJ</span></li>`; }
  st.wl.forEach((id, i) => { const m = mem(id); if (!m) return; h += `<li class="${id === ME.id ? 'me' : ''}"><span class="n">${i + 1}</span>${mini(m.a)}<span class="tx"><b>${esc(m.n)}${id === ME.id ? ' (ti)' : ''}</b><small>${esc(m.nx && m.nx.t ? m.nx.t : 'čeka red')}</small></span>${i === 0 ? '<span class="tag g">sljedeći</span>' : ''}</li>`; });
  ul.innerHTML = h || '<li class="empty" style="background:none;border:0;justify-content:center">Red je prazan. Budi prvi DJ!</li>';
}
function renderPL() {
  const ul = $('#pl');
  $('#plc').textContent = playlist.length || '';
  if (!playlist.length) { ul.innerHTML = '<li class="empty" style="background:none;border:0;justify-content:center">Još nemaš pjesama. Zalijepi YouTube link gore.</li>'; return; }
  ul.innerHTML = playlist.map((p, i) => `<li><img class="thumb" loading="lazy" alt="" src="https://i.ytimg.com/vi/${esc(p.v)}/mqdefault.jpg"><span class="tx"><b>${esc(p.t || 'YouTube video')}</b><small>${i === 0 ? 'ide sljedeća' : (p.d ? fmt(p.d) : '')}</small></span>${i ? `<button class="ib" data-up="${i}" title="Na vrh" aria-label="Na vrh">↑</button>` : ''}<button class="ib" data-del="${i}" title="Obriši" aria-label="Obriši">✕</button></li>`).join('');
}
function renderHist() {
  $('#hist').innerHTML = st.hist.length ? st.hist.map(h => `<li><img class="thumb" loading="lazy" alt="" src="https://i.ytimg.com/vi/${esc(h.vid)}/mqdefault.jpg"><span class="tx"><b>${esc(h.ti)}</b><small>${esc(h.n)} · 🔥 ${h.w | 0} · 👎 ${h.m | 0}</small></span><button class="ib" data-take="${esc(h.vid)}" data-ti="${esc(h.ti)}" title="Uzmi u moje pjesme" aria-label="Uzmi">＋</button></li>`).join('')
    : '<li class="empty" style="background:none;border:0;justify-content:center">Još ništa nije puštano.</li>';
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
  const item = { v, t: '', d: 0 };
  playlist.push(item); savePL(); renderPL(); hello();
  toast('Pjesma dodana');
  try {
    const r = await fetch('https://noembed.com/embed?url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + v));
    const j = await r.json();
    if (j && j.title) { item.t = String(j.title).slice(0, 140); savePL(); renderPL(); hello(); }
  } catch (e) {}
  return true;
}

/* ---------------- akcije ---------------- */
function vote(val) {
  if (!st.cur || st.cur.id === ME.id) return;
  myVote = myVote && myVote.k === st.cur.k && myVote.val === val ? null : { k: st.cur.k, val };
  hello(); dirty();
}
function toggleQueue() {
  const mine = st.cur && st.cur.id === ME.id;
  if (!wantQ && !playlist.length) { toast('Prvo dodaj bar jednu pjesmu'); showTab('pjesme'); setTimeout(() => $('#url').focus(), 50); return; }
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
  setSound(false);   // dodir na "Uđi" otključava zvuk
  try { if (pReady) { player.unMute(); player.setVolume(vol); } } catch (e) {}
  if (typeof BUS === "undefined") { toast('Veza nije dostupna'); return; }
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
  $('#grab').onclick = () => {
    if (!st.cur) return;
    if (playlist.some(p => p.v === st.cur.vid)) { grabbed = true; toast('Već je u tvojim pjesmama'); dirty(); return; }
    playlist.push({ v: st.cur.vid, t: st.cur.ti || '', d: st.cur.d || 0 }); savePL(); renderPL(); hello(); grabbed = true; toast('Dodano u tvoje pjesme'); dirty();
  };
  $('#skip').onclick = () => { if (!st.cur || st.cur.id !== ME.id) return; if (amHost) advance(); else pub({ t: 'skip', id: ME.id, k: st.cur.k }); toast('Preskačeš svoju pjesmu'); };
  $('#qbtn').onclick = toggleQueue;
  $('#sound').onclick = () => setSound(!muted);
  $('#vol').value = vol;
  $('#vol').oninput = e => { vol = +e.target.value; LS.set('vol', vol); try { if (pReady) player.setVolume(vol); } catch (er) {} if (muted && vol > 0) setSound(false); };
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => showTab(b.dataset.tab));

  $('#addf').addEventListener('submit', async e => { e.preventDefault(); const i = $('#url'); if (await addSong(i.value)) i.value = ''; });
  $('#url').addEventListener('input', () => {
    const v = $('#url').value.trim();
    $('#ytsearch').href = v && !ytId(v) ? 'https://www.youtube.com/results?search_query=' + encodeURIComponent(v) : 'https://www.youtube.com';
  });
  $('#pl').addEventListener('click', e => {
    const up = e.target.closest('[data-up]'), del = e.target.closest('[data-del]');
    if (up) { const i = +up.dataset.up; const [p] = playlist.splice(i, 1); playlist.unshift(p); }
    else if (del) { playlist.splice(+del.dataset.del, 1); if (!playlist.length && wantQ && !(st.cur && st.cur.id === ME.id)) { wantQ = false; toast('Lista je prazna, izašao si iz reda'); } }
    else return;
    savePL(); renderPL(); hello(); dirty();
  });
  $('#hist').addEventListener('click', e => {
    const b = e.target.closest('[data-take]'); if (!b) return;
    if (playlist.some(p => p.v === b.dataset.take)) { toast('Već je u tvojim pjesmama'); return; }
    playlist.push({ v: b.dataset.take, t: b.dataset.ti || '', d: 0 }); savePL(); renderPL(); hello(); toast('Dodano u tvoje pjesme');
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
  setSound(muted);
  renderPL(); render();
  setInterval(() => { if (joined) progress(); }, 500);
}
initUI();
loadYT();
})();
