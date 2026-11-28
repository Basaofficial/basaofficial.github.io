/* bashlab · Ponuda — demo 03: saloni (frizerski salon i salon za nokte)
   Aplikacija klijenta + tablet u salonu. Stanje je lokalno (localStorage) i sinhronizuje se između kartica. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
if (!$('#salon')) return;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const km0 = n => Math.round(n).toLocaleString('de-DE') + ' KM';
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const pad = n => String(n).padStart(2, '0');
const NOW = () => new Date();
const hm = d => pad(d.getHours()) + ':' + pad(d.getMinutes());
const dk = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dp = k => new Date(k + 'T12:00:00');
const ic = n => `<svg class="i"><use href="#i-${n}"/></svg>`;
const DAYN = ['Ned', 'Pon', 'Uto', 'Sri', 'Čet', 'Pet', 'Sub'];
const DAYL = ['nedjelja', 'ponedjeljak', 'utorak', 'srijeda', 'četvrtak', 'petak', 'subota'];
const dlab = k => { const d = dp(k); return `${DAYN[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}.`; };
const tm = s => +s.slice(0, 2) * 60 + +s.slice(3, 5);          // "09:30" → 570
const ts = m => pad(Math.floor(m / 60)) + ':' + pad(m % 60);   // 570 → "09:30"
const dur = m => m >= 60 ? (m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`) : m + ' min';
const nowM = () => NOW().getHours() * 60 + NOW().getMinutes();
const narrow = () => matchMedia('(max-width:1080px)').matches;

let actx = null;
function beep(f = 880){
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume();
    const o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(.05, actx.currentTime); g.gain.exponentialRampToValueAtTime(.0001, actx.currentTime + .3);
    o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + .32); } catch (e) {}
}
function dToast(id, emoji, text){
  const host = document.getElementById(id); if (!host) return;
  $$('.dtoast', host).forEach(t => t.remove());
  const t = document.createElement('div'); t.className = 'dtoast'; t.innerHTML = `<i>${emoji}</i><span>${text}</span>`;
  host.appendChild(t); setTimeout(() => t.remove(), 3600);
}

/* =====================================================================
   PODACI — dva salona
   ===================================================================== */
// usluga: [ikona, naziv, opis, trajanje min, cijena KM, ko radi, kategorija]
const BIZ = {
  frizer: {
    name: 'Studio Lana', sub: 'Frizerski salon · žene, muškarci, djeca', pre: 'SL', ac: '#7c3aed', hero: ['#1e0b4b', '#5b21b6', '#8b5cf6'], logo: '💇‍♀️',
    open: [9 * 60, 19 * 60], sat: [9 * 60, 15 * 60], tab: 'Frizer',
    staff: [{ id: 'lana', n: 'Lana', r: 'Vlasnica · boje i pramenovi', e: '👩🏻‍🦰' }, { id: 'amar', n: 'Amar', r: 'Barber · muško i brada', e: '🧔🏻' }, { id: 'ena', n: 'Ena', r: 'Šišanje i svečane frizure', e: '👱🏼‍♀️' }],
    cats: ['Žene', 'Boje', 'Muškarci', 'Djeca'],
    serv: [
      ['✂️', 'Žensko šišanje', 'Pranje, šišanje i feniranje', 45, 25, ['lana', 'ena'], 'Žene'],
      ['💨', 'Pranje i feniranje', 'Ravno ili lokne', 30, 15, ['lana', 'ena'], 'Žene'],
      ['👰', 'Svečana frizura', 'Vjenčanja, mature, slavlja', 60, 45, ['lana', 'ena'], 'Žene'],
      ['🎨', 'Bojanje izrasta', 'Boja, pranje i feniranje', 90, 50, ['lana'], 'Boje'],
      ['✨', 'Pramenovi / balayage', 'Cijena zavisi od dužine kose', 180, 120, ['lana'], 'Boje'],
      ['💧', 'Keratinski tretman', 'Ispravljanje i njega', 120, 90, ['lana', 'ena'], 'Boje'],
      ['💈', 'Muško šišanje', 'Mašinica i makaze, pranje', 30, 12, ['amar'], 'Muškarci'],
      ['🧔', 'Brada', 'Oblikovanje, topli peškir', 20, 8, ['amar'], 'Muškarci'],
      ['👦', 'Dječije šišanje', 'Do 12 godina', 20, 8, ['amar', 'ena'], 'Djeca']
    ],
    gal: [['✨', 'Balayage, karamel', 'lana', 4, '#c08552', '#5e3a1e'], ['💈', 'Skin fade + brada', 'amar', 7, '#3d4a5c', '#121820'], ['👰', 'Punđa za vjenčanje', 'ena', 2, '#e8c9d8', '#8a5a74'],
      ['🎨', 'Hladna plava', 'lana', 3, '#d8dce6', '#7b8499'], ['✂️', 'Bob s resama', 'ena', 0, '#6d4c41', '#2e1f1a'], ['💧', 'Keratin, prije i poslije', 'lana', 5, '#8d6e63', '#3e2723']],
    clientNote: ['Boja 7.1 + 6 % oksidant, 35 min. Voli kraće šiške.', 'Fade 0,5 sa strane, gore makaze. Kafa bez šećera ☕', 'Osjetljivo tjeme, šampon bez sulfata.', 'Dolazi svake 4 sedmice, uvijek kod Lane.'],
    names: ['Amra S.', 'Lejla B.', 'Merima D.', 'Selma V.', 'Emina K.', 'Ajla M.', 'Dženana H.', 'Lamija P.'], mnames: ['Haris O.', 'Kenan A.', 'Nedim R.', 'Emir H.', 'Tarik S.', 'Dino M.'],
    replies: ['Imamo slobodno sutra u 11:00.', 'Za dužu kosu balayage je oko 150 KM.', 'Hvala, vidimo se! 💜']
  },
  nokti: {
    name: 'Nail Bar Mia', sub: 'Nokti · trepavice · obrve', pre: 'NM', ac: '#db2777', hero: ['#4a0a2a', '#9d174d', '#ec4899'], logo: '💅',
    open: [9 * 60, 20 * 60], sat: [9 * 60, 16 * 60], tab: 'Nokti',
    staff: [{ id: 'mia', n: 'Mia', r: 'Gel i nadogradnja', e: '👩🏽' }, { id: 'sara', n: 'Sara', r: 'Nail art i pedikir', e: '👩🏻' }, { id: 'dzana', n: 'Džana', r: 'Trepavice i obrve', e: '👩🏼‍🦱' }],
    cats: ['Ruke', 'Noge', 'Trepavice i obrve'],
    serv: [
      ['💅', 'Gel lak', 'Ruke, skidanje starog uključeno', 60, 30, ['mia', 'sara'], 'Ruke'],
      ['💎', 'Nadogradnja (gel)', 'Izlivanje, oblik i dužina po želji', 120, 60, ['mia'], 'Ruke'],
      ['🔁', 'Korekcija nadogradnje', 'Do 4 sedmice od izlivanja', 90, 45, ['mia'], 'Ruke'],
      ['🎨', 'Nail art', 'Crteži, kamenčići, french', 30, 15, ['sara', 'mia'], 'Ruke'],
      ['🧴', 'Manikir', 'Bez laka, njega i oblikovanje', 30, 15, ['mia', 'sara'], 'Ruke'],
      ['🦶', 'Pedikir + gel lak', 'Medicinski pedikir i lak', 75, 40, ['sara'], 'Noge'],
      ['👁️', 'Trepavice 1:1', 'Klasična nadogradnja', 120, 50, ['dzana'], 'Trepavice i obrve'],
      ['🌿', 'Lash lift + boja', 'Podizanje vlastitih trepavica', 60, 40, ['dzana'], 'Trepavice i obrve'],
      ['✏️', 'Obrve: oblik + boja', 'Konac ili pinceta', 30, 15, ['dzana'], 'Trepavice i obrve']
    ],
    gal: [['💎', 'Badem, mliječno roza', 'mia', 1, '#f4c6d4', '#b9607e'], ['🎨', 'French s cvjetićima', 'sara', 3, '#fbe3ea', '#d97b9b'], ['🍒', 'Crvena trešnja, kratki', 'mia', 0, '#b3202f', '#5c0d16'],
      ['👁️', 'Trepavice 1:1, prirodno', 'dzana', 6, '#3b2b2b', '#120a0a'], ['✨', 'Hrom, srebrni', 'sara', 3, '#d6dbe3', '#7d8694'], ['🦶', 'Pedikir, ljetna boja', 'sara', 5, '#ffb38a', '#d0583c']],
    clientNote: ['Oblik badem, srednja dužina. Samo gel, bez akrila.', 'Kratki kvadrat, nude boje. Korekcija svake 3 sedmice.', 'Alergija na neka ljepila za trepavice, raditi test.', 'Voli nail art, donosi slike s Instagrama.'],
    names: ['Amra S.', 'Lejla B.', 'Merima D.', 'Selma V.', 'Emina K.', 'Ajla M.', 'Dženana H.', 'Lamija P.', 'Nejra T.', 'Hana Č.'], mnames: [],
    replies: ['Imamo slobodno sutra u 15:00.', 'Korekcija je 45 KM ako je do 4 sedmice.', 'Hvala, vidimo se! 💖']
  }
};
const BST = { n: ['Na čekanju', 'n'], c: ['Potvrđen', 'w'], a: ['U salonu', 'v'], d: ['Završeno', 'c'], x: ['Otkazan', 'x'], ns: ['Nije došao/la', 'x'] };
const STEP = 30;

/* =====================================================================
   STANJE
   ===================================================================== */
const KEY = 'bashlab-ponuda-salon-v1';
let BK = 'frizer';
const hours = (B, day) => dp(day).getDay() === 6 ? B.sat : B.open;
const isWork = d => d.getDay() !== 0;
function workDays(n = 7, biz = BIZ[BK]){ const out = [], d = NOW(); d.setHours(12, 0, 0, 0); if (!isWork(d) || nowM() >= hours(biz, dk(d))[1] - 30) d.setDate(d.getDate() + 1); while (out.length < n) { if (isWork(d)) out.push(dk(d)); d.setDate(d.getDate() + 1); } return out; }
function seedBiz(k){
  const B = BIZ[k], X = { bookings: [], price: {}, off: {}, notes: {}, threads: [], seq: 40 }, today = dk(NOW()), nm = nowM();
  let n = 0;
  const days = workDays(6, B); if (isWork(NOW()) && days[0] !== today) days.unshift(today);
  days.forEach((day, di) => B.staff.forEach(s => {
    const [o, c] = hours(B, day); let t = o + (hash(day + s.id) % 3) * STEP;
    const svcs = B.serv.map((v, i) => i).filter(i => B.serv[i][5].includes(s.id));
    while (t < c) {
      const h = hash(day + s.id + t);
      if (h % 100 < (di === 0 ? 30 : 45)) { t += STEP; continue; }
      const si = svcs[h % svcs.length], d0 = B.serv[si][3]; if (t + d0 > c) break;
      const male = B.serv[si][6] === 'Muškarci' && B.mnames.length, pool = male ? B.mnames : B.names;
      const end = t + d0, past = day === today && end <= nm, cur = day === today && t <= nm && end > nm;
      const st = past ? (h % 11 ? 'd' : 'ns') : cur ? 'a' : (di <= 1 && h % 9 === 0 ? 'n' : 'c');
      X.bookings.push({ id: B.pre + '-' + (3100 + (++n) * 37 % 900), svc: [si], staff: s.id, day, start: ts(t), dur: d0, name: pool[h % pool.length], tel: '06' + (h % 7 + 1) + ' ' + (100 + h % 900) + ' ' + (100 + (h >> 5) % 900), note: '', st, seed: 1 });
      t = end + (h % 4 === 0 ? STEP : 0);
    }
  }));
  B.names.slice(0, 4).forEach((c, i) => X.notes[c] = B.clientNote[i]);
  X.threads.push({ id: 'T1', name: B.names[2], read: false, msgs: [{ f: 'k', t: k === 'frizer' ? 'Zdravo, koliko bi koštao balayage za kosu do lopatica? 🙂' : 'Da li radite nadogradnju u subotu ujutro?', time: '09:14' }] });
  return X;
}
function seed(){ return { v: 1, day: dk(NOW()), biz: { frizer: seedBiz('frizer'), nokti: seedBiz('nokti') }, stamps: 6 }; }
function load(){ try { const x = JSON.parse(localStorage.getItem(KEY) || 'null'); if (x && x.v === 1 && x.day === dk(NOW())) return x; } catch (e) {} return seed(); }
let S = load();
let bc = null; try { bc = new BroadcastChannel('bashlab-ponuda-salon'); } catch (e) {}
const counts = () => Object.values(S.biz).map(x => x.bookings.filter(b => b.st === 'n').length + x.threads.filter(t => !t.read).length).join(',');
let lastC = counts();
function commit(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} try { bc && bc.postMessage(1); } catch (e) {} lastC = counts(); }
function synced(){
  try { const x = JSON.parse(localStorage.getItem(KEY) || 'null'); if (x && x.v === 1) S = x; } catch (e) {}
  const c = counts(); if (c !== lastC) { beep(); dToast('slT', '🔔', 'Novi termin ili poruka'); }
  lastC = c; render(true);
}
if (bc) bc.onmessage = synced; else addEventListener('storage', e => { if (e.key === KEY) synced(); });

/* =====================================================================
   POMOĆNE
   ===================================================================== */
const B = () => BIZ[BK], X = () => S.biz[BK];
const price = i => X().price[i] ?? B().serv[i][4];
const staffOf = id => B().staff.find(s => s.id === id) || { n: '—', e: '🙂', r: '' };
const svcName = b => b.svc.map(i => B().serv[i][1]).join(' + ');
const bPrice = b => b.svc.reduce((a, i) => a + price(i), 0);
const nid = () => B().pre + '-' + (1000 + (++X().seq * 37) % 9000);
const live = b => b.st !== 'x' && b.st !== 'ns';
function busy(day, staff, start, d){ return X().bookings.some(b => live(b) && b.day === day && b.staff === staff && tm(b.start) < start + d && start < tm(b.start) + b.dur); }
function freeStarts(day, staff, d){
  const [o, c] = hours(B(), day), out = [], minT = day === dk(NOW()) ? nowM() + 30 : 0;
  for (let t = o; t + d <= c; t += STEP) if (t >= minT && !busy(day, staff, t, d)) out.push(t);
  return out;
}
function canDo(svcs){ return B().staff.filter(s => svcs.every(i => B().serv[i][5].includes(s.id))); }
function openNow(){ const n = NOW(); if (!isWork(n)) return false; const [o, c] = hours(B(), dk(n)), m = nowM(); return m >= o && m < c; }

/* =====================================================================
   APLIKACIJA KLIJENTA
   ===================================================================== */
const U = { tab: 'home', step: 1, svc: [], staff: 'any', day: '', slot: null, cat: '', done: null, sheet: null, form: { name: '', tel: '', note: '', rem: true } };
function resetUi(){ Object.assign(U, { tab: 'home', step: 1, svc: [], staff: 'any', day: '', slot: null, cat: '', done: null, sheet: null }); }
const mine = () => X().bookings.filter(b => b.mine);
const upcoming = () => mine().filter(b => live(b) && b.st !== 'd' && (b.day > dk(NOW()) || (b.day === dk(NOW()) && tm(b.start) + b.dur > nowM()))).sort((a, b) => (a.day + a.start).localeCompare(b.day + b.start));
const galTile = (g, cls = '') => `<div class="sl-gt ${cls}" style="--g1:${g[4]};--g2:${g[5]}"><span>${g[0]}</span></div>`;

function uHome(){
  const b = B(), o = openNow(), [oo, cc] = hours(b, dk(NOW())), nx = upcoming()[0];
  return `<div class="sl-hero" style="--h1:${b.hero[0]};--h2:${b.hero[1]};--h3:${b.hero[2]}"><div class="lg">${b.logo}</div><div class="hi">Dobro došli</div><h3>${esc(b.name)}</h3><div class="sb">${esc(b.sub)}</div>
    <span class="open ${o ? '' : 'cl'}"><i></i>${o ? 'Otvoreno · do ' + ts(cc).slice(0, 2) + 'h' : `Zatvoreno · Pon–Pet ${ts(b.open[0]).slice(0, 2)}–${ts(b.open[1]).slice(0, 2)}, Sub ${ts(b.sat[0]).slice(0, 2)}–${ts(b.sat[1]).slice(0, 2)}`}</span>
    <div class="qa"><a href="#" data-u="noop">${ic('phone')}Pozovi</a><a href="https://www.google.com/maps/search/?api=1&query=Tuzla" target="_blank" rel="noopener">${ic('nav')}Mapa</a><a href="#" data-u="tab" data-t="msg">${ic('viber')}Poruka</a><a href="#" data-u="tab" data-t="book">${ic('cal')}Termin</a></div></div>
  <div class="pad" style="padding-top:2px">
    ${nx ? `<div class="card sl-next"><span class="muted">Tvoj sljedeći termin</span><b>${DAYL[dp(nx.day).getDay()]}, ${dlab(nx.day).split(' ')[1]} u ${nx.start}</b><div class="muted">${esc(svcName(nx))} · ${esc(staffOf(nx.staff).n)}</div><div style="margin-top:8px"><span class="pill ${BST[nx.st][1]}">${BST[nx.st][0]}</span></div></div>`
      : `<button class="abtn" data-u="tab" data-t="book" style="margin:4px 0 14px">${ic('cal')} Zakaži termin za 30 sekundi</button>`}
    <div class="ttl">Naš tim <small>izaberi svog majstora</small></div>
    <div class="sl-team">${b.staff.map(s => `<button data-u="pick-staff" data-s="${s.id}"><span class="av">${s.e}</span><b>${esc(s.n)}</b><small>${esc(s.r)}</small></button>`).join('')}</div>
    <div class="ttl">Usluge i cijene <small>klikni za termin</small></div>
    ${b.cats.map(c => `<div class="sec-h">${esc(c)}</div><div class="card" style="padding:2px 14px">${b.serv.map((s, i) => s[6] !== c || X().off[i] ? '' : `<div class="li" data-u="pick-svc" data-i="${i}" style="cursor:pointer"><div class="ico" style="width:38px;height:38px;font-size:17px">${s[0]}</div><div class="m"><b>${esc(s[1])}</b><small>${esc(s[2])} · ${dur(s[3])}</small></div><div class="p">${km0(price(i))}</div></div>`).join('')}</div>`).join('')}
    <div class="ttl">Naši radovi <small><a href="#" data-u="tab" data-t="gal" style="color:var(--ac)">sve</a></small></div>
    <div class="sl-gal">${b.gal.slice(0, 3).map((g, i) => `<button data-u="gsheet" data-i="${i}">${galTile(g)}<b>${esc(g[1])}</b></button>`).join('')}</div>
    <div class="card" style="margin-top:12px"><h5>${ic('pin')} Gdje smo</h5><div class="sumrow"><span>Adresa</span><b>Ulica Primjer 7, Tuzla</b></div><div class="sumrow"><span>Pon–Pet</span><b>${ts(b.open[0])}–${ts(b.open[1])}</b></div><div class="sumrow"><span>Subota</span><b>${ts(b.sat[0])}–${ts(b.sat[1])}</b></div></div>
  </div>`;
}
function uBook(){
  const b = B();
  if (U.done) return `<div class="okbox"><div class="big">📅</div><h4>Termin je poslan</h4><p class="muted">Broj termina</p><div class="code">${U.done}</div>
    <p class="muted" style="margin:4px 0 18px">Salon potvrdi termin, a ti dobiješ obavijest. ${U.form.rem ? 'Dan prije stiže podsjetnik.' : ''}</p>
    <button class="abtn" data-u="tab" data-t="mine">Moji termini</button><div style="height:8px"></div><button class="abtn ghost" data-u="again">Novi termin</button></div>`;
  const st = U.step, total = U.svc.reduce((a, i) => a + b.serv[i][3], 0), sum = U.svc.reduce((a, i) => a + price(i), 0);
  const head = `<div class="ttl">Zakaži termin <small>korak ${st} / 4</small></div><div class="stepper">${[1, 2, 3, 4].map(i => `<i class="${i <= st ? 'on' : ''}"></i>`).join('')}</div>`;
  const bar = U.svc.length ? `<div class="sl-sum"><span>${U.svc.length} ${U.svc.length === 1 ? 'usluga' : 'usluge'} · ${dur(total)}</span><b>${km0(sum)}</b></div>` : '';
  if (st === 1) {
    const cat = U.cat || b.cats[0];
    return `<div class="pad">${head}<p class="muted" style="margin:-4px 2px 10px">Šta ti treba? Možeš izabrati i više usluga.</p>
      <div class="chips">${b.cats.map(c => `<button class="${c === cat ? 'on' : ''}" data-u="cat" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>
      <div class="svc">${b.serv.map((s, i) => s[6] !== cat || X().off[i] ? '' : `<button class="${U.svc.includes(i) ? 'on' : ''}" data-u="svc" data-i="${i}"><span class="ico">${s[0]}</span><b>${esc(s[1])}</b><small>${dur(s[3])}</small><span class="pr">${km0(price(i))}</span></button>`).join('')}</div></div>
      <div class="sticky-bot">${bar}<button class="abtn" data-u="next" ${U.svc.length ? '' : 'disabled'}>Dalje</button></div>`;
  }
  if (st === 2) {
    const ok = canDo(U.svc);
    return `<div class="pad">${head}<p class="muted" style="margin:-4px 2px 10px">Kod koga želiš?</p>
      ${ok.length ? `<div class="sl-who"><button class="${U.staff === 'any' ? 'on' : ''}" data-u="staff" data-s="any"><span class="av">⚡</span><div><b>Bilo ko</b><small>prvi slobodan termin</small></div></button>
      ${ok.map(s => `<button class="${U.staff === s.id ? 'on' : ''}" data-u="staff" data-s="${s.id}"><span class="av">${s.e}</span><div><b>${esc(s.n)}</b><small>${esc(s.r)}</small></div></button>`).join('')}</div>`
      : `<div class="card"><b>Ove usluge rade različite osobe.</b><p class="muted" style="margin-top:4px">Zakaži ih kao dva termina, jedan iza drugog, ili nam pošalji poruku.</p></div>`}</div>
      <div class="sticky-bot">${bar}<div class="two"><button class="abtn ghost" data-u="back">Nazad</button><button class="abtn" data-u="next" ${ok.length ? '' : 'disabled'}>Dalje</button></div></div>`;
  }
  if (st === 3) {
    const days = workDays(10), who = U.staff === 'any' ? canDo(U.svc).map(s => s.id) : [U.staff];
    const freeOn = d => { const set = new Set(); who.forEach(w => freeStarts(d, w, total).forEach(t => set.add(t))); return [...set].sort((a, b) => a - b); };
    if (!U.day || !days.includes(U.day)) U.day = days.find(d => freeOn(d).length) || days[0];
    const fr = freeOn(U.day), parts = [['Prijepodne', t => t < 12 * 60], ['Poslijepodne', t => t >= 12 * 60 && t < 17 * 60], ['Navečer', t => t >= 17 * 60]];
    return `<div class="pad">${head}<div class="sec-h" style="margin-top:0">Dan</div>
      <div class="cal">${days.map(d => { const x = dp(d), n = freeOn(d).length; return `<button class="${d === U.day ? 'on' : ''}" data-u="day" data-d="${d}" ${n ? '' : 'disabled style="opacity:.4"'}>${DAYN[x.getDay()]}<b>${x.getDate()}</b>${n ? x.getMonth() + 1 + '.' : 'puno'}</button>`; }).join('')}</div>
      ${fr.length ? parts.map(([l, f]) => { const s = fr.filter(f); return s.length ? `<div class="sec-h">${l} · ${s.length}</div><div class="slots">${s.map(t => `<button class="${U.slot === t ? 'on' : ''}" data-u="slot" data-t="${t}">${ts(t)}</button>`).join('')}</div>` : ''; }).join('')
        : `<div class="empty">${ic('cal')}Nema slobodnih termina taj dan.</div>`}
      <p class="muted" style="margin-top:12px">${ic('clock')} Traje oko ${dur(total)}${U.staff !== 'any' ? ' · kod ' + esc(staffOf(U.staff).n) : ''}.</p></div>
      <div class="sticky-bot"><div class="two"><button class="abtn ghost" data-u="back">Nazad</button><button class="abtn" data-u="next" ${U.slot !== null ? '' : 'disabled'}>Dalje</button></div></div>`;
  }
  const f = U.form, who = U.staff === 'any' ? 'prvi slobodan' : staffOf(U.staff).n;
  return `<div class="pad">${head}
    <div class="card"><h5>Pregled</h5>${U.svc.map(i => `<div class="sumrow"><span>${b.serv[i][0]} ${esc(b.serv[i][1])}</span><b>${km0(price(i))}</b></div>`).join('')}
      <div class="sumrow"><span>Termin</span><b>${DAYL[dp(U.day).getDay()]}, ${dlab(U.day).split(' ')[1]} u ${ts(U.slot)}</b></div><div class="sumrow"><span>Kod</span><b>${esc(who)}</b></div><div class="sumrow" style="font-size:15px"><span>Ukupno</span><b>${km0(sum)}</b></div></div>
    <div class="card">
      <div class="two"><div class="fld"><span>Ime</span><input data-uf="name" maxlength="40" placeholder="Ime" value="${esc(f.name)}" autocomplete="off"></div><div class="fld"><span>Telefon</span><input data-uf="tel" maxlength="20" inputmode="tel" placeholder="06x xxx xxx" value="${esc(f.tel)}" autocomplete="off"></div></div>
      <div class="fld"><span>Napomena</span><input data-uf="note" maxlength="140" placeholder="${BK === 'frizer' ? 'npr. kosa do ramena, želim kraće' : 'npr. imam sliku dizajna'}" value="${esc(f.note)}"></div>
      <label class="opt-r" style="margin:0"><input type="checkbox" data-uf="rem" ${f.rem ? 'checked' : ''}><span>Podsjeti me dan prije<br><small class="muted">obavijest na telefonu ili SMS</small></span></label>
    </div>
    <p class="muted" style="margin:0 2px">Otkazivanje je besplatno do 3 sata prije termina, u aplikaciji.</p></div>
    <div class="sticky-bot"><div class="two"><button class="abtn ghost" data-u="back">Nazad</button><button class="abtn" data-u="book">Potvrdi termin</button></div></div>`;
}
function uGal(){
  const b = B();
  return `<div class="pad"><div class="ttl">Naši radovi <small>${b.gal.length} fotografija</small></div>
    <p class="muted" style="margin:-6px 2px 12px">Vidiš nešto što ti se sviđa? Klikni i zakaži baš to.</p>
    <div class="sl-gal big">${b.gal.map((g, i) => `<button data-u="gsheet" data-i="${i}">${galTile(g)}<b>${esc(g[1])}</b><small>${esc(staffOf(g[2]).n)}</small></button>`).join('')}</div></div>`;
}
function uMine(){
  const up = upcoming(), past = mine().filter(b => !up.includes(b)).sort((a, b) => (b.day + b.start).localeCompare(a.day + a.start));
  const stamps = Math.min(10, S.stamps + mine().filter(b => b.st === 'd').length);
  const card = (b, can) => `<div class="card"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b>${dlab(b.day)} · ${b.start}</b><span class="pill ${BST[b.st][1]}">${BST[b.st][0]}</span></div>
    <div class="muted" style="margin-top:3px">${esc(svcName(b))} · ${esc(staffOf(b.staff).n)} · ${km0(bPrice(b))}</div>
    ${can ? `<div class="acts"><button data-u="cancel" data-id="${b.id}">Otkaži</button><button data-u="noop">${ic('cal')} U kalendar</button></div>` : b.st === 'd' ? `<div class="acts"><button class="pri" data-u="repeat" data-id="${b.id}">Ponovi termin</button></div>` : ''}</div>`;
  return `<div class="pad"><div class="ttl">Moji termini</div>
    <div class="sl-loyal" style="--h1:${B().hero[0]};--h2:${B().hero[1]}"><div><b>Kartica vjernosti</b><small>${stamps >= 10 ? 'Sljedeći dolazak ti je gratis 🎉' : `Još ${10 - stamps} do besplatne usluge`}</small></div>
      <div class="st">${Array.from({ length: 10 }, (_, i) => `<i class="${i < stamps ? 'on' : ''}">${i < stamps ? B().logo : i + 1}</i>`).join('')}</div></div>
    ${up.length ? `<div class="sec-h">Nadolazeći</div>${up.map(b => card(b, true)).join('')}` : `<div class="empty">${ic('cal')}Nemaš zakazanih termina.<br><br><button class="abtn sm" data-u="tab" data-t="book" style="margin:0 auto">Zakaži termin</button></div>`}
    ${past.length ? `<div class="sec-h">Ranije</div>${past.map(b => card(b, false)).join('')}` : ''}</div>`;
}
function uMsg(){
  const th = X().threads.find(t => t.mine), msgs = th ? th.msgs : [];
  return `<div class="pad" style="padding-bottom:4px"><div class="ttl" style="margin-bottom:6px">Poruke <small>${esc(B().name)}</small></div>
    <div class="chat"><div class="bub them">Zdravo! 👋 Pošalji pitanje ili sliku frizure/dizajna koji želiš.<small>${esc(B().name)}</small></div>
    ${msgs.map(m => `<div class="bub ${m.f === 'k' ? 'me' : 'them'}">${esc(m.t)}<small>${m.time}</small></div>`).join('')}</div></div>
    <div class="sticky-bot" style="padding-top:20px">${msgs.length ? '' : `<div class="chips">${(BK === 'frizer' ? ['Koliko košta balayage?', 'Imate li termin danas?', 'Radite li dječije šišanje?'] : ['Koliko traje nadogradnja?', 'Imate li termin u subotu?', 'Koliko košta korekcija?']).map(t => `<button data-u="qs" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>`}
    <div class="composer"><textarea id="slMsg" placeholder="Napiši poruku…" rows="1"></textarea><button data-u="send" aria-label="Pošalji">${ic('send')}</button></div></div>`;
}
function uSheet(){
  if (U.sheet === null) return '';
  const g = B().gal[U.sheet]; if (!g) return '';
  const si = B().serv.findIndex(s => s[0] === g[0]), s = B().serv[si] || B().serv[0], who = staffOf(g[2]);
  return `<div class="sheet-bg" data-u="close"></div><div class="sheet"><div class="grab"></div><button class="x" data-u="close">${ic('x')}</button>
    ${galTile(g, 'lg')}<h4 style="font-size:20px;margin:12px 0 2px">${esc(g[1])}</h4><div class="muted">Radila/radio: ${who.e} ${esc(who.n)} · ${120 + hash(g[1]) % 300} ❤️</div>
    <div class="card" style="box-shadow:none;background:#f4f6f9;margin-top:12px"><div class="sumrow"><span>Usluga</span><b>${esc(s[1])}</b></div><div class="sumrow"><span>Trajanje</span><b>${dur(s[3])}</b></div><div class="sumrow"><span>Cijena</span><b>${km0(price(si < 0 ? 0 : si))}</b></div></div>
    <button class="abtn" data-u="gbook" data-i="${si < 0 ? 0 : si}" data-s="${g[2]}">Hoću ovo · zakaži kod ${esc(who.n)}</button></div>`;
}
function uRender(keep){
  const app = $('#slApp'), y = app.scrollTop;
  app.innerHTML = { home: uHome, book: uBook, gal: uGal, mine: uMine, msg: uMsg }[U.tab]();
  $('#slP').querySelectorAll('.sheet,.sheet-bg').forEach(x => x.remove());
  if (U.sheet !== null) $('#slP').insertAdjacentHTML('beforeend', uSheet());
  const n = upcoming().length, unread = X().threads.filter(t => t.mine && t.msgs.length && t.msgs[t.msgs.length - 1].f === 'm' && !t.seen).length;
  $('#slTabs').innerHTML = [['home', 'home', 'Početna'], ['book', 'cal', 'Termin'], ['gal', 'grid', 'Radovi'], ['mine', 'list', 'Moji'], ['msg', 'chat', 'Poruke']]
    .map(([k, i, l]) => `<button class="${U.tab === k ? 'on' : ''}" data-u="tab" data-t="${k}">${ic(i)}${l}${k === 'mine' && n ? `<i class="dot">${n}</i>` : ''}${k === 'msg' && unread ? `<i class="dot">${unread}</i>` : ''}</button>`).join('');
  $('#slBar').classList.toggle('lt', U.tab === 'home'); $('#slBar').style.background = U.tab === 'home' ? B().hero[0] : '';
  app.scrollTop = keep ? y : 0;
  if (U.tab === 'msg') { app.scrollTop = app.scrollHeight; const th = X().threads.find(t => t.mine); if (th) th.seen = true; }
}
const go = t => { U.tab = t; U.sheet = null; if (t === 'book' && U.done) U.done = null; uRender(); };
const slP = $('#slP');
slP.addEventListener('click', e => {
  const b = e.target.closest('[data-u]'); if (!b) return;
  if (b.tagName === 'A' && b.getAttribute('href') === '#') e.preventDefault();
  const x = b.dataset.u;
  switch (x) {
    case 'noop': return;
    case 'tab': return go(b.dataset.t);
    case 'pick-svc': Object.assign(U, { svc: [+b.dataset.i], staff: 'any', step: 2, slot: null, done: null }); return go('book');
    case 'pick-staff': { const s = b.dataset.s; const first = B().serv.findIndex((v, i) => v[5].includes(s) && !X().off[i]); Object.assign(U, { svc: [first], staff: s, step: 1, cat: B().serv[first][6], slot: null, done: null }); return go('book'); }
    case 'cat': U.cat = b.dataset.c; return uRender(true);
    case 'svc': { const i = +b.dataset.i; U.svc = U.svc.includes(i) ? U.svc.filter(k => k !== i) : [...U.svc, i]; if (U.staff !== 'any' && !canDo(U.svc).some(s => s.id === U.staff)) U.staff = 'any'; U.slot = null; return uRender(true); }
    case 'staff': U.staff = b.dataset.s; U.slot = null; return uRender(true);
    case 'next': U.step = Math.min(4, U.step + 1); return uRender();
    case 'back': U.step = Math.max(1, U.step - 1); return uRender();
    case 'day': U.day = b.dataset.d; U.slot = null; return uRender(true);
    case 'slot': U.slot = +b.dataset.t; return uRender(true);
    case 'book': {
      const f = U.form; if (!f.name.trim()) { const el = $('[data-uf=name]', slP); el.focus(); el.style.borderColor = '#d92d3a'; return; }
      const total = U.svc.reduce((a, i) => a + B().serv[i][3], 0);
      const who = (U.staff === 'any' ? canDo(U.svc).map(s => s.id) : [U.staff]).find(w => freeStarts(U.day, w, total).includes(U.slot));
      if (!who) { U.step = 3; U.slot = null; uRender(); return dToast('slP', '⏱️', 'Taj termin je upravo zauzet, izaberi drugi'); }
      const id = nid(); X().bookings.push({ id, svc: [...U.svc], staff: who, day: U.day, start: ts(U.slot), dur: total, name: f.name.trim(), tel: f.tel.trim(), note: f.note.trim(), rem: f.rem, st: 'n', mine: 1, t: Date.now() });
      commit(); U.done = id; U.svc = []; U.slot = null; U.step = 1; U.staff = 'any'; TA.page = 'termini'; TA.day = ''; render();
      dToast('slT', '📅', `Novi termin ${id} čeka potvrdu`); beep(); if (narrow()) dToast('slP', '💻', 'Prebaci na „Salon“ i potvrdi termin'); return;
    }
    case 'again': U.done = null; return uRender();
    case 'cancel': { const k = X().bookings.find(q => q.id === b.dataset.id); if (!k) return; k.st = 'x'; k.byClient = 1; commit(); render(true); dToast('slT', '❌', `${esc(k.name)} je otkazao/la termin ${k.start}, slot je opet slobodan`); beep(520); return; }
    case 'repeat': { const k = X().bookings.find(q => q.id === b.dataset.id); if (!k) return; Object.assign(U, { svc: [...k.svc], staff: k.staff, step: 3, slot: null, day: '', done: null }); return go('book'); }
    case 'gsheet': U.sheet = +b.dataset.i; return uRender(true);
    case 'close': U.sheet = null; return uRender(true);
    case 'gbook': Object.assign(U, { svc: [+b.dataset.i], staff: b.dataset.s, step: 3, slot: null, day: '', done: null, sheet: null }); return go('book');
    case 'qs': $('#slMsg').value = b.dataset.t; $('#slMsg').focus(); return;
    case 'send': {
      const t = $('#slMsg').value.trim(); if (!t) return $('#slMsg').focus();
      let th = X().threads.find(k => k.mine); if (!th) { th = { id: 'T' + Date.now(), mine: 1, name: U.form.name || 'Ti (demo)', msgs: [] }; X().threads.push(th); }
      th.msgs.push({ f: 'k', t, time: hm(NOW()) }); th.read = false; th.seen = true;
      commit(); render(true); dToast('slT', '💬', 'Nova poruka od klijenta'); beep(660); return;
    }
  }
});
slP.addEventListener('input', e => {
  const f = e.target.dataset.uf; if (f) U.form[f] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
  if (e.target.id === 'slMsg') { e.target.style.height = '44px'; e.target.style.height = Math.min(100, e.target.scrollHeight) + 'px'; }
});
slP.addEventListener('change', e => { if (e.target.dataset.uf === 'rem') U.form.rem = e.target.checked; });
slP.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && e.target.id === 'slMsg') { e.preventDefault(); $('[data-u=send]', slP).click(); } });

/* =====================================================================
   TABLET U SALONU
   ===================================================================== */
const TA = { page: 'raspored', day: '', sel: null, client: null, th: null };
const ROWH = 26;
function tSide(){
  const x = X(), nb = x.bookings.filter(b => b.st === 'n').length, nm = x.threads.filter(t => !t.read).length;
  const it = [['raspored', 'cal', 'Raspored', 0], ['termini', 'list', 'Termini', nb], ['klijenti', 'home', 'Klijenti', 0], ['poruke', 'chat', 'Poruke', nm], ['usluge', 'tag', 'Usluge', 0], ['promet', 'chart', 'Promet', 0]];
  return `<div class="brand"><i>${B().logo}</i><div>${esc(B().name)}<small>Salon · tablet</small></div></div>
    ${it.map(([k, i, l, n]) => `<button class="${TA.page === k ? 'on' : ''}" data-t="page" data-p="${k}">${ic(i)}${l}${n ? `<em>${n}</em>` : ''}</button>`).join('')}
    <div class="foot"><i></i>Sinhronizovano · ${hm(NOW())}</div>`;
}
function bCard(b){
  const nx = { n: [['c', 'Potvrdi', 'pri'], ['x', 'Odbij', '']], c: [['a', 'Stigla/o', 'pri'], ['ns', 'Nije došao/la', '']], a: [['d', `Naplati ${km0(bPrice(b))}`, 'ok']] }[b.st] || [];
  const s = staffOf(b.staff);
  return `<div class="card" style="margin-bottom:8px${b.id === TA.sel ? ';box-shadow:0 0 0 2px var(--ac)' : ''}"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b>${dlab(b.day)} · ${b.start}–${ts(tm(b.start) + b.dur)}</b><span class="pill ${BST[b.st][1]}">${BST[b.st][0]}</span></div>
    <div style="margin-top:3px;font-weight:650">${esc(svcName(b))}${b.mine ? ' <span class="pill v">tvoj demo</span>' : ''}</div>
    <div class="muted">${s.e} ${esc(s.n)} · <a href="#" data-t="client" data-n="${esc(b.name)}" style="color:inherit">${esc(b.name)}</a>${b.tel ? ' · ' + esc(b.tel) : ''} · ${km0(bPrice(b))}</div>
    ${b.note ? `<div style="font-size:12.5px;margin-top:5px;color:#4b545c">„${esc(b.note)}“</div>` : ''}
    ${X().notes[b.name] ? `<div class="sl-note">🗂️ ${esc(X().notes[b.name])}</div>` : ''}
    ${nx.length ? `<div class="acts">${nx.map(([s2, l, c]) => `<button class="${c}" data-t="bst" data-id="${b.id}" data-s="${s2}">${l}</button>`).join('')}</div>` : ''}</div>`;
}
function tRaspored(){
  const days = workDays(6); if (!TA.day || !days.includes(TA.day)) TA.day = days[0];
  const b = B(), [o, c] = hours(b, TA.day), rows = (c - o) / STEP, today = TA.day === dk(NOW()), sel = X().bookings.find(k => k.id === TA.sel);
  const list = X().bookings.filter(k => k.day === TA.day && k.st !== 'x');
  const free = b.staff.map(s => freeStarts(TA.day, s.id, 30).length * 30);
  const nm = nowM(), line = today && nm >= o && nm <= c ? `<div class="sl-now" style="top:${(nm - o) / STEP * ROWH}px"><i>${hm(NOW())}</i></div>` : '';
  return `<div class="thd"><h4>Raspored</h4><span class="muted">${list.filter(live).length} termina · ${list.filter(k => k.st === 'n').length} čeka potvrdu</span></div>
    <div class="chips">${days.map(d => `<button class="${d === TA.day ? 'on' : ''}" data-t="day" data-d="${d}">${d === dk(NOW()) ? 'Danas' : dlab(d)}</button>`).join('')}</div>
    <div class="stack">${sel ? bCard(sel) : ''}
    <div class="card sl-sched" style="--cols:${b.staff.length}">
      <div class="hd"><div></div>${b.staff.map((s, i) => `<div><span>${s.e}</span><b>${esc(s.n)}</b><small>slobodno ${dur(free[i])}</small></div>`).join('')}</div>
      <div class="bd" style="height:${rows * ROWH}px"><div class="tcol">${Array.from({ length: rows }, (_, i) => `<span style="top:${i * ROWH}px">${(o + i * STEP) % 60 ? '' : ts(o + i * STEP)}</span>`).join('')}</div>
        ${b.staff.map(s => `<div class="col">${Array.from({ length: rows }, (_, i) => `<i style="top:${i * ROWH}px" class="${(o + i * STEP) % 60 ? 'h' : ''}"></i>`).join('')}
          ${list.filter(k => k.staff === s.id).map(k => `<button class="ev ${k.st === 'ns' ? 'x' : k.st === 'a' ? 'w' : k.st} ${k.id === TA.sel ? 'sel' : ''}" data-t="evsel" data-id="${k.id}" title="${k.start} ${esc(svcName(k))} · ${esc(k.name)}" style="top:${(tm(k.start) - o) / STEP * ROWH + 1}px;height:${k.dur / STEP * ROWH - 2}px"><span>${k.start} ${esc(svcName(k))}</span><small>${esc(k.name)}</small></button>`).join('')}</div>`).join('')}
        ${line}</div>
      <div class="legend"><span><i style="background:#ffd27a"></i>Čeka potvrdu</span><span><i style="background:#9cc3ff"></i>Potvrđen</span><span><i style="background:#c7adf5"></i>U salonu</span><span><i style="background:#8fe0b5"></i>Završeno</span></div>
    </div>
    <div class="acts" style="margin:0"><button data-t="remind">🔔 Pošalji podsjetnike za sutra</button><button data-t="walkin">🚶 Klijent s ulice (prvi slobodan)</button></div></div>`;
}
function tTermini(){
  const x = X(), pend = x.bookings.filter(b => b.st === 'n').sort((a, b) => (b.t || 0) - (a.t || 0) || (a.day + a.start).localeCompare(b.day + b.start));
  const today = x.bookings.filter(b => b.day === dk(NOW()) && ['c', 'a'].includes(b.st)).sort((a, b) => a.start.localeCompare(b.start));
  const canc = x.bookings.filter(b => b.byClient);
  return `<div class="thd"><h4>Termini</h4><span class="muted">potvrdi, primi, naplati</span></div>
    ${pend.length ? `<div class="sec-h" style="margin-top:0">⚠️ Čeka potvrdu · ${pend.length}</div>${pend.map(bCard).join('')}` : `<div class="card empty">Nema termina za potvrdu. Zakaži jedan u aplikaciji lijevo.</div>`}
    ${canc.length ? `<div class="sec-h">Otkazali klijenti</div>${canc.map(bCard).join('')}` : ''}
    <div class="sec-h">Danas</div>${today.length ? today.map(bCard).join('') : '<div class="card empty">Danas više nema termina.</div>'}`;
}
function clients(){
  const m = {};
  X().bookings.forEach(b => { const c = m[b.name] || (m[b.name] = { n: b.name, tel: b.tel, v: 0, sum: 0, last: '', staff: {}, ns: 0 });
    if (b.st === 'd') { c.v++; c.sum += bPrice(b); if (b.day > c.last) c.last = b.day; } if (b.st === 'ns') c.ns++; c.staff[b.staff] = (c.staff[b.staff] || 0) + 1; });
  Object.values(m).forEach(c => { const h = hash(c.n + BK); c.v += 3 + h % 14; c.sum += (3 + h % 14) * (20 + h % 25); });
  return Object.values(m).sort((a, b) => b.v - a.v);
}
function tKlijenti(){
  const cs = clients(), cur = cs.find(c => c.n === TA.client) || cs[0];
  const fav = cur ? Object.entries(cur.staff).sort((a, b) => b[1] - a[1])[0] : null;
  const hist = cur ? X().bookings.filter(b => b.name === cur.n).sort((a, b) => (b.day + b.start).localeCompare(a.day + a.start)) : [];
  return `<div class="thd"><h4>Klijenti</h4><span class="muted">${cs.length} u kartoteci</span></div><div class="split" style="grid-template-columns:220px minmax(0,1fr)">
    <div class="card inbox" style="padding:6px;max-height:560px;overflow-y:auto">${cs.map(c => `<button class="msg ${cur && c.n === cur.n ? 'on' : ''}" data-t="client" data-n="${esc(c.n)}"><div class="av" style="background:color-mix(in srgb,var(--ac) 14%,#fff);color:var(--ac)">${esc(c.n[0])}</div><div style="min-width:0;flex:1"><b>${esc(c.n)}</b><span>${c.v} dolazaka · ${km0(c.sum)}</span></div>${X().notes[c.n] ? '🗂️' : ''}</button>`).join('')}</div>
    ${cur ? `<div class="stack"><div class="card"><div style="display:flex;gap:12px;align-items:center"><div class="sl-av">${esc(cur.n[0])}</div><div><b style="font-size:17px">${esc(cur.n)}</b><div class="muted">${esc(cur.tel || '')}</div></div></div>
      <div style="margin-top:10px"><div class="sumrow"><span>Dolazaka</span><b>${cur.v}</b></div><div class="sumrow"><span>Potrošio/la ukupno</span><b>${km0(cur.sum)}</b></div><div class="sumrow"><span>Najčešće kod</span><b>${fav ? staffOf(fav[0]).e + ' ' + esc(staffOf(fav[0]).n) : '—'}</b></div></div>
      ${cur.ns ? `<p style="margin-top:10px"><span class="pill x">Nije došao/la ${cur.ns}×</span></p>` : ''}</div>
      <div class="card"><h5>🗂️ Karton ${BK === 'frizer' ? '(formula boje, napomene)' : '(oblik, materijal, alergije)'}</h5><div class="fld" style="margin:0"><textarea id="slNote" data-n="${esc(cur.n)}" maxlength="400" placeholder="${BK === 'frizer' ? 'npr. Boja 6.0 + 9 %, 30 min' : 'npr. Badem, srednja dužina, samo gel'}">${esc(X().notes[cur.n] || '')}</textarea></div><p class="muted" style="margin-top:6px">Sprema se sam. Vidiš ga uz svaki termin ovog klijenta.</p></div>
      <div class="card"><h5>Termini</h5>${hist.slice(0, 6).map(b => `<div class="li" style="padding:7px 0"><div class="m"><b style="font-size:12.5px">${esc(svcName(b))}</b><small>${dlab(b.day)} ${b.start} · ${esc(staffOf(b.staff).n)} · ${km0(bPrice(b))}</small></div><span class="pill ${BST[b.st][1]}">${BST[b.st][0]}</span></div>`).join('') || '<div class="empty">Nema termina.</div>'}</div></div>` : ''}</div>`;
}
function tPoruke(){
  const ts2 = [...X().threads].sort((a, b) => a.read - b.read), cur = X().threads.find(t => t.id === TA.th) || ts2[0];
  if (cur && !cur.read) { cur.read = true; setTimeout(() => { commit(); tRender(true); }, 0); }
  return `<div class="thd"><h4>Poruke</h4></div><div class="split" style="grid-template-columns:220px minmax(0,1fr)">
    <div class="card inbox" style="padding:6px">${ts2.map(t => { const l = t.msgs[t.msgs.length - 1]; return `<button class="msg ${cur && t.id === cur.id ? 'on' : ''}" data-t="th" data-id="${t.id}"><div class="av">${esc(t.name[0])}</div><div style="min-width:0;flex:1"><b>${esc(t.name)}${t.mine ? ' · demo' : ''}</b><span>${esc(l ? l.t : '')}</span></div>${t.read ? '' : '<i class="unread"></i>'}</button>`; }).join('')}</div>
    ${cur ? `<div class="card" style="display:flex;flex-direction:column;gap:10px;background:#f7f8fa"><b>${esc(cur.name)}</b>
      <div class="chat">${cur.msgs.map(m => `<div class="bub ${m.f === 'm' ? 'me' : 'them'}">${esc(m.t)}<small>${m.time}</small></div>`).join('')}</div>
      <div class="chips" style="padding:0">${B().replies.map(t => `<button data-t="qr" data-x="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      <div class="composer"><textarea id="slRe" placeholder="Odgovor…" rows="1"></textarea><button data-t="reply" data-id="${cur.id}" aria-label="Pošalji">${ic('send')}</button></div></div>` : '<div class="card empty">Nema poruka.</div>'}</div>`;
}
function tUsluge(){
  const b = B();
  return `<div class="thd"><h4>Usluge i cijene</h4><span class="muted">promjene se odmah vide u aplikaciji</span></div>
    <div class="card" style="padding:4px 6px;overflow-x:auto"><table class="tbl"><thead><tr><th>Usluga</th><th>Ko radi</th><th>Trajanje</th><th>Cijena (KM)</th><th>Online</th></tr></thead><tbody>
    ${b.serv.map((s, i) => `<tr><td>${s[0]} <b>${esc(s[1])}</b><br><span class="muted">${esc(s[6])}</span></td><td>${s[5].map(id => staffOf(id).e).join(' ')}</td><td>${dur(s[3])}</td><td><input class="pin" type="number" min="0" step="1" value="${price(i)}" data-sp="${i}"></td>
      <td><label class="sw"><input type="checkbox" data-so="${i}" ${X().off[i] ? '' : 'checked'}><i></i></label></td></tr>`).join('')}</tbody></table></div>
    <div class="card"><h5>Radno vrijeme</h5><div class="sumrow"><span>Ponedjeljak – petak</span><b>${ts(b.open[0])} – ${ts(b.open[1])}</b></div><div class="sumrow"><span>Subota</span><b>${ts(b.sat[0])} – ${ts(b.sat[1])}</b></div><div class="sumrow"><span>Nedjelja</span><b>zatvoreno</b></div><div class="sumrow"><span>Otkazivanje</span><b>do 3 h prije</b></div></div>
    <button class="abtn ghost" data-t="reset" style="max-width:260px">↺ Vrati demo na početak</button>`;
}
function bars(vals, labels, color, fmt){
  const W = 520, H = 150, pb = 20, max = Math.max(1, ...vals) * 1.12, bw = W / vals.length;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img">${[.25, .5, .75].map(g => `<line x1="0" x2="${W}" y1="${(H - pb) * (1 - g)}" y2="${(H - pb) * (1 - g)}" stroke="#eef0f3"/>`).join('')}
    ${vals.map((v, i) => { const h = (H - pb) * v / max, x = i * bw + bw * .18, w = bw * .64; return `<rect x="${x}" y="${H - pb - h}" width="${w}" height="${Math.max(1, h)}" rx="4" fill="${color}" opacity="${i === vals.length - 1 ? 1 : .35}"><title>${labels[i]}: ${fmt(v)}</title></rect><text x="${x + w / 2}" y="${H - 5}" text-anchor="middle">${labels[i]}</text>`; }).join('')}</svg>`;
}
function tPromet(){
  const x = X(), today = dk(NOW()), done = x.bookings.filter(b => b.day === today && b.st === 'd'), rev = done.reduce((a, b) => a + bPrice(b), 0);
  const days = [], vals = [], d = NOW();
  for (let i = 6; i >= 0; i--) { const y = new Date(d); y.setDate(d.getDate() - i); days.push(DAYN[y.getDay()]); vals.push(i === 0 ? rev : y.getDay() === 0 ? 0 : 350 + hash(dk(y) + BK) % 650); }
  const by = B().staff.map(s => [s, x.bookings.filter(b => b.staff === s.id && b.st === 'd').reduce((a, b) => a + bPrice(b), 0) + 900 + hash(s.id) % 1400]);
  const top = B().serv.map((s, i) => [s, x.bookings.filter(b => b.svc.includes(i) && live(b)).length + hash(s[1]) % 20]).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const ns = x.bookings.filter(b => b.st === 'ns').length, all = x.bookings.filter(b => b.day <= today).length, mx = Math.max(...by.map(v => v[1])), mt = Math.max(...top.map(v => v[1]));
  const week = x.bookings.filter(live).length, cap = B().staff.length * 6 * (B().open[1] - B().open[0]) / 30, used = x.bookings.filter(live).reduce((a, b) => a + b.dur / 30, 0);
  return `<div class="thd"><h4>Promet</h4><span class="muted">${DAYL[NOW().getDay()]}, ${NOW().getDate()}.${NOW().getMonth() + 1}.</span></div>
    <div class="kpis"><div class="kpi"><span>${ic('chart')} Danas naplaćeno</span><b>${km0(rev)}</b><small>${done.length} usluga</small></div>
      <div class="kpi"><span>${ic('cal')} Termina (6 dana)</span><b>${week}</b><small class="up">online + telefon</small></div>
      <div class="kpi"><span>${ic('clock')} Popunjenost</span><b>${Math.round(used / cap * 100)} %</b><small>sljedećih 6 dana</small></div>
      <div class="kpi"><span>${ic('x')} Nisu došli</span><b>${ns}</b><small class="${ns ? 'dn' : 'up'}">${all ? Math.round(ns / all * 100) : 0} % · podsjetnici pomažu</small></div></div>
    <div class="grid2"><div class="card"><h5>Promet, zadnjih 7 dana</h5>${bars(vals, days, B().ac, km0)}</div>
      <div class="card"><h5>Po radniku (mjesec)</h5>${by.map(([s, v]) => `<div class="hbar"><span>${s.e} ${esc(s.n)}</span><i style="width:${v / mx * 55}%"></i><em>${km0(v)}</em></div>`).join('')}
        <h5 style="margin-top:14px">Najtraženije usluge</h5>${top.map(([s, v]) => `<div class="hbar"><span>${s[0]} ${esc(s[1])}</span><i style="width:${v / mt * 45}%"></i><em>${v}</em></div>`).join('')}</div></div>`;
}
function tRender(keep){
  const m = $('#slMain'), y = m.scrollTop;
  $('#slSide').innerHTML = tSide();
  m.innerHTML = { raspored: tRaspored, termini: tTermini, klijenti: tKlijenti, poruke: tPoruke, usluge: tUsluge, promet: tPromet }[TA.page]();
  m.scrollTop = keep ? y : 0;
  if (!keep && TA.page === 'raspored') { const nw = $('.sl-now', m); if (nw) m.scrollTop = Math.max(0, nw.offsetTop - 60); }
}
const slT = $('#slT');
slT.addEventListener('click', e => {
  const b = e.target.closest('[data-t]'); if (!b) return;
  if (b.tagName === 'A') e.preventDefault();
  const x = b.dataset.t;
  if (x === 'page') { TA.page = b.dataset.p; TA.sel = null; return tRender(); }
  if (x === 'day') { TA.day = b.dataset.d; TA.sel = null; return tRender(true); }
  if (x === 'evsel') { TA.sel = TA.sel === b.dataset.id ? null : b.dataset.id; return tRender(true); }
  if (x === 'client') { TA.client = b.dataset.n; TA.page = 'klijenti'; return tRender(); }
  if (x === 'bst') {
    const k = X().bookings.find(q => q.id === b.dataset.id); if (!k) return;
    k.st = b.dataset.s; commit(); render(true);
    if (k.mine) { const t = { c: ['✅', `Termin ${k.start} je potvrđen. Vidimo se!`], x: ['❌', 'Salon nije mogao primiti termin, izaberi drugi'], a: ['👋', 'Dobro došla/o! Majstor te čeka'], d: ['💜', 'Hvala na posjeti! Pečat je dodan na karticu'] }[k.st]; if (t) { dToast('slP', t[0], t[1]); beep(990); } }
    if (k.st === 'd') dToast('slT', '💶', `Naplaćeno ${km0(bPrice(k))}`);
    return;
  }
  if (x === 'remind') { const tm1 = workDays(2)[1], n = X().bookings.filter(k => k.day === tm1 && live(k)).length; dToast('slT', '🔔', `Podsjetnik poslan za ${n} termina (${dlab(tm1)})`); beep(990); if (upcoming().some(k => k.day === tm1)) dToast('slP', '🔔', `Podsjetnik: sutra imaš termin u ${upcoming().find(k => k.day === tm1).start}`); return; }
  if (x === 'walkin') {
    const day = dk(NOW()); if (!isWork(NOW())) return dToast('slT', '🚪', 'Danas je salon zatvoren');
    const si = B().serv.findIndex((s, i) => !X().off[i] && s[3] <= 45);
    const opts = canDo([si]).map(s => [s.id, freeStarts(day, s.id, B().serv[si][3])[0]]).filter(v => v[1] !== undefined).sort((a, b) => a[1] - b[1]);
    if (!opts.length) return dToast('slT', '⛔', 'Danas više nema slobodnog mjesta');
    const id = nid(); X().bookings.push({ id, svc: [si], staff: opts[0][0], day, start: ts(opts[0][1]), dur: B().serv[si][3], name: 'Klijent s ulice', tel: '', note: '', st: 'c', t: Date.now() });
    commit(); TA.day = day; TA.sel = id; render(true); dToast('slT', '🚶', `Upisan u ${ts(opts[0][1])} kod ${staffOf(opts[0][0]).n}`); return;
  }
  if (x === 'th') { TA.th = b.dataset.id; return tRender(); }
  if (x === 'qr') { const t = $('#slRe'); t.value = b.dataset.x; t.focus(); return; }
  if (x === 'reply') {
    const t = $('#slRe').value.trim(); if (!t) return $('#slRe').focus();
    const th = X().threads.find(q => q.id === b.dataset.id); th.msgs.push({ f: 'm', t, time: hm(NOW()) }); th.read = true; th.seen = false;
    commit(); render(true); if (th.mine) { dToast('slP', '💬', `${B().name} ti je odgovorio`); beep(990); } return;
  }
  if (x === 'reset') { try { localStorage.removeItem(KEY); } catch (er) {} S = seed(); commit(); resetUi(); Object.assign(TA, { page: 'raspored', day: '', sel: null, client: null, th: null }); render(); }
});
slT.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.sp !== undefined) { X().price[t.dataset.sp] = Math.max(0, +t.value || 0); commit(); uRender(true); dToast('slT', '💾', 'Cijena sačuvana, klijenti je već vide'); }
  if (t.dataset.so !== undefined) { X().off[t.dataset.so] = !t.checked; commit(); uRender(true); }
});
let noteT = 0;
slT.addEventListener('input', e => {
  if (e.target.id === 'slNote') { const n = e.target.dataset.n, v = e.target.value; clearTimeout(noteT); noteT = setTimeout(() => { if (v.trim()) X().notes[n] = v.trim(); else delete X().notes[n]; commit(); }, 400); }
  if (e.target.id === 'slRe') { e.target.style.height = '44px'; e.target.style.height = Math.min(100, e.target.scrollHeight) + 'px'; }
});
slT.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && e.target.id === 'slRe') { e.preventDefault(); $('[data-t=reply]', slT).click(); } });

/* =====================================================================
   PREKIDAČ SALONA + START
   ===================================================================== */
function render(keep){ uRender(keep); tRender(keep); }
function setBiz(k){
  BK = k; const b = B();
  $$('[data-biz]').forEach(x => x.classList.toggle('on', x.dataset.biz === k));
  slP.style.setProperty('--ac', b.ac); slT.style.setProperty('--ac', b.ac);
  $('#slName').textContent = b.name;
  $('#slDesc').textContent = k === 'frizer' ? 'Klijent bira uslugu, frizera i slobodan termin. U salonu tablet pokazuje raspored po radnicima, karton klijenta s formulom boje i promet.'
    : 'Klijentica bira uslugu, majstoricu i termin, gleda radove i skuplja pečate. U salonu tablet pokazuje raspored, kartone (oblik, alergije) i promet.';
  $('#slLblB').innerHTML = `<i></i>TABLET U SALONU · ${b.tab.toUpperCase()}`;
  resetUi(); Object.assign(TA, { day: '', sel: null, client: null, th: null }); render();
}
$('#slBiz').addEventListener('click', e => { const b = e.target.closest('[data-biz]'); if (b) setBiz(b.dataset.biz); });
function fromHash(){ const m = location.hash.match(/^#salon-(frizer|nokti)$/); if (m) { setBiz(m[1]); setTimeout(() => $('#salon').scrollIntoView(), 50); } }
setBiz('frizer'); fromHash(); addEventListener('hashchange', fromHash);
setInterval(() => { $$('#salon .clk').forEach(c => c.textContent = hm(NOW())); if (TA.page === 'raspored') tRender(true); }, 60000);
})();
