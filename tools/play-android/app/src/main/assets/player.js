/* Bash Emu — ugrađeni emulator (EmulatorJS / RetroArch jezgre u WebAssemblyju) */
'use strict';
const Q = new URLSearchParams(location.search);
const B = window.Bash || { setPlayer() {}, vibrate() {} };
const $ = s => document.querySelector(s);
const NAME = Q.get('name') || 'Igra';
const ID = Q.get('id') || '';
const T0 = Date.now();

$('#lt').textContent = NAME;
$('#ls').textContent = 'Bash Emu · ' + (Q.get('sys') || '');
try { const s = JSON.parse(localStorage.getItem('bashplay') || '{}'); if (s.set && s.set.accent) document.documentElement.style.setProperty('--acc', s.set.accent); } catch (e) {}
try { B.setPlayer(true); } catch (e) {}

/* ---------- EmulatorJS ---------- */
window.EJS_player = '#game';
window.EJS_core = Q.get('core');
window.EJS_gameUrl = Q.get('rom');
window.EJS_gameName = NAME;
window.EJS_gameID = ID;
window.EJS_pathtodata = 'ejs/';
window.EJS_startOnLoaded = true;
window.EJS_threads = false;
window.EJS_color = '#1a9fff';
window.EJS_backgroundColor = '#000000';
window.EJS_onGameStart = () => { $('#load').classList.add('off'); };
window.EJS_ready = () => { $('#lt').textContent = NAME; };
setTimeout(() => $('#load').classList.add('off'), 25000); // nikad ne ostavi ekran zaključan

const sc = document.createElement('script');
sc.src = 'ejs/loader.js';
sc.onerror = () => { $('#lt').textContent = 'Emulator nije u ovoj verziji aplikacije'; $('#ls').textContent = 'Ažuriraj Bash Play ili izaberi drugi emulator'; };
document.body.appendChild(sc);

const E = () => window.EJS_emulator;
function pauseGame(p) {
  const e = E(); if (!e) return;
  try {
    if (p) { if (e.pause) e.pause(); else if (!e.paused && e.togglePlaying) e.togglePlaying(); }
    else { if (e.play) e.play(); else if (e.paused && e.togglePlaying) e.togglePlaying(); }
  } catch (x) {}
}
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 1800); }

/* ---------- meni (pauza) ---------- */
const btns = [...document.querySelectorAll('#menu button')];
let mi = 0;
const menuOn = () => $('#menu').classList.contains('on');
function focusBtn(i) { mi = (i + btns.length) % btns.length; btns.forEach((b, j) => b.classList.toggle('f', j === mi)); }
function openMenu() { if (menuOn()) return; pauseGame(true); $('#menu').classList.add('on'); focusBtn(0); try { B.vibrate(15); } catch (e) {} }
function closeMenu() { $('#menu').classList.remove('on'); pauseGame(false); }
function act(a) {
  const e = E();
  if (a === 'resume') closeMenu();
  else if (a === 'save') { try { e.gameManager.quickSave(1); toast('Stanje sačuvano'); } catch (x) { toast('Čuvanje nije uspjelo'); } closeMenu(); }
  else if (a === 'load') { try { e.gameManager.quickLoad(1); toast('Stanje učitano'); } catch (x) { toast('Nema sačuvanog stanja'); } closeMenu(); }
  else if (a === 'exit') exitGame();
}
btns.forEach((b, i) => b.addEventListener('click', () => { focusBtn(i); act(b.dataset.a); }));
$('#x').addEventListener('click', () => menuOn() ? closeMenu() : openMenu());
$('#menu').addEventListener('click', ev => { if (ev.target.id === 'menu') closeMenu(); });

// kontroler u meniju stiže kao tastatura (vidi MainActivity.gameKey)
window.addEventListener('keydown', ev => {
  if (!menuOn()) return;
  ev.stopImmediatePropagation(); ev.preventDefault();
  const k = ev.key.toLowerCase();
  if (k === 'arrowup') focusBtn(mi - 1);
  else if (k === 'arrowdown') focusBtn(mi + 1);
  else if (k === 'x' || k === 'enter' || k === ' ') act(btns[mi].dataset.a);
  else if (k === 'z' || k === 'escape') closeMenu();
}, true);
window.addEventListener('keyup', ev => { if (menuOn()) { ev.stopImmediatePropagation(); } }, true);

// Java šalje: 'b' (nazad / Home) i 'menu' (Select + Start)
window.pad = k => { if (k === 'b' || k === 'menu') { menuOn() ? closeMenu() : openMenu(); } };

/* ---------- izlaz: zapiši vrijeme igranja i vrati se ---------- */
let leaving = false;
function exitGame() {
  if (leaving) return; leaving = true;
  try { const gm = E() && E().gameManager; if (gm && gm.saveSaveFiles) gm.saveSaveFiles(); } catch (x) {}
  try {
    const s = JSON.parse(localStorage.getItem('bashplay') || '{}');
    s.meta = s.meta || {};
    const m = s.meta[ID] = s.meta[ID] || { plays: 0, last: 0, time: 0, fav: false };
    m.time = (m.time || 0) + (Date.now() - T0) / 60000;
    m.last = Date.now();
    s.launching = null;
    localStorage.setItem('bashplay', JSON.stringify(s));
  } catch (x) {}
  try { B.setPlayer(false); } catch (x) {}
  setTimeout(() => location.replace('index.html'), 350);
}
