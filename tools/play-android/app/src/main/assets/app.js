/* =====================================================================
   Bash Play — SteamOS-style launcher za prave Android emulatore
   (c) Anel Basic · basaofficial
   ===================================================================== */
'use strict';

const REPO = 'Basaofficial/basaofficial.github.io';
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------------- ikone ---------------- */
const I = {
  pc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>',
  console: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 8h11a4 4 0 0 1 3.9 4.8l-.8 4a2.6 2.6 0 0 1-4.6 1l-1.5-2H9.5l-1.5 2a2.6 2.6 0 0 1-4.6-1l-.8-4A4 4 0 0 1 6.5 8z"/><path d="M8 11v3M6.5 12.5h3"/><circle cx="15.5" cy="11.5" r=".6" fill="currentColor"/><circle cx="17" cy="13.5" r=".6" fill="currentColor"/></svg>',
  handheld: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="4"/><rect x="7" y="8.5" width="10" height="7" rx="1"/><path d="M4.5 11v2M3.5 12h2"/><circle cx="19.5" cy="11" r=".6" fill="currentColor"/><circle cx="19.5" cy="13.5" r=".6" fill="currentColor"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>',
  lib: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="16" rx="1"/><path d="M17.5 5.5l3.5 1-4 14-3.5-1"/></svg>',
  chip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  power: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3v9"/><path d="M6.3 6.3a8 8 0 1 0 11.4 0"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/></svg>',
  dice: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/></svg>',
  sort: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/></svg>',
  sound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z"/></svg>',
  starO: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l12.5-7.5z"/></svg>',
  folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 6a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  dl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M4 20h16"/></svg>',
  open: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  pad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M6.5 8h11a4 4 0 0 1 3.9 4.8l-.8 4a2.6 2.6 0 0 1-4.6 1l-1.5-2H9.5l-1.5 2a2.6 2.6 0 0 1-4.6-1l-.8-4A4 4 0 0 1 6.5 8z"/></svg>',
  palette: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-1.4-1.3-1.6-1.3-2.8 0-.9.7-1.5 1.6-1.5H16a5 5 0 0 0 5-5c0-3.9-4-7-9-7z"/><circle cx="7.5" cy="11" r="1.1" fill="currentColor"/><circle cx="10" cy="7" r="1.1" fill="currentColor"/><circle cx="15" cy="7.5" r="1.1" fill="currentColor"/></svg>',
  zoom: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  img: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg>',
  vib: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="8" y="3" width="8" height="18" rx="2"/><path d="M4 8v8M20 8v8M2 10v4M22 10v4"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  dots: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>'
};

/* ---------------- emulatori (pravi Android emulatori) ----------------
   mode:  view   = ACTION_VIEW sa fajlom (data)
          extra  = string extra (ime u "extra")
          array  = string[] extra
          retroarch = RetroArch core + ROM putanja
          winlator  = Winlator prečica (.desktop) ili otvori app
          launch = samo otvori emulator
   arg:   uri (SAF content://) ili path (/storage/...)                    */
const EMUS = {
  bashemu:    { name: 'Bash Emu', pkg: '', act: '', mode: 'internal', url: '', note: 'ugrađeni emulator, bez dodatnih aplikacija' },
  web:        { name: 'Bash igre online', pkg: '', act: '', mode: 'web', url: 'https://basaofficial.github.io/igre/', note: 'igre sa bashlaba, treba internet' },
  winlator:   { name: 'Winlator', pkg: 'com.winlator', act: 'com.winlator.XServerDisplayActivity', mode: 'winlator', url: 'https://github.com/brunodev85/winlator/releases', note: 'PC (Windows x86) igre preko Wine + Box64' },
  winlatorc:  { name: 'Winlator Cmod', pkg: 'com.winlator.cmod', act: 'com.winlator.XServerDisplayActivity', mode: 'winlator', url: 'https://github.com/coffincolors/winlator/releases', note: 'Winlator fork sa podrškom za frontende' },
  ax360e:     { name: 'aX360e', pkg: 'aenu.ax360e.free', act: '', mode: 'view', url: 'https://aenu.cc/aX360e/', note: 'Xbox 360 (Xenia port) — eksperimentalno' },
  ax360ep:    { name: 'aX360e (plaćeni)', pkg: 'aenu.ax360e', act: '', mode: 'view', url: 'https://aenu.cc/aX360e/' },
  eden:       { name: 'Eden', pkg: 'dev.eden.eden_emulator', act: 'org.yuzu.yuzu_emu.activities.EmulationActivity', mode: 'view', url: 'https://eden-emu.dev/', note: 'Nintendo Switch' },
  citron:     { name: 'Citron', pkg: 'org.citron.citron_emu', act: 'org.yuzu.yuzu_emu.activities.EmulationActivity', mode: 'view', url: 'https://citron-emu.org/' },
  ppsspp:     { name: 'PPSSPP', pkg: 'org.ppsspp.ppsspp', act: 'org.ppsspp.ppsspp.PpssppActivity', mode: 'view', url: 'https://www.ppsspp.org/download/', note: 'PSP' },
  ppssppgold: { name: 'PPSSPP Gold', pkg: 'org.ppsspp.ppssppgold', act: 'org.ppsspp.ppsspp.PpssppActivity', mode: 'view', url: 'https://play.google.com/store/apps/details?id=org.ppsspp.ppssppgold' },
  azahar:     { name: 'Azahar', pkg: 'org.azahar_emu.azahar', act: 'org.citra.citra_emu.activities.EmulationActivity', mode: 'extra', extra: 'SelectedGame', url: 'https://azahar-emu.org/', note: 'Nintendo 3DS' },
  dolphin:    { name: 'Dolphin', pkg: 'org.dolphinemu.dolphinemu', act: 'org.dolphinemu.dolphinemu.ui.main.MainActivity', mode: 'array', extra: 'AutoStartFiles', url: 'https://dolphin-emu.org/download/', note: 'GameCube i Wii' },
  melonds:    { name: 'melonDS', pkg: 'me.magnum.melonds', act: 'me.magnum.melonds.ui.emulator.EmulatorActivity', mode: 'extra', extra: 'uri', url: 'https://github.com/rafaelvcaetano/melonDS-android/releases', note: 'Nintendo DS' },
  drastic:    { name: 'DraStic', pkg: 'com.dsemu.drastic', act: 'com.dsemu.drastic.DraSticActivity', mode: 'extra', extra: 'GAMEPATH', arg: 'path', url: 'https://play.google.com/store/apps/details?id=com.dsemu.drastic' },
  retroarch:  { name: 'RetroArch', pkg: 'com.retroarch.aarch64', act: 'com.retroarch.browser.retroactivity.RetroActivityFuture', mode: 'retroarch', arg: 'path', url: 'https://www.retroarch.com/?page=platforms', note: 'Retro konzole (core se bira automatski)' },
  lemuroid:   { name: 'Lemuroid', pkg: 'com.swordfish.lemuroid', act: '', mode: 'launch', url: 'https://play.google.com/store/apps/details?id=com.swordfish.lemuroid' }
};

/* ---------------- sistemi ---------------- */
const SYSTEMS = [
  { id: 'pc', name: 'PC (Windows)', short: 'PC', ic: 'pc', c: '#4aa8ff', h: 210, exts: 'desktop,exe,bat,lnk', emus: ['winlator', 'winlatorc'], folder: 'ROMs/pc' },
  { id: 'xbox360', name: 'Xbox 360', short: 'X360', ic: 'console', c: '#5fd35a', h: 112, exts: 'iso,xex,zar', emus: ['ax360e', 'ax360ep'], lr: 'Microsoft - Xbox 360', folder: 'ROMs/xbox360' },
  { id: 'switch', name: 'Nintendo Switch', short: 'NSW', ic: 'handheld', c: '#ff4d5e', h: 352, exts: 'nsp,xci,nca,nro', emus: ['eden', 'citron'], folder: 'ROMs/switch' },
  { id: 'psp', name: 'PSP', short: 'PSP', ic: 'handheld', c: '#8f9bff', h: 232, exts: 'iso,cso,chd,pbp,elf,prx', emus: ['ppsspp', 'ppssppgold', 'retroarch'], core: 'ppsspp', lr: 'Sony - PlayStation Portable', folder: 'ROMs/psp' },
  { id: 'n3ds', name: 'Nintendo 3DS', short: '3DS', ic: 'handheld', c: '#ff7a45', h: 18, exts: '3ds,cci,cia,cxi,3dsx,app', emus: ['azahar'], lr: 'Nintendo - Nintendo 3DS', folder: 'ROMs/n3ds' },
  { id: 'wii', name: 'Wii', short: 'WII', ic: 'console', c: '#a8d8ff', h: 200, exts: 'wbfs,iso,rvz,wad,wia,dol,elf', emus: ['dolphin'], lr: 'Nintendo - Wii', folder: 'ROMs/wii' },
  { id: 'gc', name: 'GameCube', short: 'GC', ic: 'console', c: '#9a6bff', h: 262, exts: 'iso,rvz,gcm,gcz,ciso,nkit', emus: ['dolphin'], lr: 'Nintendo - GameCube', folder: 'ROMs/gc' },
  { id: 'nds', name: 'Nintendo DS', short: 'DS', ic: 'handheld', c: '#c9d2df', h: 214, exts: 'nds,dsi,zip,7z', ejs: 'melonds', emus: ['bashemu', 'melonds', 'drastic', 'retroarch'], core: 'melondsds', lr: 'Nintendo - Nintendo DS', folder: 'ROMs/nds' },
  { id: 'n64', name: 'Nintendo 64', short: 'N64', ic: 'console', c: '#2fc6a0', h: 162, exts: 'n64,z64,v64,zip,7z', ejs: 'mupen64plus_next', emus: ['bashemu', 'retroarch', 'lemuroid'], core: 'mupen64plus_next_gles3', lr: 'Nintendo - Nintendo 64', folder: 'ROMs/n64' },
  { id: 'snes', name: 'Super Nintendo', short: 'SNES', ic: 'console', c: '#b083ff', h: 272, exts: 'sfc,smc,fig,zip,7z', ejs: 'snes9x', emus: ['bashemu', 'retroarch', 'lemuroid'], core: 'snes9x', lr: 'Nintendo - Super Nintendo Entertainment System', folder: 'ROMs/snes' },
  { id: 'nes', name: 'NES', short: 'NES', ic: 'console', c: '#ff5b5b', h: 4, exts: 'nes,fds,unf,zip,7z', ejs: 'fceumm', emus: ['bashemu', 'retroarch', 'lemuroid'], core: 'fceumm', lr: 'Nintendo - Nintendo Entertainment System', folder: 'ROMs/nes' },
  { id: 'gba', name: 'Game Boy Advance', short: 'GBA', ic: 'handheld', c: '#6b6bff', h: 244, exts: 'gba,zip,7z', ejs: 'mgba', emus: ['bashemu', 'retroarch', 'lemuroid'], core: 'mgba', lr: 'Nintendo - Game Boy Advance', folder: 'ROMs/gba' },
  { id: 'gb', name: 'Game Boy / Color', short: 'GB', ic: 'handheld', c: '#9fd34a', h: 84, exts: 'gb,gbc,zip,7z', ejs: 'gambatte', emus: ['bashemu', 'retroarch', 'lemuroid'], core: 'gambatte', lr: 'Nintendo - Game Boy', folder: 'ROMs/gb' }
];
SYSTEMS.push({ id: 'web', name: 'Bash igre (online)', short: 'WEB', ic: 'console', c: '#ff5f8f', h: 330, exts: '', emus: ['web'], noFolder: true });
const SYS = Object.fromEntries(SYSTEMS.map(s => [s.id, s]));

/* ---------------- igre koje dolaze uz aplikaciju ---------------- */
const SITE = 'https://basaofficial.github.io/';
const WEBGAMES = [
  { t: 'BASH-STRIKE', url: SITE + 'igre/bashstrike.html', d: 'Taktička pucačina u pregledniku, igra se s ekipom.' },
  { t: 'Prolaz 3D', url: SITE + 'igre/prolaz3d.html', d: 'Logička 3D igra s portalima.' },
  { t: 'Ne ljuti se', url: SITE + 'ne-ljuti-se/', d: 'Ne ljuti se čovječe online, sa društvom.' },
  { t: 'Pido i Mico', url: SITE + 'igre/pidomico.html', d: 'Platformer za dvoje.' },
  { t: 'Bash FPV', url: SITE + 'fpv/', d: 'Simulator FPV drona, radi i s kontrolerom.' },
  { t: 'Sve Bash igre', url: SITE + 'igre/', d: 'Remi, Uno, Sketch i ostale igre za društvo.' }
];
let BUILTIN = []; // iz games/games.json (besplatne homebrew igre, skida ih GitHub pri buildu)

/* ---------------- most prema Androidu (ili demo u browseru) ---------------- */
const NATIVE = typeof window.Bash !== 'undefined';
const B = NATIVE ? window.Bash : makeMock();

const DEMO = {
  pc: ['Cuphead.desktop', 'Hollow Knight.desktop', 'Grand Theft Auto San Andreas.desktop'],
  xbox360: ['Halo 3.iso', 'Forza Motorsport 2.iso', 'Red Dead Redemption.iso'],
  switch: ['Mario Kart 8 Deluxe.nsp', 'Super Mario Odyssey.xci'],
  psp: ['God of War - Chains of Olympus (USA).iso', 'Grand Theft Auto - Vice City Stories (USA).iso', 'Need for Speed - Most Wanted 5-1-0 (USA).cso'],
  wii: ['New Super Mario Bros. Wii.rvz', 'Super Mario Galaxy.rvz'],
  gc: ['Metroid Prime.rvz', 'Mario Kart Double Dash.rvz'],
  nds: ['Mario Kart DS (USA).nds', 'New Super Mario Bros. (USA).nds'],
  n64: ['Super Mario 64 (USA).z64', 'Legend of Zelda, The - Ocarina of Time (USA).z64'],
  snes: ['Super Mario World (USA).sfc', 'Donkey Kong Country (USA).sfc'],
  nes: ['Super Mario Bros. (World).nes'],
  gba: ['Pokemon - Emerald Version (USA, Europe).gba', 'Mario Kart - Super Circuit (USA).gba']
};
const demoList = sys => (DEMO[sys] || []).map((n, i) => ({ n, u: 'demo://' + sys + '/' + n, p: '/storage/emulated/0/ROMs/' + sys + '/' + n, s: (i + 1) * 734003200, m: Date.now() - i * 864e5 }));
function makeMock() {
  return {
    installed: csv => JSON.stringify(Object.fromEntries(csv.split(',').map(p => [p, !/cmod|gold|ax360e$|citron|drastic|lemuroid/.test(p)]))),
    pickFolder: sys => setTimeout(() => window.onFolder(sys, 'demo://' + sys, '/storage/emulated/0/ROMs/' + sys), 300),
    scan: sys => setTimeout(() => window.onScan(sys, demoList(sys)), 400),
    launch: () => 'ok', readText: () => '', openUrl: u => window.open(u, '_blank'),
    battery: () => '78,0', vibrate: () => {}, toast: m => toast(m), version: () => '1.0.1', exitApp: () => toast('Izlaz (demo)')
  };
}

/* ---------------- stanje ---------------- */
const DEF = { cfg: {}, lib: {}, meta: {}, recent: [], set: { accent: '#1a9fff', sound: true, haptic: true, thumbs: true, ui: 1, sort: 'az' }, seen: false, launching: null };
let S;
try { S = Object.assign({}, DEF, JSON.parse(localStorage.getItem('bashplay') || '{}')); } catch (e) { S = Object.assign({}, DEF); }
S.set = Object.assign({}, DEF.set, S.set || {});
let saveT = 0;
function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem('bashplay', JSON.stringify(S)); } catch (e) {} }, 120); }

if (!NATIVE && !Object.keys(S.lib).length) { // demo biblioteka za pregled u browseru
  const t = Date.now();
  ['pc', 'xbox360', 'switch', 'psp', 'wii', 'gc', 'nds', 'n64', 'snes', 'nes', 'gba'].forEach(id => { S.cfg[id] = { folder: 'demo://' + id, label: '/storage/emulated/0/ROMs/' + id }; S.lib[id] = demoList(id); });
  S.recent = ['demo://n64/Super Mario 64 (USA).z64', 'demo://psp/God of War - Chains of Olympus (USA).iso', 'demo://xbox360/Halo 3.iso', 'demo://switch/Mario Kart 8 Deluxe.nsp', 'demo://pc/Cuphead.desktop'];
  S.meta['demo://n64/Super Mario 64 (USA).z64'] = { plays: 14, last: t - 36e5, time: 612, fav: true };
  S.meta['demo://psp/God of War - Chains of Olympus (USA).iso'] = { plays: 6, last: t - 864e5, time: 380 };
  S.seen = true;
}

let INST = {};
function refreshInstalled() {
  const pk = [...new Set(Object.values(EMUS).map(e => e.pkg).concat(Object.values(S.cfg).map(c => c.adv && c.adv.pkg).filter(Boolean)))];
  try { INST = JSON.parse(B.installed(pk.join(','))) || {}; } catch (e) { INST = {}; }
}

/* ---------------- pomoćne ---------------- */
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const extOf = n => (n.match(/\.([^.]+)$/) || [, ''])[1].toLowerCase();
const baseName = n => n.replace(/\.[^.]+$/, '');
function cleanTitle(n) {
  let t = baseName(n).replace(/[_]+/g, ' ').replace(/\s*[\(\[][^\)\]]*[\)\]]/g, '').replace(/\s+/g, ' ').trim();
  const m = t.match(/^(.*), The( - .*)?$/); // "Legend of Zelda, The - X" -> "The Legend of Zelda - X"
  if (m) t = 'The ' + m[1] + (m[2] || '');
  return t || baseName(n);
}
function fmtSize(b) { if (!b) return '—'; const u = ['B', 'KB', 'MB', 'GB']; let i = 0; while (b >= 1024 && i < 3) { b /= 1024; i++; } return b.toFixed(i > 1 ? 1 : 0) + ' ' + u[i]; }
function fmtTime(min) { if (!min) return '0 min'; if (min < 60) return Math.round(min) + ' min'; return (min / 60).toFixed(min < 600 ? 1 : 0) + ' h'; }
function fmtAgo(t) {
  if (!t) return 'Nikad';
  const d = (Date.now() - t) / 1000;
  if (d < 90) return 'Upravo';
  if (d < 3600) return Math.round(d / 60) + ' min';
  if (d < 86400) return Math.round(d / 3600) + ' h';
  if (d < 86400 * 2) return 'Juče';
  if (d < 86400 * 30) return Math.round(d / 86400) + ' dana';
  return new Date(t).toLocaleDateString('bs-BA');
}
const M = u => S.meta[u] || {};
const hasEmu = e => e.mode === 'internal' || e.mode === 'web' || !!INST[e.pkg];
const meta = u => (S.meta[u] = S.meta[u] || { plays: 0, last: 0, time: 0, fav: false });

let GAMES = [], GID = {};
function buildGames() {
  GAMES = []; GID = {};
  for (const sid of Object.keys(S.lib)) {
    if (!SYS[sid]) continue;
    for (const f of S.lib[sid]) {
      let tn = f.n;
      if (/^(eboot\.pbp|default\.xex)$/i.test(f.n) && f.p) { const parts = f.p.split('/'); if (parts.length > 1) tn = parts[parts.length - 2] + '.x'; }
      const g = { sys: sid, n: f.n, u: f.u, p: f.p, s: f.s, m: f.m, id: hash(f.u), t: cleanTitle(tn) };
      GAMES.push(g); GID[g.id] = g;
    }
  }
  for (const b of BUILTIN) {
    if (!SYS[b.sys]) continue;
    const u = 'builtin:' + b.file;
    const g = { sys: b.sys, n: b.file.split('/').pop(), u, p: 'games/' + b.file, s: b.size || 0, m: 0, id: hash(u), t: b.title, builtin: b };
    GAMES.push(g); GID[g.id] = g;
  }
  for (const w of WEBGAMES) {
    const u = 'web:' + w.url;
    const g = { sys: 'web', n: w.t, u, p: w.url, s: 0, m: 0, id: hash(u), t: w.t, web: w };
    GAMES.push(g); GID[g.id] = g;
  }
}
const byUri = u => GAMES.find(g => g.u === u);

function thumbUrl(g) {
  const s = SYS[g.sys];
  if (!S.set.thumbs || !s.lr || !NATIVE || g.builtin || g.web) return null;
  let lr = s.lr;
  if (g.sys === 'gb' && extOf(g.n) === 'gbc') lr = 'Nintendo - Game Boy Color';
  const nm = baseName(g.n).replace(/[&*\/:`<>?\\|"]/g, '_');
  return 'https://thumbnails.libretro.com/' + encodeURIComponent(lr) + '/Named_Boxarts/' + encodeURIComponent(nm) + '.png';
}
const hueOf = g => (SYS[g.sys].h + (parseInt(hash(g.t), 36) % 50) - 25 + 360) % 360;

function cardHTML(g, cls = '', sub = '') {
  const s = SYS[g.sys], th = thumbUrl(g), m = S.meta[g.u];
  return `<button class="card f ${cls}" data-k="g${g.id}" data-act="open" data-g="${g.id}" style="--h:${hueOf(g)}">
    <div class="cv"><span class="sysb">${s.short}</span><span class="tt">${esc(g.t)}</span></div>
    ${th ? `<img loading="lazy" src="${esc(th)}" alt="" onerror="this.remove()">` : ''}
    <div class="shine"></div>${m && m.fav ? '<span class="fav">★</span>' : ''}
    <div class="lbl">${esc(g.t)}${sub ? `<small>${sub}</small>` : ''}</div></button>`;
}

function emuFor(sid) {
  const c = S.cfg[sid] || {};
  const key = c.emu && EMUS[c.emu] ? c.emu : SYS[sid].emus[0];
  const e = Object.assign({ key, arg: 'uri' }, EMUS[key]);
  if (c.adv) for (const k of ['pkg', 'act', 'mode', 'extra', 'core', 'arg']) if (c.adv[k] != null && c.adv[k] !== '') e[k] = c.adv[k];
  if (!e.core) e.core = SYS[sid].core || '';
  return e;
}

/* ---------------- zvuk i vibracija ---------------- */
let AC = null;
function blip(f = 880, d = 0.05, v = 0.05, f2) {
  if (!S.set.sound) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
    o.type = 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d + 0.02);
  } catch (e) {}
}
const sMove = () => blip(1320, 0.035, 0.025);
const sOk = () => { blip(880, 0.07, 0.05, 1320); };
const sBack = () => blip(660, 0.08, 0.04, 440);
const sBump = () => blip(220, 0.06, 0.03);
const buzz = ms => { if (S.set.haptic) try { B.vibrate(ms); } catch (e) {} };

/* ---------------- toast ---------------- */
function toast(msg, ms = 2600) {
  const t = document.createElement('div');
  t.className = 'toast glass'; t.innerHTML = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, ms);
}

/* ---------------- fokus i navigacija (kontroler) ---------------- */
let cur = null;
function scopeEl() {
  if ($('#modal').classList.contains('on')) return $('#modal');
  if ($('#menu').classList.contains('open')) return $('#menu');
  if ($('#quick').classList.contains('open')) return $('#quick');
  return $('#view');
}
const focusables = sc => [...sc.querySelectorAll('.f')].filter(e => e.getClientRects().length && !e.disabled);

function setFocus(el, quiet) {
  if (!el) return;
  if (cur && cur !== el) cur.classList.remove('focused');
  cur = el; el.classList.add('focused');
  if (!quiet) scrollIn(el);
  onFocused(el);
  hints();
}
function scrollIn(el) {
  const row = el.closest('.row, .tabs');
  if (row) {
    const r = el.getBoundingClientRect(), rr = row.getBoundingClientRect(), pad = 40;
    if (r.left < rr.left + pad) row.scrollBy({ left: r.left - rr.left - pad });
    else if (r.right > rr.right - pad) row.scrollBy({ left: r.right - rr.right + pad });
  }
  const box = el.closest('#view, .panel, .mbox');
  if (box) {
    const br0 = box.getBoundingClientRect();
    let sec = el.closest('.sec');
    if (!sec || sec.getBoundingClientRect().height > br0.height * 0.85) sec = el;
    const top = Math.min(sec.getBoundingClientRect().top, el.getBoundingClientRect().top);
    const bot = el.getBoundingClientRect().bottom;
    const br = box.getBoundingClientRect();
    if (top < br.top + 6) box.scrollBy({ top: top - br.top - 6 });
    else if (bot > br.bottom - 16) box.scrollBy({ top: bot - br.bottom + 16 });
  }
}
function move(dir) {
  const sc = scopeEl(), els = focusables(sc);
  if (!els.length) return;
  if (!cur || !sc.contains(cur) || !document.body.contains(cur)) { setFocus(els[0]); sMove(); return; }
  const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best = null, bs = Infinity;
  for (const e of els) {
    if (e === cur) continue;
    const b = e.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2;
    let sc2;
    if (dir === 'left' || dir === 'right') {
      const ok = dir === 'right' ? b.left >= a.left + a.width * 0.5 : b.right <= a.right - a.width * 0.5;
      const overlap = b.top < a.bottom - 4 && b.bottom > a.top + 4;
      if (!ok || !overlap) continue;
      sc2 = Math.abs(bx - ax) + Math.abs(by - ay) * 2;
    } else {
      const ok = dir === 'down' ? b.top >= a.top + a.height * 0.5 : b.bottom <= a.bottom - a.height * 0.5;
      if (!ok) continue;
      const gap = dir === 'down' ? Math.max(0, b.top - a.bottom) : Math.max(0, a.top - b.bottom);
      const hov = b.left < a.right && b.right > a.left;
      sc2 = gap * 1.2 + (hov ? 0 : Math.min(Math.abs(bx - ax), Math.abs(b.left - a.left)) * 0.9);
    }
    if (sc2 < bs) { bs = sc2; best = e; }
  }
  if (best) { setFocus(best); sMove(); buzz(8); } else sBump();
}
function focusKey(k) {
  const sc = scopeEl();
  const el = (k && sc.querySelector(`[data-k="${CSS.escape(k)}"]`)) || focusables(sc)[0];
  if (el) setFocus(el, false);
}

/* ---------------- pozadina prema fokusiranoj igri ---------------- */
let bdT = 0;
function onFocused(el) {
  const g = el.dataset.g && GID[el.dataset.g];
  clearTimeout(bdT);
  bdT = setTimeout(() => setBackdrop(g), 120);
}
function setBackdrop(g) {
  const bd = $('#backdrop');
  if (!g) { if (!(NAV[NAV.length - 1].v === 'game')) bd.classList.remove('on'); return; }
  const th = thumbUrl(g), h = hueOf(g);
  bd.style.backgroundImage = (th ? `url("${th}"),` : '') + `radial-gradient(60% 70% at 70% 30%,hsl(${h},80%,45%),transparent 70%),radial-gradient(50% 60% at 20% 80%,hsl(${(h + 60) % 360},70%,35%),transparent 70%)`;
  bd.classList.add('on');
}

/* ---------------- navigacija stranica ---------------- */
const NAV = [{ v: 'home' }];
const TITLES = { home: 'Početna', library: 'Biblioteka', game: 'Igra', emus: 'Emulatori i folderi', settings: 'Postavke' };

function saveFk() { if (cur && $('#view').contains(cur)) NAV[NAV.length - 1].fk = cur.dataset.k; }
function go(v, p = {}, reset = false) {
  saveFk();
  closePanels(true);
  if (v === 'home') NAV.length = 1;
  else {
    if (reset) NAV.length = 1;
    if (NAV[NAV.length - 1].v === v && v !== 'game') NAV.pop();
    NAV.push(Object.assign({ v }, p));
  }
  render(p.fk);
}
function back() {
  if ($('#modal').classList.contains('on')) { closeModal(); sBack(); return; }
  if (panelOpen()) { closePanels(); sBack(); return; }
  if (NAV.length > 1) { NAV.pop(); sBack(); render(NAV[NAV.length - 1].fk); return; }
  sBack();
  modal(`<h2>Izaći iz Bash Play?</h2><p>Emulatori i igre ostaju sačuvani.</p>
    <div class="btns"><button class="btn f" data-act="closeModal">Ostani</button><button class="btn pri f" data-act="exit">${I.power} Izađi</button></div>`, 'exit');
}

let LAST = null;
function render(fk) {
  buildGames();
  const st = NAV[NAV.length - 1];
  const v = $('#view');
  const same = LAST === st, keep = v.scrollTop;
  v.innerHTML = `<div class="page${same ? ' still' : ''}">${VIEWS[st.v](st)}</div>`;
  v.style.scrollBehavior = 'auto'; v.scrollTop = same ? keep : 0; v.style.scrollBehavior = '';
  LAST = st;
  $('#crumbs').innerHTML = NAV.slice(1).length
    ? NAV.map((n, i) => i === NAV.length - 1 ? `<b>${esc(n.title || TITLES[n.v])}</b>` : `<span>${esc(n.title || TITLES[n.v])}</span>`).join('<span>›</span>')
    : '<b>Početna</b>';
  if (st.v !== 'game') $('#backdrop').classList.remove('on');
  if (st.v === 'game' && GID[st.g]) setBackdrop(GID[st.g]);
  requestAnimationFrame(() => focusKey(fk || st.fk || st.defk));
}

/* ---------------- STRANICE ---------------- */
const VIEWS = {
  home() {
    const sysOn = SYSTEMS.filter(s => !s.noFolder && (GAMES.some(g => g.sys === s.id) || (S.cfg[s.id] || {}).folder));
    let h = '';
    const own = GAMES.filter(g => !g.builtin && !g.web);
    const free = GAMES.filter(g => g.builtin || g.web);
    const freeRow = free.length ? `<section class="sec"><div class="sec-h"><h2>Igraj odmah</h2><span>uz aplikaciju, bez podešavanja</span></div><div class="row">${free.map(g => cardHTML(g)).join('')}</div></section>` : '';
    let freeDone = false;
    if (!own.length) {
      h += `<section class="sec"><div class="hero glass">
        <div><h1>Dobrodošao u <em>Bash Play</em></h1>
        <p>Tvoja konzola u džepu. Bash Play skuplja sve tvoje igre na jedno mjesto i pokreće ih u pravim emulatorima — PC, Xbox 360, Switch, PSP, 3DS, Wii, GameCube, DS, N64, SNES, NES i Game Boy.</p>
        <div class="btns"><button class="btn pri f" data-k="setup" data-act="go" data-v="emus">${I.chip} Postavi emulatore</button>
        <button class="btn f" data-k="guide" data-act="guide">${I.info} Kako dodati igre</button></div></div>
        <div class="steps">
          <div class="step"><i>1</i>Instaliraj emulator za sistem (dugme Preuzmi)</div>
          <div class="step"><i>2</i>Odaberi folder sa svojim igrama, npr. ROMs/psp</div>
          <div class="step"><i>3</i>Ili odmah igraj besplatne igre ispod</div>
        </div></div></section>`;
    }
    {
      let rec = S.recent.map(byUri).filter(Boolean).slice(0, 12);
      if (rec.length || own.length) {
      let recTitle = 'Nedavno igrano';
      if (!rec.length) { rec = own.slice().sort((a, b) => (b.m || 0) - (a.m || 0)).slice(0, 12); recTitle = 'Tvoje igre'; }
      h += `<section class="sec"><div class="sec-h"><h2>${recTitle}</h2></div><div class="row">` +
        rec.map((g, i) => i === 0 ? cardHTML(g, 'wide', `${SYS[g.sys].name} · ${S.meta[g.u] && S.meta[g.u].last ? 'Igrano ' + fmtAgo(S.meta[g.u].last).toLowerCase() : 'Spremno za igru'}`) : cardHTML(g)).join('') + `</div></section>` + freeRow;
      freeDone = true;
      const mario = GAMES.filter(g => /mario/i.test(g.t));
      if (mario.length) h += `<section class="sec"><div class="sec-h"><h2>Mario kolekcija</h2><span>${mario.length} igara</span></div><div class="row">${mario.slice(0, 30).map(g => cardHTML(g)).join('')}</div></section>`;
      const fav = GAMES.filter(g => S.meta[g.u] && S.meta[g.u].fav);
      if (fav.length) h += `<section class="sec"><div class="sec-h"><h2>Omiljeno</h2><span>${fav.length}</span></div><div class="row">${fav.map(g => cardHTML(g)).join('')}</div></section>`;
      }
    }
    if (!freeDone) h += freeRow;
    h += `<section class="sec"><div class="sec-h"><h2>Sistemi</h2><span>${GAMES.length} igara ukupno</span></div><div class="row">` +
      sysOn.map(s => { const e = emuFor(s.id); return `<button class="sys glass f" data-k="s${s.id}" data-act="lib" data-s="${s.id}" style="--c:${s.c}">
        <span class="ic" style="color:${s.c}">${I[s.ic]}</span><span><b>${s.name}</b><br><small><span class="dot ${hasEmu(e) ? 'ok' : ''}"></span>${GAMES.filter(g => g.sys === s.id).length} igara · ${e.name}</small></span></button>`; }).join('') +
      `<button class="sys glass f" data-k="sadd" data-act="go" data-v="emus" style="--c:var(--acc)"><span class="ic">${I.plus}</span><span><b>Dodaj sistem</b><br><small>Emulatori i folderi</small></span></button></div></section>`;
    if (GAMES.length > 12) {
      const added = GAMES.filter(g => !g.builtin && !g.web).sort((a, b) => (b.m || 0) - (a.m || 0)).slice(0, 20);
      h += `<section class="sec"><div class="sec-h"><h2>Nedavno dodano</h2></div><div class="row">${added.map(g => cardHTML(g)).join('')}</div></section>`;
    }
    return h;
  },

  library(st) {
    const cnt = id => GAMES.filter(g => g.sys === id).length;
    const tabsSys = SYSTEMS.filter(s => cnt(s.id));
    const flt = st.s && SYS[st.s] ? st.s : 'all';
    let list = flt === 'all' ? GAMES.slice() : GAMES.filter(g => g.sys === flt);
    const so = S.set.sort;
    list.sort((a, b) => {
      if (so === 'recent') return (M(b.u).last || 0) - (M(a.u).last || 0) || a.t.localeCompare(b.t);
      if (so === 'time') return (M(b.u).time || 0) - (M(a.u).time || 0) || a.t.localeCompare(b.t);
      if (so === 'added') return (b.m || 0) - (a.m || 0);
      return a.t.localeCompare(b.t, 'bs');
    });
    st.list = tabsSys.map(s => s.id);
    const sortLbl = { az: 'A–Ž', recent: 'Nedavno', time: 'Vrijeme igranja', added: 'Dodano' }[so];
    let h = `<div class="tabs"><span class="lb"><span class="k wide">L1</span></span>
      <button class="tab f ${flt === 'all' ? 'on' : ''}" data-k="tall" data-act="tab" data-s="all">Sve<em>${GAMES.length}</em></button>` +
      tabsSys.map(s => `<button class="tab f ${flt === s.id ? 'on' : ''}" data-k="t${s.id}" data-act="tab" data-s="${s.id}">${s.name}<em>${cnt(s.id)}</em></button>`).join('') +
      `<span class="lb"><span class="k wide">R1</span></span><button class="tab f" data-k="tsort" data-act="sort">${I.sort.replace('<svg', '<svg style="width:13px;height:13px;vertical-align:-2px;margin-right:5px"')}${sortLbl}</button></div>`;
    if (!list.length) h += `<div class="empty glass"><b>Još nema igara</b>Odaberi folder sa igrama u „Emulatori i folderi”.<div class="btns" style="justify-content:center;margin-top:14px"><button class="btn pri f" data-act="go" data-v="emus">${I.folder} Dodaj igre</button></div></div>`;
    else h += `<div class="grid">${list.map(g => cardHTML(g)).join('')}</div>`;
    st.defk = list.length ? 'g' + list[0].id : 'tall';
    return h;
  },

  game(st) {
    const g = GID[st.g];
    if (!g) return '<div class="empty glass"><b>Igra nije pronađena</b>Možda je fajl premješten. Skeniraj folder ponovo.</div>';
    const s = SYS[g.sys], e = emuFor(g.sys), m = meta(g.u), ok = hasEmu(e);
    st.title = g.t; st.defk = 'play';
    return `<div class="gd">
      <div>${cardHTML(g).replace('card f', 'card').replace('data-act="open"', '')}</div>
      <div class="gd-info">
        <h1>${esc(g.t)}</h1>
        <div class="chips"><span class="chip acc">${s.name}</span>
          <span class="chip ${ok || g.builtin ? 'ok' : 'warn'}">${g.builtin ? '● Bash Emu' : ok ? '● ' + e.name : '○ ' + e.name + ' nije instaliran'}</span>
          ${g.builtin ? `<span class="chip">Besplatna igra · ${esc(g.builtin.author || '')}</span>` : ''}${g.web ? '<span class="chip">Online · treba internet</span>' : ''}
          ${g.web ? '' : `<span class="chip">${extOf(g.n).toUpperCase()}</span>`}${m.fav ? '<span class="chip" style="color:#ffd34d">★ Omiljeno</span>' : ''}</div>
        <div class="btns">
          <button class="btn play f" data-k="play" data-act="play" data-g="${g.id}">${I.play} IGRAJ</button>
          <button class="btn f" data-k="fav" data-act="fav" data-g="${g.id}">${m.fav ? I.star : I.starO}</button>
          ${g.web || g.builtin ? '' : `<button class="btn f" data-k="emu" data-act="go" data-v="emus" data-fk="e${g.sys}">${I.chip} ${e.name}</button>`}
          ${g.web || g.builtin || e.mode === 'internal' ? '' : ok ? `<button class="btn f" data-k="openemu" data-act="openEmu" data-s="${g.sys}">${I.open}</button>` : `<button class="btn f" data-k="dl" data-act="dl" data-s="${g.sys}">${I.dl} Preuzmi</button>`}
        </div>
        <div class="stats">
          <div class="stat glass"><small>Vrijeme igranja</small><b>${fmtTime(m.time)}</b></div>
          <div class="stat glass"><small>Zadnji put</small><b>${fmtAgo(m.last)}</b></div>
          <div class="stat glass"><small>Pokretanja</small><b>${m.plays || 0}</b></div>
          <div class="stat glass"><small>Veličina</small><b>${fmtSize(g.s)}</b></div>
        </div>
        <div class="path">${g.builtin ? esc((g.builtin.desc || '') + ' · Licenca: ' + (g.builtin.license || '')) : g.web ? esc(g.web.d) : esc(g.p || '')}</div>
      </div></div>`;
  },

  emus() {
    let h = `<section class="sec"><div class="sec-h"><h2>Emulatori i folderi</h2><span>Bash Play pokreće igre u pravim emulatorima instaliranim na telefonu</span></div><div class="list">`;
    for (const s of SYSTEMS) {
      if (s.noFolder) continue;
      const c = S.cfg[s.id] || {}, e = emuFor(s.id), ok = hasEmu(e), n = (S.lib[s.id] || []).length;
      h += `<div class="emu-row glass" style="--c:${s.c}">
        <span class="ic" style="--c:${s.c}">${I[s.ic]}</span>
        <div class="tx"><b>${s.name}</b><small><span class="dot ${ok ? 'ok' : ''}"></span>${e.mode === 'internal' ? 'Bash Emu (ugrađen)' : ok ? e.name + ' instaliran' : e.name + ' nije instaliran'} · ${c.folder ? esc(c.label || 'folder odabran') + ' · ' + n + ' igara' : 'Folder nije odabran (npr. ' + s.folder + ')'}</small></div>
        <button class="btn sm f" data-k="e${s.id}" data-act="cycleEmu" data-s="${s.id}" title="Promijeni emulator">${I.chip} ${e.name}${s.emus.length > 1 ? ' ⇄' : ''}</button>
        <button class="btn sm f" data-k="fo${s.id}" data-act="folder" data-s="${s.id}">${I.folder} ${c.folder ? 'Promijeni' : 'Folder'}</button>
        ${ok ? (c.folder ? `<button class="btn sm f" data-k="sc${s.id}" data-act="scan" data-s="${s.id}">${I.refresh}</button>` : '')
             : `<button class="btn sm pri f" data-k="dl${s.id}" data-act="dl" data-s="${s.id}">${I.dl} Preuzmi</button>`}
        <button class="btn sm f" data-k="ad${s.id}" data-act="adv" data-s="${s.id}">${I.dots}</button>
      </div>`;
    }
    return h + `</div></section>`;
  },

  settings() {
    const st = S.set, acc = ['#1a9fff', '#9b5cff', '#ff4d8d', '#18c29c', '#ff8a1a', '#e6e9ef'];
    const row = (k, ic, t, sub, right, act) => `<button class="li glass f" data-k="${k}" data-act="${act}"><span class="ic">${ic}</span><span class="tx"><b>${t}</b><small>${sub}</small></span>${right}</button>`;
    const sw = on => `<span class="sw ${on ? 'on' : ''}"></span>`;
    return `<section class="sec"><div class="sec-h"><h2>Postavke</h2></div><div class="list">
      ${row('acc', I.palette, 'Boja akcenta', 'Boja fokusa i dugmadi', `<span class="swatch" style="background:${st.accent}"></span>`, 'accent')}
      ${row('snd', I.sound, 'Zvukovi menija', 'Kratki zvukovi kao na SteamOS-u', sw(st.sound), 'tSound')}
      ${row('vib', I.vib, 'Vibracija', 'Lagana vibracija pri kretanju', sw(st.haptic), 'tHaptic')}
      ${row('thm', I.img, 'Omoti igara s interneta', 'Box-art sa libretro baze (po imenu fajla)', sw(st.thumbs), 'tThumbs')}
      ${row('ui', I.zoom, 'Veličina interfejsa', 'Za telefon, tablet ili TV', `<span class="val">${Math.round(st.ui * 100)}%</span>`, 'uiScale')}
      ${row('srt', I.sort, 'Sortiranje biblioteke', 'Kako se redaju igre', `<span class="val">${{ az: 'A–Ž', recent: 'Nedavno', time: 'Vrijeme', added: 'Dodano' }[st.sort]}</span>`, 'sort')}
      ${row('upd', I.dl, 'Provjeri ažuriranje', UPDATE ? 'Nova verzija ' + esc(UPDATE.tag) + ' je dostupna!' : 'Verzija ' + esc(VERSION), UPDATE ? '<span class="val">Preuzmi</span>' : '', 'update')}
      ${row('gd', I.info, 'Vodič', 'Kako dodati igre i emulatore', '', 'guide')}
      ${row('clr', I.trash, 'Obriši biblioteku', 'Briše listu igara (ne briše fajlove)', '', 'clearLib')}
      ${row('ext', I.power, 'Izađi', 'Zatvori Bash Play', '', 'exit')}
    </div></section>
    <div style="padding:6px var(--pad);color:var(--dim2);font-size:11px">Bash Play ${esc(VERSION)} · napravio Anel Basic · Igre nisu uključene — koristi svoje kopije igara.</div>`;
  }
};

/* ---------------- paneli ---------------- */
function panelOpen() { return $('#menu').classList.contains('open') || $('#quick').classList.contains('open'); }
function closePanels(silent) {
  const was = panelOpen();
  $('#menu').classList.remove('open'); $('#quick').classList.remove('open'); $('#shade').classList.remove('on');
  if (was && !silent) { const st = NAV[NAV.length - 1]; focusKey(st.fk); }
}
function openMenu() {
  saveFk();
  const v = NAV[NAV.length - 1].v;
  const mi = (k, ic, t, act, extra = '', r = '') => `<button class="mi f ${v === k ? 'on' : ''}" data-k="m${k}" data-act="${act}" ${extra}>${ic}<span>${t}</span>${r ? `<span class="r">${r}</span>` : ''}</button>`;
  $('#menu').innerHTML = `<h3>Bash Play</h3>
    ${mi('home', I.home, 'Početna', 'go', 'data-v="home"')}
    ${mi('library', I.lib, 'Biblioteka', 'go', 'data-v="library"', GAMES.length)}
    ${mi('emus', I.chip, 'Emulatori i folderi', 'go', 'data-v="emus"')}
    ${mi('settings', I.gear, 'Postavke', 'go', 'data-v="settings"')}
    <div class="sep"></div>
    ${mi('scan', I.refresh, 'Skeniraj sve foldere', 'scanAll')}
    ${mi('rand', I.dice, 'Nasumična igra', 'random')}
    <div class="sep"></div>
    ${mi('exit', I.power, 'Izađi', 'exit')}`;
  $('#quick').classList.remove('open');
  $('#menu').classList.add('open'); $('#shade').classList.add('on');
  sOk(); focusKey('m' + v);
}
function openQuick() {
  saveFk();
  const st = S.set;
  const qi = (k, ic, t, act, r = '') => `<button class="mi f" data-k="q${k}" data-act="${act}">${ic}<span>${t}</span><span class="r">${r}</span></button>`;
  $('#quick').innerHTML = `<h3>Brzi meni</h3>
    ${qi('rand', I.dice, 'Nasumična igra', 'random')}
    ${qi('scan', I.refresh, 'Skeniraj sve', 'scanAll')}
    ${qi('sort', I.sort, 'Sortiranje', 'sort', { az: 'A–Ž', recent: 'Nedavno', time: 'Vrijeme', added: 'Dodano' }[st.sort])}
    <div class="sep"></div>
    ${qi('snd', I.sound, 'Zvukovi', 'tSound', st.sound ? 'Uklj.' : 'Isklj.')}
    ${qi('vib', I.vib, 'Vibracija', 'tHaptic', st.haptic ? 'Uklj.' : 'Isklj.')}
    ${qi('ui', I.zoom, 'Veličina', 'uiScale', Math.round(st.ui * 100) + '%')}
    ${qi('acc', I.palette, 'Boja', 'accent', `<span class="swatch" style="display:inline-block;width:14px;height:14px;background:${st.accent}"></span>`)}`;
  $('#menu').classList.remove('open');
  $('#quick').classList.add('open'); $('#shade').classList.add('on');
  sOk(); focusKey(QFK || 'qrand');
}
let QFK = null;
function refreshPanel() { // nakon promjene u panelu ponovo nacrtaj i zadrži fokus
  const k = cur && cur.dataset.k;
  if ($('#quick').classList.contains('open')) { QFK = k; openQuick(); focusKey(k); }
}

/* ---------------- modal ---------------- */
let MODAL_KIND = null;
function modal(html, kind, fk) {
  if (!$('#modal').classList.contains('on')) saveFk();
  MODAL_KIND = kind || null;
  $('#modal').innerHTML = `<div class="mbox glass">${html}</div>`;
  $('#modal').classList.add('on');
  requestAnimationFrame(() => focusKey(fk));
}
function closeModal() {
  $('#modal').classList.remove('on'); $('#modal').innerHTML = ''; MODAL_KIND = null;
  if (panelOpen()) focusKey(QFK); else focusKey(NAV[NAV.length - 1].fk);
}

/* ---------------- pokretanje igre ---------------- */
function buildSpec(g) {
  const e = emuFor(g.sys);
  const val = e.arg === 'path' ? g.p : g.u;
  const spec = { pkg: e.pkg, act: e.act || '', action: 'android.intent.action.VIEW', extras: {}, ints: {}, arrays: {}, grant: /^content:/.test(g.u) ? g.u : '' };
  switch (e.mode) {
    case 'view': spec.data = val; break;
    case 'extra': spec.extras[e.extra] = val; break;
    case 'array': spec.arrays[e.extra] = [val]; break;
    case 'retroarch':
      spec.action = 'android.intent.action.MAIN';
      spec.extras = {
        ROM: g.p,
        LIBRETRO: `/data/data/${e.pkg}/cores/${e.core}_libretro_android.so`,
        CONFIGFILE: `/storage/emulated/0/Android/data/${e.pkg}/files/retroarch.cfg`,
        QUITFOCUS: ''
      };
      break;
    case 'winlator':
      if (extOf(g.n) === 'desktop') {
        spec.action = 'android.intent.action.MAIN';
        spec.extras.shortcut_path = g.p;
        let txt = ''; try { txt = B.readText(g.u) || ''; } catch (x) {}
        const cid = txt.match(/container_id\s*=\s*(\d+)/);
        spec.ints.container_id = cid ? parseInt(cid[1], 10) : 1;
      } else spec.launchOnly = true;
      break;
    default: spec.launchOnly = true;
  }
  return spec;
}
function launchOverlay(g, e) {
  const d = document.createElement('div');
  d.className = 'launch';
  d.innerHTML = `<div class="in"><div class="ring"></div><b>${esc(g.t)}</b><small>Pokrećem u ${esc(e.name)}…</small></div>`;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 2600);
}
function notInstalled(sid) {
  const e = emuFor(sid);
  modal(`<h2>${esc(e.name)} nije instaliran</h2><p>Za ${esc(SYS[sid].name)} igre treba emulator <b>${esc(e.name)}</b>${e.note ? ' (' + esc(e.note) + ')' : ''}. Preuzmi ga sa službene stranice, instaliraj i vrati se — Bash Play će ga sam prepoznati.</p>
    <div class="btns"><button class="btn f" data-act="closeModal">Odustani</button>${SYS[sid].emus.length > 1 ? `<button class="btn f" data-act="cycleEmu" data-s="${sid}">${I.chip} Drugi emulator</button>` : ''}
    <button class="btn pri f" data-k="mdl" data-act="dl" data-s="${sid}">${I.dl} Preuzmi ${esc(e.name)}</button></div>`, 'ni', 'mdl');
}
function romUrl(g) {
  if (g.builtin) return 'games/' + g.builtin.file.split('/').map(encodeURIComponent).join('/');
  if (/^demo:/.test(g.u)) return '';
  const b64 = btoa(unescape(encodeURIComponent(g.u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return '/rom/' + b64 + '/' + encodeURIComponent(g.n);
}
function saveNow() { clearTimeout(saveT); try { localStorage.setItem('bashplay', JSON.stringify(S)); } catch (e) {} }
function playInternal(g) {
  const s = SYS[g.sys], e = emuFor(g.sys);
  const core = (S.cfg[g.sys] && S.cfg[g.sys].adv && S.cfg[g.sys].adv.core) || s.ejs;
  if (!core) { toast('Ugrađeni emulator ne podržava ovaj sistem'); return; }
  const m = meta(g.u);
  m.plays = (m.plays || 0) + 1; m.last = Date.now();
  S.recent = [g.u].concat(S.recent.filter(u => u !== g.u)).slice(0, 30);
  S.launching = null; saveNow();
  sOk(); buzz(30); launchOverlay(g, e);
  const q = new URLSearchParams({ core, rom: romUrl(g), name: g.t, id: g.u, sys: s.name });
  setTimeout(() => { location.href = 'player.html?' + q.toString(); }, 250);
}
function play(g) {
  const e = emuFor(g.sys);
  if (e.mode === 'web') { sOk(); const m = meta(g.u); m.plays = (m.plays || 0) + 1; m.last = Date.now(); S.recent = [g.u].concat(S.recent.filter(u => u !== g.u)).slice(0, 30); save(); B.openUrl(g.web.url); toast('Otvaram ' + esc(g.t) + '…'); return; }
  if (e.mode === 'internal' || g.builtin) { playInternal(g); return; }
  refreshInstalled();
  if (!INST[e.pkg]) { notInstalled(g.sys); return; }
  sOk(); buzz(30);
  launchOverlay(g, e);
  let res = 'error';
  try { res = B.launch(JSON.stringify(buildSpec(g))); } catch (x) { res = 'error:' + x.message; }
  if (res === 'missing' || /^error/.test(res)) {
    document.querySelectorAll('.launch').forEach(x => x.remove());
    if (res === 'missing') notInstalled(g.sys); else toast('Greška pri pokretanju: ' + esc(res));
    return;
  }
  const m = meta(g.u);
  m.plays = (m.plays || 0) + 1; m.last = Date.now();
  S.recent = [g.u].concat(S.recent.filter(u => u !== g.u)).slice(0, 30);
  S.launching = { u: g.u, t: Date.now() };
  save();
  if (res === 'opened') setTimeout(() => toast(`${esc(e.name)} je otvoren — ovaj emulator ne prima igru direktno, izaberi je u njemu.`, 4200), 800);
}
window.onAppResume = function () {
  refreshInstalled();
  if (S.launching) {
    const mins = (Date.now() - S.launching.t) / 60000;
    if (mins > 0.3 && mins < 720) { const m = meta(S.launching.u); m.time = (m.time || 0) + mins; }
    S.launching = null; save();
  }
  if (!$('#modal').classList.contains('on') && !panelOpen()) render(cur && cur.dataset.k);
  tick();
};

/* ---------------- folderi i skeniranje ---------------- */
let SCANNING = 0;
window.onFolder = function (sid, uri, label) {
  if (!uri || !SYS[sid]) { toast('Folder nije odabran'); return; }
  S.cfg[sid] = Object.assign(S.cfg[sid] || {}, { folder: uri, label: label || '' });
  save(); scan(sid);
};
function scan(sid) {
  const c = S.cfg[sid];
  if (!c || !c.folder) return;
  SCANNING++;
  toast(`Skeniram ${esc(SYS[sid].name)}…`, 1500);
  B.scan(sid, c.folder, SYS[sid].exts);
}
window.onScan = function (sid, arr) {
  SCANNING = Math.max(0, SCANNING - 1);
  if (!SYS[sid]) return;
  const list = arr || [];
  S.lib[sid] = list; save();
  toast(`${esc(SYS[sid].name)}: pronađeno <b>${list.length}</b> igara`);
  if (!$('#modal').classList.contains('on') && !panelOpen()) render(cur && cur.dataset.k);
};
function scanAll() {
  const ids = Object.keys(S.cfg).filter(id => S.cfg[id].folder && SYS[id]);
  if (!ids.length) { toast('Nijedan folder nije odabran. Idi na Emulatori i folderi.'); return; }
  ids.forEach(scan);
}

/* ---------------- napredno (ručno podešavanje emulatora) ---------------- */
function advanced(sid) {
  const e = emuFor(sid), c = S.cfg[sid] || {};
  const f = (k, lbl, val, ph) => `<div class="fld"><label>${lbl}</label><input class="f" data-k="i${k}" id="adv_${k}" value="${esc(val || '')}" placeholder="${esc(ph || '')}"></div>`;
  modal(`<h2>${esc(SYS[sid].name)} — napredno</h2>
    <p>Ako emulator ima drugi paket (npr. fork), ovdje ga upiši. Mod: view, extra, array, retroarch, winlator, launch. Argument: uri ili path.</p>
    ${f('pkg', 'Paket (package)', e.pkg)}
    ${f('act', 'Activity', e.act, 'prazno = sam odredi')}
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px">${f('mode', 'Mod', e.mode)}${f('extra', 'Extra ime', e.extra || '')}${f('arg', 'Argument', e.arg)}</div>
    ${e.mode === 'retroarch' ? f('core', 'RetroArch core', e.core, 'npr. snes9x') : ''}
    <div class="btns"><button class="btn danger f" data-act="advReset" data-s="${sid}">Vrati zadano</button><button class="btn f" data-act="closeModal">Odustani</button><button class="btn pri f" data-k="advsave" data-act="advSave" data-s="${sid}">Sačuvaj</button></div>`, 'adv', 'ipkg');
}

/* ---------------- ažuriranje sa GitHuba ---------------- */
let VERSION = '1.0', UPDATE = null;
try { VERSION = B.version(); } catch (e) {}
function checkUpdate(manual) {
  if (!NATIVE) { if (manual) toast('Ažuriranje radi samo u aplikaciji'); return; }
  // APK se pravi na bashlab repou i uvijek je na istom tagu: bashplay-apk
  fetch(`https://api.github.com/repos/${REPO}/releases/tags/bashplay-apk`).then(r => r.json()).then(j => {
    const n = parseInt((String(j.name || '').match(/(\d+)\s*$/) || [, '0'])[1], 10) || 0;
    const mine = parseInt(String(VERSION).split('.').pop(), 10) || 0;
    if (n > mine) {
      const a = (j.assets || []).find(x => /\.apk$/i.test(x.name));
      UPDATE = { tag: '1.0.' + n, url: a ? a.browser_download_url : 'https://basaofficial.github.io/play/' };
      toast(`Nova verzija <b>${esc(UPDATE.tag)}</b> je dostupna — Postavke › Provjeri ažuriranje`, 4200);
      if (NAV[NAV.length - 1].v === 'settings') render(cur && cur.dataset.k);
    } else if (manual) toast('Imaš najnoviju verziju ✓');
  }).catch(() => { if (manual) toast('Nema interneta — probaj kasnije'); });
}

/* ---------------- akcije (klik / A dugme) ---------------- */
const ACC = ['#1a9fff', '#9b5cff', '#ff4d8d', '#18c29c', '#ff8a1a', '#e6e9ef'];
const SORTS = ['az', 'recent', 'time', 'added'];
const ACT = {
  go: el => { sOk(); go(el.dataset.v, el.dataset.fk ? { fk: el.dataset.fk } : {}, !!el.closest('#menu')); },
  open: el => { sOk(); buzz(15); go('game', { g: el.dataset.g }); },
  lib: el => { sOk(); go('library', { s: el.dataset.s }); },
  tab: el => { sOk(); const st = NAV[NAV.length - 1]; st.s = el.dataset.s; render(el.dataset.k); },
  play: el => play(GID[el.dataset.g]),
  fav: el => { const g = GID[el.dataset.g], m = meta(g.u); m.fav = !m.fav; save(); sOk(); buzz(20); toast(m.fav ? '★ Dodano u omiljeno' : 'Uklonjeno iz omiljenog', 1400); render(el.dataset.k); },
  openEmu: el => { const e = emuFor(el.dataset.s); sOk(); const r = B.launch(JSON.stringify({ pkg: e.pkg, launchOnly: true })); if (r === 'missing') notInstalled(el.dataset.s); },
  dl: el => { const e = emuFor(el.dataset.s); sOk(); B.openUrl(e.url); toast(`Otvaram stranicu za ${esc(e.name)}…`); if (MODAL_KIND) closeModal(); },
  folder: el => { sOk(); B.pickFolder(el.dataset.s); },
  scan: el => { sOk(); scan(el.dataset.s); },
  cycleEmu: el => {
    const sid = el.dataset.s, s = SYS[sid], c = (S.cfg[sid] = S.cfg[sid] || {});
    const i = s.emus.indexOf(emuFor(sid).key);
    c.emu = s.emus[(i + 1) % s.emus.length]; delete c.adv; save(); sOk();
    toast(`${esc(s.name)} → ${esc(EMUS[c.emu].name)}`, 1500);
    if (MODAL_KIND) closeModal();
    refreshInstalled(); render(el.dataset.k || 'e' + sid);
  },
  adv: el => { sOk(); advanced(el.dataset.s); },
  advSave: el => {
    const sid = el.dataset.s, c = (S.cfg[sid] = S.cfg[sid] || {}), adv = {};
    for (const k of ['pkg', 'act', 'mode', 'extra', 'arg', 'core']) { const i = $('#adv_' + k); if (i) adv[k] = i.value.trim(); }
    c.adv = adv; save(); closeModal(); refreshInstalled(); render('ad' + sid); toast('Sačuvano ✓', 1400);
  },
  advReset: el => { const c = S.cfg[el.dataset.s]; if (c) delete c.adv; save(); closeModal(); refreshInstalled(); render('ad' + el.dataset.s); toast('Vraćeno na zadano', 1400); },
  closeModal: () => closeModal(),
  exit: () => { try { B.exitApp(); } catch (e) {} },
  scanAll: () => { sOk(); closePanels(); scanAll(); },
  random: () => { closePanels(true); if (!GAMES.length) { toast('Nema igara još'); return; } sOk(); const g = GAMES[Math.floor(Math.random() * GAMES.length)]; go('game', { g: g.id }); },
  sort: el => { S.set.sort = SORTS[(SORTS.indexOf(S.set.sort) + 1) % SORTS.length]; save(); sOk(); if (panelOpen()) refreshPanel(); else render(el.dataset.k); },
  accent: el => { S.set.accent = ACC[(ACC.indexOf(S.set.accent) + 1) % ACC.length]; applySet(); save(); sOk(); if (panelOpen()) refreshPanel(); else render(el.dataset.k); },
  tSound: el => { S.set.sound = !S.set.sound; save(); sOk(); panelOpen() ? refreshPanel() : render(el.dataset.k); },
  tHaptic: el => { S.set.haptic = !S.set.haptic; save(); sOk(); buzz(40); panelOpen() ? refreshPanel() : render(el.dataset.k); },
  tThumbs: el => { S.set.thumbs = !S.set.thumbs; save(); sOk(); render(el.dataset.k); },
  uiScale: el => { const o = [0.85, 1, 1.15, 1.3]; S.set.ui = o[(o.indexOf(S.set.ui) + 1) % o.length] || 1; applySet(); save(); sOk(); panelOpen() ? refreshPanel() : render(el.dataset.k); },
  update: () => { sOk(); if (UPDATE) { B.openUrl(UPDATE.url); toast('Preuzimam novu verziju…'); } else { toast('Provjeravam…', 1200); checkUpdate(true); } },
  guide: () => { sOk(); guide(); },
  clearLib: () => {
    modal(`<h2>Obrisati biblioteku?</h2><p>Briše se samo lista igara, vrijeme igranja i omiljene. Tvoji fajlovi i emulatori ostaju netaknuti.</p>
      <div class="btns"><button class="btn f" data-k="no" data-act="closeModal">Ne</button><button class="btn danger f" data-act="clearYes">Obriši</button></div>`, 'clr', 'no');
  },
  clearYes: () => { S.lib = {}; S.meta = {}; S.recent = []; save(); closeModal(); go('home'); toast('Biblioteka obrisana'); }
};

function guide() {
  modal(`<h2>Kako dodati igre</h2>
    <p><b>Odmah:</b> u redu „Igraj odmah” su besplatne igre koje dolaze uz aplikaciju. NES, SNES, Game Boy, GBA, N64 i DS igre pokreće <b>Bash Emu</b>, emulator ugrađen u Bash Play, pa za njih ne trebaš ništa instalirati.</p>
    <p><b>1. Za ostale sisteme instaliraj emulatore.</b> U „Emulatori i folderi” pored svakog sistema je dugme <b>Preuzmi</b> — vodi na službenu stranicu emulatora (PPSSPP, Dolphin, Eden, Azahar, melonDS, RetroArch, aX360e, Winlator).</p>
    <p><b>2. Napravi foldere</b> u memoriji telefona, npr. <b>ROMs/psp</b>, <b>ROMs/n64</b>, <b>ROMs/xbox360</b>… i ubaci svoje igre (kopije igara koje posjeduješ). Mario igre idu u folder sistema na kojem su izašle (NES, SNES, N64, DS, Wii, Switch…).</p>
    <p><b>3. Odaberi folder</b> za svaki sistem — Bash Play ga zapamti i sam skenira igre.</p>
    <p><b>RetroArch:</b> otvori ga jednom, dozvoli pristup memoriji i u Online Updater › Core Downloader skini core (fceumm, snes9x, mupen64plus_next, mgba, gambatte).<br>
    <b>PC igre (Winlator):</b> napravi prečicu igre u Winlatoru, izvezi je kao .desktop u folder ROMs/pc.<br>
    <b>Xbox 360 (aX360e):</b> igre u ISO formatu; podrška je još eksperimentalna i zavisi od jačine telefona.</p>
    <p><b>Kontroler:</b> A = odaberi · B = nazad · Y = omiljeno · Select = meni · Start = brzi meni · L1/R1 = kategorije.</p>
    <div class="btns"><button class="btn f" data-act="closeModal">Zatvori</button><button class="btn pri f" data-k="gdgo" data-act="go" data-v="emus">${I.chip} Postavi emulatore</button></div>`, 'guide', 'gdgo');
  S.seen = true; save();
}

/* ---------------- kontroler / tastatura ---------------- */
let usedPad = false;
window.pad = function (k, rep) {
  if (document.querySelector('.launch') && k !== 'b') return;
  if (['a', 'b', 'x', 'y', 'l', 'r', 'start', 'select'].includes(k) && !usedPad) { usedPad = true; tick(); }
  switch (k) {
    case 'up': case 'down': case 'left': case 'right': move(k); break;
    case 'a': if (cur && scopeEl().contains(cur)) { if (cur.tagName === 'INPUT') { cur.focus(); } else cur.click(); } else move('down'); break;
    case 'b': if (rep) return; back(); break;
    case 'select': if (rep || $('#modal').classList.contains('on')) return; if ($('#menu').classList.contains('open')) { closePanels(); sBack(); } else openMenu(); break;
    case 'start': if (rep || $('#modal').classList.contains('on')) return; if ($('#quick').classList.contains('open')) { closePanels(); sBack(); } else openQuick(); break;
    case 'y': {
      if (rep) return;
      const g = cur && cur.dataset.g && GID[cur.dataset.g];
      const st = NAV[NAV.length - 1];
      const gg = g || (st.v === 'game' && GID[st.g]);
      if (gg && scopeEl() === $('#view')) ACT.fav({ dataset: { g: gg.id, k: cur.dataset.k } });
      break;
    }
    case 'x': {
      if (rep) return;
      const st = NAV[NAV.length - 1];
      if (st.v === 'library') ACT.sort({ dataset: { k: cur && cur.dataset.k } });
      else if (st.v !== 'game') go('library');
      break;
    }
    case 'l': case 'r': {
      if (rep || scopeEl() !== $('#view')) return;
      const st = NAV[NAV.length - 1];
      if (st.v !== 'library') { go('library'); return; }
      const ids = ['all'].concat(st.list || []);
      let i = ids.indexOf(st.s && SYS[st.s] ? st.s : 'all');
      i = (i + (k === 'r' ? 1 : -1) + ids.length) % ids.length;
      st.s = ids[i]; sMove(); buzz(10);
      render(st.s === 'all' ? 'tall' : 't' + st.s);
      break;
    }
  }
};
document.addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT') { if (e.key === 'Escape' || e.key === 'Enter') { e.target.blur(); e.preventDefault(); } return; }
  const map = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'a', ' ': 'a', Escape: 'b', Backspace: 'b', q: 'select', Tab: 'start', e: 'start', f: 'y', x: 'x', PageUp: 'l', PageDown: 'r', '[': 'l', ']': 'r' };
  const k = map[e.key];
  if (k) { e.preventDefault(); window.pad(k, e.repeat ? 1 : 0); }
});
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  if (el.classList.contains('f') && cur !== el) { if (cur) cur.classList.remove('focused'); cur = el; el.classList.add('focused'); hints(); }
  const fn = ACT[el.dataset.act];
  if (fn) fn(el);
});
$('#btnMenu').onclick = () => openMenu();
$('#btnQuick').onclick = () => openQuick();
$('#shade').onclick = () => { closePanels(); sBack(); };
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') { closeModal(); sBack(); } });

/* ---------------- upute na dnu ---------------- */
function hints() {
  const sc = scopeEl(), st = NAV[NAV.length - 1];
  const h = (k, t, cls = '', act = '') => `<span class="hint" ${act ? `data-pad="${act}"` : ''}><span class="k ${cls}">${k}</span>${t}</span>`;
  let out = '';
  if (sc === $('#view')) {
    const onGame = cur && cur.dataset.g;
    if (st.v === 'library') out += h('L1', '', 'wide', 'l') + h('R1', 'Kategorija', 'wide', 'r') + h('X', 'Sortiraj', 'x', 'x');
    if (onGame || st.v === 'game') out += h('Y', 'Omiljeno', 'y', 'y');
    out += h('☰', 'Meni', 'wide', 'select') + h('…', 'Brzi meni', 'wide', 'start');
    out += h('A', st.v === 'game' && cur && cur.dataset.act === 'play' ? 'Igraj' : 'Odaberi', 'a', 'a');
    if (NAV.length > 1) out += h('B', 'Nazad', 'b', 'b');
  } else {
    out += h('A', 'Odaberi', 'a', 'a') + h('B', 'Zatvori', 'b', 'b');
  }
  $('#hints').innerHTML = out;
}
$('#hints').addEventListener('click', e => { const p = e.target.closest('[data-pad]'); if (p) window.pad(p.dataset.pad, 0); });

/* ---------------- sat, baterija ---------------- */
function tick() {
  const d = new Date();
  $('#clock').textContent = d.toLocaleTimeString('bs-BA', { hour: '2-digit', minute: '2-digit' });
  let b = '-1,0'; try { b = B.battery(); } catch (e) {}
  const [p, c] = b.split(',').map(Number);
  $('#batt').innerHTML = p >= 0 ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="7" width="18" height="10" rx="2"/><path d="M22 11v2"/><rect x="4" y="9" width="${Math.max(1, 14 * p / 100)}" height="6" rx="1" fill="${p < 20 && !c ? '#ff5d5d' : 'currentColor'}" stroke="none"/></svg>${c ? '⚡' : ''}${p}%` : '';
  $('#ctrl').innerHTML = usedPad ? I.pad : '';
}

function applySet() {
  document.documentElement.style.setProperty('--acc', S.set.accent);
  document.documentElement.style.setProperty('--ui', S.set.ui || 1);
}

/* ---------------- start ---------------- */
applySet();
try { B.setPlayer && B.setPlayer(false); } catch (e) {}
refreshInstalled();
render();
fetch('games/games.json').then(r => r.ok ? r.json() : []).then(j => { if (Array.isArray(j) && j.length) { BUILTIN = j; if (!$('#modal').classList.contains('on') && !panelOpen()) render(cur && cur.dataset.k); } }).catch(() => {});
tick(); setInterval(tick, 20000);
if (NATIVE && !S.seen) setTimeout(guide, 600);
if (NATIVE) setTimeout(() => checkUpdate(false), 2500);
