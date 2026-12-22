/* Bash Dev: ručno slanje obavijesti u aplikacije (tabela app_messages, piše samo admin). */
(async () => {
  'use strict';
  const B = window.Bash, sb = B.sb, h = B.h, $ = id => document.getElementById(id);
  const APPS = [['tonal', 'Bash Tonal']];     // nova aplikacija se doda ovdje kad nauči primati obavijesti
  const PLAT = [['all', 'Svi'], ['android', 'Android'], ['windows', 'Windows']];
  const KIND = [['info', 'Obavijest'], ['update', 'Nova verzija'], ['warn', 'Važno']];
  const COLS = 'id,app,platform,device,kind,title,body,url,active,created_at,expires_at';
  const nameOf = (l, v) => (l.find(x => x[0] === v) || [v, v])[1];
  const st = { app: 'tonal', platform: 'all', kind: 'info' };
  let rows = [], busy = false, ask = null;

  const store = {
    get: k => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch (e) { return []; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  let devs = store.get('bashdev_devices');

  const m = await B.meOnce().catch(() => null);
  if (!m || !m.profile || m.profile.role !== 'admin') return;     // admin-only.js vraća na početnu

  // ---------- forma ----------
  function seg(id, list) {
    $(id).replaceChildren(...list.map(([v, n]) => h('button', { type: 'button', 'aria-pressed': String(st[id] === v),
      onclick: () => { st[id] = v; ask = null; seg(id, list); draw(); } }, n)));
  }
  const val = id => $(id).value.trim();
  function draw() {
    $('cT').textContent = $('title').value.length + '/80';
    $('cB').textContent = $('body').value.length + '/600';
    $('pA').textContent = nameOf(APPS, st.app) + ' · sada';
    $('pT').textContent = val('title') || 'Naslov';
    $('pB').textContent = val('body') || 'Tekst poruke';
    $('pU').textContent = val('url') ? 'Otvori' : st.kind === 'update' ? 'Ažuriraj' : '';
    drawSend();
  }
  const who = () => ({ all: 'svima koji imaju', android: 'svima na Androidu koji imaju', windows: 'svima na Windowsu koji imaju' })[st.platform] + ' ' + nameOf(APPS, st.app);
  function drawSend() {
    if (ask) {
      $('send').replaceChildren(h('p', {}, 'Šalješ ' + who() + '. Sigurno?'),
        h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn pri', disabled: busy, onclick: () => send(null) }, busy ? 'Šaljem…' : 'Da, pošalji'),
          h('button', { type: 'button', class: 'btn', disabled: busy, onclick: () => { ask = null; drawSend(); } }, 'Odustani')));
      return;
    }
    $('send').replaceChildren(h('button', { type: 'submit', class: 'btn pri', disabled: busy }, 'Pošalji svima'),
      ...devs.map(d => h('button', { type: 'button', class: 'btn', disabled: busy, onclick: () => check() && send(d) }, 'Proba: ' + d.name)));
  }
  function check() {
    if (!$('f').reportValidity()) return false;
    if (!val('title')) { B.toast('Upiši naslov.', true); $('title').focus(); return false; }
    if (val('url') && !/^https:\/\/[^\s"<>]+$/.test(val('url'))) { B.toast('Link mora početi sa https:// i biti bez razmaka.', true); $('url').focus(); return false; }
    return true;
  }
  async function send(dev) {
    if (busy) return;
    busy = true; drawSend();
    const { error } = await sb.from('app_messages').insert({
      app: st.app, platform: dev ? 'all' : st.platform, device: dev ? dev.code : null, kind: st.kind,
      title: val('title'), body: val('body'), url: val('url') || null,
      expires_at: new Date(Date.now() + (dev ? 1 : +$('days').value) * 864e5).toISOString()
    });
    busy = false; ask = null;
    if (error) { drawSend(); return fail(error); }
    if (!dev) ['title', 'body', 'url'].forEach(id => { $(id).value = ''; });
    B.toast(dev ? 'Proba poslana: ' + dev.name : 'Poslano. Telefoni je dobiju za 15-ak minuta.');
    draw(); load();
  }
  $('f').addEventListener('input', () => { ask = null; draw(); });
  $('f').addEventListener('submit', e => { e.preventDefault(); if (check()) { ask = true; drawSend(); } });

  // ---------- uređaji ----------
  function drawDevs() {
    $('devs').replaceChildren(...devs.map(d => h('div', { class: 'dv' }, h('b', {}, d.name), h('code', {}, d.code),
      h('button', { type: 'button', class: 'lnk', onclick: () => { devs = devs.filter(x => x !== d); saveDevs(); } }, 'Ukloni'))));
  }
  function saveDevs() { store.set('bashdev_devices', devs); drawDevs(); drawSend(); }
  $('addDev').addEventListener('submit', e => {
    e.preventDefault();
    const code = val('dCode').toUpperCase(); if (!/^[A-Z0-9]{6}$/.test(code)) return B.toast('Kod ima 6 slova i brojeva.', true);
    devs = [...devs.filter(d => d.code !== code), { code, name: val('dName') || code }];
    $('dCode').value = $('dName').value = ''; saveDevs();
  });

  // ---------- poslano ----------
  const missing = e => e && (e.code === 'PGRST205' || e.code === '42P01' || /app_messages.*(schema cache|does not exist)/i.test(e.message || ''));
  function fail(e) {
    if (missing(e)) { $('setup').hidden = false; $('setup').scrollIntoView({ block: 'center' }); return; }
    B.toast(B.errText(e), true);
  }
  async function load() {
    const { data, error } = await sb.from('app_messages').select(COLS).order('id', { ascending: false }).limit(50);
    $('setup').hidden = !missing(error);
    if (error) { $('list').replaceChildren(h('p', { class: 'mut' }, missing(error) ? 'Ovdje će biti poslane poruke.' : B.errText(error))); return; }
    rows = data; drawList();
  }
  const live = r => r.active && new Date(r.expires_at) > new Date();
  function item(r) {
    const act = h('div', { class: 'act' });
    const run = async (q, ok) => { const { error } = await q; if (error) return fail(error); B.toast(ok); load(); };
    const base = () => act.replaceChildren(
      h('button', { class: 'lnk', type: 'button', onclick: () => reuse(r) }, 'Koristi opet'),
      h('button', { class: 'lnk', type: 'button', onclick: () => run(sb.from('app_messages').update({ active: !r.active }).eq('id', r.id), r.active ? 'Povučeno. Nestaje iz aplikacija pri sljedećoj provjeri.' : 'Ponovo vidljivo.') }, r.active ? 'Povuci' : 'Vrati'),
      h('button', { class: 'lnk red', type: 'button', onclick: () => act.replaceChildren(
        h('button', { class: 'lnk red', type: 'button', onclick: () => run(sb.from('app_messages').delete().eq('id', r.id), 'Obrisano.') }, 'Obriši zauvijek'),
        h('button', { class: 'lnk', type: 'button', onclick: base }, 'Odustani')) }, 'Obriši'));
    base();
    const dev = r.device && ((devs.find(d => d.code === r.device) || {}).name || r.device);
    return h('div', { class: 'it' },
      h('div', {}, h('b', {}, r.title), h('span', { class: 'st' + (live(r) ? ' on' : '') }, live(r) ? 'aktivna' : r.active ? 'istekla' : 'povučena')),
      r.body && h('p', {}, r.body),
      h('small', {}, [nameOf(APPS, r.app), dev ? 'proba: ' + dev : nameOf(PLAT, r.platform), nameOf(KIND, r.kind), B.dateTime(r.created_at)].join(' · ')), act);
  }
  function drawList() { $('list').replaceChildren(...(rows.length ? rows.map(item) : [h('p', { class: 'mut' }, 'Još nema poslanih poruka.')])); }
  function reuse(r) {
    Object.assign(st, { app: r.app, platform: r.platform, kind: r.kind }); ask = null;
    $('title').value = r.title; $('body').value = r.body; $('url').value = r.url || '';
    segs(); draw(); window.scrollTo({ top: 0 }); $('title').focus();
  }
  const segs = () => { seg('app', APPS); seg('platform', PLAT); seg('kind', KIND); };

  // ---------- baza ----------
  $('openSql').href = 'https://supabase.com/dashboard/project/' + new URL(window.BASH_SUPABASE.url).hostname.split('.')[0] + '/sql/new';
  $('copySql').onclick = async () => {
    try {
      const r = await fetch('../supabase/006-app-messages.sql', { cache: 'no-store' }); if (!r.ok) throw 0;
      await navigator.clipboard.writeText(await r.text()); B.toast('Skripta je kopirana.');
    } catch (e) { B.toast('Ne mogu kopirati. Pokušaj ponovo.', true); }
  };
  $('recheck').onclick = load;
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });

  segs(); drawDevs(); draw(); load();
})();
