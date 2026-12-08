/* bashlab · prijava, registracija, zaboravljena lozinka, moj račun */
(function () {
  'use strict';
  const B = window.Bash, { h, toast } = B;
  const view = document.getElementById('view');
  const navEl = document.getElementById('nav');
  if (!B.sb) { B.notConfigured(view); B.nav(navEl, null, 'racun'); return; }

  const q = new URLSearchParams(location.search);
  const next = B.safeNext(q.get('next'));
  const here = location.origin + location.pathname;
  let recovering = q.has('reset');

  // link iz e-maila za novu lozinku
  B.sb.auth.onAuthStateChange(ev => {
    if (ev === 'PASSWORD_RECOVERY') { recovering = true; renderReset(); }
  });

  // ---------- Google prijava (dugme se vidi samo ako je Google uključen u Supabaseu) ----------
  let googleOn = false, lastSocial = null;
  const cfg = window.BASH_SUPABASE;
  fetch(cfg.url + '/auth/v1/settings', { headers: { apikey: cfg.key } })
    .then(r => r.ok ? r.json() : null)
    .then(s => { googleOn = !!(s && s.external && s.external.google); if (lastSocial) lastSocial.hidden = !googleOn; })
    .catch(() => {});

  async function googleLogin() {
    const back = here + (next ? '?next=' + encodeURIComponent(next) : '');
    const { error } = await B.sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: back } });
    if (error) toast(B.errText(error), true);
  }

  function busy(form, on) {
    form.querySelectorAll('button, input').forEach(x => { x.disabled = on; });
  }

  // ---------- prijava / registracija / zaboravljena lozinka ----------
  function renderAuth(mode) {
    const tabs = h('div', { class: 'tabs', role: 'tablist' },
      [['login', 'Prijava'], ['register', 'Registracija'], ['forgot', 'Lozinka?']].map(([m, t]) =>
        h('button', { type: 'button', role: 'tab', class: m === mode ? 'on' : '', 'aria-selected': String(m === mode), onclick: () => renderAuth(m) }, t))
    );
    let form;
    if (mode === 'login') {
      form = h('form', { class: 'f' },
        h('label', {}, 'E-mail', h('input', { name: 'email', type: 'email', autocomplete: 'email', required: true })),
        h('label', {}, 'Lozinka', h('input', { name: 'password', type: 'password', autocomplete: 'current-password', required: true })),
        h('button', { class: 'btn pri', type: 'submit' }, 'Prijavi se'));
      form.onsubmit = async e => {
        e.preventDefault(); busy(form, true);
        const { error } = await B.sb.auth.signInWithPassword({ email: form.email.value.trim(), password: form.password.value });
        busy(form, false);
        if (error) return toast(B.errText(error), true);
        afterLogin();
      };
    } else if (mode === 'register') {
      form = h('form', { class: 'f' },
        h('label', {}, 'Korisničko ime', h('input', { name: 'username', autocomplete: 'username', required: true, minlength: 3, maxlength: 24, pattern: '[A-Za-z0-9_.]{3,24}' }), h('small', {}, '3–24 znaka: slova, brojevi, _ i tačka')),
        h('label', {}, 'E-mail', h('input', { name: 'email', type: 'email', autocomplete: 'email', required: true })),
        h('label', {}, 'Lozinka', h('input', { name: 'password', type: 'password', autocomplete: 'new-password', required: true, minlength: 8 }), h('small', {}, 'Najmanje 8 znakova')),
        h('details', { class: 'priv' },
          h('summary', {}, 'Šta se čuva o meni?'),
          h('p', {}, 'Nalog koristi Supabase (Supabase Inc., serveri AWS). Čuvaju se e-mail, lozinka (samo kao hash), korisničko ime, ime za prikaz, uloga i permisije, datum registracije, zadnja aktivnost te IP adresa i uređaj prijave. Privatne poruke vide samo pošiljalac i primalac. Dok si prijavljen, bilježi se koje stranice ovog sajta otvaraš; to i IP adrese vidi samo admin, radi zaštite od zloupotrebe. Korisničko ime i „zadnji put online“ vide svi prijavljeni. Brisanje naloga možeš zatražiti od admina.')),
        h('label', { style: 'flex-direction:row;gap:8px;align-items:flex-start;font-weight:400' },
          h('input', { name: 'ok', type: 'checkbox', required: true, style: 'width:auto;margin-top:3px' }),
          h('span', {}, 'Razumijem kako se moji podaci čuvaju.')),
        h('button', { class: 'btn pri', type: 'submit' }, 'Napravi nalog'));
      form.onsubmit = async e => {
        e.preventDefault(); busy(form, true);
        const { data, error } = await B.sb.auth.signUp({
          email: form.email.value.trim(),
          password: form.password.value,
          options: { data: { username: form.username.value.trim() }, emailRedirectTo: here }
        });
        busy(form, false);
        if (error) return toast(B.errText(error), true);
        if (data.session) return afterLogin();
        view.replaceChildren(
          h('h1', {}, 'Provjeri e-mail'),
          h('p', { class: 'muted' }, 'Poslali smo ti link za potvrdu na ', h('b', {}, form.email.value.trim()), '. Klikni na njega, pa se prijavi. Pogledaj i spam.'),
          h('button', { class: 'btn', type: 'button', style: 'margin-top:18px', onclick: () => renderAuth('login') }, 'Nazad na prijavu'));
      };
    } else {
      form = h('form', { class: 'f' },
        h('p', { class: 'muted' }, 'Upiši e-mail i poslaćemo ti link za novu lozinku.'),
        h('label', {}, 'E-mail', h('input', { name: 'email', type: 'email', autocomplete: 'email', required: true })),
        h('button', { class: 'btn pri', type: 'submit' }, 'Pošalji link'));
      form.onsubmit = async e => {
        e.preventDefault(); busy(form, true);
        const { error } = await B.sb.auth.resetPasswordForEmail(form.email.value.trim(), { redirectTo: here + '?reset=1' });
        busy(form, false);
        if (error) return toast(B.errText(error), true);
        toast('Ako nalog postoji, link je poslan na e-mail.');
      };
    }
    const social = mode === 'forgot' ? null : h('div', { class: 'social', hidden: !googleOn },
      h('button', { class: 'btn gbtn', type: 'button', onclick: googleLogin },
        h('span', { class: 'g', 'aria-hidden': 'true' }), mode === 'register' ? 'Registruj se preko Googlea' : 'Nastavi s Google nalogom'),
      h('div', { class: 'or' }, h('span', {}, 'ili e-mailom')));
    view.replaceChildren(h('h1', {}, 'Račun'), h('p', { class: 'muted' }, 'Prijavi se da koristiš chat i ostale funkcije.'), tabs, social, form);
    lastSocial = social;
    const first = form.querySelector('input'); if (first) first.focus();
  }

  // ---------- nova lozinka ----------
  function renderReset() {
    const form = h('form', { class: 'f' },
      h('label', {}, 'Nova lozinka', h('input', { name: 'password', type: 'password', autocomplete: 'new-password', required: true, minlength: 8 })),
      h('button', { class: 'btn pri', type: 'submit' }, 'Sačuvaj lozinku'));
    form.onsubmit = async e => {
      e.preventDefault(); busy(form, true);
      const { error } = await B.sb.auth.updateUser({ password: form.password.value });
      busy(form, false);
      if (error) return toast(B.errText(error), true);
      toast('Lozinka je promijenjena.');
      recovering = false;
      history.replaceState(null, '', location.pathname);
      start();
    };
    view.replaceChildren(h('h1', {}, 'Nova lozinka'), h('p', { class: 'muted' }, 'Upiši novu lozinku za svoj nalog.'), form);
  }

  // ---------- moj račun ----------
  function renderAccount(m) {
    const p = m.profile;
    if (!p) {
      view.replaceChildren(h('h1', {}, 'Profil nije pronađen'),
        h('p', { class: 'muted' }, 'Nalog postoji, ali profil ne. Provjeri je li u Supabaseu pokrenut supabase/setup.sql.'),
        h('button', { class: 'btn', type: 'button', style: 'margin-top:16px', onclick: B.signOut }, 'Odjava'));
      return;
    }
    const perms = (p.permissions || []).map(x => h('span', { class: 'chip on' }, x));
    const form = h('form', { class: 'f' },
      h('label', {}, 'Ime za prikaz', h('input', { name: 'display_name', maxlength: 40, value: p.display_name || '', placeholder: p.username })),
      h('label', {}, 'Korisničko ime', h('input', { name: 'username', required: true, minlength: 3, maxlength: 24, pattern: '[A-Za-z0-9_.]{3,24}', value: p.username })),
      h('button', { class: 'btn pri', type: 'submit' }, 'Sačuvaj'));
    form.onsubmit = async e => {
      e.preventDefault(); busy(form, true);
      const { error } = await B.sb.from('profiles')
        .update({ display_name: form.display_name.value.trim() || null, username: form.username.value.trim() })
        .eq('id', p.id);
      busy(form, false);
      if (error) return toast(B.errText(error), true);
      toast('Sačuvano.');
      start();
    };
    view.replaceChildren(
      h('h1', {}, B.name(p)),
      h('p', { class: 'muted mono' }, '@' + p.username),
      h('dl', { class: 'kv' },
        h('dt', {}, 'E-mail'), h('dd', {}, m.user.email || ''),
        h('dt', {}, 'Uloga'), h('dd', {}, h('span', { class: 'chip' + (p.role === 'admin' ? ' admin' : '') }, p.role)),
        h('dt', {}, 'Permisije'), h('dd', {}, perms.length ? h('div', { class: 'chips' }, perms) : h('span', { class: 'muted' }, 'nema')),
        h('dt', {}, 'Član od'), h('dd', {}, new Date(p.created_at).toLocaleDateString('bs-BA'))),
      h('div', { class: 'row', style: 'margin-top:18px' },
        h('a', { class: 'btn pri sm', href: 'chat.html' }, 'Chat'),
        p.role === 'admin' && h('a', { class: 'btn sm', href: 'admin.html' }, 'Admin panel'),
        h('button', { class: 'btn sm', type: 'button', onclick: B.signOut }, 'Odjava')),
      h('h2', {}, '// profil'),
      form);
  }

  function afterLogin() {
    if (next) { location.href = next; return; }
    history.replaceState(null, '', location.pathname);
    start();
  }

  async function start() {
    const m = await B.me();
    B.nav(navEl, m && m.profile ? m : null, 'racun');
    if (recovering && m) return renderReset();
    if (!m) return renderAuth(['register', 'forgot'].includes(q.get('mode')) ? q.get('mode') : 'login');
    if (next && m.profile && !recovering) { location.href = next; return; }
    renderAccount(m);
    B.track(m);
  }
  start();
})();
