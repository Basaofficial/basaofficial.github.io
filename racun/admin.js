/* bashlab · admin panel: korisnici, uloge, permisije, ban, aktivnost */
(async function () {
  'use strict';
  const B = window.Bash, { h, toast } = B;
  const view = document.getElementById('view');
  if (!B.sb) { B.notConfigured(view); return; }

  const m = await B.requireLogin({ admin: true });
  if (!m) return;
  B.nav(document.getElementById('nav'), m, 'admin');
  if (m.denied) {
    view.replaceChildren(h('h1', {}, 'Nemaš pristup'), h('p', { class: 'muted' }, 'Admin panel je samo za administratore.'));
    return;
  }
  B.track(m);
  const meId = m.user.id;

  let users = [];
  let tab = 'users';
  let filterUser = null;     // za tab Aktivnost
  let searchVal = '';
  const edits = new Map();   // userId → { role, permissions, banned } koje još nisu sačuvane
  const body = h('div');

  // ---------- korisnici ----------
  async function loadUsers() {
    const { data, error } = await B.sb.from('profiles').select('*').order('created_at', { ascending: false });
    if (error) { toast(B.errText(error), true); return; }
    users = data;
  }

  function stats() {
    const now = Date.now(), day = 86400000;
    const n = (fn) => users.filter(fn).length;
    const box = (v, t) => h('div', { class: 'stat' }, h('b', {}, v), h('span', {}, t));
    return h('div', { class: 'stats' },
      box(users.length, 'korisnika ukupno'),
      box(n(B.isOnline), 'online sada'),
      box(n(u => u.last_seen_at && now - new Date(u.last_seen_at) < day), 'aktivno u 24 h'),
      box(n(u => now - new Date(u.created_at) < 7 * day), 'novih u 7 dana'),
      box(n(u => u.banned), 'blokirano'));
  }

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
    const { data, error } = await B.sb.from('profiles')
      .update({ role: s.role, permissions: s.permissions, banned: s.banned })
      .eq('id', u.id).select().maybeSingle();
    if (error) return toast(B.errText(error), true);
    if (!data) return toast('Nije sačuvano (nemaš dozvolu?).', true);
    Object.assign(u, data);
    edits.delete(u.id);
    toast('Sačuvano: @' + u.username);
    render();
  }

  function userRow(u) {
    const s = state(u), self = u.id === meId;
    const allPerms = [...new Set([...Object.keys(B.PERMS), ...s.permissions])];
    const addInput = h('input', { placeholder: 'nova permisija', maxlength: 32, 'aria-label': 'Nova permisija' });
    const addPerm = () => {
      const p = addInput.value.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
      if (p && !s.permissions.includes(p)) change(u, { permissions: [...s.permissions, p] });
    };
    addInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addPerm(); } });

    return h('tr', { class: edits.has(u.id) ? 'dirty' : '' },
      h('td', {},
        h('div', { class: 'row', style: 'gap:8px;flex-wrap:nowrap' },
          h('span', { class: 'dot' + (B.isOnline(u) ? ' on' : '') }),
          h('div', {}, h('b', {}, B.name(u)), self ? h('span', { class: 'muted' }, ' (ti)') : null,
            h('div', { class: 'muted mono', style: 'font-size:11.5px' }, '@' + u.username)))),
      h('td', { class: 'muted', title: B.dateTime(u.created_at) }, new Date(u.created_at).toLocaleDateString('bs-BA')),
      h('td', { class: 'muted', title: u.last_seen_at ? B.dateTime(u.last_seen_at) : '' }, B.isOnline(u) ? h('span', { style: 'color:var(--g)' }, 'online') : B.ago(u.last_seen_at)),
      h('td', {},
        h('select', { disabled: self, 'aria-label': 'Uloga', onchange: e => change(u, { role: e.target.value }) },
          ['user', 'admin'].map(r => h('option', { value: r, selected: s.role === r }, r)))),
      h('td', {},
        h('div', { class: 'chips' }, allPerms.map(p => h('button', {
          type: 'button', class: 'chip' + (s.permissions.includes(p) ? ' on' : ''), title: B.PERMS[p] || p,
          onclick: () => change(u, { permissions: s.permissions.includes(p) ? s.permissions.filter(x => x !== p) : [...s.permissions, p] })
        }, p))),
        h('div', { class: 'addp' }, addInput, h('button', { type: 'button', class: 'chip', onclick: addPerm }, '+'))),
      h('td', {},
        h('label', { class: 'row', style: 'gap:6px;flex-wrap:nowrap' },
          h('input', { type: 'checkbox', checked: s.banned, disabled: self, onchange: e => change(u, { banned: e.target.checked }) }),
          s.banned ? h('span', { class: 'chip ban' }, 'blokiran') : h('span', { class: 'muted' }, 'ne'))),
      h('td', {},
        h('div', { class: 'acts' },
          h('button', { type: 'button', class: 'btn pri', disabled: !edits.has(u.id), onclick: () => save(u) }, 'Sačuvaj'),
          !self && h('a', { class: 'btn', href: 'chat.html#u=' + u.id }, 'Poruka'),
          h('button', { type: 'button', class: 'btn', onclick: () => { filterUser = u; tab = 'activity'; render(); } }, 'Aktivnost'))));
  }

  function renderUsers() {
    const search = h('input', { class: 'inp', type: 'search', placeholder: 'Traži po imenu…', style: 'max-width:280px', 'aria-label': 'Traži korisnika', value: searchVal });
    const tbody = h('tbody');
    const fill = () => {
      searchVal = search.value;
      const f = search.value.trim().toLowerCase();
      tbody.replaceChildren(...users
        .filter(u => !f || u.username.toLowerCase().includes(f) || (u.display_name || '').toLowerCase().includes(f))
        .map(userRow));
    };
    search.addEventListener('input', fill);
    fill();
    body.replaceChildren(
      stats(),
      h('div', { class: 'row', style: 'justify-content:space-between' }, search,
        h('span', { class: 'muted' }, edits.size ? `Nesačuvanih izmjena: ${edits.size}` : '')),
      h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' },
        h('thead', {}, h('tr', {}, ['Korisnik', 'Registrovan', 'Zadnji put', 'Uloga', 'Permisije', 'Ban', ''].map(t => h('th', {}, t)))),
        tbody)),
      h('p', { class: 'muted', style: 'margin-top:12px;font-size:12px' },
        'Admin ima sve permisije. Bez permisije „chat“ korisnik može čitati poruke, ali ne i slati. Blokiran korisnik ne može ništa slati.'));
  }

  // ---------- aktivnost ----------
  async function renderActivity() {
    body.replaceChildren(h('p', { class: 'muted' }, 'Učitavam…'));
    let q = B.sb.from('page_views').select('id, path, created_at, user_id').order('created_at', { ascending: false }).limit(300);
    if (filterUser) q = q.eq('user_id', filterUser.id);
    const { data, error } = await q;
    if (error) { body.replaceChildren(h('p', { class: 'muted' }, B.errText(error))); return; }
    const byId = new Map(users.map(u => [u.id, u]));
    const top = new Map();
    data.forEach(r => top.set(r.path, (top.get(r.path) || 0) + 1));
    const topList = [...top.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);

    body.replaceChildren(
      h('div', { class: 'row', style: 'justify-content:space-between;margin:14px 0' },
        h('div', {}, filterUser ? ['Aktivnost: ', h('b', {}, B.name(filterUser)), ' ', h('span', { class: 'muted mono' }, '@' + filterUser.username)] : 'Aktivnost svih korisnika (zadnjih 300 posjeta)'),
        filterUser && h('button', { type: 'button', class: 'btn sm', onclick: () => { filterUser = null; renderActivity(); } }, 'Prikaži sve')),
      topList.length ? h('div', { class: 'chips', style: 'margin-bottom:12px' }, topList.map(([p, n]) => h('span', { class: 'chip' }, `${p} · ${n}`))) : null,
      h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' },
        h('thead', {}, h('tr', {}, ['Vrijeme', 'Korisnik', 'Stranica'].map(t => h('th', {}, t)))),
        h('tbody', {}, data.length ? data.map(r => {
          const u = byId.get(r.user_id);
          return h('tr', {},
            h('td', { class: 'muted mono', style: 'white-space:nowrap' }, B.dateTime(r.created_at)),
            h('td', {}, u ? h('button', { type: 'button', class: 'chip', onclick: () => { filterUser = u; renderActivity(); } }, '@' + u.username) : r.user_id.slice(0, 8)),
            h('td', { class: 'mono' }, r.path));
        }) : h('tr', {}, h('td', { colspan: 3, class: 'muted' }, 'Nema zabilježene aktivnosti.'))))));
  }

  // ---------- okvir ----------
  function render() {
    const tabs = h('div', { class: 'tabs', role: 'tablist', style: 'max-width:420px' },
      [['users', 'Korisnici'], ['activity', 'Aktivnost']].map(([t, label]) =>
        h('button', { type: 'button', role: 'tab', class: tab === t ? 'on' : '', 'aria-selected': String(tab === t),
          onclick: () => { tab = t; if (t === 'users') filterUser = null; render(); } }, label)));
    view.replaceChildren(
      h('div', { class: 'row', style: 'justify-content:space-between' },
        h('h1', {}, 'Admin panel'),
        h('button', { type: 'button', class: 'btn sm', onclick: async () => { await loadUsers(); render(); toast('Osvježeno.'); } }, 'Osvježi')),
      tabs, body);
    if (tab === 'users') renderUsers(); else renderActivity();
  }

  await loadUsers();
  render();
  setInterval(async () => { if (tab === 'users' && !edits.size && document.visibilityState === 'visible') { await loadUsers(); render(); } }, 60 * 1000);
})();
