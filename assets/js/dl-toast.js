/* bashlab – obavijest "Preuzimanje je počelo" čim neko klikne Preuzmi.
   Na telefonu se pojavi gore u sredini, na računaru gore desno. */
(function () {
  if (window.blDownload) return;
  var T = {
    bs: ['Preuzimanje je počelo', 'Fajl je u obavijestima i u folderu Preuzimanja'],
    de: ['Download gestartet', 'Die Datei ist in den Benachrichtigungen und unter Downloads'],
    en: ['Download started', 'Find the file in your notifications and Downloads']
  };
  var css = '.bl-dl{position:fixed;z-index:2147483000;top:calc(env(safe-area-inset-top,0px) + 12px);left:50%;transform:translate(-50%,-140%);' +
    'display:flex;align-items:center;gap:.75rem;width:min(92vw,380px);padding:.8rem 1rem;border-radius:1.25rem;' +
    'background:rgba(22,22,28,.86);color:#f5f5f7;border:1px solid rgba(255,255,255,.18);' +
    '-webkit-backdrop-filter:blur(22px) saturate(170%);backdrop-filter:blur(22px) saturate(170%);' +
    'box-shadow:0 12px 40px rgba(0,0,0,.45);font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;' +
    'transition:transform .45s cubic-bezier(.2,.9,.25,1.2),opacity .3s;opacity:0;pointer-events:none}' +
    '.bl-dl.on{transform:translate(-50%,0);opacity:1}' +
    '.bl-dl i{flex:none;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;background:#30d985;color:#000}' +
    '.bl-dl i svg{width:20px;height:20px;animation:bldl 1s ease-in-out infinite}' +
    '.bl-dl b{display:block;font-size:.98rem;font-weight:700;letter-spacing:-.01em}' +
    '.bl-dl span{display:block;font-size:.8rem;color:#a1a1a6;margin-top:1px;line-height:1.35}' +
    '.bl-dl em{font-style:normal;color:#f5f5f7}' +
    '@keyframes bldl{0%,100%{transform:translateY(-2px)}50%{transform:translateY(2px)}}' +
    '@media (min-width:760px){.bl-dl{left:auto;right:20px;transform:translate(0,-140%)}.bl-dl.on{transform:translate(0,0)}}' +
    '@media (prefers-reduced-motion:reduce){.bl-dl,.bl-dl i svg{transition:none;animation:none}}';
  var box, timer;
  function lang() {
    var l = (document.documentElement.lang || 'bs').slice(0, 2);
    return T[l] ? l : 'bs';
  }
  function show(name) {
    if (!box) {
      var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
      box = document.createElement('div'); box.className = 'bl-dl'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite');
      document.body.appendChild(box);
    }
    var t = T[lang()];
    var n = String(name || '').replace(/[<>&"]/g, '');
    box.innerHTML = '<i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg></i>' +
      '<div><b>' + t[0] + '</b><span>' + (n ? '<em>' + n + '</em> · ' : '') + t[1] + '</span></div>';
    box.classList.remove('on'); void box.offsetWidth; box.classList.add('on');
    clearTimeout(timer); timer = setTimeout(function () { box.classList.remove('on'); }, 5000);
  }
  window.blDownload = show;
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-dl],a[download]');
    if (!a) return;
    var n = a.getAttribute('data-dl') || decodeURIComponent((a.getAttribute('href') || '').split('?')[0].split('/').pop());
    show(n);
  }, true);
})();
