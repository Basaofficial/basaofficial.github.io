/* bashlab · Ponuda — demo aplikacije (auto servis, restoran; saloni su u salon.js) + formular
   Sve je lokalno: podaci demoa žive u localStorage i sinhronizuju se između kartica (BroadcastChannel). */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const km = n => (Math.round(n * 100) / 100).toFixed(2).replace('.', ',') + ' KM';
const km0 = n => Math.round(n).toLocaleString('de-DE') + ' KM';
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const pad = n => String(n).padStart(2, '0');
const hm = d => pad(d.getHours()) + ':' + pad(d.getMinutes());
const dk = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dp = k => new Date(k + 'T12:00:00');
const ic = n => `<svg class="i"><use href="#i-${n}"/></svg>`;
const NOW = () => new Date();
const DAYN = ['Ned', 'Pon', 'Uto', 'Sri', 'Čet', 'Pet', 'Sub'];
const DAYL = ['nedjelja', 'ponedjeljak', 'utorak', 'srijeda', 'četvrtak', 'petak', 'subota'];
const dlab = k => { const d = dp(k); return `${DAYN[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}.`; };
const mins = t => Math.max(0, Math.round((Date.now() - t) / 60000));
$('#yr').textContent = NOW().getFullYear();
const tick = () => $$('.clk').forEach(c => c.textContent = hm(NOW()));
tick(); setInterval(tick, 15000);

/* ---------- reveal + progres ---------- */
const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' }) : null;
const reveal = (root = document) => $$('.rv:not(.in)', root).forEach(el => io ? io.observe(el) : el.classList.add('in'));
reveal();
const prog = $('#prog');
addEventListener('scroll', () => { const h = document.documentElement; prog.style.width = (h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight) * 100) + '%'; }, { passive: true });

/* ---------- zvuk i obavijesti u uređaju ---------- */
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
const narrow = () => matchMedia('(max-width:1080px)').matches;

/* =====================================================================
   PODACI — AUTO SERVIS
   ===================================================================== */
const CARS = {
  'Volkswagen': { 'Golf 7 (2012–2020)': ['1.6 TDI', '2.0 TDI', '1.4 TSI'], 'Golf 5 (2003–2008)': ['1.9 TDI', '2.0 TDI', '1.6 benzin'], 'Passat B8 (2014–2023)': ['1.6 TDI', '2.0 TDI'], 'Passat B6 (2005–2010)': ['1.9 TDI', '2.0 TDI'] },
  'Škoda': { 'Octavia 3 (2013–2020)': ['1.6 TDI', '2.0 TDI', '1.4 TSI'], 'Fabia 2 (2007–2014)': ['1.2 benzin', '1.6 TDI'] },
  'Audi': { 'A4 B8 (2007–2015)': ['2.0 TDI', '1.8 TFSI'], 'A3 8P (2003–2012)': ['1.9 TDI', '2.0 TDI'] },
  'BMW': { 'Serija 3 F30 (2011–2019)': ['318d', '320d'], 'Serija 5 E60 (2003–2010)': ['520d', '530d'] },
  'Mercedes-Benz': { 'C klasa W204 (2007–2014)': ['C 200 CDI', 'C 220 CDI'] },
  'Opel': { 'Astra J (2009–2015)': ['1.7 CDTI', '1.4 Turbo'] },
  'Renault': { 'Megane 3 (2008–2016)': ['1.5 dCi', '1.6 benzin'] },
  'Peugeot': { '308 (2013–2021)': ['1.6 HDi', '1.2 PureTech'] }
};
const isDiesel = e => /TDI|CDTI|dCi|HDi|CDI|\d{3}d/.test(e);
// [kategorija, ikona, naziv, brend, cijena, samo (d=dizel, b=benzin), garancija mj.]
const PARTS = [
  ['Filteri', '🛢️', 'Filter ulja', 'Mann-Filter', 18, '', 24], ['Filteri', '💨', 'Filter zraka', 'Mann-Filter', 26, '', 24],
  ['Filteri', '❄️', 'Filter kabine (polenski)', 'Bosch', 22, '', 24], ['Filteri', '⛽', 'Filter goriva', 'Bosch', 39, 'd', 24],
  ['Kočnice', '🛑', 'Prednje kočione pločice', 'Brembo', 76, '', 24], ['Kočnice', '💿', 'Prednji kočioni diskovi (par)', 'Brembo', 165, '', 24],
  ['Kočnice', '🛑', 'Zadnje kočione pločice', 'TRW', 62, '', 24], ['Ulje', '🧴', 'Motorno ulje 5W-30, 5 L', 'Castrol', 86, '', 0],
  ['Ulje', '🧴', 'Ulje mjenjača 75W-90, 1 L', 'Febi', 24, '', 0], ['Elektrika', '🔋', 'Akumulator 74 Ah', 'Varta', 215, '', 36],
  ['Elektrika', '⚡', 'Svjećice (komplet)', 'NGK', 52, 'b', 24], ['Elektrika', '🔥', 'Grijači (komplet)', 'Bosch', 96, 'd', 24],
  ['Ostalo', '🌧️', 'Metlice brisača (par)', 'Bosch', 36, '', 12], ['Ostalo', '⚙️', 'Set zupčastog remena + pumpa', 'INA', 345, '', 24],
  ['Ostalo', '🔩', 'Set kvačila', 'LuK', 485, '', 24]
];
const PCATS = ['Sve', 'Filteri', 'Kočnice', 'Ulje', 'Elektrika', 'Ostalo'];
const MAKEF = { 'BMW': 1.3, 'Mercedes-Benz': 1.32, 'Audi': 1.22 };
// [ikona, naziv, opis, trajanje min, početna cijena]
const SERV = [
  ['🛢️', 'Mali servis', 'Ulje i filteri', 60, 50], ['🧰', 'Veliki servis', 'Remen, pumpa, filteri', 240, 250],
  ['🛑', 'Kočnice', 'Pločice i diskovi', 90, 40], ['💻', 'Dijagnostika', 'Čitanje grešaka', 30, 30],
  ['❄️', 'Klima servis', 'Punjenje i dezinfekcija', 60, 70], ['🛞', 'Gume', 'Zamjena i balans', 45, 30]
];
const SLOTS = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00'];
const NAMES = ['Emir H.', 'Amra S.', 'Dino M.', 'Jasmin K.', 'Lejla B.', 'Adnan P.', 'Senad T.', 'Merima D.', 'Haris O.', 'Selma V.', 'Kenan A.', 'Nedim R.'];
const CARX = ['VW Golf 7 2.0 TDI', 'Škoda Octavia 1.6 TDI', 'Passat B6 1.9 TDI', 'Audi A4 2.0 TDI', 'BMW 320d F30', 'Opel Astra 1.7 CDTI', 'Golf 5 1.9 TDI', 'Megane 1.5 dCi'];
const BST = { n: ['Na čekanju', 'n'], c: ['Potvrđen', 'w'], w: ['U radu', 'v'], d: ['Gotovo', 'c'], x: ['Otkazan', 'x'] };
const isWork = d => d.getDay() !== 0;
function workDays(n = 8){ const out = [], d = NOW(); d.setHours(12, 0, 0, 0); if (!isWork(d)) d.setDate(d.getDate() + 1); while (out.length < n) { if (isWork(d)) out.push(dk(d)); d.setDate(d.getDate() + 1); } return out; }
const slotOff = (day, s) => dp(day).getDay() === 6 && s >= '13:00';

/* =====================================================================
   PODACI — RESTORAN
   ===================================================================== */
const M_LEP = { n: 'Lepinja', o: [['Obična', 0], ['Sa kajmakom', 1.5]] };
const M_PRI = { n: 'Dodaci', multi: 1, o: [['Luk', 0], ['Ajvar', 1], ['Kajmak', 1.5], ['Pavlaka', 1]] };
const M_POM = { n: 'Prilog', o: [['Pomfrit', 0], ['Pekarski krompir', 1], ['Sezonska salata', 0]] };
const M_VEL = { n: 'Veličina', o: [['0,33 l', 0], ['0,5 l', 1]] };
const M_SL = { n: 'Dodaci', multi: 1, o: [['Šlag', .5], ['Čokoladni preliv', .5]] };
const M_KAF = { n: 'Uz kafu', multi: 1, o: [['Mlijeko', 0], ['Rahatlokum', 0], ['Šećer', 0]] };
const MENU = [
  { id: 'c10', c: 'Roštilj', e: '🥙', n: 'Ćevapi, 10 kom', d: 'Domaći ćevapi od junetine u somunu, s lukom i kajmakom.', p: 10, al: ['gluten', 'mlijeko'], pop: 1, mods: [M_LEP, M_PRI] },
  { id: 'c5', c: 'Roštilj', e: '🥙', n: 'Ćevapi, 5 kom', d: 'Pola porcije u somunu, s lukom.', p: 6, al: ['gluten'], mods: [M_LEP, M_PRI] },
  { id: 'plj', c: 'Roštilj', e: '🍔', n: 'Pljeskavica punjena', d: 'Punjena kajmakom i sirom, uz pomfrit.', p: 12, al: ['gluten', 'mlijeko'], pop: 1, mods: [M_POM] },
  { id: 'raz', c: 'Roštilj', e: '🍢', n: 'Pileći ražnjići', d: 'Piletina s povrćem, ajvar i lepinja.', p: 13, al: ['gluten'], mods: [M_POM] },
  { id: 'mij', c: 'Roštilj', e: '🍖', n: 'Miješano meso za 2', d: 'Ćevapi, pljeskavica, ražnjići i kobasice, pomfrit i salata.', p: 32, al: ['gluten', 'mlijeko'], pop: 1 },
  { id: 'beg', c: 'Domaće', e: '🍲', n: 'Begova čorba', d: 'Piletina, bamija i povrće, kao kod nane.', p: 6, al: ['celer'] },
  { id: 'pap', c: 'Domaće', e: '🫑', n: 'Punjene paprike', d: 'Mljeveno meso i riža, pire krompir.', p: 11, al: ['mlijeko'] },
  { id: 'bur', c: 'Domaće', e: '🥧', n: 'Burek', d: 'Domaća pita s mesom, porcija.', p: 6, al: ['gluten'], pop: 1, mods: [{ n: 'Uz pitu', multi: 1, o: [['Jogurt', 1.5], ['Kiselo mlijeko', 1.5]] }] },
  { id: 'sir', c: 'Domaće', e: '🥧', n: 'Sirnica', d: 'Domaća pita sa sirom, porcija.', p: 5, al: ['gluten', 'mlijeko', 'jaja'] },
  { id: 'sop', c: 'Salate', e: '🥗', n: 'Šopska salata', d: 'Paradajz, krastavac, paprika i sir.', p: 5, al: ['mlijeko'] },
  { id: 'sez', c: 'Salate', e: '🥬', n: 'Sezonska salata', d: 'Kupus, paradajz i paprika.', p: 4, al: [] },
  { id: 'kaf', c: 'Pića', e: '☕', n: 'Bosanska kafa', d: 'U džezvi, uz rahatlokum.', p: 2.5, al: [], pop: 1, mods: [M_KAF] },
  { id: 'col', c: 'Pića', e: '🥤', n: 'Coca-Cola', d: 'Hladna, iz frižidera.', p: 3, al: [], mods: [M_VEL] },
  { id: 'voda', c: 'Pića', e: '💧', n: 'Kisela voda', d: 'Prirodno gazirana, 0,5 l.', p: 2.5, al: [] },
  { id: 'lim', c: 'Pića', e: '🍋', n: 'Domaća limunada', d: 'Svježe cijeđena, 0,4 l, s mentom.', p: 4, al: [] },
  { id: 'bak', c: 'Deserti', e: '🍯', n: 'Baklava', d: 'Orasi i agda, dva komada.', p: 4, al: ['gluten', 'orašasti'], pop: 1 },
  { id: 'tuf', c: 'Deserti', e: '🍎', n: 'Tufahija', d: 'Jabuka punjena orasima, šlag.', p: 4.5, al: ['orašasti', 'mlijeko'], mods: [M_SL] },
  { id: 'sla', c: 'Deserti', e: '🍨', n: 'Sladoled, 2 kugle', d: 'Vanilija, čokolada ili jagoda.', p: 4, al: ['mlijeko'], mods: [M_SL] }
];
const DISH = Object.fromEntries(MENU.map(m => [m.id, m]));
const RCATS = [['Popularno', '⭐'], ['Roštilj', '🔥'], ['Domaće', '🥘'], ['Salate', '🥗'], ['Pića', '🥤'], ['Deserti', '🍰']];
const PLATE = { 'Roštilj': ['#7b4a2c', '#4a2a17'], 'Domaće': ['#8c6a4f', '#5a3f2c'], 'Salate': ['#6b8f5a', '#3f5e34'], 'Pića': ['#5d7b93', '#36495a'], 'Deserti': ['#a0705a', '#6e4535'] };
const plate = (m, cls = '') => { const w = PLATE[m.c] || PLATE['Roštilj']; return `<div class="pl ${cls}" style="--w1:${w[0]};--w2:${w[1]}"><span>${m.e}</span></div>`; };
const TABLES = [ // id, x%, y%, w, h, oblik, mjesta
  [1, 5, 11, 12, 18, 'round', 2], [2, 21, 11, 12, 18, 'round', 2], [3, 37, 11, 12, 18, 'round', 2], [4, 5, 43, 17, 18, 'sq', 4], [5, 27, 43, 17, 18, 'sq', 4],
  [6, 5, 75, 17, 18, 'sq', 4], [7, 27, 75, 17, 18, 'sq', 4], [8, 56, 13, 22, 20, 'sq', 6], [9, 56, 47, 22, 20, 'sq', 6], [10, 84, 11, 12, 18, 'round', 2],
  [11, 84, 43, 12, 18, 'round', 2], [12, 84, 75, 12, 18, 'round', 2]
];

/* =====================================================================
   STANJE (zajedničko za oba uređaja i sve kartice)
   ===================================================================== */
const KEY = 'bashlab-ponuda-demo-v2';
function seed(){
  const S = { v: 2, day: dk(NOW()), seq: 60, garage: null, bookings: [], parts: [], threads: [], orders: [], calls: [], stock: {}, sprice: SERV.map(s => s[4]), svcOff: {}, soldOut: {}, mprice: {}, paid: {} };
  const days = workDays(6), nowH = NOW().getHours(), today = dk(NOW());
  let k = 0;
  days.forEach((day, di) => SLOTS.forEach(s => {
    if (slotOff(day, s)) return;
    const h = hash(day + s); if (h % 100 > (di === 0 ? 62 : 40)) return;
    const past = day === today && +s.slice(0, 2) < nowH, cur = day === today && +s.slice(0, 2) === nowH;
    const st = past ? (h % 5 ? 'd' : 'w') : cur ? 'w' : (h % 4 ? 'c' : 'n');
    S.bookings.push({ id: 'AC-' + (2100 + (++k) * 37 % 900), svc: h % SERV.length, day, slot: s, car: CARX[h % CARX.length], name: NAMES[h % NAMES.length], tel: '06' + (h % 7 + 1) + ' ' + (100 + h % 900) + ' ' + (100 + (h >> 4) % 900), note: '', st, seed: 1 });
  }));
  PARTS.forEach((p, i) => S.stock[i] = [6, 2, 9, 0, 4, 3, 1, 12, 7, 2, 5, 0, 8, 1, 2][i]);
  S.parts.push({ id: 'ND-4412', car: 'Golf 7 2.0 TDI', items: [{ n: 'Prednje kočione pločice', p: 76, q: 1 }, { n: 'Prednji kočioni diskovi (par)', p: 165, q: 1 }], total: 241, ugr: true, st: 'n', t: Date.now() - 50 * 60000, name: 'Emir H.' });
  S.parts.push({ id: 'ND-4398', car: 'Passat B6 1.9 TDI', items: [{ n: 'Filter goriva', p: 39, q: 1 }, { n: 'Filter ulja', p: 18, q: 1 }], total: 57, ugr: false, st: 'r', t: Date.now() - 200 * 60000, name: 'Selma V.' });
  S.threads.push({ id: 'T1', name: 'Haris O.', car: 'Audi A4 2.0 TDI', read: false, msgs: [{ f: 'k', t: 'Pali mi se lampica motora i gubi snagu na autoputu. Koliko košta dijagnostika i imate li danas termin?', time: '08:12' }] });
  S.threads.push({ id: 'T2', name: 'Amra S.', car: 'Škoda Octavia 1.6 TDI', read: true, msgs: [{ f: 'k', t: 'Imate li zimske gume 205/55 R16?', time: 'jučer' }, { f: 'm', t: 'Imamo, Continental i Sava. Dođite pa izaberete, montaža je 30 KM.', time: 'jučer' }] });
  // restoran: današnji promet
  const h0 = 9, h1 = Math.max(12, Math.min(22, nowH));
  let oid = 0;
  for (let h = h0; h <= h1; h++) {
    const n = 1 + hash('h' + h) % (h >= 12 && h <= 14 || h >= 19 ? 5 : 3);
    for (let j = 0; j < n; j++) {
      const r = hash(h + '-' + j), lines = [], cnt = 1 + r % 4;
      for (let q = 0; q < cnt; q++) { const m = MENU[hash(r + 'x' + q) % MENU.length]; lines.push({ d: m.id, sel: {}, q: 1 + (hash(r + q) % 4 === 0 ? 1 : 0) }); }
      const t = new Date(); t.setHours(h, (r % 55), 0, 0);
      S.orders.push({ id: 'O' + (++oid), table: 1 + r % 12, kiosk: r % 5 === 0, where: 'ovdje', lines, st: 's', paid: 1, t: Math.min(t.getTime(), Date.now() - 70 * 60000), seed: 1 });
    }
  }
  const mk = (id, table, lines, st, ago, extra = {}) => S.orders.push(Object.assign({ id, table, kiosk: false, where: 'ovdje', lines, st, t: Date.now() - ago * 60000, seed: 1 }, extra));
  mk('S2-301', 2, [{ d: 'c10', sel: { 0: [1], 1: [0, 2] }, q: 2 }, { d: 'col', sel: { 0: [1] }, q: 2 }], 'p', 9);
  mk('S8-302', 8, [{ d: 'mij', sel: {}, q: 1 }, { d: 'sop', sel: {}, q: 2 }, { d: 'lim', sel: {}, q: 3 }], 'n', 2, { note: 'Jedno dijete, ako može manji tanjir' });
  mk('A17', 0, [{ d: 'plj', sel: { 0: [0] }, q: 1 }, { d: 'kaf', sel: {}, q: 1 }], 'd', 14, { kiosk: true, where: 'van' });
  mk('S11-303', 11, [{ d: 'kaf', sel: { 0: [1] }, q: 2 }, { d: 'bak', sel: {}, q: 2 }], 's', 25);
  S.calls.push({ id: 'C1', t: 11, k: 'Račun', time: hm(new Date(Date.now() - 3 * 60000)), done: false });
  return S;
}
let S = load();
function load(){ try { const x = JSON.parse(localStorage.getItem(KEY) || 'null'); if (x && x.v === 2 && x.day === dk(NOW())) return x; } catch (e) {} return seed(); }
let bc = null; try { bc = new BroadcastChannel('bashlab-ponuda-v2'); } catch (e) {}
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} try { bc && bc.postMessage(1); } catch (e) {} }
function counts(){ return { o: S.orders.filter(o => o.st === 'n').length, b: S.bookings.filter(b => b.st === 'n').length, m: S.threads.filter(t => !t.read).length }; }
let lastC = counts();
function synced(){
  try { const x = JSON.parse(localStorage.getItem(KEY) || 'null'); if (x && x.v === 2) S = x; } catch (e) {}
  const c = counts();
  if (c.o > lastC.o) { beep(); dToast('rsT', '🔔', 'Nova narudžba stigla'); }
  if (c.b > lastC.b) { beep(); dToast('svT', '📅', 'Novi termin za potvrdu'); }
  if (c.m > lastC.m) { beep(660); dToast('svT', '💬', 'Nova poruka od kupca'); }
  lastC = c; renderAll(true);
}
if (bc) bc.onmessage = synced;
else addEventListener('storage', e => { if (e.key === KEY) synced(); });
function commit(){ save(); lastC = counts(); }
const nid = p => p + '-' + (1000 + (++S.seq * 37) % 9000);
function renderAll(keep){ svRender(keep); svAdmin(keep); rsRender(keep); rsAdmin(keep); }

/* ---------- prekidači uređaja na mobitelu ---------- */
$$('.devsw').forEach(sw => sw.addEventListener('click', e => {
  const b = e.target.closest('[data-dev]'); if (!b) return;
  $$('[data-dev]', sw).forEach(x => x.classList.toggle('on', x === b));
  const st = document.getElementById(sw.dataset.for); st.classList.toggle('show-a', b.dataset.dev === 'a'); st.classList.toggle('show-b', b.dataset.dev === 'b');
  st.scrollIntoView({ behavior: 'smooth', block: 'start' });
}));
function hintSwitch(stageId, devToast, emoji, text){
  if (!narrow()) return;
  dToast(devToast, emoji, text);
}

/* =====================================================================
   AUTO SERVIS — APLIKACIJA KUPCA
   ===================================================================== */
const SV = { tab: 'home', sel: { make: '', model: '', eng: '' }, q: '', pcat: 'Sve', cart: {}, sheet: null, ugr: true, pdone: null,
  bstep: 1, svc: null, day: '', slot: '', bdone: null, check: '', checked: false, form: { car: '', name: '', tel: '', note: '' } };
const carStr = c => c && c.make && c.model ? `${c.make} ${c.model.replace(/\s*\(.*\)/, '')}${c.eng ? ' ' + c.eng : ''}` : '';
const sprice = i => S.sprice[i] ?? SERV[i][4];
function partsFor(){
  const c = SV.sel; if (!c.eng) return [];
  const f = MAKEF[c.make] || 1, dz = isDiesel(c.eng);
  return PARTS.map((p, i) => ({ i, cat: p[0], e: p[1], name: p[2], brand: p[3], price: Math.round(p[4] * f * (0.94 + (hash(c.model + p[2]) % 13) / 100)), only: p[5], gar: p[6],
    stock: S.stock[i] ?? 0, no: (p[3].slice(0, 2).toUpperCase()) + ' ' + (hash(c.model + c.eng + p[2]) % 90000 + 10000) }))
    .filter(p => !p.only || (p.only === 'd' ? dz : !dz));
}
const cartN = () => Object.values(SV.cart).reduce((a, b) => a + b, 0);
function cartLines(){ const all = partsFor(); return Object.entries(SV.cart).map(([i, q]) => { const p = all.find(x => x.i == i); return p && { p, q }; }).filter(Boolean); }
const cartSum = () => cartLines().reduce((a, l) => a + l.p.price * l.q, 0);
function taken(day, s){
  if (slotOff(day, s)) return true;
  if (day === dk(NOW()) && +s.slice(0, 2) <= NOW().getHours()) return true;
  return S.bookings.some(b => b.day === day && b.slot === s && b.st !== 'x');
}
function openNow(){ const n = NOW(), d = n.getDay(), h = n.getHours() + n.getMinutes() / 60; return d !== 0 && h >= 8 && h < (d === 6 ? 13 : 17); }

function svHome(){
  const g = S.garage, mine = S.bookings.filter(b => b.mine).slice(-3).reverse();
  const res = SV.checked && SV.check ? (S.bookings.find(b => b.id === SV.check) || 'none') : null;
  let track = '';
  if (res === 'none') track = `<p class="muted" style="margin-top:8px">Nema termina s tim kodom. Kod dobiješ kad zakažeš termin.</p>`;
  else if (res) {
    if (res.st === 'x') track = `<p style="margin-top:10px"><span class="pill x">Otkazan</span> <span class="muted">Servis je otkazao termin, nazovi nas.</span></p>`;
    else { const idx = ['n', 'c', 'w', 'd'].indexOf(res.st);
      track = `<div class="track"><span class="fill" style="width:calc(${idx / 3 * 100}% - ${idx / 3 * 32}px)"></span>${['Primljen', 'Potvrđen', 'U radu', 'Gotovo'].map((l, i) => `<div class="${i <= idx ? 'on' : ''} ${i === idx ? 'cur' : ''}"><i>${i <= idx ? '✓' : i + 1}</i>${l}</div>`).join('')}</div>
      <div class="sumrow"><span>Auto</span><b>${esc(res.car || '—')}</b></div><div class="sumrow"><span>Usluga</span><b>${esc(SERV[res.svc][1])}</b></div><div class="sumrow"><span>Termin</span><b>${dlab(res.day)} u ${res.slot}</b></div>
      ${res.st === 'd' ? `<div class="sumrow"><span>Za platiti</span><b>od ${km0(sprice(res.svc))}</b></div><p class="muted" style="margin-top:8px">✅ Auto je spreman, možeš doći po njega.</p>` : ''}`; }
  }
  const o = openNow();
  return `<div class="sv-hero"><div class="hi">Dobro došli 👋</div><h3>Auto Centar Mejdan</h3>
    <span class="open ${o ? '' : 'cl'}"><i></i>${o ? 'Otvoreno · do ' + (NOW().getDay() === 6 ? '13' : '17') + 'h' : 'Zatvoreno · Pon–Pet 8–17, Sub 8–13'}</span>
    <div class="qa"><a href="#" data-x="noop">${ic('phone')}Pozovi</a><a href="https://www.google.com/maps/search/?api=1&query=Tuzla" target="_blank" rel="noopener">${ic('nav')}Mapa</a><a href="#" data-x="tab" data-t="ask">${ic('viber')}Poruka</a><a href="#" data-x="tab" data-t="book">${ic('cal')}Termin</a></div></div>
  <div class="garage"><div class="car">${ic('car')}</div><div style="flex:1;min-width:0">${g ? `<span class="muted">Moja garaža</span><b>${esc(carStr(g))}</b>` : `<b>Dodaj svoj auto</b><span class="muted">Za dijelove koji tačno odgovaraju</span>`}</div><button class="abtn sm out" data-x="tab" data-t="parts">${g ? 'Dijelovi' : 'Dodaj'}</button></div>
  <div class="pad" style="padding-top:2px">
    <div class="card"><h5>${ic('search')} Status popravke</h5>
      <div style="display:flex;gap:8px"><input class="inp" id="svCheck" placeholder="Kod, npr. AC-2137" value="${esc(SV.check)}" style="text-transform:uppercase;flex:1;min-width:0"><button class="abtn sm" data-x="check">Provjeri</button></div>
      ${mine.length ? `<div class="chips" style="margin-top:10px;padding-bottom:0">${mine.map(b => `<button data-x="mycode" data-c="${b.id}">${b.id}</button>`).join('')}</div>` : ''}${track}</div>
    <div class="ttl">Usluge i cijene <small>klikni za termin</small></div>
    <div class="svc">${SERV.map((s, i) => S.svcOff[i] ? '' : `<button data-x="pick-svc" data-i="${i}"><span class="ico">${s[0]}</span><b>${s[1]}</b><small>${s[2]}</small><span class="pr">od ${km0(sprice(i))}</span></button>`).join('')}</div>
    <div class="card" style="margin-top:12px"><h5>${ic('pin')} Gdje smo</h5><div class="sumrow"><span>Adresa</span><b>Ulica Primjer 12, Tuzla</b></div><div class="sumrow"><span>Pon–Pet</span><b>08–17h</b></div><div class="sumrow"><span>Subota</span><b>08–13h</b></div></div>
  </div>`;
}
function svPartsList(){
  const q = SV.q.trim().toLowerCase();
  const list = partsFor().filter(p => (SV.pcat === 'Sve' || p.cat === SV.pcat) && (!q || (p.name + ' ' + p.brand).toLowerCase().includes(q)));
  if (!list.length) return `<div class="empty">${ic('search')}Nema dijelova za „${esc(SV.q)}“.<br>Pošalji nam poruku, naručimo za 1–2 dana.</div>`;
  return `<div class="card" style="padding:2px 14px">${list.map(p => `<div class="li" data-x="psheet" data-i="${p.i}" style="cursor:pointer"><div class="part-tile">${p.e}</div>
    <div class="m"><b>${esc(p.name)}</b><small>${esc(p.brand)} · ${p.stock > 0 ? `<span class="st-ok">● Na stanju</span>` : `<span class="st-w">● 1–2 dana</span>`}</small></div>
    <div class="p">${km(p.price)}</div><button class="add ${SV.cart[p.i] ? 'in' : ''}" data-x="cart" data-i="${p.i}" aria-label="Dodaj u korpu">${SV.cart[p.i] ? ic('check') : '+'}</button></div>`).join('')}</div>`;
}
function svParts(){
  if (SV.pdone) return `<div class="okbox"><div class="big">📦</div><h4>Narudžba poslana</h4><p class="muted">Broj narudžbe</p><div class="code">${SV.pdone}</div>
    <p class="muted" style="margin:4px 0 18px">Javimo ti se kad dijelovi budu spremni${SV.ugr ? ' i dogovorimo termin za ugradnju' : ''}.</p><button class="abtn" data-x="pagain">Nazad na dijelove</button></div>`;
  const c = SV.sel, makes = Object.keys(CARS), models = c.make ? Object.keys(CARS[c.make]) : [], engs = c.model ? CARS[c.make][c.model] : [];
  const n = cartN();
  const picker = c.eng ? `<div class="garage" style="margin:0 0 12px"><div class="car">${ic('car')}</div><div style="flex:1;min-width:0"><span class="muted">Dijelovi za</span><b>${esc(carStr(c))}</b></div><button class="abtn sm ghost" data-x="carchange">Promijeni</button></div>`
    : `<div class="card"><h5>${ic('car')} Izaberi svoj auto</h5>
      <div class="fld"><span>Marka</span><select data-f="make"><option value="">Izaberi marku</option>${makes.map(m => `<option ${m === c.make ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></div>
      <div class="two"><div class="fld"><span>Model</span><select data-f="model" ${c.make ? '' : 'disabled'}><option value="">Model</option>${models.map(m => `<option ${m === c.model ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></div>
      <div class="fld"><span>Motor</span><select data-f="eng" ${c.model ? '' : 'disabled'}><option value="">Motor</option>${engs.map(m => `<option ${m === c.eng ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></div></div>
      <button class="abtn ghost sm" style="width:100%" data-x="vin">Ne znam model? Pošalji broj šasije</button></div>`;
  return `<div class="pad"><div class="ttl">Dijelovi ${n ? `<small>${n} u korpi</small>` : ''}</div>${picker}
    ${c.eng ? `<div class="search">${ic('search')}<input id="svQ" placeholder="Traži dio, npr. pločice" value="${esc(SV.q)}" autocomplete="off"></div>
    <div class="chips">${PCATS.map(x => `<button class="${x === SV.pcat ? 'on' : ''}" data-x="pcat" data-c="${x}">${x}</button>`).join('')}</div>
    <div id="svList">${svPartsList()}</div>` : `<div class="empty">${ic('car')}Izaberi marku, model i motor da vidiš dijelove koji tačno odgovaraju.</div>`}
  </div>${n ? `<div class="sticky-bot"><button class="cartbtn" style="--ac:#0a52d6" data-x="cartsheet"><span class="n">${n}</span><span>Pregled korpe</span><span>${km(cartSum())}</span></button></div>` : ''}`;
}
function svBook(){
  if (SV.bdone) return `<div class="okbox"><div class="big">📅</div><h4>Termin je zakazan</h4><p class="muted">Tvoj kod za praćenje</p><div class="code">${SV.bdone}</div>
    <p class="muted" style="margin:4px 0 18px">Servis će potvrditi termin. Status pratiš na početnoj, a javimo ti se i porukom.</p>
    <button class="abtn" data-x="see-status">Prati status</button><div style="height:8px"></div><button class="abtn ghost" data-x="bagain">Novi termin</button></div>`;
  const st = SV.bstep, days = workDays(8);
  if (!SV.day || !days.includes(SV.day)) SV.day = days.find(d => SLOTS.some(s => !taken(d, s))) || days[0];
  const head = `<div class="ttl">Zakaži servis <small>korak ${st} / 3</small></div><div class="stepper">${[1, 2, 3].map(i => `<i class="${i <= st ? 'on' : ''}"></i>`).join('')}</div>`;
  if (st === 1) return `<div class="pad">${head}<p class="muted" style="margin:-4px 2px 12px">Šta treba uraditi?</p>
    <div class="svc">${SERV.map((s, i) => S.svcOff[i] ? '' : `<button class="${SV.svc === i ? 'on' : ''}" data-x="svc" data-i="${i}"><span class="ico">${s[0]}</span><b>${s[1]}</b><small>${s[3] >= 60 ? String(s[3] / 60).replace('.', ',') + ' h' : s[3] + ' min'}</small><span class="pr">od ${km0(sprice(i))}</span></button>`).join('')}</div></div>
    <div class="sticky-bot"><button class="abtn" data-x="bnext" ${SV.svc === null ? 'disabled' : ''}>Dalje</button></div>`;
  if (st === 2) { const free = SLOTS.filter(s => !taken(SV.day, s)).length;
    return `<div class="pad">${head}<div class="sec-h" style="margin-top:0">Dan</div>
    <div class="cal">${days.map(d => { const x = dp(d), full = SLOTS.every(s => taken(d, s)); return `<button class="${d === SV.day ? 'on' : ''}" data-x="day" data-d="${d}" ${full ? 'disabled style="opacity:.4"' : ''}>${DAYN[x.getDay()]}<b>${x.getDate()}</b>${full ? 'puno' : x.getMonth() + 1 + '.'}</button>`; }).join('')}</div>
    <div class="sec-h">Slobodni termini · ${free}</div>
    <div class="slots">${SLOTS.map(s => `<button class="${s === SV.slot ? 'on' : ''}" data-x="slot" data-s="${s}" ${taken(SV.day, s) ? 'disabled' : ''}>${s}</button>`).join('')}</div>
    <p class="muted" style="margin-top:12px">${ic('clock')} ${esc(SERV[SV.svc][1])} traje oko ${SERV[SV.svc][3] >= 60 ? String(SERV[SV.svc][3] / 60).replace('.', ',') + ' h' : SERV[SV.svc][3] + ' min'}.</p></div>
    <div class="sticky-bot"><div class="two"><button class="abtn ghost" data-x="bback">Nazad</button><button class="abtn" data-x="bnext" ${SV.slot ? '' : 'disabled'}>Dalje</button></div></div>`; }
  const f = SV.form; if (!f.car) f.car = carStr(S.garage);
  return `<div class="pad">${head}
    <div class="card"><h5>Pregled</h5><div class="sumrow"><span>Usluga</span><b>${esc(SERV[SV.svc][1])}</b></div><div class="sumrow"><span>Termin</span><b>${DAYL[dp(SV.day).getDay()]}, ${dlab(SV.day).split(' ')[1]} u ${SV.slot}</b></div><div class="sumrow"><span>Cijena</span><b>od ${km0(sprice(SV.svc))}</b></div></div>
    <div class="card">
      <div class="fld"><span>Auto</span><input data-bf="car" maxlength="60" placeholder="npr. VW Golf 7 2.0 TDI" value="${esc(f.car)}"></div>
      <div class="two"><div class="fld"><span>Ime</span><input data-bf="name" maxlength="40" placeholder="Ime" value="${esc(f.name)}" autocomplete="off"></div><div class="fld"><span>Telefon</span><input data-bf="tel" maxlength="20" inputmode="tel" placeholder="06x xxx xxx" value="${esc(f.tel)}" autocomplete="off"></div></div>
      <div class="fld" style="margin:0"><span>Napomena</span><input data-bf="note" maxlength="140" placeholder="npr. lupka naprijed lijevo" value="${esc(f.note)}"></div>
    </div></div>
    <div class="sticky-bot"><div class="two"><button class="abtn ghost" data-x="bback">Nazad</button><button class="abtn" data-x="book">Potvrdi termin</button></div></div>`;
}
function svAsk(){
  const th = S.threads.find(t => t.mine);
  const msgs = th ? th.msgs : [];
  return `<div class="pad" style="padding-bottom:4px"><div class="ttl" style="margin-bottom:6px">Poruke <small>odgovaramo u radno vrijeme</small></div>
    <div class="chat"><div class="bub them">Zdravo! 👋 Pišite nam pitanje ili pošaljite sliku kvara, odgovara majstor.<small>Auto Centar Mejdan</small></div>
    ${msgs.map(m => `<div class="bub ${m.f === 'k' ? 'me' : 'them'}">${m.img ? `📷 <i>${esc(m.img)}</i><br>` : ''}${esc(m.t)}<small>${m.f === 'm' ? 'Majstor · ' : ''}${m.time}</small></div>`).join('')}</div></div>
  <div class="sticky-bot" style="padding-top:20px">${msgs.length ? '' : `<div class="chips">${['Koliko košta mali servis?', 'Imate li termin danas?', 'Provjerite dio po broju šasije'].map(t => `<button data-x="qs" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>`}
    <div class="composer"><label title="Slika">${ic('clip')}<input type="file" accept="image/*" id="svImg" hidden></label><textarea id="svMsg" placeholder="Napiši poruku…" rows="1"></textarea><button data-x="send" aria-label="Pošalji">${ic('send')}</button></div>
    <div class="muted" id="svImgN" style="margin-top:6px;min-height:0"></div></div>`;
}
function svSheet(){
  if (SV.sheet === null) return '';
  if (SV.sheet === 'cart') {
    const ls = cartLines();
    return `<div class="sheet-bg" data-x="close"></div><div class="sheet"><div class="grab"></div><button class="x" data-x="close">${ic('x')}</button>
      <div class="ttl" style="margin-top:0">Korpa</div><p class="muted" style="margin:-8px 2px 8px">${esc(carStr(SV.sel))}</p>
      ${ls.map(l => `<div class="li"><div class="part-tile" style="width:40px;height:40px;font-size:18px">${l.p.e}</div><div class="m"><b>${esc(l.p.name)}</b><small>${esc(l.p.brand)} · ${km(l.p.price)}</small></div>
        <div class="qty"><button data-x="cq" data-i="${l.p.i}" data-d="-1">−</button><b>${l.q}</b><button data-x="cq" data-i="${l.p.i}" data-d="1">+</button></div></div>`).join('')}
      <label class="opt-r" style="margin-top:12px"><input type="checkbox" data-f="ugr" ${SV.ugr ? 'checked' : ''}><span>Ugradnja u našem servisu<br><small class="muted">dogovaramo termin kad stignu dijelovi</small></span></label>
      <div class="sumrow" style="font-size:16px;margin-top:6px"><span>Ukupno</span><b>${km(cartSum())}</b></div>
      <p class="muted" style="margin:6px 0 12px">Plaćanje pri preuzimanju, gotovinom ili karticom.</p>
      <button class="abtn" data-x="porder">Naruči dijelove</button></div>`;
  }
  const p = partsFor().find(x => x.i == SV.sheet); if (!p) return '';
  return `<div class="sheet-bg" data-x="close"></div><div class="sheet"><div class="grab"></div><button class="x" data-x="close">${ic('x')}</button>
    <div class="part-tile" style="width:100%;height:150px;font-size:70px;border-radius:20px;margin-bottom:14px">${p.e}</div>
    <span class="pill w">${esc(p.cat)}</span><h4 style="font-size:20px;margin:8px 0 2px">${esc(p.name)}</h4><div class="muted">${esc(p.brand)} · br. dijela ${p.no}</div>
    <div style="font-size:26px;font-weight:800;margin:10px 0">${km(p.price)}</div>
    <div class="card" style="box-shadow:none;background:#f4f6f9">
      <div class="sumrow"><span>Odgovara za</span><b style="color:#13a35b">✓ ${esc(carStr(SV.sel))}</b></div>
      <div class="sumrow"><span>Stanje</span><b class="${p.stock > 0 ? 'st-ok' : 'st-w'}">${p.stock > 0 ? 'Na stanju · ' + p.stock + ' kom' : 'Stiže za 1–2 dana'}</b></div>
      <div class="sumrow"><span>Garancija</span><b>${p.gar ? p.gar + ' mjeseci' : '—'}</b></div>
      <div class="sumrow"><span>Ugradnja</span><b>moguća u servisu</b></div></div>
    <button class="abtn" data-x="cart" data-i="${p.i}" data-close="1">${SV.cart[p.i] ? '✓ U korpi · ukloni' : 'Dodaj u korpu · ' + km(p.price)}</button></div>`;
}
function svRender(keep){
  const app = $('#svApp'), y = app.scrollTop;
  app.innerHTML = { home: svHome, parts: svParts, book: svBook, ask: svAsk }[SV.tab]() ;
  $('#svP').querySelectorAll('.sheet,.sheet-bg').forEach(x => x.remove());
  if (SV.sheet !== null) $('#svP').insertAdjacentHTML('beforeend', svSheet());
  const unread = S.threads.filter(t => t.mine && t.msgs.length && t.msgs[t.msgs.length - 1].f === 'm' && !t.seen).length;
  $('#svTabs').innerHTML = [['home', 'home', 'Početna'], ['parts', 'gear', 'Dijelovi'], ['book', 'cal', 'Termin'], ['ask', 'chat', 'Poruke']]
    .map(([k, i, l]) => `<button class="${SV.tab === k ? 'on' : ''}" data-x="tab" data-t="${k}">${ic(i)}${l}${k === 'parts' && cartN() ? `<i class="dot">${cartN()}</i>` : ''}${k === 'ask' && unread ? `<i class="dot">${unread}</i>` : ''}</button>`).join('');
  $('#svBar').classList.toggle('lt', SV.tab === 'home');
  app.scrollTop = keep ? y : 0;
  if (SV.tab === 'ask') { app.scrollTop = app.scrollHeight; const th = S.threads.find(t => t.mine); if (th && !th.seen) { th.seen = true; } }
}
function svGo(t){ SV.tab = t; SV.sheet = null; svRender(); }
const svP = $('#svP');
svP.addEventListener('click', e => {
  const b = e.target.closest('[data-x]'); if (!b) return;
  const x = b.dataset.x;
  if (b.tagName === 'A' && b.getAttribute('href') === '#') e.preventDefault();
  switch (x) {
    case 'noop': return;
    case 'tab': return svGo(b.dataset.t);
    case 'pick-svc': SV.svc = +b.dataset.i; SV.bstep = 2; SV.bdone = null; return svGo('book');
    case 'check': SV.check = ($('#svCheck').value || '').trim().toUpperCase(); SV.checked = true; return svRender(true);
    case 'mycode': SV.check = b.dataset.c; SV.checked = true; return svRender(true);
    case 'carchange': SV.sel = { make: '', model: '', eng: '' }; SV.cart = {}; return svRender(true);
    case 'vin': SV.tab = 'ask'; svRender(); setTimeout(() => { const t = $('#svMsg'); t.value = 'Molim provjeru dijelova po broju šasije: '; t.focus(); }, 30); return;
    case 'pcat': SV.pcat = b.dataset.c; $('#svList').innerHTML = svPartsList(); $$('[data-x=pcat]', svP).forEach(k => k.classList.toggle('on', k === b)); return;
    case 'psheet': SV.sheet = +b.dataset.i; return svRender(true);
    case 'cart': { e.stopPropagation(); const i = b.dataset.i; if (SV.cart[i]) delete SV.cart[i]; else SV.cart[i] = 1; if (b.dataset.close) SV.sheet = null; return svRender(true); }
    case 'cartsheet': SV.sheet = 'cart'; return svRender(true);
    case 'cq': { const i = b.dataset.i; SV.cart[i] = (SV.cart[i] || 0) + +b.dataset.d; if (SV.cart[i] <= 0) delete SV.cart[i]; if (!cartN()) SV.sheet = null; return svRender(true); }
    case 'close': SV.sheet = null; return svRender(true);
    case 'porder': {
      const ls = cartLines(); if (!ls.length) return;
      const id = nid('ND'); S.parts.push({ id, car: carStr(SV.sel), items: ls.map(l => ({ n: l.p.name, p: l.p.price, q: l.q })), total: cartSum(), ugr: SV.ugr, st: 'n', t: Date.now(), name: SV.form.name || 'Ti (demo)', mine: 1 });
      commit(); SV.pdone = id; SV.cart = {}; SV.sheet = null; svRender(); svAdmin(true);
      dToast('svT', '📦', `Nova narudžba dijelova ${id}`); beep(); hintSwitch('svStage', 'svP', '🧰', 'Prebaci na „Radionica“ da vidiš narudžbu'); return;
    }
    case 'pagain': SV.pdone = null; return svRender();
    case 'svc': SV.svc = +b.dataset.i; return svRender(true);
    case 'bnext': SV.bstep = Math.min(3, SV.bstep + 1); return svRender();
    case 'bback': SV.bstep = Math.max(1, SV.bstep - 1); return svRender();
    case 'day': SV.day = b.dataset.d; SV.slot = ''; return svRender(true);
    case 'slot': SV.slot = b.dataset.s; return svRender(true);
    case 'book': {
      if (!SV.slot || taken(SV.day, SV.slot)) { SV.bstep = 2; return svRender(); }
      const f = SV.form; if (!f.name.trim()) { const el = $('[data-bf=name]', svP); el.focus(); el.style.borderColor = '#d92d3a'; return; }
      const id = nid('AC'); S.bookings.push({ id, svc: SV.svc, day: SV.day, slot: SV.slot, car: f.car.trim(), name: f.name.trim(), tel: f.tel.trim(), note: f.note.trim(), st: 'n', mine: 1, t: Date.now() });
      commit(); SV.bdone = id; SV.slot = ''; SV.bstep = 1; SV.svc = null; svRender(); SA.page = 'pregled'; svAdmin();
      dToast('svT', '📅', `Novi termin ${id} čeka potvrdu`); beep(); hintSwitch('svStage', 'svP', '🧰', 'Prebaci na „Radionica“ i potvrdi termin'); return;
    }
    case 'see-status': SV.check = SV.bdone; SV.checked = true; SV.bdone = null; return svGo('home');
    case 'bagain': SV.bdone = null; return svRender();
    case 'qs': $('#svMsg').value = b.dataset.t; $('#svMsg').focus(); return;
    case 'send': {
      const t = $('#svMsg').value.trim(), f = $('#svImg').files[0]; if (!t && !f) return $('#svMsg').focus();
      let th = S.threads.find(k => k.mine); if (!th) { th = { id: 'T' + Date.now(), mine: 1, name: SV.form.name || 'Ti (demo)', car: carStr(S.garage) || 'Auto nije upisan', msgs: [] }; S.threads.push(th); }
      th.msgs.push({ f: 'k', t: t || 'Slika', img: f ? f.name : '', time: hm(NOW()) }); th.read = false; th.seen = true;
      commit(); svRender(); svAdmin(true); dToast('svT', '💬', 'Nova poruka od kupca'); beep(660); return;
    }
  }
});
svP.addEventListener('change', e => {
  const f = e.target.dataset.f;
  if (e.target.id === 'svImg') { $('#svImgN').textContent = e.target.files[0] ? '📷 ' + e.target.files[0].name : ''; return; }
  if (!f) return;
  if (f === 'ugr') { SV.ugr = e.target.checked; return; }
  const c = SV.sel;
  if (f === 'make') { c.make = e.target.value; c.model = ''; c.eng = ''; }
  if (f === 'model') { c.model = e.target.value; c.eng = ''; }
  if (f === 'eng') { c.eng = e.target.value; if (c.eng) { S.garage = { ...c }; commit(); } }
  SV.cart = {}; svRender(true);
});
svP.addEventListener('input', e => {
  if (e.target.id === 'svQ') { SV.q = e.target.value; $('#svList').innerHTML = svPartsList(); }
  if (e.target.dataset.bf) SV.form[e.target.dataset.bf] = e.target.value;
  if (e.target.id === 'svMsg') { e.target.style.height = '44px'; e.target.style.height = Math.min(100, e.target.scrollHeight) + 'px'; }
});
svP.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'svCheck') { e.preventDefault(); $('[data-x=check]', svP).click(); }
  if (e.key === 'Enter' && !e.shiftKey && e.target.id === 'svMsg') { e.preventDefault(); $('[data-x=send]', svP).click(); }
});

/* =====================================================================
   AUTO SERVIS — TABLET U RADIONICI
   ===================================================================== */
const SA = { page: 'pregled', sel: null, th: null };
function bars(vals, labels, color, opts = {}){
  const W = 520, H = 150, pb = 20, max = Math.max(1, ...vals) * 1.12, bw = W / vals.length;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img">${[.25, .5, .75].map(g => `<line x1="0" x2="${W}" y1="${(H - pb) * (1 - g)}" y2="${(H - pb) * (1 - g)}" stroke="#eef0f3"/>`).join('')}
    ${vals.map((v, i) => { const h = (H - pb) * v / max, x = i * bw + bw * .18, w = bw * .64, last = opts.hl === i; return `<rect x="${x}" y="${H - pb - h}" width="${w}" height="${Math.max(1, h)}" rx="4" fill="${color}" opacity="${last || opts.hl === undefined ? 1 : .35}"><title>${labels[i]}: ${opts.fmt ? opts.fmt(v) : v}</title></rect>
      <text x="${x + w / 2}" y="${H - 5}" text-anchor="middle">${labels[i]}</text>`; }).join('')}</svg>`;
}
function svRevenue(){
  const days = [], vals = [], d = NOW();
  for (let i = 6; i >= 0; i--) { const x = new Date(d); x.setDate(d.getDate() - i); days.push(DAYN[x.getDay()]); const k = dk(x);
    if (i === 0) vals.push(Math.round(Math.min(1, Math.max(0, (NOW().getHours() - 8) / 9)) * (500 + hash(k) % 300)) + S.bookings.filter(b => b.day === k && b.st === 'd').reduce((a, b) => a + sprice(b.svc), 0) + S.parts.filter(p => p.st === 'r').reduce((a, p) => a + p.total, 0));
    else vals.push(x.getDay() === 0 ? 0 : 600 + hash(k) % 900); }
  return { days, vals };
}
function svSide(){
  const nb = S.bookings.filter(b => b.st === 'n').length, np = S.parts.filter(p => p.st === 'n').length, nm = S.threads.filter(t => !t.read).length, low = PARTS.filter((p, i) => (S.stock[i] ?? 0) < 3).length;
  const it = [['pregled', 'grid', 'Pregled', 0], ['kalendar', 'cal', 'Kalendar', nb], ['narudzbe', 'box', 'Narudžbe', np], ['poruke', 'chat', 'Poruke', nm], ['lager', 'list', 'Lager', low], ['cjenovnik', 'tag', 'Cjenovnik', 0]];
  return `<div class="brand"><i>🔧</i><div>Auto Centar<small>Radionica · tablet</small></div></div>
    ${it.map(([k, i, l, n]) => `<button class="${SA.page === k ? 'on' : ''}" data-x="page" data-p="${k}">${ic(i)}${l}${n ? `<em>${n}</em>` : ''}</button>`).join('')}
    <div class="foot"><i></i>Sinhronizovano · ${hm(NOW())}</div>`;
}
function bookingCard(b, compact){
  const nx = { n: ['c', 'Potvrdi'], c: ['w', 'Počni rad'], w: ['d', 'Završeno'] }[b.st];
  return `<div class="card" style="margin-bottom:8px${b.id === SA.sel ? ';box-shadow:0 0 0 2px var(--ac)' : ''}"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b>${b.slot} · ${esc(SERV[b.svc][1])}</b><span class="pill ${BST[b.st][1]}">${BST[b.st][0]}</span></div>
    <div class="muted">${esc(b.car || 'auto nije upisan')} · ${esc(b.name)}${b.tel ? ' · ' + esc(b.tel) : ''}${compact ? '' : ' · ' + dlab(b.day)}</div>
    ${b.note ? `<div style="font-size:12.5px;margin-top:5px;color:#4b545c">„${esc(b.note)}“</div>` : ''}
    ${nx ? `<div class="acts"><button class="${b.st === 'w' ? 'ok' : 'pri'}" data-x="bst" data-id="${b.id}" data-s="${nx[0]}">${nx[1]}</button>${b.st === 'n' ? `<button data-x="bst" data-id="${b.id}" data-s="x">Odbij</button>` : ''}</div>` : ''}</div>`;
}
function svAdminMain(){
  const today = dk(NOW()), tb = S.bookings.filter(b => b.day === today && b.st !== 'x').sort((a, b) => a.slot.localeCompare(b.slot));
  if (SA.page === 'pregled') {
    const rv = svRevenue(), w = tb.filter(b => b.st === 'w').length, nb = S.bookings.filter(b => b.st === 'n').sort((a, b) => (b.t || 0) - (a.t || 0));
    const hh = NOW().getHours();
    return `<div class="thd"><h4>${hh < 11 ? 'Dobro jutro' : hh < 18 ? 'Dobar dan' : 'Dobro veče'}, šefe 👋</h4><span class="muted">${DAYL[NOW().getDay()]}, ${NOW().getDate()}.${NOW().getMonth() + 1}.</span></div>
    <div class="kpis"><div class="kpi"><span>${ic('cal')} Termini danas</span><b>${tb.length}</b><small class="up">${tb.filter(b => b.st === 'd').length} gotovo</small></div>
      <div class="kpi"><span>${ic('wrench')} U radu</span><b>${w}</b><small>${tb.filter(b => b.st === 'c').length} čeka</small></div>
      <div class="kpi"><span>${ic('chart')} Promet danas</span><b>${km0(rv.vals[6])}</b><small class="${rv.vals[6] >= rv.vals[5] ? 'up' : 'dn'}">${rv.vals[6] >= rv.vals[5] ? '▲' : '▼'} juče ${km0(rv.vals[5])}</small></div>
      <div class="kpi"><span>${ic('box')} Narudžbe</span><b>${S.parts.filter(p => p.st === 'n').length}</b><small>za pripremu</small></div></div>
    ${nb.length ? `<div class="card" style="border:1.5px solid #ffd27a"><h5>⚠️ Čeka potvrdu · ${nb.length}</h5>${nb.slice(0, 3).map(b => `<div class="li"><div class="ico" style="width:38px;height:38px;font-size:17px">${SERV[b.svc][0]}</div><div class="m"><b>${dlab(b.day)} ${b.slot} · ${esc(SERV[b.svc][1])}${b.mine ? ' <span class="pill v">tvoj demo</span>' : ''}</b><small>${esc(b.name)} · ${esc(b.car || '')}</small></div><div class="acts" style="margin:0"><button class="pri" data-x="bst" data-id="${b.id}" data-s="c">Potvrdi</button></div></div>`).join('')}</div>` : ''}
    <div class="grid2"><div class="card"><h5>Promet, zadnjih 7 dana</h5>${bars(rv.vals, rv.days, '#0a52d6', { hl: 6, fmt: km0 })}</div>
      <div class="card"><h5>Danas u radionici</h5>${tb.length ? tb.slice(0, 6).map(b => `<div class="li" style="padding:7px 0"><b style="width:44px;font-size:12.5px">${b.slot}</b><div class="m"><b style="font-size:12.5px">${esc(b.car)}</b><small>${esc(SERV[b.svc][1])}</small></div><span class="pill ${BST[b.st][1]}">${BST[b.st][0]}</span></div>`).join('') : `<div class="empty">Danas nema termina.</div>`}</div></div>`;
  }
  if (SA.page === 'kalendar') {
    const days = workDays(6), sel = S.bookings.find(b => b.id === SA.sel);
    return `<div class="thd"><h4>Kalendar termina</h4><span class="muted">klikni na termin</span></div>
    <div class="stack">${sel ? bookingCard(sel) : ''}<div class="card" style="overflow-x:auto"><div class="week"><div></div>${days.map(d => `<div class="h">${DAYN[dp(d).getDay()]}<small>${dp(d).getDate()}.${dp(d).getMonth() + 1}.</small></div>`).join('')}
      ${SLOTS.map(s => `<div class="t">${s}</div>${days.map(d => { const b = S.bookings.filter(k => k.day === d && k.slot === s).sort((a, b) => (a.st === 'x') - (b.st === 'x'))[0];
        if (slotOff(d, s)) return `<div class="c off"></div>`;
        return b ? `<button class="ev ${b.st} ${b.id === SA.sel ? 'sel' : ''}" data-x="evsel" data-id="${b.id}">${esc(SERV[b.svc][1])}<small>${esc(b.name)}</small></button>` : `<div class="c"></div>`; }).join('')}`).join('')}</div>
      <div class="legend"><span><i style="background:#ffd27a"></i>Na čekanju</span><span><i style="background:#9cc3ff"></i>Potvrđen</span><span><i style="background:#c7adf5"></i>U radu</span><span><i style="background:#8fe0b5"></i>Gotovo</span></div></div>
      </div>`;
  }
  if (SA.page === 'narudzbe') {
    const ps = [...S.parts].sort((a, b) => b.t - a.t);
    return `<div class="thd"><h4>Narudžbe dijelova</h4><span class="muted">${ps.length} ukupno</span></div>
    <div class="card" style="padding:4px 6px;overflow-x:auto"><table class="tbl"><thead><tr><th>Br.</th><th>Kupac / auto</th><th>Stavke</th><th>Iznos</th><th>Status</th><th></th></tr></thead><tbody>
    ${ps.map(p => `<tr><td><b>${p.id}</b><br><span class="muted">${hm(new Date(p.t))}</span></td><td>${esc(p.name || '')}<br><span class="muted">${esc(p.car)}${p.ugr ? ' · ugradnja' : ''}</span></td>
      <td>${p.items.map(i => `${i.q}× ${esc(i.n)}`).join('<br>')}</td><td><b>${km(p.total)}</b></td><td><span class="pill ${p.st === 'n' ? 'n' : 'c'}">${p.st === 'n' ? 'Nova' : 'Spremno'}</span></td>
      <td>${p.st === 'n' ? `<div class="acts" style="margin:0"><button class="ok" data-x="pst" data-id="${p.id}">Spremno</button></div>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
  }
  if (SA.page === 'poruke') {
    const ts = [...S.threads].sort((a, b) => (a.read - b.read)), cur = S.threads.find(t => t.id === SA.th) || ts[0];
    if (cur && !cur.read) { cur.read = true; setTimeout(() => { commit(); svAdmin(true); }, 0); }
    return `<div class="thd"><h4>Poruke kupaca</h4></div><div class="split" style="grid-template-columns:240px 1fr">
      <div class="card inbox" style="padding:6px">${ts.map(t => { const l = t.msgs[t.msgs.length - 1]; return `<button class="msg ${cur && t.id === cur.id ? 'on' : ''}" data-x="th" data-id="${t.id}"><div class="av">${esc(t.name[0])}</div><div style="min-width:0;flex:1"><b>${esc(t.name)}${t.mine ? ' · demo' : ''}</b><span>${esc(l ? l.t : '')}</span></div>${t.read ? '' : '<i class="unread"></i>'}</button>`; }).join('')}</div>
      ${cur ? `<div class="card" style="display:flex;flex-direction:column;gap:10px;background:#f7f8fa"><div><b>${esc(cur.name)}</b> <span class="muted">· ${esc(cur.car)}</span></div>
        <div class="chat">${cur.msgs.map(m => `<div class="bub ${m.f === 'm' ? 'me' : 'them'}">${m.img ? `📷 <i>${esc(m.img)}</i><br>` : ''}${esc(m.t)}<small>${m.time}</small></div>`).join('')}</div>
        <div class="chips" style="padding:0">${['Dođite danas u 14h.', 'Dijagnostika je 30 KM.', 'Naručili smo dio, stiže sutra.'].map(t => `<button data-x="qr" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>
        <div class="composer"><textarea id="saMsg" placeholder="Odgovor kupcu…" rows="1"></textarea><button data-x="reply" data-id="${cur.id}" aria-label="Pošalji">${ic('send')}</button></div></div>` : '<div class="card empty">Nema poruka.</div>'}</div>`;
  }
  if (SA.page === 'lager') {
    return `<div class="thd"><h4>Lager dijelova</h4><span class="muted">crveno = ispod minimuma (3 kom)</span></div>
    <div class="card" style="padding:4px 6px;overflow-x:auto"><table class="tbl"><thead><tr><th>Dio</th><th>Brend</th><th>Cijena od</th><th>Količina</th><th>Status</th></tr></thead><tbody>
    ${PARTS.map((p, i) => { const q = S.stock[i] ?? 0; return `<tr class="${q < 3 ? 'low' : ''}"><td>${p[1]} <b>${esc(p[2])}</b></td><td>${esc(p[3])}</td><td>${km0(p[4])}</td>
      <td><div class="qty"><button data-x="stk" data-i="${i}" data-d="-1">−</button><b>${q}</b><button data-x="stk" data-i="${i}" data-d="1">+</button></div></td>
      <td>${q === 0 ? '<span class="pill x">Nema</span>' : q < 3 ? '<span class="pill n">Naruči</span>' : '<span class="pill c">OK</span>'}</td></tr>`; }).join('')}</tbody></table></div>`;
  }
  return `<div class="thd"><h4>Cjenovnik i usluge</h4><span class="muted">promjene se odmah vide kod kupca</span></div>
    <div class="card" style="padding:4px 6px"><table class="tbl"><thead><tr><th>Usluga</th><th>Trajanje</th><th>Cijena od (KM)</th><th>Online zakazivanje</th></tr></thead><tbody>
    ${SERV.map((s, i) => `<tr><td>${s[0]} <b>${s[1]}</b><br><span class="muted">${s[2]}</span></td><td>${s[3]} min</td><td><input class="pin" type="number" min="0" step="5" value="${sprice(i)}" data-sp="${i}"></td>
      <td><label class="sw"><input type="checkbox" data-so="${i}" ${S.svcOff[i] ? '' : 'checked'}><i></i></label></td></tr>`).join('')}</tbody></table></div>
    <div class="card"><h5>Radno vrijeme</h5><div class="sumrow"><span>Ponedjeljak – petak</span><b>08:00 – 17:00</b></div><div class="sumrow"><span>Subota</span><b>08:00 – 13:00</b></div><div class="sumrow"><span>Nedjelja</span><b>zatvoreno</b></div></div>
    <button class="abtn ghost" data-x="reset" style="max-width:260px">↺ Vrati demo na početak</button>`;
}
function svAdmin(keep){
  const m = $('#svMain'), y = m.scrollTop;
  $('#svSide').innerHTML = svSide(); m.innerHTML = svAdminMain();
  m.scrollTop = keep ? y : 0;
  if (SA.page === 'poruke') { const c = $('.chat', m); if (c) c.scrollIntoView({ block: 'end' }); m.scrollTop = keep ? y : m.scrollTop; }
}
const svT = $('#svT');
svT.addEventListener('click', e => {
  const b = e.target.closest('[data-x]'); if (!b) return;
  const x = b.dataset.x;
  if (x === 'page') { SA.page = b.dataset.p; SA.sel = null; return svAdmin(); }
  if (x === 'evsel') { SA.sel = b.dataset.id; return svAdmin(true); }
  if (x === 'bst') {
    const k = S.bookings.find(q => q.id === b.dataset.id); if (!k) return;
    k.st = b.dataset.s; commit(); svAdmin(true); svRender(true);
    if (k.mine) { const t = { c: ['✅', `Termin ${k.id} je potvrđen`], w: ['🔧', 'Majstor je počeo rad na tvom autu'], d: ['🚗', 'Auto je gotov, možeš doći'], x: ['❌', 'Termin je otkazan'] }[k.st]; if (t) { dToast('svP', t[0], t[1]); beep(990); } }
    return;
  }
  if (x === 'pst') { const k = S.parts.find(q => q.id === b.dataset.id); if (k) { k.st = 'r'; commit(); if (k.mine) { dToast('svP', '📦', `Dijelovi ${k.id} su spremni`); beep(990); } } return svAdmin(true); }
  if (x === 'th') { SA.th = b.dataset.id; return svAdmin(); }
  if (x === 'qr') { const t = $('#saMsg'); t.value = b.dataset.t; t.focus(); return; }
  if (x === 'reply') {
    const t = $('#saMsg').value.trim(); if (!t) return $('#saMsg').focus();
    const th = S.threads.find(q => q.id === b.dataset.id); th.msgs.push({ f: 'm', t, time: hm(NOW()) }); th.read = true; th.seen = false;
    commit(); svAdmin(true); svRender(true); if (th.mine) { dToast('svP', '💬', 'Majstor ti je odgovorio'); beep(990); } return;
  }
  if (x === 'stk') { const i = b.dataset.i; S.stock[i] = Math.max(0, (S.stock[i] ?? 0) + +b.dataset.d); commit(); svAdmin(true); if (SV.tab === 'parts') svRender(true); return; }
  if (x === 'reset') { try { localStorage.removeItem(KEY); } catch (er) {} S = seed(); commit(); Object.assign(SV, { cart: {}, pdone: null, bdone: null, checked: false, check: '', sheet: null, bstep: 1, svc: null, sel: { make: '', model: '', eng: '' } }); rsResetUi(); renderAll(); }
});
svT.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.sp !== undefined) { S.sprice[t.dataset.sp] = Math.max(0, +t.value || 0); commit(); svRender(true); dToast('svT', '💾', 'Cijena sačuvana, kupac je već vidi'); }
  if (t.dataset.so !== undefined) { S.svcOff[t.dataset.so] = !t.checked; commit(); svRender(true); }
});
svT.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && e.target.id === 'saMsg') { e.preventDefault(); $('[data-x=reply]', svT).click(); } });

/* =====================================================================
   RESTORAN — GOST (telefon) i KIOSK
   ===================================================================== */
const RS = { mode: 'sto', table: 5, cat: 'Popularno', q: '', view: 'menu', sheet: null, sel: {}, sq: 1, cart: [], note: '', my: { sto: null, kiosk: null }, kWhere: 'ovdje', kPay: '' };
const mprice = m => S.mprice[m.id] ?? m.p;
const lineUnit = l => { const m = DISH[l.d]; let p = mprice(m); (m.mods || []).forEach((g, gi) => (l.sel[gi] || []).forEach(oi => p += g.o[oi][1])); return p; };
const lineTxt = l => { const m = DISH[l.d]; return (m.mods || []).map((g, gi) => (l.sel[gi] || []).map(oi => g.o[oi][0]).join(', ')).filter(Boolean).join(' · '); };
const orderSum = o => o.lines.reduce((a, l) => a + lineUnit(l) * l.q, 0);
const rcartN = () => RS.cart.reduce((a, l) => a + l.q, 0);
const rcartSum = () => RS.cart.reduce((a, l) => a + lineUnit(l) * l.q, 0);
function rsResetUi(){ Object.assign(RS, { view: RS.mode === 'kiosk' ? 'kstart' : 'menu', sheet: null, cart: [], note: '', my: { sto: null, kiosk: null }, kPay: '' }); }

function dishRow(m, can){
  const out = S.soldOut[m.id], inCart = RS.cart.filter(l => l.d === m.id).reduce((a, l) => a + l.q, 0);
  return `<div class="dish ${out ? 'out' : ''}" ${out ? '' : `data-x="dsheet" data-id="${m.id}"`}><div class="m"><b>${esc(m.n)}${m.pop ? ' <span class="hot">🔥 Popularno</span>' : ''}</b><p>${esc(m.d)}</p><span class="pp">${km(mprice(m))}</span></div>
    <div style="position:relative">${plate(m)}${inCart ? `<span class="cnt">${inCart}</span>` : ''}</div></div>`;
}
function rsMenuList(){
  const q = RS.q.trim().toLowerCase();
  let list = q ? MENU.filter(m => (m.n + ' ' + m.d).toLowerCase().includes(q)) : RS.cat === 'Popularno' ? MENU.filter(m => m.pop) : MENU.filter(m => m.c === RS.cat);
  if (!list.length) return `<div class="empty">Nema rezultata za „${esc(RS.q)}“.</div>`;
  return list.map(m => dishRow(m, RS.mode !== 'meni')).join('');
}
function rsMenu(){
  const n = rcartN(), my = RS.my.sto && S.orders.find(o => o.id === RS.my.sto && o.st !== 's');
  return `<div class="rs-hero">${RS.mode === 'sto' ? `<span class="tb">${ic('table')} Sto ${RS.table}</span>` : ''}<div><div class="t">Bistro Kapija</div><div class="s">Roštilj i domaća kuhinja · Tuzla</div></div></div>
    <div class="rs-info"><span>🕑 <b>do 23h</b></span><span>⏱ <b>15–20 min</b></span><span>📶 <b>Bistro-Gosti</b></span></div>
    ${my ? `<div class="pad" style="padding-bottom:0"><button class="eta" style="width:100%;border:0;text-align:left" data-x="status"><span style="font-size:26px">👨‍🍳</span><div style="flex:1"><span>Tvoja narudžba</span><div style="font-weight:800;font-size:15px">${my.st === 'n' ? 'Kuhinja je primila' : my.st === 'p' ? 'U pripremi' : 'Gotovo, stiže!'}</div></div><span>›</span></button></div>` : ''}
    <div class="cats"><div class="search">${ic('search')}<input id="rsQ" placeholder="Traži jelo ili piće" value="${esc(RS.q)}" autocomplete="off"></div>
      <div class="chips">${RCATS.map(([c, e]) => `<button class="${c === RS.cat && !RS.q ? 'on' : ''}" data-x="rcat" data-c="${c}">${e} ${c}</button>`).join('')}</div></div>
    <div class="pad" style="padding-top:0" id="rsList">${rsMenuList()}</div>
    ${RS.mode === 'meni' ? `<p class="muted" style="text-align:center;padding:0 20px 20px">Za narudžbu pozovite konobara 🙂<br>Alergeni su navedeni kod svakog jela.</p>` : ''}
    ${RS.mode === 'sto' && !n ? `<div class="pad" style="padding-top:0"><div class="two"><button class="abtn ghost" data-x="call" data-k="Konobar">🙋 Konobar</button><button class="abtn ghost" data-x="call" data-k="Račun">🧾 Račun</button></div></div>` : ''}
    ${n && RS.mode !== 'meni' ? `<div class="sticky-bot"><button class="cartbtn" data-x="cart"><span class="n">${n}</span><span>Pregled narudžbe</span><span>${km(rcartSum())}</span></button></div>` : ''}`;
}
function rsCart(){
  const kiosk = RS.mode === 'kiosk';
  return `<div style="height:${kiosk ? 0 : 10}px"></div><div class="pad"><button class="abtn sm ghost" data-x="back" style="margin-bottom:12px">← Meni</button>
    <div class="ttl">Tvoja narudžba <small>${kiosk ? (RS.kWhere === 'van' ? 'za ponijeti' : 'jedem ovdje') : 'sto ' + RS.table}</small></div>
    <div class="card" style="padding:2px 14px">${RS.cart.map((l, i) => { const m = DISH[l.d]; return `<div class="cline">${plate(m, 'sm')}<div class="m"><b>${esc(m.n)}</b><small>${esc(lineTxt(l) || 'bez dodataka')}</small><small><b style="color:#151a1f">${km(lineUnit(l) * l.q)}</b></small></div>
      <div class="qty"><button data-x="lq" data-i="${i}" data-d="-1">−</button><b>${l.q}</b><button data-x="lq" data-i="${i}" data-d="1">+</button></div></div>`; }).join('')}</div>
    <div class="card"><div class="fld" style="margin:0"><span>Napomena za kuhinju</span><input id="rNote" maxlength="120" placeholder="npr. bez luka, kajmak sa strane" value="${esc(RS.note)}"></div></div>
    <div class="card"><div class="sumrow"><span>Međuzbir</span><b>${km(rcartSum())}</b></div><div class="sumrow"><span>${kiosk ? 'Plaćanje' : 'Plaćanje kod konobara'}</span><b>${kiosk ? 'sljedeći korak' : 'gotovina / kartica'}</b></div><div class="sumrow" style="font-size:16px"><span style="color:#151a1f;font-weight:800">Ukupno</span><b>${km(rcartSum())}</b></div></div></div>
    <div class="sticky-bot"><button class="abtn" data-x="${kiosk ? 'kpay' : 'send'}">${kiosk ? 'Na plaćanje' : 'Pošalji u kuhinju'} · ${km(rcartSum())}</button></div>`;
}
function rsStatus(){
  const o = S.orders.find(k => k.id === RS.my[RS.mode]);
  if (!o) { RS.view = RS.mode === 'kiosk' ? 'kstart' : 'menu'; return RS.mode === 'kiosk' ? ksStart() : rsMenu(); }
  const st = o.st === 's' ? 'd' : o.st, idx = ['n', 'p', 'd'].indexOf(st), left = Math.max(1, 16 - mins(o.t));
  return `<div style="height:14px"></div><div class="okbox" style="padding-top:10px">${o.kiosk ? `<p class="muted">Tvoj broj narudžbe</p><div class="code" style="font-size:52px;padding:10px 26px">${o.id}</div>` : `<div class="big">${idx === 2 ? '🍽️' : '👨‍🍳'}</div>`}
    <h4>${idx === 0 ? 'Kuhinja je primila narudžbu' : idx === 1 ? 'Spremamo tvoju hranu' : o.kiosk ? 'Gotovo! Preuzmi na pultu' : 'Gotovo! Konobar donosi'}</h4>
    <div class="track"><span class="fill" style="width:calc(${idx / 2 * 100}% - ${idx / 2 * 32}px)"></span>${['Primljeno', 'U pripremi', 'Gotovo'].map((l, i) => `<div class="${i <= idx ? 'on' : ''} ${i === idx ? 'cur' : ''}"><i>${i <= idx ? '✓' : i + 1}</i>${l}</div>`).join('')}</div>
    ${idx < 2 ? `<div class="eta"><span style="font-size:24px">⏱</span><div style="text-align:left"><span>Procjena</span><br><b>~${left} min</b></div></div>` : '<div style="height:12px"></div>'}
    <div class="card" style="text-align:left">${o.lines.map(l => `<div class="sumrow"><span>${l.q}× ${esc(DISH[l.d].n)}</span><b>${km(lineUnit(l) * l.q)}</b></div>`).join('')}<div class="sumrow" style="font-size:15px"><span style="color:#151a1f;font-weight:800">Ukupno</span><b>${km(orderSum(o))}</b></div></div>
    <p class="muted" style="margin-bottom:12px">Ekran se sam osvježi kad kuhinja promijeni status.</p>
    ${o.kiosk ? `<button class="abtn" data-x="knew">Nova narudžba</button>` : `<div class="two"><button class="abtn ghost" data-x="back">Naruči još</button><button class="abtn ghost" data-x="call" data-k="Račun">🧾 Račun</button></div>`}</div>`;
}
function ksStart(){
  return `<div class="ks-start"><div style="font-size:54px">🔥</div><h3>Dobro došli u<br>Bistro Kapija</h3><p style="opacity:.85">Naruči ovdje, plati i preuzmi na pultu.</p>
    <div class="tap">▼ Dodirni da počneš ▼</div><div class="kgrid"><button data-x="kwhere" data-w="ovdje"><span>🍽️</span>Jedem ovdje</button><button data-x="kwhere" data-w="van"><span>🛍️</span>Za ponijeti</button></div>
    <p style="margin-top:26px;font-size:13px;opacity:.85">🇧🇦 Bosanski · 🇩🇪 Deutsch · 🇬🇧 English</p></div>`;
}
function ksMenu(){
  const n = rcartN(), cat = RS.cat === 'Popularno' ? null : RS.cat, list = cat ? MENU.filter(m => m.c === cat) : MENU.filter(m => m.pop);
  return `<div style="height:0"></div><div class="kcat">${RCATS.slice(0, 5).map(([c, e]) => `<button class="${c === RS.cat ? 'on' : ''}" data-x="rcat" data-c="${c}"><span>${e}</span>${c === 'Popularno' ? 'Top' : c}</button>`).join('')}</div>
    <div class="kdish">${list.map(m => { const out = S.soldOut[m.id]; return `<button class="${out ? 'out' : ''}" ${out ? 'disabled' : `data-x="dsheet" data-id="${m.id}"`}>${plate(m)}<b>${esc(m.n)}</b><span class="pp">${out ? 'Rasprodano' : km(mprice(m))}</span></button>`; }).join('')}</div>
    <div class="sticky-bot">${n ? `<button class="cartbtn" data-x="cart"><span class="n">${n}</span><span>Završi narudžbu</span><span>${km(rcartSum())}</span></button>` : `<button class="abtn ghost" data-x="krestart">← Početak</button>`}</div>`;
}
function ksPay(){
  return `<div class="pad" style="padding-top:20px"><button class="abtn sm ghost" data-x="cart" style="margin-bottom:12px">← Narudžba</button><div class="ttl">Kako plaćaš?</div>
    <div class="pay"><button class="${RS.kPay === 'kartica' ? 'on' : ''}" data-x="pm" data-p="kartica"><span>💳</span><div>Karticom<small>prisloni karticu na terminal ispod ekrana</small></div></button>
      <button class="${RS.kPay === 'kasa' ? 'on' : ''}" data-x="pm" data-p="kasa"><span>💵</span><div>Gotovinom na kasi<small>uzmi broj i plati na pultu</small></div></button></div>
    <div class="card" style="margin-top:14px"><div class="sumrow" style="font-size:17px"><span style="color:#151a1f;font-weight:800">Za platiti</span><b>${km(rcartSum())}</b></div></div></div>
    <div class="sticky-bot"><button class="abtn" data-x="send" ${RS.kPay ? '' : 'disabled'}>${RS.kPay === 'kartica' ? 'Plati ' + km(rcartSum()) : 'Potvrdi narudžbu'}</button></div>`;
}
function rsSheet(){
  const m = DISH[RS.sheet]; if (!m) return '';
  const can = RS.mode !== 'meni';
  let unit = mprice(m); (m.mods || []).forEach((g, gi) => (RS.sel[gi] || []).forEach(oi => unit += g.o[oi][1]));
  return `<div class="sheet-bg" data-x="close"></div><div class="sheet"><div class="grab"></div><button class="x" data-x="close">${ic('x')}</button>
    ${plate(m, 'lg')}<h4 style="font-size:21px;margin:14px 0 4px">${esc(m.n)}</h4><p class="muted" style="font-size:13.5px">${esc(m.d)}</p>
    ${m.al.length ? `<div class="alg">${m.al.map(a => `<span>⚠ ${esc(a)}</span>`).join('')}</div>` : `<div class="alg"><span style="background:#dcf5e8;color:#0d7a43">bez glavnih alergena</span></div>`}
    ${(m.mods || []).map((g, gi) => `<div class="opt-g"><h6>${esc(g.n)} <small>${g.multi ? 'po želji' : 'izaberi 1'}</small></h6>${g.o.map((o, oi) => `<label class="opt-r"><input type="${g.multi ? 'checkbox' : 'radio'}" name="g${gi}" data-g="${gi}" data-o="${oi}" ${(RS.sel[gi] || []).includes(oi) ? 'checked' : ''} ${can ? '' : 'disabled'}><span>${esc(o[0])}</span><b>${o[1] ? '+' + km(o[1]) : ''}</b></label>`).join('')}</div>`).join('')}
    ${can ? `<div style="display:flex;gap:10px;align-items:center;margin-top:16px"><div class="qty"><button data-x="sq" data-d="-1">−</button><b>${RS.sq}</b><button data-x="sq" data-d="1">+</button></div>
      <button class="abtn" data-x="addline" style="flex:1">Dodaj · ${km(unit * RS.sq)}</button></div>` : `<p class="muted" style="margin-top:16px;text-align:center">Cijena: <b style="color:#151a1f">${km(mprice(m))}</b> · naruči kod konobara</p>`}</div>`;
}
function rsRender(keep){
  const app = $('#rsApp'), y = app.scrollTop, scr = $('#rsP');
  if (RS.mode === 'kiosk' && !['kstart', 'kmenu', 'cart', 'kpay', 'status'].includes(RS.view)) RS.view = 'kstart';
  if (RS.mode !== 'kiosk' && ['kstart', 'kmenu', 'kpay'].includes(RS.view)) RS.view = 'menu';
  const v = RS.view;
  app.innerHTML = v === 'cart' ? rsCart() : v === 'status' ? rsStatus() : v === 'kstart' ? ksStart() : v === 'kmenu' ? ksMenu() : v === 'kpay' ? ksPay() : rsMenu();
  scr.querySelectorAll('.sheet,.sheet-bg').forEach(x => x.remove());
  if (RS.sheet) scr.insertAdjacentHTML('beforeend', rsSheet());
  $('#rsBar').classList.toggle('lt', v === 'menu' || v === 'kstart');
  scr.style.setProperty('--sb', v === 'kmenu' ? '#f4f5f7' : '#f4f5f7');
  app.scrollTop = keep ? y : 0;
  $('#rsLbl').innerHTML = `<i></i>${RS.mode === 'kiosk' ? 'KIOSK NA ULAZU' : RS.mode === 'meni' ? 'TELEFON GOSTA · SAMO MENI' : 'TELEFON GOSTA · STO ' + RS.table}`;
}
function addLine(){
  const m = DISH[RS.sheet], sel = {};
  (m.mods || []).forEach((g, gi) => { sel[gi] = [...(RS.sel[gi] || [])].sort(); });
  const key = JSON.stringify(sel), ex = RS.cart.find(l => l.d === m.id && JSON.stringify(l.sel) === key);
  if (ex) ex.q += RS.sq; else RS.cart.push({ d: m.id, sel, q: RS.sq });
  RS.sheet = null;
}
function openSheet(id){
  const m = DISH[id]; RS.sheet = id; RS.sq = 1; RS.sel = {};
  (m.mods || []).forEach((g, gi) => { RS.sel[gi] = g.multi ? [] : [0]; });
}
const rsP = $('#rsP');
rsP.addEventListener('click', e => {
  const b = e.target.closest('[data-x]'); if (!b) return;
  const x = b.dataset.x, nEl = $('#rNote'); if (nEl) RS.note = nEl.value;
  switch (x) {
    case 'rcat': RS.cat = b.dataset.c; RS.q = ''; if (RS.view === 'kmenu') return rsRender(); { const q = $('#rsQ'); if (q) q.value = ''; } $('#rsList').innerHTML = rsMenuList(); $$('[data-x=rcat]', rsP).forEach(k => k.classList.toggle('on', k === b)); return;
    case 'dsheet': openSheet(b.dataset.id); return rsRender(true);
    case 'close': RS.sheet = null; return rsRender(true);
    case 'sq': RS.sq = Math.max(1, RS.sq + +b.dataset.d); return rsRender(true);
    case 'addline': addLine(); rsRender(true); dToast('rsP', '✓', 'Dodano u narudžbu'); return;
    case 'cart': RS.view = 'cart'; return rsRender();
    case 'back': RS.view = RS.mode === 'kiosk' ? 'kmenu' : 'menu'; return rsRender();
    case 'lq': { const l = RS.cart[b.dataset.i]; l.q += +b.dataset.d; if (l.q <= 0) RS.cart.splice(b.dataset.i, 1); if (!RS.cart.length) RS.view = RS.mode === 'kiosk' ? 'kmenu' : 'menu'; return rsRender(true); }
    case 'kpay': RS.view = 'kpay'; return rsRender();
    case 'pm': RS.kPay = b.dataset.p; return rsRender(true);
    case 'send': {
      if (!RS.cart.length) return;
      const kiosk = RS.mode === 'kiosk', id = kiosk ? 'A' + (20 + (++S.seq) % 80) : nid('S' + RS.table);
      S.orders.push({ id, table: kiosk ? 0 : RS.table, kiosk, where: RS.kWhere, lines: RS.cart.map(l => ({ ...l })), note: RS.note, st: 'n', t: Date.now(), mine: 1, pay: kiosk ? RS.kPay : '' });
      commit(); RS.my[RS.mode] = id; RS.cart = []; RS.note = ''; RS.kPay = ''; RS.view = 'status'; rsRender(); RA.page = 'kuhinja'; rsAdmin();
      dToast('rsT', '🔔', kiosk ? `Kiosk narudžba #${id}` : `Nova narudžba · sto ${RS.table}`); beep(); hintSwitch('rsStage', 'rsP', '👨‍🍳', 'Prebaci na „Kuhinja / šef“ da vidiš narudžbu'); return;
    }
    case 'status': RS.view = 'status'; return rsRender();
    case 'call': { S.calls.push({ id: 'C' + Date.now(), t: RS.table, k: b.dataset.k, time: hm(NOW()), done: false }); commit(); rsAdmin(true); dToast('rsP', b.dataset.k === 'Račun' ? '🧾' : '🙋', b.dataset.k === 'Račun' ? 'Konobar donosi račun' : 'Konobar je pozvan'); dToast('rsT', '🙋', `Sto ${RS.table}: ${b.dataset.k === 'Račun' ? 'traži račun' : 'zove konobara'}`); beep(); return; }
    case 'kwhere': RS.kWhere = b.dataset.w; RS.view = 'kmenu'; RS.cat = 'Popularno'; return rsRender();
    case 'krestart': RS.view = 'kstart'; RS.cart = []; return rsRender();
    case 'knew': RS.my.kiosk = null; RS.view = 'kstart'; return rsRender();
  }
});
rsP.addEventListener('change', e => {
  const t = e.target; if (t.dataset.g === undefined) return;
  const g = +t.dataset.g, o = +t.dataset.o, m = DISH[RS.sheet];
  if (m.mods[g].multi) { const a = RS.sel[g] || []; RS.sel[g] = t.checked ? [...a, o] : a.filter(k => k !== o); } else RS.sel[g] = [o];
  rsRender(true);
});
rsP.addEventListener('input', e => { if (e.target.id === 'rsQ') { RS.q = e.target.value; $('#rsList').innerHTML = rsMenuList(); $$('[data-x=rcat]', rsP).forEach(k => k.classList.toggle('on', !RS.q && k.dataset.c === RS.cat)); } });
$('#rsModes').addEventListener('click', e => {
  const b = e.target.closest('[data-rm]'); if (!b) return;
  $$('[data-rm]').forEach(k => k.classList.toggle('on', k === b));
  const m = b.dataset.rm; if (m === RS.mode) return;
  RS.mode = m; RS.sheet = null; RS.cart = []; RS.q = ''; RS.cat = 'Popularno';
  RS.view = m === 'kiosk' ? (RS.my.kiosk && S.orders.some(o => o.id === RS.my.kiosk && o.st !== 's') ? 'status' : 'kstart') : m === 'sto' && RS.my.sto && S.orders.some(o => o.id === RS.my.sto && o.st !== 's') ? 'status' : 'menu';
  $('#rsStage').classList.toggle('kiosk-mode', m === 'kiosk');
  rsRender();
});

/* =====================================================================
   RESTORAN — TABLET (kuhinja, stolovi, meni, promet, QR)
   ===================================================================== */
const RA = { page: 'kuhinja', selT: null };
function rsSide(){
  const nn = S.orders.filter(o => o.st === 'n').length, nc = S.calls.filter(c => !c.done).length;
  const it = [['kuhinja', 'chef', 'Kuhinja', nn], ['stolovi', 'table', 'Stolovi', nc], ['meni', 'list', 'Meni', 0], ['promet', 'chart', 'Promet', 0], ['qr', 'qr', 'QR kodovi', 0]];
  return `<div class="brand"><i>🔥</i><div>Bistro Kapija<small>Kuhinja i šef sale</small></div></div>
    ${it.map(([k, i, l, n]) => `<button class="${RA.page === k ? 'on' : ''}" data-x="page" data-p="${k}">${ic(i)}${l}${n ? `<em>${n}</em>` : ''}</button>`).join('')}
    <div class="foot"><i></i>Lokalni server · online</div>`;
}
function tableState(id){
  const calls = S.calls.filter(c => !c.done && c.t === id), open = S.orders.filter(o => !o.kiosk && o.table === id && !o.paid);
  if (calls.some(c => c.k === 'Konobar')) return ['call', open];
  if (calls.some(c => c.k === 'Račun')) return ['bill', open];
  return [open.length ? 'busy' : '', open];
}
function ticket(o){
  const late = mins(o.t) > 15 && o.st !== 'd', nx = { n: ['p', 'Počni pripremu'], p: ['d', 'Gotovo'], d: ['s', o.kiosk ? 'Preuzeto' : 'Servirano'] }[o.st];
  return `<div class="tk ${o.st}"><div class="h"><span>${o.kiosk ? `#${o.id} · ${o.where === 'van' ? '🛍️ ponijeti' : '🍽️ ovdje'}` : `Sto ${o.table}`}${o.mine ? ' <span class="pill v">demo</span>' : ''}</span><span class="tm ${late ? 'late' : ''}">${ic('clock')} ${mins(o.t)} min</span></div>
    <ul>${o.lines.map(l => `<li><b>${l.q}×</b> ${esc(DISH[l.d].n)}${lineTxt(l) ? `<small>${esc(lineTxt(l))}</small>` : ''}</li>`).join('')}</ul>${o.note ? `<div class="nt">📝 ${esc(o.note)}</div>` : ''}
    <div class="acts" style="margin-top:4px"><button class="${o.st === 'p' ? 'ok' : 'pri'}" data-x="ost" data-id="${o.id}" data-s="${nx[0]}">${nx[1]}</button></div></div>`;
}
function rsAdminMain(){
  if (RA.page === 'kuhinja') {
    const col = (st, l) => { const os = S.orders.filter(o => o.st === st).sort((a, b) => a.t - b.t); return `<div class="kcol"><h6>${l}<span>${os.length}</span></h6>${os.map(ticket).join('') || '<div class="empty" style="padding:16px 4px">—</div>'}</div>`; };
    const calls = S.calls.filter(c => !c.done);
    return `<div class="thd"><h4>Narudžbe uživo</h4><span class="muted">${S.orders.filter(o => ['n', 'p', 'd'].includes(o.st)).length} aktivno</span></div>
      ${calls.length ? `<div class="card" style="border:1.5px solid #ffb3ba;display:flex;gap:10px;flex-wrap:wrap;align-items:center"><b>🔔 Pozivi:</b>${calls.map(c => `<span class="pill x" style="font-size:12px">Sto ${c.t} · ${c.k === 'Račun' ? 'račun' : 'konobar'} · ${c.time}</span><button class="abtn sm ghost" data-x="cdone" data-id="${c.id}" style="padding:5px 10px">✓</button>`).join('')}</div>` : ''}
      <div class="kanban">${col('n', '🆕 Novo')}${col('p', '🔥 U pripremi')}${col('d', '✅ Gotovo')}</div>`;
  }
  if (RA.page === 'stolovi') {
    const sel = RA.selT, [sst, sopen] = sel ? tableState(sel) : ['', []], ssum = sopen.reduce((a, o) => a + orderSum(o), 0);
    return `<div class="thd"><h4>Plan sale</h4><span class="muted">klikni na sto</span></div>
      <div class="stack"><div><div class="floor"><span class="zone" style="left:6%;top:3%">Sala</span><span class="zone" style="left:58%;top:3%">Terasa</span>
        ${TABLES.map(([id, x, y, w, h, sh, seats]) => { const [st, open] = tableState(id), sum = open.reduce((a, o) => a + orderSum(o), 0);
          return `<button class="tbl-t ${sh} ${st} ${sel === id ? 'sel' : ''}" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%" data-x="tsel" data-id="${id}">${id}<small>${sum ? km0(sum) : seats + ' mj.'}</small></button>`; }).join('')}</div>
        <div class="legend"><span><i style="background:#eef8f1;border:2px solid #13a35b"></i>Slobodan</span><span><i style="background:#fff4dc;border:2px solid #e0a100"></i>Zauzet</span><span><i style="background:#efe6ff;border:2px solid #7d4dde"></i>Traži račun</span><span><i style="background:#ffe0e3;border:2px solid #d92d3a"></i>Zove konobara</span></div></div>
      <div>${sel ? `<div class="card"><h5>Sto ${sel} ${sst === 'call' ? '<span class="pill x">zove</span>' : sst === 'bill' ? '<span class="pill v">račun</span>' : sst === 'busy' ? '<span class="pill n">zauzet</span>' : '<span class="pill c">slobodan</span>'}</h5>
        ${sopen.length ? sopen.map(o => o.lines.map(l => `<div class="sumrow"><span>${l.q}× ${esc(DISH[l.d].n)}</span><b>${km(lineUnit(l) * l.q)}</b></div>`).join('')).join('') + `<div class="sumrow" style="font-size:15px"><span style="color:#151a1f;font-weight:800">Ukupno</span><b>${km(ssum)}</b></div>` : '<p class="muted">Nema otvorenih narudžbi.</p>'}
        <div class="acts">${S.calls.some(c => !c.done && c.t === sel) ? `<button class="pri" data-x="tcall" data-id="${sel}">Poziv riješen</button>` : ''}${sopen.length ? `<button class="ok" data-x="tpay" data-id="${sel}">Naplaćeno · oslobodi</button>` : ''}</div></div>`
        : `<div class="card empty">${ic('table')}Izaberi sto da vidiš račun i pozive.</div>`}</div></div>`;
  }
  if (RA.page === 'meni') {
    return `<div class="thd"><h4>Meni i cijene</h4><span class="muted">promjena se odmah vidi kod gosta</span></div>
      <div class="card" style="padding:4px 6px;overflow-x:auto"><table class="tbl"><thead><tr><th>Jelo</th><th>Kategorija</th><th>Cijena (KM)</th><th>Na stanju</th></tr></thead><tbody>
      ${MENU.map(m => `<tr><td><div style="display:flex;gap:10px;align-items:center">${plate(m, 'sm')}<b>${esc(m.n)}</b></div></td><td>${m.c}</td><td><input class="pin" type="number" min="0" step=".5" value="${mprice(m)}" data-mp="${m.id}"></td>
        <td><label class="sw"><input type="checkbox" data-mo="${m.id}" ${S.soldOut[m.id] ? '' : 'checked'}><i></i></label></td></tr>`).join('')}</tbody></table></div>`;
  }
  if (RA.page === 'promet') {
    const done = S.orders, tot = done.reduce((a, o) => a + orderSum(o), 0), hrs = [], vals = [];
    for (let h = 8; h <= 23; h++) { hrs.push(h); vals.push(done.filter(o => new Date(o.t).getHours() === h).reduce((a, o) => a + orderSum(o), 0)); }
    const cnt = {}; done.forEach(o => o.lines.forEach(l => cnt[l.d] = (cnt[l.d] || 0) + l.q));
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 6), mx = top.length ? top[0][1] : 1, nowH = NOW().getHours();
    const kio = done.filter(o => o.kiosk).length;
    return `<div class="thd"><h4>Promet danas</h4><span class="muted">${DAYL[NOW().getDay()]}, ${NOW().getDate()}.${NOW().getMonth() + 1}.</span></div>
      <div class="kpis"><div class="kpi"><span>Promet</span><b>${km0(tot)}</b><small class="up">▲ 12% od prošle sedmice</small></div><div class="kpi"><span>Narudžbi</span><b>${done.length}</b><small>${kio} preko kioska</small></div>
        <div class="kpi"><span>Prosječan račun</span><b>${km(done.length ? tot / done.length : 0)}</b><small>po narudžbi</small></div><div class="kpi"><span>Aktivni stolovi</span><b>${TABLES.filter(t => tableState(t[0])[0]).length}/${TABLES.length}</b><small>sada</small></div></div>
      <div class="grid2"><div class="card"><h5>Promet po satima</h5>${bars(vals, hrs.map(h => h % 2 ? '' : h + 'h'), '#d9480f', { hl: hrs.indexOf(nowH) >= 0 ? hrs.indexOf(nowH) : undefined, fmt: km0 })}</div>
        <div class="card"><h5>Najprodavanije</h5>${top.map(([id, n]) => `<div class="hbar"><span>${DISH[id].e} ${esc(DISH[id].n)}</span><i style="width:${n / mx * 45}%"></i><em>${n}</em></div>`).join('')}</div></div>
      <p class="muted">Podaci za demo su izmišljeni. U pravoj aplikaciji vidiš i sedmični i mjesečni promet, a može i izvoz u Excel.</p>`;
  }
  return `<div class="thd"><h4>QR kodovi za stolove</h4><span class="muted">ispiši i zalijepi na sto, isti link ide i na NFC</span></div>
    <div class="qrgrid">${TABLES.map(t => `<div class="qrc"><div class="q" data-qr="${t[0]}"></div>Sto ${t[0]}<small>${t[6]} mjesta</small></div>`).join('')}</div>`;
}
function rsAdmin(keep){
  const m = $('#rsMain'), y = m.scrollTop;
  $('#rsSide').innerHTML = rsSide(); m.innerHTML = rsAdminMain();
  if (RA.page === 'qr') $$('[data-qr]', m).forEach(el => el.innerHTML = qrSvg(BASE + '#restoran-sto-' + el.dataset.qr));
  m.scrollTop = keep ? y : 0;
}
const rsT = $('#rsT');
rsT.addEventListener('click', e => {
  const b = e.target.closest('[data-x]'); if (!b) return;
  const x = b.dataset.x;
  if (x === 'page') { RA.page = b.dataset.p; return rsAdmin(); }
  if (x === 'ost') {
    const o = S.orders.find(k => k.id === b.dataset.id); if (!o) return;
    o.st = b.dataset.s; if (o.st === 's' && o.kiosk) o.paid = 1; commit(); rsAdmin(true); rsRender(true);
    if (o.mine) { const t = { p: ['🔥', 'Kuhinja sprema tvoju narudžbu'], d: ['✅', o.kiosk ? `Broj ${o.id} je gotov!` : 'Gotovo! Konobar donosi'] }[o.st]; if (t) { dToast('rsP', t[0], t[1]); beep(990); } }
    return;
  }
  if (x === 'cdone') { const c = S.calls.find(k => k.id === b.dataset.id); if (c) c.done = true; commit(); return rsAdmin(true); }
  if (x === 'tsel') { RA.selT = +b.dataset.id; return rsAdmin(true); }
  if (x === 'tcall') { S.calls.forEach(c => { if (c.t === +b.dataset.id) c.done = true; }); commit(); return rsAdmin(true); }
  if (x === 'tpay') { const id = +b.dataset.id; S.orders.forEach(o => { if (!o.kiosk && o.table === id && !o.paid) { o.paid = 1; o.st = 's'; } }); S.calls.forEach(c => { if (c.t === id) c.done = true; }); commit(); rsAdmin(true); rsRender(true); if (id === RS.table) { RS.my.sto = null; } return; }
});
rsT.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.mp) { S.mprice[t.dataset.mp] = Math.max(0, +t.value || 0); commit(); rsRender(true); dToast('rsT', '💾', 'Cijena promijenjena kod gosta'); }
  if (t.dataset.mo) { S.soldOut[t.dataset.mo] = !t.checked; commit(); rsRender(true); dToast('rsT', t.checked ? '✅' : '⛔', t.checked ? 'Jelo je opet dostupno' : 'Jelo označeno kao rasprodano'); }
});

/* =====================================================================
   PAKETI
   ===================================================================== */
const PK = {
  servis: [
    { ic: '📍', n: 'Start', d: 'Da te kupci nađu i vide šta radiš i koliko košta.', pr: 150, mo: 'bez mjesečnih troškova', f: ['Google Maps profil sa slikama', 'Mini stranica radnje', 'Cjenovnik usluga', 'Dugmad: poziv, Viber, navigacija'], key: 'Start (servis)' },
    { ic: '🔧', n: 'Servis', d: 'Online termini, praćenje popravke i tablet za radionicu.', pr: 450, mo: '+ održavanje od 20 KM/mj. po želji', hot: 1, f: ['Sve iz paketa Start', 'Zakazivanje termina po satima', 'Praćenje statusa popravke kodom', 'Poruke s kupcima, i sa slikom', 'Tablet: kalendar, pregled, promet'], key: 'Servis' },
    { ic: '⚙️', n: 'Servis + dijelovi', d: 'Za servise koji prodaju i ugrađuju dijelove.', pr: 750, mo: '+ održavanje od 30 KM/mj. po želji', f: ['Sve iz paketa Servis', 'Katalog dijelova po autu i motoru', 'Narudžba s ugradnjom ili bez', 'Lager s upozorenjem kad fali', 'Garaža kupca (pamti auto)'], key: 'Servis + dijelovi' }
  ],
  restoran: [
    { ic: '📱', n: 'QR meni', d: 'Digitalni meni na telefonu gosta, preko QR koda ili NFC-a.', pr: 150, mo: 'bez mjesečnih troškova', f: ['Meni sa slikama i alergenima', 'QR i NFC za svaki sto', 'Bosanski, njemački, engleski', 'Ti sam mijenjaš cijene'], key: 'QR meni' },
    { ic: '🛎️', n: 'Naručivanje', d: 'Gost naruči za stolom, a kuhinja dobije narudžbu na tablet.', pr: 450, mo: '+ održavanje od 25 KM/mj. po želji', hot: 1, f: ['Sve iz paketa QR meni', 'Dodaci, prilozi i napomene', 'Kuhinjski ekran uživo', 'Plan sale, pozovi konobara, račun', 'Rasprodano jednim klikom'], key: 'Naručivanje za stolom' },
    { ic: '🖥️', n: 'Lokalni sistem + kiosk', d: 'Kao u velikim lancima: kiosk, kuhinja i šank, i bez interneta.', pr: 900, mo: '+ oprema i održavanje po dogovoru', f: ['Sve iz paketa Naručivanje', 'Kiosk s plaćanjem i brojem narudžbe', 'Mali server u lokalu (bez interneta)', 'Online narudžbe izvana', 'Promet, top jela, izvještaji'], key: 'Lokalni sistem i kiosk' }
  ],
  salon: [
    { ic: '📍', n: 'Start', d: 'Da te nađu na mapi i vide radove i cijene.', pr: 150, mo: 'bez mjesečnih troškova', f: ['Google Maps profil sa slikama', 'Mini stranica s cjenovnikom', 'Galerija radova', 'Dugmad: poziv, Viber, Instagram'], key: 'Start (salon)' },
    { ic: '📅', n: 'Online termini', d: 'Klijenti sami zakazuju, a ti vidiš raspored na tabletu.', pr: 400, mo: '+ održavanje od 20 KM/mj. po želji', hot: 1, f: ['Sve iz paketa Start', 'Termini po usluzi i radniku', 'Samo stvarno slobodni termini', 'Podsjetnik dan prije, otkazivanje u aplikaciji', 'Tablet: raspored, potvrda, poruke'], key: 'Online termini (salon)' },
    { ic: '💎', n: 'Salon PRO', d: 'Za salone s više radnika koji hoće pratiti klijente i promet.', pr: 650, mo: '+ održavanje od 25 KM/mj. po želji', f: ['Sve iz paketa Online termini', 'Karton klijenta (formula boje, alergije)', 'Kartica vjernosti s pečatima', 'Promet po radniku i usluzi', 'Klijent s ulice, lista „nije došao“'], key: 'Salon PRO' }
  ]
};
const CMP = {
  servis: [['Google Maps i stranica', 1, 1, 1], ['Online termini', 0, 1, 1], ['Status popravke', 0, 1, 1], ['Poruke s kupcima', 0, 1, 1], ['Tablet za radionicu', 0, 1, 1], ['Katalog i narudžba dijelova', 0, 0, 1], ['Lager', 0, 0, 1]],
  restoran: [['Digitalni meni (QR / NFC)', 1, 1, 1], ['Više jezika', 1, 1, 1], ['Naručivanje za stolom', 0, 1, 1], ['Kuhinjski ekran', 0, 1, 1], ['Plan sale i pozivi', 0, 1, 1], ['Kiosk s plaćanjem', 0, 0, 1], ['Radi bez interneta', 0, 0, 1], ['Promet i izvještaji', 0, 0, 1]],
  salon: [['Google Maps i stranica', 1, 1, 1], ['Galerija radova', 1, 1, 1], ['Online termini po radniku', 0, 1, 1], ['Podsjetnici i otkazivanje', 0, 1, 1], ['Tablet s rasporedom', 0, 1, 1], ['Karton klijenta', 0, 0, 1], ['Kartica vjernosti', 0, 0, 1], ['Promet po radniku', 0, 0, 1]]
};
function pkRender(k){
  $('#pkGrid').innerHTML = PK[k].map((p, i) => `<article class="pk glass rv ${i ? 'd' + i : ''} ${p.hot ? 'hot' : ''}">${p.hot ? '<span class="tag">NAJTRAŽENIJE</span>' : ''}
    <div class="ic">${p.ic}</div><h3>${p.n}</h3><p class="d">${p.d}</p><div class="pr"><small>od</small> ${p.pr} <small>KM</small></div><div class="pm">${p.mo}</div>
    <ul>${p.f.map(f => `<li>${ic('check')}<span>${f}</span></li>`).join('')}</ul>
    <button class="btn ${p.hot ? 'pri' : ''}" data-ask="${k}" data-pk="${esc(p.key)}">Zatraži ponudu</button></article>`).join('');
  $('#pkCmp').innerHTML = `<table><thead><tr><th>Funkcija</th>${PK[k].map(p => `<th>${p.n}</th>`).join('')}</tr></thead><tbody>${CMP[k].map(r => `<tr><td>${r[0]}</td>${r.slice(1).map(v => `<td>${v ? '<span class="y">✓</span>' : '<span class="n">—</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  reveal($('#pkGrid'));
}
$('.ptabs').addEventListener('click', e => { const b = e.target.closest('[data-pt]'); if (!b) return; $$('[data-pt]').forEach(k => k.classList.toggle('on', k === b)); pkRender(b.dataset.pt); });

/* =====================================================================
   QR
   ===================================================================== */
const BASE = 'https://basaofficial.github.io/ponuda/';
function qrSvg(text){
  try { if (qrcode.stringToBytesFuncs && qrcode.stringToBytesFuncs['UTF-8']) qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
    const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 1, scalable: true }); } catch (e) { return ''; }
}
$('#qr1').innerHTML = qrSvg(BASE + '#restoran-sto-5');
$('#qr2').innerHTML = qrSvg('WIFI:T:WPA;S:Bistro-Gosti;P:dobrodosli;;');
$('#qr3').innerHTML = qrSvg(BASE + '#servis');
function fromHash(){
  const m = location.hash.match(/^#restoran-sto-(\d{1,2})$/);
  if (m) { RS.table = Math.min(12, Math.max(1, +m[1])); RS.mode = 'sto'; RS.view = 'menu'; $$('[data-rm]').forEach(k => k.classList.toggle('on', k.dataset.rm === 'sto')); rsRender(); setTimeout(() => $('#restoran').scrollIntoView(), 50); }
}

/* =====================================================================
   FORMULAR + PROCJENA CIJENE → FormSubmit
   ===================================================================== */
const FEATS = {
  'Auto servis / dijelovi': [['📅', 'Zakazivanje termina', 250], ['🔎', 'Praćenje statusa popravke', 80], ['💬', 'Poruke s kupcima', 60], ['🧰', 'Tablet za radionicu', 150], ['⚙️', 'Katalog i narudžba dijelova', 300], ['📦', 'Lager dijelova', 120], ['📍', 'Google Maps i stranica', 150]],
  'Restoran / kafić': [['📱', 'QR meni', 150], ['🛎️', 'Naručivanje za stolom', 300], ['👨‍🍳', 'Kuhinjski ekran', 120], ['🪑', 'Plan sale i pozivi konobaru', 80], ['🖥️', 'Kiosk s plaćanjem', 350], ['🛍️', 'Narudžbe za ponijeti / dostava', 200], ['📶', 'Lokalni server (bez interneta)', 300], ['📊', 'Promet i izvještaji', 100], ['📍', 'Google Maps i stranica', 150]],
  'Salon (frizer, nokti, kozmetika)': [['📅', 'Online termini po radniku', 250], ['🔔', 'Podsjetnici i otkazivanje', 80], ['🖼️', 'Galerija radova', 60], ['💬', 'Poruke s klijentima', 60], ['🗂️', 'Karton klijenta', 100], ['🎟️', 'Kartica vjernosti', 100], ['📊', 'Promet po radniku', 80], ['📍', 'Google Maps i stranica', 150]],
  'Prodavnica': [['🛒', 'Katalog proizvoda', 250], ['📦', 'Narudžbe i rezervacija robe', 200], ['🔎', 'Stanje na lageru', 120], ['🎟️', 'Kartica vjernosti / popusti', 150], ['📍', 'Google Maps i stranica', 150]],
  'Nešto drugo': [['📅', 'Zakazivanje termina', 250], ['🛒', 'Narudžbe', 200], ['💬', 'Poruke s kupcima', 60], ['📍', 'Google Maps i stranica', 150], ['🌐', 'Stranica radnje', 150]]
};
const PREFILL = {
  'Start (servis)': ['Google Maps i stranica'], 'Servis': ['Zakazivanje termina', 'Praćenje statusa popravke', 'Poruke s kupcima', 'Tablet za radionicu'],
  'Servis + dijelovi': ['Zakazivanje termina', 'Praćenje statusa popravke', 'Poruke s kupcima', 'Tablet za radionicu', 'Katalog i narudžba dijelova', 'Lager dijelova'],
  'QR meni': ['QR meni'], 'Naručivanje za stolom': ['QR meni', 'Naručivanje za stolom', 'Kuhinjski ekran', 'Plan sale i pozivi konobaru'],
  'Lokalni sistem i kiosk': ['QR meni', 'Naručivanje za stolom', 'Kuhinjski ekran', 'Kiosk s plaćanjem', 'Lokalni server (bez interneta)', 'Promet i izvještaji'],
  'Start (salon)': ['Google Maps i stranica', 'Galerija radova'], 'Online termini (salon)': ['Google Maps i stranica', 'Galerija radova', 'Online termini po radniku', 'Podsjetnici i otkazivanje', 'Poruke s klijentima'],
  'Salon PRO': ['Google Maps i stranica', 'Galerija radova', 'Online termini po radniku', 'Podsjetnici i otkazivanje', 'Poruke s klijentima', 'Karton klijenta', 'Kartica vjernosti', 'Promet po radniku']
};
const MONTHLY = ['Online termini po radniku', 'Zakazivanje termina', 'Naručivanje za stolom', 'Kiosk s plaćanjem', 'Katalog i narudžba dijelova', 'Narudžbe i rezervacija robe', 'Narudžbe'];
const W = { step: 1, pre: [] }, wiz = $('#wiz');
const chosen = n => $$(`[name=${n}]:checked`, wiz).map(i => i.value);
function featPrice(label){ const f = (FEATS[wiz.radnja.value] || []).find(x => x[1] === label); return f ? f[2] : 0; }
function fillFeats(){
  $('#featOpts').innerHTML = (FEATS[wiz.radnja.value] || []).map(([e, l, p]) => `<label class="opt"><input type="checkbox" name="feat" value="${esc(l)}" ${W.pre.includes(l) ? 'checked' : ''}><span><em>${e}</em>${esc(l)}<span class="pz">+${p} KM</span></span></label>`).join('');
}
function estimate(){
  const f = W.step >= 2 ? chosen('feat') : W.pre, sum = f.reduce((a, l) => a + featPrice(l), 0), mo = f.some(l => MONTHLY.includes(l));
  $('#eSum').innerHTML = `od ${sum.toLocaleString('de-DE')} <small>KM</small>`;
  $('#eMo').textContent = f.length ? (mo ? '+ održavanje od 20–30 KM/mj. (po želji)' : 'bez mjesečnih troškova') : 'Izaberi funkcije u koraku 2.';
  $('#eList').innerHTML = f.length ? f.map(l => `<li><span>${esc(l)}</span><b>${featPrice(l)} KM</b></li>`).join('') : '<li class="empty-e">Još ništa nije izabrano.</li>';
  return { sum, mo, f };
}
function wShow(){
  $$('.ws', wiz).forEach(s => s.hidden = +s.dataset.s !== W.step);
  $('#wBar').style.width = W.step * 25 + '%'; $('#wNum').textContent = W.step + ' / 4';
  $('#wBack').hidden = W.step === 1; $('#wNext').hidden = W.step === 4; $('#wSend').hidden = W.step !== 4;
  if (W.step === 2) fillFeats();
  estimate(); $('#wMsg').textContent = ''; $('#wMsg').className = 'msg';
}
$('#wNext').addEventListener('click', () => { if (W.step === 2) W.pre = chosen('feat'); W.step = Math.min(4, W.step + 1); wShow(); if (narrow()) wiz.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
$('#wBack').addEventListener('click', () => { if (W.step === 2) W.pre = chosen('feat'); W.step = Math.max(1, W.step - 1); wShow(); });
wiz.addEventListener('change', e => { if (e.target.name === 'radnja') { W.pre = []; estimate(); } if (e.target.name === 'feat') estimate(); if (e.target.name === 'kontakt') e.target.classList.remove('bad'); });
document.addEventListener('click', e => {
  const nb = e.target.closest('[data-niche]');
  if (nb) { const r = wiz.querySelector(`[name=radnja][value="${nb.dataset.niche}"]`); if (r) { r.checked = true; W.pre = []; W.step = 1; wShow(); } return; }
  const b = e.target.closest('[data-ask]'); if (!b) return;
  const r = { servis: 'Auto servis / dijelovi', restoran: 'Restoran / kafić', salon: 'Salon (frizer, nokti, kozmetika)' }[b.dataset.ask];
  wiz.querySelector(`[name=radnja][value="${r}"]`).checked = true;
  W.pre = PREFILL[b.dataset.pk] || [];
  if (b.dataset.pk === 'Lokalni sistem i kiosk') wiz.querySelector('[name=nacin][value="Oboje"]').checked = true;
  W.step = 2; wShow(); $('#upit').scrollIntoView({ behavior: 'smooth', block: 'start' });
});
async function sendMail(body){
  const r = await fetch('https://formsubmit.co/ajax/wbash.dev@gmail.com', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || String(j.success) !== 'true') throw new Error(j.message || r.status);
}
wiz.addEventListener('submit', async e => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(wiz)), msg = $('#wMsg'), btn = $('#wSend');
  if (d._honey) return;
  if (!String(d.kontakt || '').trim()) { msg.className = 'msg err'; msg.textContent = 'Upiši telefon, Viber ili email da ti mogu odgovoriti.'; wiz.kontakt.classList.add('bad'); wiz.kontakt.focus(); return; }
  const est = estimate();
  const body = { 'Radnja': d.radnja, 'Funkcije': est.f.join(', ') || '-', 'Okvirna cijena': `od ${est.sum} KM${est.mo ? ' + održavanje' : ''}`, 'Način rada': d.nacin, 'Oprema': chosen('oprema').join(', ') || '-', 'Rok': d.rok,
    'Ime': d.ime || '-', 'Naziv radnje': d.firma || '-', 'Grad': d.grad || '-', 'Kontakt': d.kontakt, 'Javiti se preko': d.javi, 'Poruka': d.poruka || '-',
    _subject: `Novi upit: ${d.radnja}${d.firma ? ' – ' + d.firma : ''}${d.grad ? ' (' + d.grad + ')' : ''}`, _template: 'table', _captcha: 'false' };
  if (/^\S+@\S+\.\S+$/.test(d.kontakt.trim())) body._replyto = d.kontakt.trim();
  btn.disabled = true; btn.lastChild.textContent = 'Šaljem…'; msg.className = 'msg'; msg.textContent = '';
  try {
    await sendMail(body);
    const name = (d.ime || '').trim().split(' ')[0];
    wiz.dataset.html = wiz.innerHTML;
    wiz.innerHTML = `<div class="done"><div class="ok">✓</div><h3>Hvala${name ? ', ' + esc(name) : ''}! Upit je stigao.</h3><p>Javljam ti se ${esc(d.javi === 'Email' ? 'na email' : d.javi === 'Poziv' ? 'pozivom' : 'na ' + d.javi)} u roku od 24 sata.</p>
      <ol><li>Pogledam šta ti treba i pripremim pitanja ako nešto nije jasno.</li><li>Za 2–3 dana dobiješ demo s imenom tvoje radnje.</li><li>Dobiješ tačnu ponudu i rok, bez obaveze.</li></ol>
      <button type="button" class="btn" id="wAgain">Pošalji novi upit</button></div>`;
    wiz.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (err) {
    msg.className = 'msg err';
    if (/activ/i.test(String(err.message))) msg.innerHTML = 'Formular još nije aktiviran. Vlasnik sajta treba potvrditi email (link u mailu od FormSubmita). Do tada piši na <a href="https://instagram.com/basa.gtm" target="_blank" rel="noopener">Instagram @basa.gtm</a>.';
    else msg.innerHTML = `Slanje nije uspjelo. Pošalji direktno na <a href="mailto:wbash.dev@gmail.com?subject=${encodeURIComponent(body._subject)}&body=${encodeURIComponent(Object.entries(body).filter(([k]) => k[0] !== '_').map(([k, v]) => k + ': ' + v).join('\n'))}">wbash.dev@gmail.com</a> ili na Instagram @basa.gtm.`;
  } finally { const s = $('#wSend'); if (s) { s.disabled = false; s.lastChild.textContent = 'Pošalji upit'; } }
});
wiz.addEventListener('click', e => { if (e.target.id === 'wAgain') { location.hash = '#upit'; location.reload(); } });

/* ---------- start ---------- */
if (S.garage) SV.sel = { ...S.garage };
pkRender('servis');
renderAll();
fromHash(); addEventListener('hashchange', fromHash);
wShow();
setInterval(() => { if (RA.page === 'kuhinja') rsAdmin(true); if (RS.view === 'status') rsRender(true); }, 30000);
})();
