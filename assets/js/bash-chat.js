/* bashlab · chat widget „Postavi upit" + obavještenja, na svakoj stranici.
   Ubaci jednom na stranicu:  <script src="/assets/js/bash-chat.js" defer></script>
   Sam učitava supabase-js, config i auth.js ako ih stranica nema.
   Sve je u Shadow DOM-u, pa ne dira stil stranice niti stranica njega. */
(function () {
  'use strict';
  if (window.__bashChat || window.top !== window.self) return;
  window.__bashChat = true;
  const ME_SRC = document.currentScript && document.currentScript.src;
  const BASE = new URL('../../', ME_SRC || location.href).href;
  const AUTH_V = '3';

  const load = src => new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.onload = res; s.onerror = () => rej(new Error('load ' + src));
    document.head.append(s);
  });
  async function deps() {
    if (!window.supabase) await load(BASE + 'assets/vendor/supabase-js-2.120.0.min.js');
    if (!window.BASH_SUPABASE) await load(BASE + 'assets/js/supabase-config.js?v=1');
    if (!window.Bash) await load(BASE + 'assets/js/auth.js?v=' + AUTH_V);
  }

  // ---------- stil (glassmorphism) ----------
  const CSS = `
:host{all:initial}
*{box-sizing:border-box;margin:0;padding:0}
.w{--g:#7cff01;--t:#f2f5f3;--t2:#aab3b9;--t3:#76818a;--gb:rgba(255,255,255,.16);
  --glass:rgba(18,23,29,.42);--blur:blur(22px) saturate(170%);
  font:14px/1.45 Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--t);-webkit-font-smoothing:antialiased}
button{font:inherit;color:inherit;cursor:pointer;background:none;border:0}
a{color:inherit;text-decoration:none}
[hidden]{display:none!important}
.glass{background:var(--glass);border:1px solid var(--gb);backdrop-filter:var(--blur);-webkit-backdrop-filter:var(--blur);
  box-shadow:0 24px 60px -24px rgba(0,0,0,.75),inset 0 1px 0 rgba(255,255,255,.12)}

/* dugme */
.fab{position:fixed;right:20px;bottom:20px;display:flex;align-items:center;gap:10px;padding:6px 18px 6px 6px;border-radius:999px;
  transition:transform .35s cubic-bezier(.2,.8,.2,1),box-shadow .3s,opacity .25s}
.fab:hover{transform:translateY(-2px);box-shadow:0 28px 60px -22px rgba(0,0,0,.85),0 0 0 4px rgba(255,255,255,.04),inset 0 1px 0 rgba(255,255,255,.18)}
.fab .ic{width:42px;height:42px;border-radius:14px;display:grid;place-items:center;flex:none;background:linear-gradient(160deg,rgba(255,255,255,.2),rgba(255,255,255,.04));border:1px solid rgba(255,255,255,.28);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),inset 0 -6px 14px rgba(124,255,1,.12),0 8px 22px -8px rgba(124,255,1,.55);}
.fab .ic svg{width:28px;height:28px;filter:drop-shadow(0 0 6px rgba(124,255,1,.35))}
.fab .lbl{font-weight:600;font-size:14.5px;letter-spacing:.1px;white-space:nowrap}
.fab .bd,.uitem .bd{min-width:20px;height:20px;padding:0 6px;border-radius:10px;background:#ff3b5c;color:#fff;font:700 11px/20px ui-monospace,monospace;text-align:center}
.fab .bd{position:absolute;top:-4px;left:34px;box-shadow:0 0 0 2px rgba(10,12,15,.8)}
.fab.open .lbl{display:none}
.fab.open{padding:6px}

/* panel */
.panel{position:fixed;right:20px;bottom:84px;width:370px;height:min(580px,calc(100vh - 120px));border-radius:24px;display:flex;flex-direction:column;overflow:hidden;
  transform-origin:bottom right;animation:pop .32s cubic-bezier(.2,.8,.2,1)}
@keyframes pop{from{opacity:0;transform:translateY(12px) scale(.96)}to{opacity:1;transform:none}}
.ph{display:flex;align-items:center;gap:10px;padding:14px 14px 12px 16px;border-bottom:1px solid rgba(255,255,255,.08)}
.ph .tt{flex:1;min-width:0}
.ph b{display:block;font-size:15.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ph small{color:var(--t2);font-size:12px}
.ib{width:32px;height:32px;border-radius:10px;display:grid;place-items:center;color:var(--t2);flex:none}
.ib:hover{background:rgba(255,255,255,.08);color:var(--t)}
.pb{flex:1;min-height:0;display:flex;flex-direction:column}
.search{margin:10px 12px 6px;padding:9px 12px;border-radius:12px;border:1px solid var(--gb);background:rgba(0,0,0,.22);color:var(--t);font:inherit;outline:none}
.search:focus{border-color:rgba(124,255,1,.5)}
.seg{display:flex;gap:4px;margin:4px 12px 6px;padding:3px;border-radius:12px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08)}
.seg button{flex:1;padding:6px;border-radius:9px;font-size:12.5px;font-weight:600;color:var(--t2)}
.seg button.on{background:rgba(124,255,1,.12);color:var(--g)}
.list{flex:1;overflow-y:auto;padding:2px 6px 8px;scrollbar-width:thin}
.uitem{width:100%;display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:14px;text-align:left}
.uitem:hover{background:rgba(255,255,255,.06)}
.av{position:relative;width:38px;height:38px;border-radius:50%;flex:none;display:grid;place-items:center;font-weight:700;font-size:15px;color:#0b0f12;
  background:linear-gradient(135deg,#b8ff6a,#39ff88)}
.av.off{background:linear-gradient(135deg,#55606a,#3a434b);color:#dfe5e1}
.av i{position:absolute;right:-1px;bottom:-1px;width:11px;height:11px;border-radius:50%;background:#5b656e;border:2px solid #12171d}
.av i.on{background:var(--g);box-shadow:0 0 8px var(--g)}
.who{flex:1;min-width:0}
.who b{display:flex;align-items:center;gap:6px;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.who small{display:block;color:var(--t3);font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.role{font:700 9.5px/1 ui-monospace,monospace;letter-spacing:.4px;text-transform:uppercase;padding:3px 6px;border-radius:6px;border:1px solid}
.role.admin{color:#ffcf5c;border-color:rgba(255,207,92,.5)}
.role.dev{color:#5cc8ff;border-color:rgba(92,200,255,.5)}
.role.announcer{color:#d48cff;border-color:rgba(212,140,255,.5)}
.sec{padding:10px 12px 4px;font:600 10.5px ui-monospace,monospace;letter-spacing:.8px;color:var(--t3);text-transform:uppercase}
.empty{color:var(--t3);text-align:center;padding:28px 16px;font-size:13px}
.foot{display:flex;gap:8px;padding:10px 12px;border-top:1px solid rgba(255,255,255,.08)}
.btn{flex:1;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:10px 14px;border-radius:999px;font-weight:600;font-size:13px;
  border:1px solid rgba(255,255,255,.18);background:linear-gradient(180deg,rgba(255,255,255,.1),rgba(255,255,255,.02))}
.btn:hover{border-color:rgba(255,255,255,.34)}
.btn.pri{color:var(--g);border-color:rgba(124,255,1,.45);background:linear-gradient(180deg,rgba(124,255,1,.12),rgba(124,255,1,.03))}
.guest{flex:1;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;padding:24px;gap:16px}
.guest .big{width:64px;height:64px;border-radius:20px;display:grid;place-items:center;background:linear-gradient(160deg,rgba(255,255,255,.2),rgba(255,255,255,.04));border:1px solid rgba(255,255,255,.28);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),inset 0 -6px 14px rgba(124,255,1,.12),0 8px 22px -8px rgba(124,255,1,.55)}
.guest .big svg{width:40px;height:40px}
.guest p{color:var(--t2);max-width:260px}
.auth{flex:1;overflow-y:auto;padding:14px 16px 16px;display:flex;flex-direction:column;gap:10px}
.auth .hello{display:flex;align-items:center;gap:12px;margin-bottom:2px}
.auth .hello .big{width:46px;height:46px;border-radius:15px;display:grid;place-items:center;flex:none;background:linear-gradient(160deg,rgba(255,255,255,.2),rgba(255,255,255,.04));border:1px solid rgba(255,255,255,.28);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),inset 0 -6px 14px rgba(124,255,1,.12),0 8px 22px -8px rgba(124,255,1,.55)}
.auth .hello .big svg{width:30px;height:30px}
.auth .hello p{color:var(--t2);font-size:13px}
.auth label{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600;color:var(--t2)}
.auth input[type=text],.auth input[type=email],.auth input[type=password]{padding:10px 12px;border-radius:12px;border:1px solid var(--gb);background:rgba(0,0,0,.25);color:var(--t);font:inherit;font-weight:400;outline:none}
.auth input:focus{border-color:rgba(124,255,1,.5)}
.auth small{color:var(--t3);font-weight:400;font-size:11px}
.auth .chk{flex-direction:row;align-items:flex-start;gap:8px;font-weight:400;font-size:12px}
.auth details{font-size:12px;color:var(--t2);border:1px solid rgba(255,255,255,.1);border-radius:10px;padding:6px 10px}
.auth details p{margin-top:4px;line-height:1.45}
.auth summary{cursor:pointer;font-weight:600}
.auth .btn{flex:none;width:100%}
.auth .gbtn{background:rgba(255,255,255,.92);color:#1f1f1f;border-color:#fff}
.auth .gicon{width:16px;height:16px}
.auth .or{display:flex;align-items:center;gap:8px;color:var(--t3);font-size:11px}
.auth .or::before,.auth .or::after{content:"";flex:1;height:1px;background:rgba(255,255,255,.12)}
.auth .link{color:var(--g);font-size:12px;text-align:center;cursor:pointer}
.auth .done{text-align:center;padding:24px 8px;color:var(--t2)}
.auth .done b{display:block;color:var(--t);font-size:16px;margin-bottom:6px}
.guest .row{display:flex;gap:8px;width:100%}

/* razgovor */
.msgs{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:5px;scrollbar-width:thin}
.m{max-width:80%;padding:8px 12px;border-radius:18px;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.1);align-self:flex-start;white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px}
.m.me{align-self:flex-end;background:linear-gradient(135deg,rgba(124,255,1,.2),rgba(57,255,136,.12));border-color:rgba(124,255,1,.32)}
.m time{display:block;font:10px ui-monospace,monospace;color:var(--t3);margin-top:2px;text-align:right}
.day{align-self:center;font:10.5px ui-monospace,monospace;color:var(--t3);margin:6px 0}
.compose{display:flex;gap:8px;align-items:flex-end;padding:10px;border-top:1px solid rgba(255,255,255,.08)}
.compose textarea{flex:1;resize:none;height:42px;max-height:120px;padding:10px 13px;border-radius:16px;border:1px solid var(--gb);background:rgba(0,0,0,.25);color:var(--t);font:inherit;outline:none}
.compose textarea:focus{border-color:rgba(124,255,1,.5)}
.send{width:42px;height:42px;border-radius:14px;display:grid;place-items:center;flex:none;color:#0b0f12;background:linear-gradient(160deg,#b8ff6a,#39ff88);box-shadow:inset 0 1px 0 rgba(255,255,255,.5),0 8px 20px -8px rgba(124,255,1,.7)}
.send:disabled{opacity:.5}
.send svg{width:18px;height:18px}
.note{color:var(--t3);font-size:12px;text-align:center;padding:8px}

/* obavještenja */
.anns{position:fixed;top:84px;left:50%;transform:translateX(-50%);width:min(560px,calc(100vw - 24px));display:flex;flex-direction:column;gap:8px;pointer-events:none}
.ann{pointer-events:auto;display:flex;gap:12px;align-items:flex-start;padding:12px 12px 12px 16px;border-radius:18px;border-left:3px solid #5cc8ff;animation:drop .45s cubic-bezier(.2,.8,.2,1)}
.ann.success{border-left-color:var(--g)}
.ann.warn{border-left-color:#ffcf5c}
.ann .tx{flex:1;min-width:0}
.ann b{display:block;font-size:14.5px}
.ann p{color:var(--t2);font-size:13px;white-space:pre-wrap;margin-top:2px}
@keyframes drop{from{opacity:0;transform:translateY(-10px)}to{opacity:1;transform:none}}

.toast{position:fixed;right:20px;bottom:84px;max-width:300px;padding:10px 14px;border-radius:14px;font-size:13px;animation:drop .3s ease}
.toast.bad{border-color:rgba(255,120,120,.5);color:#ffb3b3}
@media (max-width:1600px){
  .fab{padding:6px;gap:0}
  .fab .lbl{display:none}
}
@media (max-width:560px){
  .toast{right:12px;left:12px;bottom:72px;max-width:none}
  .fab{right:12px;bottom:12px;padding:5px;gap:0}
  .fab .lbl{display:none}
  .fab .ic{width:40px;height:40px;border-radius:999px}
  .fab.away{transform:translateY(24px) scale(.9);opacity:0;pointer-events:none}
  .panel{right:8px;left:8px;width:auto;bottom:72px;height:min(72vh,calc(100vh - 96px))}
  .anns{top:70px}
}
@media (prefers-reduced-motion:reduce){.panel,.ann{animation:none}}
`;

  // ikonica: oblačić s talasom (u stilu messengera)
  const ICON = '<svg viewBox="0 0 64 64" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M29 18v10.5L18.6 46.3Q16.6 52 22.4 52H41.6Q47.4 52 45.4 46.3L35 28.5V18M26 18h12" stroke="#f5f5f7" stroke-width="3.4"/><path d="M22.6 41h18.8" stroke="rgba(124,255,1,.35)" stroke-width="7"/><path d="M25.5 39.5l4 3-4 3M31 45.3h7" stroke="#7cff01" stroke-width="3.4"/><circle cx="44" cy="14" r="3.2" fill="#7cff01"/><circle cx="50" cy="22" r="2" fill="rgba(124,255,1,.6)"/></svg>';
  const SEND = '<svg viewBox="0 0 24 24" fill="#0b0f12" aria-hidden="true"><path d="M3.4 20.4l17.4-7.5c.8-.4.8-1.5 0-1.8L3.4 3.6c-.7-.3-1.4.3-1.2 1l1.9 6.4 8.4 1-8.4 1-1.9 6.4c-.2.7.5 1.3 1.2 1z"/></svg>';
  const X = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const BACK = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  const GEAR = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';

  async function start() {
    try { await deps(); } catch (e) { return; }
    const B = window.Bash;
    if (!B || !B.sb) return;
    const sb = B.sb, h = B.h;

    // ---------- DOM ----------
    const host = document.createElement('bash-chat');
    host.style.cssText = 'position:fixed;inset:auto;z-index:2147483000;';
    const root = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style'); style.textContent = CSS;
    const w = h('div', { class: 'w' });
    const anns = h('div', { class: 'anns', role: 'region', 'aria-label': 'Obavještenja' });
    const fab = h('button', { class: 'fab glass', type: 'button', 'aria-expanded': 'false', 'aria-label': 'Otvori chat' });
    const fabIc = h('span', { class: 'ic' }); fabIc.innerHTML = ICON;
    const fabLbl = h('span', { class: 'lbl' }, 'Postavi upit');
    const fabBd = h('span', { class: 'bd', hidden: true });
    fab.append(fabIc, fabLbl, fabBd);
    const panel = h('section', { class: 'panel glass', hidden: true, role: 'dialog', 'aria-label': 'Chat' });
    w.append(anns, panel, fab);
    root.append(style, w);
    document.body.append(host);

    let toastEl = null;
    function toast(msg, bad) {
      if (toastEl) toastEl.remove();
      toastEl = h('div', { class: 'toast glass' + (bad ? ' bad' : ''), role: 'status' }, msg);
      w.append(toastEl);
      const el = toastEl; setTimeout(() => el.remove(), bad ? 4200 : 2800);
    }
    // ne prekidaj korisnika dok kuca
    const typing = () => { const a = root.activeElement; return !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'); };
    const softRender = () => { if (!typing()) render(); };
    const icon = (svg, label, onclick) => { const b = h('button', { class: 'ib', type: 'button', 'aria-label': label, title: label, onclick }); b.innerHTML = svg; return b; };

    // ---------- stanje ----------
    let settings = { chat_enabled: true, chat_title: 'Postavi upit', chat_guest_text: 'Prijavi se ili napravi nalog da nam pošalješ poruku.' };
    let m = null, meId = null;
    let users = [];
    let online = new Set();
    const unread = new Map(), lastAt = new Map();
    let view = 'list', seg = 'online', query = '', active = null, shown = [];

    const isOn = u => online.has(u.id) || B.isOnline(u);
    const initial = u => (B.name(u)[0] || '?').toUpperCase();
    const roleTag = u => u.role && u.role !== 'user' ? h('span', { class: 'role ' + u.role }, B.ROLES[u.role] || u.role) : null;

    function setBadge() {
      let n = 0; unread.forEach(v => { n += v; });
      fabBd.textContent = n > 99 ? '99+' : n;
      fabBd.hidden = !n;
    }

    // ---------- obavještenja ----------
    const DKEY = 'bash-ann-hidden';
    const hidden = () => { try { return JSON.parse(localStorage.getItem(DKEY) || '[]'); } catch (e) { return []; } };
    async function loadAnns() {
      const { data } = await sb.from('announcements').select('id, title, body, level, created_at')
        .eq('active', true).order('created_at', { ascending: false }).limit(5);
      const hid = hidden();
      const list = (data || []).filter(a => !hid.includes(a.id)).slice(0, 2);
      anns.replaceChildren(...list.map(a => {
        const close = icon(X, 'Zatvori', () => {
          localStorage.setItem(DKEY, JSON.stringify([...hidden(), a.id].slice(-50)));
          card.remove();
        });
        const card = h('div', { class: 'ann glass ' + a.level },
          h('div', { class: 'tx' }, h('b', {}, a.title), a.body ? h('p', {}, a.body) : null), close);
        return card;
      }));
    }

    // ---------- podaci ----------
    async function loadSettings() {
      const { data } = await sb.from('site_settings').select('key, value');
      (data || []).forEach(r => { settings[r.key] = r.value; });
      fabLbl.textContent = settings.chat_title || 'Postavi upit';
    }
    async function loadUsers() {
      const { data } = await sb.from('profiles')
        .select('id, username, display_name, last_seen_at, banned, role').neq('id', meId).order('username');
      users = data || [];
    }
    async function loadMeta() {
      const { data } = await sb.from('messages').select('sender_id, recipient_id, created_at, read_at')
        .or(`sender_id.eq.${meId},recipient_id.eq.${meId}`)
        .order('created_at', { ascending: false }).limit(1000);
      unread.clear(); lastAt.clear();
      for (const r of data || []) {
        const other = r.sender_id === meId ? r.recipient_id : r.sender_id;
        if (!lastAt.has(other)) lastAt.set(other, r.created_at);
        if (r.recipient_id === meId && !r.read_at) unread.set(other, (unread.get(other) || 0) + 1);
      }
      setBadge();
    }

    // ---------- prikaz ----------
    function header(title, sub, left) {
      const right = [];
      if (m && B.isStaff(m.profile)) {
        const a = h('a', { class: 'ib', href: B.RACUN + 'admin.html', title: 'Kontrol panel', 'aria-label': 'Kontrol panel' });
        a.innerHTML = GEAR; right.push(a);
      }
      right.push(icon(X, 'Zatvori', toggle));
      return h('div', { class: 'ph' }, left || null, h('div', { class: 'tt' }, h('b', {}, title), sub ? h('small', {}, sub) : null), ...right);
    }

    function render() {
      if (panel.hidden) return;
      if (!m) return renderGuest();
      if (view === 'conv' && active) return renderConv();
      renderList();
    }

    let authMode = 'login', googleOn = false;
    fetch(window.BASH_SUPABASE.url + '/auth/v1/settings', { headers: { apikey: window.BASH_SUPABASE.key } })
      .then(r => r.ok ? r.json() : null).then(j => { googleOn = !!(j && j.external && j.external.google); }).catch(() => {});
    const GLOGO = '<svg class="gicon" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.2C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.9l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg>';
    const herePage = () => location.origin + location.pathname + location.search;

    function renderGuest(doneMsg) {
      const big = h('div', { class: 'big' }); big.innerHTML = ICON;
      const box = h('div', { class: 'auth' });
      const tabs = h('div', { class: 'seg', role: 'tablist', style: 'margin:0' },
        [['login', 'Prijava'], ['register', 'Novi nalog']].map(([k, t]) =>
          h('button', { type: 'button', role: 'tab', class: authMode === k ? 'on' : '', 'aria-selected': String(authMode === k), onclick: () => { authMode = k; renderGuest(); } }, t)));
      if (doneMsg) {
        box.append(h('div', { class: 'done' }, h('b', {}, 'Provjeri e-mail'), doneMsg));
      } else {
        box.append(h('div', { class: 'hello' }, big, h('p', {}, settings.chat_guest_text || '')), tabs);
        if (googleOn) {
          const g = h('button', { class: 'btn gbtn', type: 'button', onclick: async () => {
            const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: herePage() } });
            if (error) toast(B.errText(error), true);
          } });
          g.innerHTML = GLOGO; g.append(authMode === 'register' ? ' Napravi nalog preko Googlea' : ' Nastavi s Googleom');
          box.append(g, h('div', { class: 'or' }, 'ili e-mailom'));
        }
        const f = h('form', { class: 'auth', style: 'padding:0;overflow:visible' });
        const user = h('input', { type: 'text', name: 'username', autocomplete: 'username', required: true, minlength: 3, maxlength: 24, pattern: '[A-Za-z0-9_.]{3,24}' });
        const email = h('input', { type: 'email', name: 'email', autocomplete: 'email', required: true });
        const pass = h('input', { type: 'password', name: 'password', autocomplete: authMode === 'register' ? 'new-password' : 'current-password', required: true, minlength: authMode === 'register' ? 8 : null });
        const submit = h('button', { class: 'btn pri', type: 'submit' }, authMode === 'register' ? 'Napravi nalog' : 'Prijavi se');
        if (authMode === 'register') {
          f.append(
            h('label', {}, 'Korisničko ime', user, h('small', {}, '3–24 znaka: slova, brojevi, _ i tačka')),
            h('label', {}, 'E-mail', email),
            h('label', {}, 'Lozinka', pass, h('small', {}, 'Najmanje 8 znakova')),
            h('details', {}, h('summary', {}, 'Šta se čuva o meni?'),
              h('p', {}, 'Nalog koristi Supabase. Čuvaju se e-mail, lozinka (samo kao hash), korisničko ime, uloga, zadnja aktivnost, IP adresa i uređaj prijave te koje stranice sajta otvaraš dok si prijavljen. Privatne poruke vide samo pošiljalac i primalac. IP adrese i aktivnost vidi samo admin.')),
            h('label', { class: 'chk' }, h('input', { type: 'checkbox', required: true }), h('span', {}, 'Razumijem kako se moji podaci čuvaju.')),
            submit);
        } else {
          f.append(h('label', {}, 'E-mail', email), h('label', {}, 'Lozinka', pass), submit,
            h('a', { class: 'link', href: B.RACUN + '?mode=forgot' }, 'Zaboravljena lozinka?'));
        }
        f.addEventListener('submit', async e => {
          e.preventDefault();
          submit.disabled = true;
          let res;
          if (authMode === 'register') {
            res = await sb.auth.signUp({ email: email.value.trim(), password: pass.value,
              options: { data: { username: user.value.trim() }, emailRedirectTo: herePage() } });
          } else {
            res = await sb.auth.signInWithPassword({ email: email.value.trim(), password: pass.value });
          }
          submit.disabled = false;
          if (res.error) return toast(B.errText(res.error), true);
          if (authMode === 'register' && !res.data.session) {
            renderGuest('Poslali smo link za potvrdu na ' + email.value.trim() + '. Klikni ga i vratićeš se ovdje, već prijavljen.');
          }
          // kad prijava uspije, onAuthStateChange ispod učita korisnike
        });
        box.append(f);
      }
      panel.replaceChildren(header(settings.chat_title || 'Postavi upit', 'bashlab chat'), box);
      const first = box.querySelector('input'); if (first) setTimeout(() => first.focus(), 30);
    }

    function userItem(u) {
      const n = unread.get(u.id) || 0;
      return h('button', { class: 'uitem', type: 'button', onclick: () => openConv(u) },
        h('span', { class: 'av' + (isOn(u) ? '' : ' off') }, initial(u), h('i', { class: isOn(u) ? 'on' : '' })),
        h('span', { class: 'who' }, h('b', {}, B.name(u), roleTag(u)),
          h('small', {}, '@' + u.username + ' · ' + (isOn(u) ? 'online' : B.ago(u.last_seen_at)))),
        n ? h('span', { class: 'bd' }, n) : null);
    }

    function renderList() {
      const f = query.trim().toLowerCase();
      const match = u => !f || u.username.toLowerCase().includes(f) || (u.display_name || '').toLowerCase().includes(f);
      const byRecent = (a, b) => (lastAt.get(b.id) || '').localeCompare(lastAt.get(a.id) || '') || a.username.localeCompare(b.username);
      const on = users.filter(u => isOn(u) && match(u)).sort(byRecent);
      const convs = users.filter(u => lastAt.has(u.id) && match(u)).sort(byRecent);
      const all = users.filter(match).sort((a, b) => (isOn(b) - isOn(a)) || byRecent(a, b));
      const pick = seg === 'online' ? on : seg === 'chats' ? convs : all;

      const search = h('input', { class: 'search', type: 'search', placeholder: 'Traži korisnika…', value: query, 'aria-label': 'Traži korisnika' });
      search.addEventListener('input', () => { query = search.value; renderListBody(); search.focus(); });
      const segs = h('div', { class: 'seg', role: 'tablist' },
        [['online', `Online (${users.filter(isOn).length})`], ['chats', 'Razgovori'], ['all', `Svi (${users.length})`]].map(([k, t]) =>
          h('button', { type: 'button', role: 'tab', class: seg === k ? 'on' : '', 'aria-selected': String(seg === k), onclick: () => { seg = k; render(); } }, t)));
      const list = h('div', { class: 'list' });
      const fill = arr => {
        list.replaceChildren(...arr.map(userItem));
        if (!arr.length) list.append(h('div', { class: 'empty' },
          seg === 'online' ? 'Niko drugi trenutno nije online.' : seg === 'chats' ? 'Još nemaš razgovora. Izaberi nekoga u „Svi".' : 'Nema korisnika.'));
      };
      fill(pick);
      function renderListBody() {
        const ff = query.trim().toLowerCase();
        const mm = u => !ff || u.username.toLowerCase().includes(ff) || (u.display_name || '').toLowerCase().includes(ff);
        fill((seg === 'online' ? users.filter(isOn) : seg === 'chats' ? users.filter(u => lastAt.has(u.id)) : users).filter(mm).sort(byRecent));
      }
      panel.replaceChildren(
        header(settings.chat_title || 'Postavi upit', '@' + m.profile.username + (B.can(m.profile, 'chat') ? '' : ' · samo čitanje')),
        h('div', { class: 'pb' }, search, segs, list));
    }

    function dayLabel(ts) {
      const d = new Date(ts), t = new Date(), y = new Date(); y.setDate(t.getDate() - 1);
      if (d.toDateString() === t.toDateString()) return 'Danas';
      if (d.toDateString() === y.toDateString()) return 'Jučer';
      return d.toLocaleDateString('bs-BA', { day: 'numeric', month: 'long' });
    }
    function msgNode(r) {
      const mine = r.sender_id === meId;
      const t = new Date(r.created_at).toLocaleTimeString('bs-BA', { hour: '2-digit', minute: '2-digit' });
      return h('div', { class: 'm' + (mine ? ' me' : ''), 'data-id': r.id }, r.body, h('time', {}, t + (mine ? (r.read_at ? ' ✓✓' : ' ✓') : '')));
    }
    let msgsEl = null;
    function paintMsgs() {
      if (!msgsEl) return;
      const nodes = []; let last = '';
      for (const r of shown) {
        const d = dayLabel(r.created_at);
        if (d !== last) { nodes.push(h('div', { class: 'day' }, d)); last = d; }
        nodes.push(msgNode(r));
      }
      if (!shown.length) nodes.push(h('div', { class: 'empty' }, 'Napiši prvu poruku za ' + B.name(active) + '.'));
      msgsEl.replaceChildren(...nodes);
      msgsEl.scrollTop = msgsEl.scrollHeight;
    }

    function renderConv() {
      const u = active;
      msgsEl = h('div', { class: 'msgs', 'aria-live': 'polite' }, h('div', { class: 'empty' }, 'Učitavam…'));
      const canSend = B.can(m.profile, 'chat') && !u.banned;
      const ta = h('textarea', { maxlength: 2000, placeholder: 'Napiši poruku…', 'aria-label': 'Poruka' });
      const sendBtn = h('button', { class: 'send', type: 'submit', 'aria-label': 'Pošalji' }); sendBtn.innerHTML = SEND;
      const form = h('form', { class: 'compose' }, ta, sendBtn);
      async function send() {
        const text = ta.value.trim();
        if (!text) return;
        sendBtn.disabled = true;
        const { data, error } = await sb.from('messages').insert({ recipient_id: u.id, body: text }).select().single();
        sendBtn.disabled = false;
        if (error) return toast(B.errText(error), true);
        ta.value = ''; ta.style.height = '';
        if (!shown.some(r => r.id === data.id)) { shown.push(data); paintMsgs(); }
        lastAt.set(u.id, data.created_at);
        ta.focus();
      }
      form.addEventListener('submit', e => { e.preventDefault(); send(); });
      ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
      ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 120) + 'px'; });

      panel.replaceChildren(
        header(B.name(u), (isOn(u) ? 'online' : 'viđen ' + B.ago(u.last_seen_at)) + ' · @' + u.username,
          icon(BACK, 'Nazad', () => { view = 'list'; active = null; msgsEl = null; render(); })),
        h('div', { class: 'pb' }, msgsEl,
          canSend ? form : h('div', { class: 'note' }, u.banned ? 'Ovaj korisnik je blokiran.' : 'Nemaš dozvolu za slanje poruka.')));
      if (canSend) setTimeout(() => ta.focus(), 50);
    }

    async function openConv(u) {
      active = u; view = 'conv'; shown = [];
      render();
      const { data, error } = await sb.from('messages').select('*')
        .or(`and(sender_id.eq.${meId},recipient_id.eq.${u.id}),and(sender_id.eq.${u.id},recipient_id.eq.${meId})`)
        .order('created_at', { ascending: false }).limit(100);
      if (active !== u) return;
      if (error) return toast(B.errText(error), true);
      shown = data.reverse();
      paintMsgs();
      markRead(u.id);
    }

    async function markRead(uid) {
      if (!unread.get(uid)) return;
      unread.delete(uid); setBadge();
      await sb.from('messages').update({ read_at: new Date().toISOString() })
        .eq('recipient_id', meId).eq('sender_id', uid).is('read_at', null);
    }

    function toggle() {
      const open = panel.hidden;
      panel.hidden = !open;
      fab.classList.toggle('open', open);
      fab.setAttribute('aria-expanded', String(open));
      fab.setAttribute('aria-label', open ? 'Zatvori chat' : 'Otvori chat');
      if (open) {
        render();
        if (view === 'conv' && active) openConv(active);
      }
    }
    fab.addEventListener('click', toggle);
    // na telefonu: skrolaš prema dolje → dugme se skloni, prema gore → vrati se
    const lastY = new WeakMap();
    window.addEventListener('scroll', e => {
      const n = e.target === document ? document.scrollingElement : e.target; if (!n || !panel.hidden) return;
      const y = n.scrollTop, d = y - (lastY.get(n) || 0); if (Math.abs(d) < 6) return;
      lastY.set(n, y); fab.classList.toggle('away', d > 0 && y > 80);
    }, { passive: true, capture: true });

    // podigni dugme iznad donjih traka aplikacije (navigacija, polje za poruku…)
    const ME_TAG = document.querySelector('script[src*="bash-chat.js"]');
    const fixedBottom = ME_TAG && ME_TAG.dataset.bottom;
    function liftAboveBars() {
      let lift = 0;
      if (fixedBottom) lift = +fixedBottom || 0;
      else {
        const vh = window.innerHeight, vw = window.innerWidth;
        const probes = [[vw - 40, vh - 12], [vw - 120, vh - 12], [vw - 40, vh - 40], [vw / 2, vh - 8]];
        for (const [x, y] of probes) {
          for (const el of document.elementsFromPoint(x, y)) {
            if (el === host || el === document.body || el === document.documentElement) continue;
            let n = el;
            while (n && n !== document.body) {
              const cs = getComputedStyle(n);
              if (cs.position === 'fixed' || cs.position === 'sticky') {
                const r = n.getBoundingClientRect();
                if (r.bottom >= vh - 28 && r.height < vh * 0.4 && r.width > 120) lift = Math.max(lift, vh - r.top);
                break;
              }
              n = n.parentElement;
            }
          }
        }
      }
      const base = window.innerWidth <= 560 ? 12 : 20;
      fab.style.bottom = (base + lift) + 'px';
      panel.style.bottom = (base + lift + 64) + 'px';
      if (lift) panel.style.maxHeight = `calc(100vh - ${base + lift + 140}px)`;
      anns.dataset.lift = lift;
    }
    liftAboveBars();
    window.addEventListener('resize', liftAboveBars);
    [800, 2500, 6000].forEach(t => setTimeout(liftAboveBars, t));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) toggle(); });

    // ---------- start ----------
    await loadSettings();
    loadAnns();
    m = await B.meOnce();
    if (m && (!m.profile || m.profile.banned)) m = null;
    const staff = m && B.isStaff(m.profile);
    if (settings.chat_enabled === false && !staff) { fab.hidden = true; return; }
    // na stranici s punim chatom widget nije potreban
    if (/\/racun\/chat\.html$/.test(location.pathname)) fab.hidden = true;
    let userStarted = false;
    sb.auth.onAuthStateChange((ev) => {
      if (ev === 'SIGNED_IN' && !userStarted) {
        setTimeout(async () => {
          const mm = await B.me();
          if (!mm || !mm.profile || mm.profile.banned || userStarted) return;
          m = mm;
          await startUser();
          toast('Dobro došao, ' + B.name(m.profile) + '!');
          if (panel.hidden) toggle(); else render();
        }, 0);
      }
      if (ev === 'SIGNED_OUT') { m = null; meId = null; render(); }
    });
    if (m) await startUser();

    async function startUser() {
    if (userStarted) return;
    userStarted = true;
    meId = m.user.id;
    B.track(m);
    await Promise.all([loadUsers(), loadMeta()]);

    // ko je online (Realtime Presence) – svi prijavljeni na bilo kojoj stranici
    B.presence(meId, m.profile.username, set => {
      online = new Set([...set].filter(id => id !== meId));
      if (view === 'list') softRender();
    });

    // nove poruke i potvrde čitanja
    sb.channel('widget-' + meId)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `recipient_id=eq.${meId}` }, async ({ new: r }) => {
        lastAt.set(r.sender_id, r.created_at);
        if (!users.some(u => u.id === r.sender_id)) await loadUsers();
        const viewing = !panel.hidden && view === 'conv' && active && active.id === r.sender_id;
        if (viewing) { shown.push(r); paintMsgs(); }
        unread.set(r.sender_id, (unread.get(r.sender_id) || 0) + 1);
        if (viewing && document.visibilityState === 'visible') markRead(r.sender_id);
        else {
          const u = users.find(x => x.id === r.sender_id);
          if (panel.hidden) toast('Nova poruka od ' + B.name(u));
        }
        setBadge();
        if (view === 'list') softRender();
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `sender_id=eq.${meId}` }, ({ new: r }) => {
        const i = shown.findIndex(x => x.id === r.id);
        if (i >= 0) { shown[i] = r; paintMsgs(); }
      })
      .subscribe();

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && !panel.hidden && view === 'conv' && active) markRead(active.id);
    });
    setInterval(async () => { await loadUsers(); if (!panel.hidden && view === 'list') softRender(); }, 60 * 1000);

    // link #chat=<id> otvara razgovor (npr. iz kontrol panela)
    const want = (location.hash.match(/^#chat=([0-9a-f-]{36})$/) || [])[1];
    const target = want && users.find(u => u.id === want);
    if (target) { toggle(); openConv(target); }
    window.BashChat = { open: id => { const u = users.find(x => x.id === id); if (panel.hidden) toggle(); if (u) openConv(u); } };
    if (!panel.hidden) render();
    }
  }

  const go = () => ('requestIdleCallback' in window ? requestIdleCallback(start, { timeout: 2500 }) : setTimeout(start, 800));
  if (document.readyState === 'complete') go(); else window.addEventListener('load', go, { once: true });
})();
