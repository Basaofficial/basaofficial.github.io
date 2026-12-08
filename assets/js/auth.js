/* bashlab · zajednički modul za korisnike (Supabase).
   Treba prije sebe: assets/vendor/supabase-js-*.min.js i assets/js/supabase-config.js.
   Daje window.Bash: sb, me(), requireLogin(), can(), nav(), h(), toast(), ago() … */
(function () {
  'use strict';
  const cfg = window.BASH_SUPABASE || {};
  const configured = !!(cfg.url && cfg.key && !/UPISI|PASTE/i.test(cfg.key) && window.supabase);
  const sb = configured ? window.supabase.createClient(cfg.url, cfg.key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  }) : null;

  // poznate permisije (admin može dodati i svoje)
  const PERMS = {
    chat: 'Chat poruke',
    igre: 'Bash igre',
    armory: 'Bash Armory',
    fit: 'Bash Fit',
    metar: 'Bash Metar',
    zvucnik: 'Bash Zvučnik',
    beta: 'Beta funkcije'
  };
  const ONLINE_MS = 2 * 60 * 1000;

  // ---------- DOM pomoćnici (tekst ide uvijek kao textContent, bez innerHTML) ----------
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat()) {
      if (c == null || c === false) continue;
      el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  }

  function toast(msg, bad) {
    let t = document.getElementById('toast');
    if (!t) { t = h('div', { id: 'toast', role: 'status' }); document.body.append(t); }
    t.textContent = msg;
    t.classList.toggle('bad', !!bad);
    t.classList.add('on');
    clearTimeout(t._h);
    t._h = setTimeout(() => t.classList.remove('on'), bad ? 4200 : 2600);
  }

  function ago(ts) {
    if (!ts) return 'nikad';
    const s = Math.round((Date.now() - new Date(ts).getTime()) / 1000);
    if (s < 60) return 'upravo';
    if (s < 3600) return `prije ${Math.floor(s / 60)} min`;
    if (s < 86400) return `prije ${Math.floor(s / 3600)} h`;
    if (s < 86400 * 7) return `prije ${Math.floor(s / 86400)} d`;
    return new Date(ts).toLocaleDateString('bs-BA');
  }
  const dateTime = ts => new Date(ts).toLocaleString('bs-BA', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const isOnline = p => !!p.last_seen_at && Date.now() - new Date(p.last_seen_at).getTime() < ONLINE_MS;
  const name = p => (p && (p.display_name || p.username)) || 'nepoznat';

  // ---------- prijevod grešaka ----------
  function errText(e) {
    const m = (e && (e.message || e.error_description || String(e))) || 'Greška';
    if (/Invalid login credentials/i.test(m)) return 'Pogrešan e-mail ili lozinka.';
    if (/Email not confirmed/i.test(m)) return 'Prvo potvrdi e-mail (provjeri inbox i spam).';
    if (/User already registered/i.test(m)) return 'Taj e-mail je već registrovan.';
    if (/USERNAME_TAKEN|Database error saving new user/i.test(m)) return 'Korisničko ime je zauzeto ili neispravno.';
    if (/USERNAME_INVALID/i.test(m)) return 'Korisničko ime: 3–24 znaka, samo slova, brojevi, _ i tačka.';
    if (/Password should be at least/i.test(m)) return 'Lozinka je prekratka.';
    if (/rate limit|too many/i.test(m)) return 'Previše pokušaja. Sačekaj malo pa pokušaj ponovo.';
    if (/row-level security|permission denied/i.test(m)) return 'Nemaš dozvolu za ovo.';
    if (/profiles_username_lower_idx|duplicate key/i.test(m)) return 'To korisničko ime je zauzeto.';
    if (/Failed to fetch|NetworkError/i.test(m)) return 'Nema veze sa serverom.';
    return m;
  }

  // ---------- sesija i profil ----------
  async function me() {
    if (!sb) return null;
    const { data } = await sb.auth.getSession();
    const user = data.session && data.session.user;
    if (!user) return null;
    const { data: profile } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
    return { user, profile };
  }

  const can = (profile, perm) => !!profile && !profile.banned && (profile.role === 'admin' || (profile.permissions || []).includes(perm));

  // dozvoljen je samo povratak na stranicu ovog sajta
  function safeNext(raw) {
    if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return null;
    return raw;
  }

  function racunUrl() {
    const s = document.currentScript || document.querySelector('script[src*="assets/js/auth.js"]');
    return new URL('../../racun/', s ? s.src : location.href).href;
  }
  const RACUN = racunUrl();

  async function requireLogin(opts) {
    const m = await me();
    if (!m) {
      location.href = RACUN + '?next=' + encodeURIComponent(location.pathname + location.search + location.hash);
      return null;
    }
    if (!m.profile) { toast('Profil nije pronađen. Je li pokrenut supabase/setup.sql?', true); return null; }
    if (m.profile.banned) { toast('Tvoj nalog je blokiran.', true); return null; }
    if (opts && opts.admin && m.profile.role !== 'admin') return { ...m, denied: true };
    if (opts && opts.roles && !hasRole(m.profile, opts.roles)) return { ...m, denied: true };
    return m;
  }

  // uloge: user < announcer < dev < admin (admin može sve)
  const ROLES = {
    user: 'Korisnik',
    announcer: 'Announcer',
    dev: 'Dev',
    admin: 'Admin'
  };
  const STAFF = ['announcer', 'dev', 'admin'];
  const hasRole = (p, roles) => !!p && !p.banned && (p.role === 'admin' || roles.includes(p.role));
  const isStaff = p => hasRole(p, STAFF);

  // ---------- praćenje aktivnosti (last_seen + posjećene stranice) ----------
  let beatTimer = null, tracked = false;
  async function touch(uid) {
    await sb.from('profiles').update({ last_seen_at: new Date().toISOString() }).eq('id', uid);
  }
  // jednom po učitavanju stranice, i kad je zovu i stranica i widget
  async function track(m) {
    if (!sb || !m || !m.profile || m.profile.banned || tracked) return;
    tracked = true;
    const uid = m.user.id;
    touch(uid);
    sb.from('page_views').insert({ path: (location.pathname + location.hash).slice(0, 300) }).then(() => {});
    clearInterval(beatTimer);
    beatTimer = setInterval(() => { if (document.visibilityState === 'visible') touch(uid); }, 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') touch(uid); });
  }

  async function signOut() {
    await sb.auth.signOut();
    location.href = RACUN;
  }

  // ---------- navigacija u headeru ----------
  async function unreadCount(uid) {
    const { count } = await sb.from('messages').select('id', { count: 'exact', head: true })
      .eq('recipient_id', uid).is('read_at', null);
    return count || 0;
  }

  function nav(el, m, active) {
    el.replaceChildren();
    if (!m) {
      el.append(h('a', { class: 'kbtn' + (active === 'racun' ? ' on' : ''), href: RACUN }, 'Prijava'));
      return;
    }
    const chatBadge = h('span', { class: 'badge', hidden: true });
    el.append(
      h('a', { class: 'kbtn' + (active === 'racun' ? ' on' : ''), href: RACUN, title: 'Moj račun' }, '@' + m.profile.username),
      h('a', { class: 'kbtn' + (active === 'chat' ? ' on' : ''), href: RACUN + 'chat.html' }, 'Chat', chatBadge)
    );
    if (isStaff(m.profile)) {
      el.append(h('a', { class: 'kbtn' + (active === 'admin' ? ' on' : ''), href: RACUN + 'admin.html' }, 'Panel'));
    }
    el.append(h('button', { class: 'kbtn', type: 'button', onclick: signOut }, 'Odjava'));
    unreadCount(m.user.id).then(n => { if (n) { chatBadge.textContent = n > 99 ? '99+' : n; chatBadge.hidden = false; } });
    return chatBadge;
  }

  function notConfigured(view) {
    view.replaceChildren(
      h('h1', {}, 'Supabase nije podešen'),
      h('p', { class: 'muted' }, 'Upiši Publishable key u assets/js/supabase-config.js, pa osvježi stranicu.')
    );
  }

  // ko je online na sajtu (Realtime Presence) – jedan kanal po stranici, dijele ga widget i panel
  let presCh = null, onlineSet = new Set();
  const presSubs = new Set();
  function presence(uid, username, cb) {
    if (!sb || !uid) return;
    if (cb) { presSubs.add(cb); cb(onlineSet); }
    if (presCh) return;
    presCh = sb.channel('site-online', { config: { presence: { key: uid } } });
    presCh.on('presence', { event: 'sync' }, () => {
      onlineSet = new Set(Object.keys(presCh.presenceState()));
      presSubs.forEach(f => f(onlineSet));
    }).subscribe(st => { if (st === 'SUBSCRIBED') presCh.track({ u: username }); });
  }

  // jedan zajednički upit za profil po učitavanju (stranica i widget ga dijele)
  let mePromise = null;
  const meOnce = () => (mePromise = mePromise || me());
  if (sb) sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT' || ev === 'USER_UPDATED') mePromise = null; });

  window.Bash = { sb, configured, PERMS, ROLES, STAFF, hasRole, isStaff, h, toast, ago, dateTime, isOnline, name, errText, me, meOnce, presence, can, safeNext, requireLogin, track, signOut, nav, notConfigured, RACUN };
})();
