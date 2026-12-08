/* bashlab · chat 1 na 1 između korisnika (Supabase Realtime) */
(async function () {
  'use strict';
  const B = window.Bash, { h, toast } = B;
  const $ = id => document.getElementById(id);
  const chatEl = $('chat'), usersEl = $('users'), msgsEl = $('msgs'), topEl = $('convTop'), form = $('compose'), bodyEl = $('body'), searchEl = $('search');
  if (!B.sb) { B.notConfigured(chatEl); return; }

  const m = await B.requireLogin();
  if (!m) return;
  const meId = m.user.id;
  const navBadge = B.nav($('nav'), m, 'chat');
  B.track(m);
  const canChat = B.can(m.profile, 'chat');

  let users = [];            // profili ostalih korisnika
  const unread = new Map();  // userId → broj nepročitanih
  const lastAt = new Map();  // userId → vrijeme zadnje poruke
  let active = null;         // otvoreni korisnik
  let shown = [];            // poruke u otvorenom razgovoru

  // ---------- učitavanje ----------
  async function loadUsers() {
    const { data, error } = await B.sb.from('profiles')
      .select('id, username, display_name, last_seen_at, banned, role').neq('id', meId).order('username');
    if (error) return toast(B.errText(error), true);
    users = data;
  }

  async function loadMeta() {
    const { data } = await B.sb.from('messages')
      .select('sender_id, recipient_id, created_at, read_at')
      .or(`sender_id.eq.${meId},recipient_id.eq.${meId}`)
      .order('created_at', { ascending: false }).limit(1000);
    unread.clear(); lastAt.clear();
    for (const r of data || []) {
      const other = r.sender_id === meId ? r.recipient_id : r.sender_id;
      if (!lastAt.has(other)) lastAt.set(other, r.created_at);
      if (r.recipient_id === meId && !r.read_at) unread.set(other, (unread.get(other) || 0) + 1);
    }
  }

  function updateNavBadge() {
    if (!navBadge) return;
    let n = 0; unread.forEach(v => { n += v; });
    navBadge.textContent = n > 99 ? '99+' : n;
    navBadge.hidden = !n;
  }

  // ---------- lista korisnika ----------
  function renderUsers() {
    const f = searchEl.value.trim().toLowerCase();
    const list = users
      .filter(u => !f || u.username.toLowerCase().includes(f) || (u.display_name || '').toLowerCase().includes(f))
      .sort((a, b) => (lastAt.get(b.id) || '').localeCompare(lastAt.get(a.id) || '') || a.username.localeCompare(b.username));
    usersEl.replaceChildren(...list.map(u => {
      const n = unread.get(u.id) || 0;
      return h('li', {}, h('button', { type: 'button', class: active && active.id === u.id ? 'on' : '', onclick: () => open(u) },
        h('span', { class: 'dot' + (B.isOnline(u) ? ' on' : ''), title: B.isOnline(u) ? 'online' : 'offline' }),
        h('span', { class: 'who' }, h('b', {}, B.name(u)), h('small', {}, '@' + u.username + (u.banned ? ' · blokiran' : ''))),
        n ? h('span', { class: 'badge' }, n) : null));
    }));
    if (!list.length) usersEl.append(h('li', { class: 'empty' }, users.length ? 'Nema rezultata.' : 'Još nema drugih korisnika.'));
    updateNavBadge();
  }

  // ---------- razgovor ----------
  function dayLabel(ts) {
    const d = new Date(ts), t = new Date();
    const y = new Date(); y.setDate(t.getDate() - 1);
    if (d.toDateString() === t.toDateString()) return 'Danas';
    if (d.toDateString() === y.toDateString()) return 'Jučer';
    return d.toLocaleDateString('bs-BA', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  function msgNode(r) {
    const mine = r.sender_id === meId;
    const time = new Date(r.created_at).toLocaleTimeString('bs-BA', { hour: '2-digit', minute: '2-digit' });
    return h('div', { class: 'msg' + (mine ? ' me' : ''), 'data-id': r.id },
      r.body, h('time', { datetime: r.created_at }, time + (mine ? (r.read_at ? ' ✓✓' : ' ✓') : '')));
  }

  function renderMsgs() {
    const nodes = [];
    let lastDay = '';
    for (const r of shown) {
      const d = dayLabel(r.created_at);
      if (d !== lastDay) { nodes.push(h('div', { class: 'day' }, d)); lastDay = d; }
      nodes.push(msgNode(r));
    }
    if (!shown.length) nodes.push(h('div', { class: 'empty' }, 'Nema poruka. Pozdravi ' + B.name(active) + '!'));
    msgsEl.replaceChildren(...nodes);
    msgsEl.scrollTop = msgsEl.scrollHeight;
  }

  async function markRead(uid) {
    if (!unread.get(uid)) return;
    await B.sb.from('messages').update({ read_at: new Date().toISOString() })
      .eq('recipient_id', meId).eq('sender_id', uid).is('read_at', null);
    unread.delete(uid);
    renderUsers();
  }

  async function open(u) {
    active = u;
    history.replaceState(null, '', '#u=' + u.id);
    chatEl.classList.add('open');
    topEl.replaceChildren(
      h('button', { class: 'kbtn back', type: 'button', onclick: close, 'aria-label': 'Nazad' }, '←'),
      h('span', { class: 'dot' + (B.isOnline(u) ? ' on' : '') }),
      h('div', {}, h('b', {}, B.name(u)), h('div', { class: 'muted mono', style: 'font-size:11.5px' },
        '@' + u.username + ' · ' + (B.isOnline(u) ? 'online' : 'viđen ' + B.ago(u.last_seen_at)))));
    msgsEl.replaceChildren(h('div', { class: 'empty' }, 'Učitavam…'));
    form.hidden = !canChat || u.banned;
    renderUsers();

    const { data, error } = await B.sb.from('messages').select('*')
      .or(`and(sender_id.eq.${meId},recipient_id.eq.${u.id}),and(sender_id.eq.${u.id},recipient_id.eq.${meId})`)
      .order('created_at', { ascending: false }).limit(200);
    if (active !== u) return;
    if (error) return toast(B.errText(error), true);
    shown = data.reverse();
    renderMsgs();
    if (!canChat) msgsEl.append(h('div', { class: 'empty' }, 'Nemaš dozvolu za slanje poruka. Javi se adminu.'));
    else if (u.banned) msgsEl.append(h('div', { class: 'empty' }, 'Ovaj korisnik je blokiran.'));
    markRead(u.id);
    if (!form.hidden) bodyEl.focus();
  }

  function close() {
    active = null; shown = [];
    chatEl.classList.remove('open');
    history.replaceState(null, '', location.pathname);
    form.hidden = true;
    renderUsers();
  }

  // ---------- slanje ----------
  async function send() {
    const text = bodyEl.value.trim();
    if (!text || !active) return;
    const btn = form.querySelector('button'); btn.disabled = true;
    const { data, error } = await B.sb.from('messages').insert({ recipient_id: active.id, body: text }).select().single();
    btn.disabled = false;
    if (error) return toast(B.errText(error), true);
    bodyEl.value = ''; bodyEl.style.height = '';
    if (!shown.some(r => r.id === data.id)) { shown.push(data); renderMsgs(); }
    lastAt.set(active.id, data.created_at);
    renderUsers();
    bodyEl.focus();
  }
  form.addEventListener('submit', e => { e.preventDefault(); send(); });
  bodyEl.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
  bodyEl.addEventListener('input', () => { bodyEl.style.height = 'auto'; bodyEl.style.height = Math.min(bodyEl.scrollHeight, 140) + 'px'; });
  searchEl.addEventListener('input', renderUsers);

  // ---------- realtime ----------
  B.sb.channel('chat-' + meId)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `recipient_id=eq.${meId}` }, async ({ new: r }) => {
      lastAt.set(r.sender_id, r.created_at);
      if (!users.some(u => u.id === r.sender_id)) await loadUsers();
      if (active && active.id === r.sender_id && document.visibilityState === 'visible') {
        shown.push(r); renderMsgs();
        unread.set(r.sender_id, 1); markRead(r.sender_id);
      } else {
        unread.set(r.sender_id, (unread.get(r.sender_id) || 0) + 1);
        if (active && active.id === r.sender_id) { shown.push(r); renderMsgs(); }
        const u = users.find(x => x.id === r.sender_id);
        toast('Nova poruka od ' + B.name(u));
      }
      renderUsers();
    })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `sender_id=eq.${meId}` }, ({ new: r }) => {
      const i = shown.findIndex(x => x.id === r.id);
      if (i >= 0) { shown[i] = r; const el = msgsEl.querySelector(`[data-id="${r.id}"]`); if (el) el.replaceWith(msgNode(r)); }
    })
    .subscribe();

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && active) markRead(active.id);
  });
  // osvježi online status svakih 60 s
  setInterval(async () => { await loadUsers(); renderUsers(); }, 60 * 1000);

  // ---------- start ----------
  await Promise.all([loadUsers(), loadMeta()]);
  renderUsers();
  const want = (location.hash.match(/^#u=([0-9a-f-]{36})$/) || [])[1];
  const target = want && users.find(u => u.id === want);
  if (target) open(target);
})();
