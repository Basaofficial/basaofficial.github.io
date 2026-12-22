/* bashlab · kontrol panel
   admin: sve · dev: pregled, korisnici (samo gledanje), online, aktivnost, obavještenja, postavke
   announcer: obavještenja */
(async function () {
  'use strict';
  const B = window.Bash, { h, toast } = B;
  const view = document.getElementById('view');
  if (!B.sb) { B.notConfigured(view); return; }
  const sb = B.sb;

  const m = await B.requireLogin({ roles: B.STAFF });
  if (!m) return;
  B.nav(document.getElementById('nav'), m, 'admin');
  if (m.denied) {
    view.replaceChildren(h('div', { class: 'card' }, h('h1', {}, 'Nemaš pristup'), h('p', { class: 'muted' }, 'Kontrol panel je za admin, dev i announcer uloge.')));
    return;
  }
  B.track(m);
  const meId = m.user.id;
  const me = m.profile;
  const isAdmin = me.role === 'admin';
  const isDev = B.hasRole(me, ['dev']);

  const TABS = [
    { id: 'overview', label: 'Pregled', icon: '◎', ok: isDev },
    { id: 'users', label: 'Korisnici', icon: '◉', ok: isDev },
    { id: 'online', label: 'Online', icon: '●', ok: isDev },
    { id: 'activity', label: 'Aktivnost', icon: '≋', ok: isDev },
    { id: 'ann', label: 'Obavještenja', icon: '✦', ok: true },
    { id: 'settings', label: 'Postavke', icon: '⚙', ok: isDev }
  ].filter(t => t.ok);
  let tab = (location.hash.slice(1) && TABS.find(t => t.id === location.hash.slice(1))) ? location.hash.slice(1) : TABS[0].id;

  let users = [];
  let sessions = new Map(); // userId -> sesije (IP, uređaj), samo za admina
  let emails = new Map();   // userId -> { email, confirmed, provider }, samo za admina
  const mail = u => (emails.get(u.id) || {}).email || '';
  let online = new Set();
  let filterUser = null, searchVal = '';
  const edits = new Map();
  const body = h('div', { class: 'pbody' });
  const side = h('nav', { class: 'pside card', 'aria-label': 'Kontrol panel' });

  // ---------- zajedničko ----------
  async function loadUsers() {
    const { data, error } = await sb.from('profiles').select('*').order('created_at', { ascending: false });
    if (error) { toast(B.errText(error), true); return; }
    users = data;
    if (isAdmin) {
      const [{ data: ss }, { data: em }] = await Promise.all([sb.rpc('panel_sessions'), sb.rpc('panel_emails')]);
      emails = new Map((em || []).map(r => [r.user_id, r]));
      sessions = new Map();
      (ss || []).forEach(r => { if (!sessions.has(r.user_id)) sessions.set(r.user_id, []); sessions.get(r.user_id).push(r); });
    }
  }
  // kratak opis uređaja iz user-agenta
  function device(ua) {
    if (!ua) return '';
    const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
    const br = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
    return [br, os].filter(Boolean).join(' · ');
  }
  function emailLine(u) {
    const e = emails.get(u.id);
    if (!isAdmin || !e) return null;
    return h('div', { class: 'mono', style: 'font-size:12px;margin-top:2px' },
      h('a', { href: 'mailto:' + e.email, style: 'color:var(--t)' }, e.email),
      ' ', h('span', { class: 'chip' + (e.confirmed ? ' on' : ''), title: e.confirmed ? 'E-mail potvrđen' : 'E-mail nije potvrđen' }, e.confirmed ? '✓' : 'nepotvrđen'),
      e.provider && e.provider !== 'email' ? h('span', { class: 'chip', style: 'margin-left:4px' }, e.provider) : null);
  }
  function ipCell(u) {
    const list = sessions.get(u.id) || [];
    if (!list.length) return h('span', { class: 'muted' }, '—');
    const ips = [...new Set(list.map(x => x.ip).filter(Boolean))];
    return h('div', { title: list.map(x => (x.ip || '?') + ' · ' + device(x.user_agent) + ' · ' + B.dateTime(x.last_active)).join('\n') },
      h('span', { class: 'mono' }, ips[0] || '?'),
      ips.length > 1 ? h('span', { class: 'muted' }, ' +' + (ips.length - 1)) : null,
      h('div', { class: 'muted', style: 'font-size:11.5px' }, device(list[0].user_agent)));
  }
  const isOn = u => online.has(u.id) || B.isOnline(u);
  const roleChip = r => h('span', { class: 'chip role-' + r }, B.ROLES[r] || r);
  const chatLink = u => u.id === meId ? null : h('button', { type: 'button', class: 'btn sm', onclick: () => window.BashChat ? window.BashChat.open(u.id) : (location.href = 'chat.html#u=' + u.id) }, 'Poruka');
  const box = (v, t, cls) => h('div', { class: 'stat card ' + (cls || '') }, h('b', {}, v), h('span', {}, t));
  const head = (t, sub, ...right) => h('div', { class: 'phead' }, h('div', {}, h('h1', {}, t), sub ? h('p', { class: 'muted' }, sub) : null), h('div', { class: 'row' }, ...right));

  // prisustvo (ko je trenutno na sajtu)
  let presReady = false;
  B.presence(meId, me.username, set => {
    online = set;
    if (presReady && (tab === 'online' || tab === 'overview')) render();
  });
  presReady = true;

  // ---------- Pregled ----------
  function bars(days) {
    const W = 560, H = 150, pad = 22, n = days.length, bw = (W - pad * 2) / n;
    const max = Math.max(1, ...days.map(d => Math.max(d.views, d.msgs)));
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H + 20}`); svg.setAttribute('class', 'chart'); svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Posjete i poruke po danu, zadnjih 14 dana');
    days.forEach((d, i) => {
      const x = pad + i * bw;
      [['views', 'v', 0], ['msgs', 'm', bw * 0.42]].forEach(([k, cls, off]) => {
        const hh = Math.round((d[k] / max) * (H - 10));
        const r = document.createElementNS(ns, 'rect');
        r.setAttribute('x', x + off + bw * 0.08); r.setAttribute('y', H - hh); r.setAttribute('width', bw * 0.36); r.setAttribute('height', Math.max(hh, 1));
        r.setAttribute('rx', 3); r.setAttribute('class', cls);
        const t = document.createElementNS(ns, 'title'); t.textContent = `${d.d}: ${d[k]} ${k === 'views' ? 'posjeta' : 'poruka'}`; r.append(t);
        svg.append(r);
      });
      if (i % 2 === 0 || n < 10) {
        const tx = document.createElementNS(ns, 'text');
        tx.setAttribute('x', x + bw / 2); tx.setAttribute('y', H + 15); tx.setAttribute('text-anchor', 'middle');
        tx.textContent = new Date(d.d).toLocaleDateString('bs-BA', { day: 'numeric', month: 'numeric' });
        svg.append(tx);
      }
    });
    return svg;
  }

  async function renderOverview() {
    body.replaceChildren(head('Pregled', 'Stanje sajta u jednom pogledu'), h('p', { class: 'muted' }, 'Učitavam…'));
    const [{ data: s, error }] = await Promise.all([sb.rpc('panel_stats'), loadUsers()]);
    if (error) { body.replaceChildren(head('Pregled'), h('p', { class: 'muted' }, B.errText(error))); return; }
    const onNow = users.filter(isOn);
    body.replaceChildren(
      head('Pregled', 'Stanje sajta u jednom pogledu', h('button', { class: 'btn sm', type: 'button', onclick: render }, 'Osvježi')),
      h('div', { class: 'stats' },
        box(onNow.length, 'online sada', 'hl'),
        box(s.users_total, 'korisnika'),
        box(s.users_new_7d, 'novih (7 dana)'),
        box(s.active_24h, 'aktivnih (24 h)'),
        box(s.messages_24h, 'poruka (24 h)'),
        box(s.views_24h, 'posjeta (24 h)'),
        box(s.messages_total, 'poruka ukupno'),
        box(s.banned, 'blokirano')),
      h('div', { class: 'grid2' },
        h('section', { class: 'card' },
          h('h2', {}, '// zadnjih 14 dana'),
          h('div', { class: 'legend' }, h('span', { class: 'lv' }, 'posjete'), h('span', { class: 'lm' }, 'poruke')),
          bars(s.days || [])),
        h('section', { class: 'card' },
          h('h2', {}, '// uloge'),
          h('div', { class: 'chips', style: 'margin-bottom:14px' }, Object.entries(s.roles || {}).map(([r, n]) => h('span', { class: 'chip role-' + r }, `${B.ROLES[r] || r}: ${n}`))),
          h('h2', {}, '// online sada'),
          onNow.length ? h('ul', { class: 'mini' }, onNow.slice(0, 8).map(u => h('li', {}, h('span', { class: 'dot on' }), h('b', {}, B.name(u)), h('span', { class: 'muted mono' }, '@' + u.username), chatLink(u))))
            : h('p', { class: 'muted' }, 'Niko drugi nije online.'))),
      h('section', { class: 'card', style: 'margin-top:14px' },
        h('h2', {}, '// najnoviji korisnici'),
        h('ul', { class: 'mini' }, users.slice(0, 6).map(u => h('li', {},
          h('span', { class: 'dot' + (isOn(u) ? ' on' : '') }), h('b', {}, B.name(u)), h('span', { class: 'muted mono' }, '@' + u.username),
          isAdmin && mail(u) ? h('span', { class: 'muted mono', style: 'font-size:12px' }, mail(u)) : null,
          roleChip(u.role), h('span', { class: 'muted' }, new Date(u.created_at).toLocaleDateString('bs-BA')))))));
  }

  // ---------- Korisnici ----------
  const state = u => edits.get(u.id) || { role: u.role, permissions: [...(u.permissions || [])], banned: u.banned };
  function change(u, patch) {
    const s = { ...state(u), ...patch };
    const same = s.role === u.role && s.banned === u.banned &&
      [...s.permissions].sort().join() === [...(u.permissions || [])].sort().join();
    if (same) edits.delete(u.id); else edits.set(u.id, s);
    render();
  }
  async function save(u) {
    const s = edits.get(u.id);
    if (!s) return;
    const { data, error } = await sb.from('profiles').update({ role: s.role, permissions: s.permissions, banned: s.banned })
      .eq('id', u.id).select().maybeSingle();
    if (error) return toast(B.errText(error), true);
    if (!data) return toast('Nije sačuvano (nemaš dozvolu?).', true);
    Object.assign(u, data); edits.delete(u.id);
    toast('Sačuvano: @' + u.username);
    render();
  }

  function userRow(u) {
    const s = state(u), self = u.id === meId, lock = !isAdmin || self;
    const allPerms = [...new Set([...Object.keys(B.PERMS), ...s.permissions])];
    const addInput = h('input', { placeholder: 'nova permisija', maxlength: 32, 'aria-label': 'Nova permisija', disabled: !isAdmin });
    const addPerm = () => {
      const p = addInput.value.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
      if (p && !s.permissions.includes(p)) change(u, { permissions: [...s.permissions, p] });
    };
    addInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addPerm(); } });
    return h('tr', { class: edits.has(u.id) ? 'dirty' : '' },
      h('td', {}, h('div', { class: 'row', style: 'gap:8px;flex-wrap:nowrap' },
        h('span', { class: 'dot' + (isOn(u) ? ' on' : '') }),
        h('div', {}, h('b', {}, B.name(u)), self ? h('span', { class: 'muted' }, ' (ti)') : null,
          h('div', { class: 'muted mono', style: 'font-size:11.5px' }, '@' + u.username),
          emailLine(u)))),
      h('td', { class: 'muted', title: B.dateTime(u.created_at) }, new Date(u.created_at).toLocaleDateString('bs-BA')),
      h('td', { class: 'muted', title: u.last_seen_at ? B.dateTime(u.last_seen_at) : '' }, isOn(u) ? h('span', { style: 'color:var(--g)' }, 'online') : B.ago(u.last_seen_at)),
      isAdmin ? h('td', {}, ipCell(u)) : null,
      h('td', {}, lock ? roleChip(s.role) : h('select', { 'aria-label': 'Uloga', onchange: e => change(u, { role: e.target.value }) },
        Object.keys(B.ROLES).map(r => h('option', { value: r, selected: s.role === r }, B.ROLES[r])))),
      h('td', {},
        h('div', { class: 'chips' }, allPerms.map(p => h('button', {
          type: 'button', class: 'chip' + (s.permissions.includes(p) ? ' on' : ''), title: B.PERMS[p] || p, disabled: !isAdmin,
          onclick: () => change(u, { permissions: s.permissions.includes(p) ? s.permissions.filter(x => x !== p) : [...s.permissions, p] })
        }, p))),
        isAdmin ? h('div', { class: 'addp' }, addInput, h('button', { type: 'button', class: 'chip', onclick: addPerm }, '+')) : null),
      h('td', {}, h('label', { class: 'row', style: 'gap:6px;flex-wrap:nowrap' },
        h('input', { type: 'checkbox', checked: s.banned, disabled: lock, onchange: e => change(u, { banned: e.target.checked }) }),
        s.banned ? h('span', { class: 'chip ban' }, 'blokiran') : h('span', { class: 'muted' }, 'ne'))),
      h('td', {}, h('div', { class: 'acts' },
        isAdmin ? h('button', { type: 'button', class: 'btn pri sm', disabled: !edits.has(u.id), onclick: () => save(u) }, 'Sačuvaj') : null,
        chatLink(u),
        h('button', { type: 'button', class: 'btn sm', onclick: () => { filterUser = u; go('activity'); } }, 'Aktivnost'))));
  }

  async function renderUsers(reload) {
    if (reload || !users.length) await loadUsers();
    const search = h('input', { class: 'inp', type: 'search', placeholder: isAdmin ? 'Traži po imenu ili e-mailu…' : 'Traži po imenu…', style: 'max-width:280px', 'aria-label': 'Traži korisnika', value: searchVal });
    const tbody = h('tbody');
    const fill = () => {
      searchVal = search.value;
      const f = searchVal.trim().toLowerCase();
      tbody.replaceChildren(...users.filter(u => !f || u.username.toLowerCase().includes(f) || (u.display_name || '').toLowerCase().includes(f) || mail(u).toLowerCase().includes(f)).map(userRow));
    };
    search.addEventListener('input', fill);
    fill();
    body.replaceChildren(
      head('Korisnici', `${users.length} registrovanih · ${users.filter(isOn).length} online`,
        edits.size ? h('span', { class: 'muted' }, `Nesačuvano: ${edits.size}`) : null,
        isAdmin ? h('button', { class: 'btn sm', type: 'button', onclick: async () => {
          const list = users.map(mail).filter(Boolean).join(', ');
          try { await navigator.clipboard.writeText(list); toast('Kopirano ' + users.filter(mail).length + ' e-mail adresa.'); } catch (e) { prompt('E-mail adrese:', list); }
        } }, 'Kopiraj sve e-mailove') : null,
        h('button', { class: 'btn sm', type: 'button', onclick: () => renderUsers(true) }, 'Osvježi')),
      h('section', { class: 'card' },
        search,
        h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' },
          h('thead', {}, h('tr', {}, ['Korisnik', 'Registrovan', 'Zadnji put', ...(isAdmin ? ['IP / uređaj'] : []), 'Uloga', 'Permisije', 'Ban', ''].map(t => h('th', {}, t)))),
          tbody)),
        h('p', { class: 'muted', style: 'margin-top:12px;font-size:12px' },
          isAdmin ? 'Uloge: Admin može sve · Dev vidi panel, aktivnost i mijenja postavke · Announcer objavljuje obavještenja. Bez permisije „chat“ korisnik ne može slati poruke.'
            : 'Samo admin mijenja uloge, permisije i ban.')));
  }

  // ---------- Online ----------
  async function renderOnline() {
    if (!users.length) await loadUsers();
    const on = users.filter(isOn).sort((a, b) => (b.last_seen_at || '').localeCompare(a.last_seen_at || ''));
    const recent = users.filter(u => !isOn(u) && u.last_seen_at).sort((a, b) => b.last_seen_at.localeCompare(a.last_seen_at)).slice(0, 20);
    const card = u => h('div', { class: 'ucard card' },
      h('div', { class: 'av' + (isOn(u) ? '' : ' off') }, (B.name(u)[0] || '?').toUpperCase(), h('i', { class: isOn(u) ? 'on' : '' })),
      h('div', { class: 'who' }, h('b', {}, B.name(u)), h('span', { class: 'muted mono' }, '@' + u.username),
        h('span', { class: 'muted', style: 'font-size:12px' }, isOn(u) ? 'online sada' : 'viđen ' + B.ago(u.last_seen_at)),
        isAdmin && mail(u) ? h('span', { class: 'mono', style: 'font-size:12px' }, mail(u)) : null,
        isAdmin && sessions.get(u.id) ? h('span', { class: 'muted mono', style: 'font-size:11.5px' }, (sessions.get(u.id)[0].ip || '') + ' · ' + device(sessions.get(u.id)[0].user_agent)) : null),
      h('div', { class: 'row' }, roleChip(u.role), chatLink(u)));
    body.replaceChildren(
      head('Online', 'Uživo: ko je trenutno na bilo kojoj stranici sajta'),
      h('div', { class: 'ugrid' }, on.length ? on.map(card) : h('p', { class: 'muted' }, 'Niko nije online.')),
      h('h2', { class: 'sub' }, '// nedavno viđeni'),
      h('div', { class: 'ugrid' }, recent.map(card)));
  }

  // ---------- Aktivnost ----------
  async function renderActivity() {
    body.replaceChildren(head('Aktivnost'), h('p', { class: 'muted' }, 'Učitavam…'));
    if (!users.length) await loadUsers();
    let q = sb.from('page_views').select('id, path, created_at, user_id').order('created_at', { ascending: false }).limit(300);
    if (filterUser) q = q.eq('user_id', filterUser.id);
    const { data, error } = await q;
    if (error) { body.replaceChildren(head('Aktivnost'), h('p', { class: 'muted' }, B.errText(error))); return; }
    const byId = new Map(users.map(u => [u.id, u]));
    const top = new Map(); data.forEach(r => top.set(r.path, (top.get(r.path) || 0) + 1));
    body.replaceChildren(
      head('Aktivnost', filterUser ? 'Korisnik: ' + B.name(filterUser) + ' (@' + filterUser.username + ')' : 'Zadnjih 300 posjeta prijavljenih korisnika',
        filterUser ? h('button', { type: 'button', class: 'btn sm', onclick: () => { filterUser = null; renderActivity(); } }, 'Prikaži sve') : null),
      h('section', { class: 'card' },
        h('h2', {}, '// najposjećenije'),
        h('div', { class: 'chips', style: 'margin-bottom:14px' }, [...top.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([p, n]) => h('span', { class: 'chip' }, `${p} · ${n}`))),
        h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' },
          h('thead', {}, h('tr', {}, ['Vrijeme', 'Korisnik', 'Stranica'].map(t => h('th', {}, t)))),
          h('tbody', {}, data.length ? data.map(r => {
            const u = byId.get(r.user_id);
            return h('tr', {},
              h('td', { class: 'muted mono', style: 'white-space:nowrap' }, B.dateTime(r.created_at)),
              h('td', {}, u ? h('button', { type: 'button', class: 'chip', onclick: () => { filterUser = u; renderActivity(); } }, '@' + u.username) : '—'),
              h('td', { class: 'mono' }, r.path));
          }) : h('tr', {}, h('td', { colspan: 3, class: 'muted' }, 'Nema zabilježene aktivnosti.')))))));
  }

  // ---------- Obavještenja ----------
  async function renderAnn() {
    const { data, error } = await sb.from('announcements').select('*').order('created_at', { ascending: false }).limit(50);
    if (error) { body.replaceChildren(head('Obavještenja'), h('p', { class: 'muted' }, B.errText(error))); return; }
    const form = h('form', { class: 'f' },
      h('label', {}, 'Naslov', h('input', { name: 'title', required: true, maxlength: 120 })),
      h('label', {}, 'Tekst (neobavezno)', h('textarea', { name: 'body', maxlength: 1000, rows: 3, class: 'inp' })),
      h('div', { class: 'row', style: 'gap:12px' },
        h('label', { style: 'flex:1' }, 'Vrsta', h('select', { name: 'level' }, [['info', 'Info'], ['success', 'Uspjeh'], ['warn', 'Upozorenje']].map(([v, t]) => h('option', { value: v }, t)))),
        h('label', { style: 'flex:1' }, 'Ističe (neobavezno)', h('input', { name: 'expires', type: 'datetime-local' }))),
      h('button', { class: 'btn pri', type: 'submit' }, 'Objavi na sajtu'));
    form.onsubmit = async e => {
      e.preventDefault();
      const row = { title: form.title.value.trim(), body: form.body.value.trim() || null, level: form.level.value,
        expires_at: form.expires.value ? new Date(form.expires.value).toISOString() : null };
      const { error: err } = await sb.from('announcements').insert(row);
      if (err) return toast(B.errText(err), true);
      toast('Obavještenje je objavljeno.');
      renderAnn();
    };
    const setActive = async (a, active) => {
      const { error: err } = await sb.from('announcements').update({ active }).eq('id', a.id);
      if (err) return toast(B.errText(err), true);
      renderAnn();
    };
    const del = async a => {
      if (!confirm('Obrisati obavještenje „' + a.title + '“?')) return;
      const { error: err } = await sb.from('announcements').delete().eq('id', a.id);
      if (err) return toast(B.errText(err), true);
      renderAnn();
    };
    const expired = a => a.expires_at && new Date(a.expires_at) < new Date();
    body.replaceChildren(
      head('Obavještenja', 'Prikazuju se svim posjetiocima na vrhu svake stranice'),
      h('div', { class: 'grid2' },
        h('section', { class: 'card' }, h('h2', {}, '// novo obavještenje'), form),
        h('section', { class: 'card' }, h('h2', {}, '// objavljena'),
          data.length ? h('ul', { class: 'anlist' }, data.map(a => h('li', { class: 'an ' + a.level + (a.active && !expired(a) ? '' : ' off') },
            h('div', {}, h('b', {}, a.title), a.body ? h('p', { class: 'muted' }, a.body) : null,
              h('small', { class: 'muted mono' }, B.dateTime(a.created_at) + (a.expires_at ? ' · ističe ' + B.dateTime(a.expires_at) : '') + (expired(a) ? ' · isteklo' : ''))),
            h('div', { class: 'acts' },
              h('button', { type: 'button', class: 'btn sm', onclick: () => setActive(a, !a.active) }, a.active ? 'Sakrij' : 'Prikaži'),
              h('button', { type: 'button', class: 'btn sm danger', onclick: () => del(a) }, 'Obriši')))))
            : h('p', { class: 'muted' }, 'Još nema obavještenja.'))));
  }

  // ---------- Postavke ----------
  async function renderSettings() {
    const { data } = await sb.from('site_settings').select('key, value');
    const s = Object.fromEntries((data || []).map(r => [r.key, r.value]));
    const form = h('form', { class: 'f' },
      h('label', { class: 'switch' }, h('input', { type: 'checkbox', name: 'chat_enabled', checked: s.chat_enabled !== false }),
        h('span', {}, 'Chat widget uključen na sajtu'), h('small', {}, 'Kad je isključen, vide ga samo admin, dev i announcer.')),
      h('label', {}, 'Naziv chata (dugme desno dole)', h('input', { name: 'chat_title', maxlength: 40, value: s.chat_title || 'Postavi upit' })),
      h('label', {}, 'Tekst za neprijavljene posjetioce', h('textarea', { name: 'chat_guest_text', maxlength: 200, rows: 2, class: 'inp' }, s.chat_guest_text || '')),
      h('button', { class: 'btn pri', type: 'submit' }, 'Sačuvaj postavke'));
    form.onsubmit = async e => {
      e.preventDefault();
      const rows = [
        { key: 'chat_enabled', value: form.chat_enabled.checked },
        { key: 'chat_title', value: form.chat_title.value.trim() || 'Postavi upit' },
        { key: 'chat_guest_text', value: form.chat_guest_text.value.trim() }
      ];
      for (const r of rows) {
        const { error } = await sb.from('site_settings').update({ value: r.value, updated_at: new Date().toISOString(), updated_by: meId }).eq('key', r.key);
        if (error) return toast(B.errText(error), true);
      }
      toast('Postavke su sačuvane. Vide se nakon osvježavanja stranice.');
    };
    body.replaceChildren(head('Postavke', 'Podešavanja sajta i chata'),
      h('div', { class: 'grid2' },
        h('section', { class: 'card' }, h('h2', {}, '// chat'), form),
        h('section', { class: 'card' }, h('h2', {}, '// tvoj nalog'),
          h('dl', { class: 'kv' },
            h('dt', {}, 'Korisnik'), h('dd', {}, '@' + me.username),
            h('dt', {}, 'Uloga'), h('dd', {}, roleChip(me.role)),
            h('dt', {}, 'Supabase'), h('dd', { class: 'mono', style: 'font-size:12px' }, (window.BASH_SUPABASE || {}).url || '')),
          h('p', { class: 'muted', style: 'margin-top:14px;font-size:12.5px' }, 'Bazu, e-mail šablone i prijavu podešavaš u Supabase dashboardu.'))));
  }

  // ---------- okvir ----------
  function go(t) { tab = t; history.replaceState(null, '', '#' + t); render(); }
  function renderSide() {
    side.replaceChildren(
      h('div', { class: 'pme' }, h('b', {}, B.name(me)), roleChip(me.role)),
      ...TABS.map(t => h('button', { type: 'button', class: 'pnav' + (tab === t.id ? ' on' : ''), onclick: () => { if (t.id !== 'activity') filterUser = null; go(t.id); } },
        h('span', { class: 'pi', 'aria-hidden': 'true' }, t.icon), t.label)),
      ...(me.role === 'admin' ? [h('a', { class: 'pnav', href: '../dev/', style: 'text-decoration:none' }, h('span', { class: 'pi', 'aria-hidden': 'true' }, '🔔'), 'Bash Dev')] : []));
  }
  function render() {
    renderSide();
    ({ overview: renderOverview, users: renderUsers, online: renderOnline, activity: renderActivity, ann: renderAnn, settings: renderSettings })[tab]();
  }

  view.replaceChildren(h('div', { class: 'panel' }, side, body));
  render();
  setInterval(async () => {
    if (document.visibilityState !== 'visible' || edits.size) return;
    const a = document.activeElement;
    if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
    if (tab === 'users' || tab === 'online') { await loadUsers(); render(); }
  }, 60 * 1000);
})();
