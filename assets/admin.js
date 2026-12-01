/* bashlab admin — otključava se šifrom ("sudo"). Učitava se tek kad zatreba.
   Sve izmjene idu kao commitovi u GitHub repo (data/site.json + uploads/), pa ostaju trajno.
   GitHub token je zaključan šifrom (PBKDF2 600k + AES-256-GCM) u data/admin.json — bez šifre je beskoristan.
   Poruke uživo i izmjene se potpisuju (ECDSA P-256), posjetioci provjeravaju potpis. */
(() => {
'use strict';
if (window.BLAdmin) return;
const REPO = 'Basaofficial/basaofficial.github.io', API = 'https://api.github.com/repos/' + REPO;
const BL = window.BL, esc = BL.esc, toast = BL.toast;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const te = new TextEncoder(), td = new TextDecoder();
const ITER = 600000, KEYNAME = 'bl_admin_k';
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const hex = u8 => [...u8].map(x => x.toString(16).padStart(2, '0')).join('');
const unhex = h => new Uint8Array(h.match(/../g).map(x => parseInt(x, 16)));
const slug = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'app';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

let S = null;            // otključana sesija: { token, priv, branch }
let ADM = null;          // sadržaj data/admin.json

/* ---------------- kripto ---------------- */
async function deriveRaw(pw, salt, iter){
  const k = await crypto.subtle.importKey('raw', te.encode(pw), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, k, 256));
}
const aes = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
async function seal(obj, raw){
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(raw), te.encode(JSON.stringify(obj))));
  return { iv: b64(iv), ct: b64(ct) };
}
async function unseal(adm, raw){
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(adm.iv) }, await aes(raw), unb64(adm.ct));
  return JSON.parse(td.decode(pt));
}
async function sign(obj){
  const p = JSON.stringify(obj);
  const s = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, S.priv, te.encode(p)));
  return JSON.stringify({ p, s: b64(s) });
}

/* ---------------- GitHub ---------------- */
async function gh(path, opt = {}, token){
  const r = await fetch(path.startsWith('http') ? path : API + path, Object.assign({}, opt, { headers: Object.assign({
    Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + (token || S.token), 'X-GitHub-Api-Version': '2022-11-28' },
    opt.body ? { 'Content-Type': 'application/json' } : {}) }));
  if (!r.ok) { const j = await r.json().catch(() => ({})); const e = new Error(j.message || ('HTTP ' + r.status)); e.status = r.status; throw e; }
  return r.status === 204 ? null : r.json();
}
async function getFile(path){
  try { const j = await gh(`/contents/${path}?ref=${encodeURIComponent(S.branch)}&t=${Date.now()}`);
    return { sha: j.sha, text: j.content ? td.decode(unb64(j.content.replace(/\n/g, ''))) : null }; }
  catch(e){ if (e.status === 404) return null; throw e; }
}
const putFile = (path, content64, message, sha) => gh(`/contents/${path}`, { method: 'PUT', body: JSON.stringify(Object.assign({ message, content: content64, branch: S.branch }, sha ? { sha } : {})) });
const delFile = (path, sha, message) => gh(`/contents/${path}`, { method: 'DELETE', body: JSON.stringify({ message, sha, branch: S.branch }) });
async function delDir(dir, message){
  let list; try { list = await gh(`/contents/${dir}?ref=${encodeURIComponent(S.branch)}`); } catch(e){ if (e.status === 404) return; throw e; }
  for (const f of (Array.isArray(list) ? list : [])) if (f.type === 'file') await delFile(f.path, f.sha, message);
}
async function publicAdminJson(){
  const r = await fetch('data/admin.json?t=' + Date.now(), { cache: 'no-store' });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}

/* ---------------- spremanje sadržaja ---------------- */
async function saveData(mutate, message){
  status('Spremam…');
  const f = await getFile('data/site.json');
  const d = Object.assign({ v: 0, posts: [], apps: [], hidden: [], edits: {} }, f && f.text ? JSON.parse(f.text) : {});
  mutate(d);
  d.v = Date.now();
  await putFile('data/site.json', b64(te.encode(JSON.stringify(d, null, 2) + '\n')), 'admin: ' + message, f && f.sha);
  BL.apply(d);
  try { localStorage.setItem('bl_data', JSON.stringify(d)); } catch(e){}
  const raw = JSON.stringify(d);
  if (raw.length < 180000) broadcast({ k: 'data', d, ts: Date.now() }, false).catch(() => {});
  status('✓ Spremljeno. Svi koji su na sajtu vide izmjenu odmah, a javni sajt se osvježi za oko minutu.', 'ok');
  return d;
}
async function uploadFile(path, u8, message){
  let sha; try { const j = await gh(`/contents/${path}?ref=${encodeURIComponent(S.branch)}`); sha = j.sha; } catch(e){ if (e.status !== 404) throw e; }
  await putFile(path, b64(u8), message, sha);
  return path;
}
async function toWebp(file, maxW){
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, maxW / bmp.width), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  cv.getContext('2d').drawImage(bmp, 0, 0, w, h);
  const blob = await new Promise(r => cv.toBlob(r, 'image/webp', .86));
  return new Uint8Array(await (blob || file).arrayBuffer());
}

/* ---------------- uživo (MQTT, potpisano) ---------------- */
async function broadcast(obj, retain){
  BL.liveStart();
  const msg = await sign(obj);
  for (let i = 0; i < 60 && !BL.mq; i++) await new Promise(r => setTimeout(r, 100));
  (BL.mq || []).forEach(c => c.publish('bashlab/live/v1/' + obj.k, msg, { retain: !!retain }));
  if (BL.resetPub) BL.resetPub();
  if (obj.k === 'msg') BL.onLive(msg);
  return (BL.mq || []).filter(c => c.connected).length;
}

/* ---------------- stilovi ---------------- */
const CSS = `
.adm-d{border:1px solid var(--gb2);border-radius:var(--r-lg);padding:0;color:var(--t);background:#0a0e12;box-shadow:0 2.5rem 6rem -2rem rgba(0,0,0,.9)}
.adm-d::backdrop{background:rgba(2,4,6,.7);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
.adm-d[open]{animation:admIn .35s var(--ease)}
@keyframes admIn{from{opacity:0;transform:translateY(.75rem) scale(.98)}}
#adm-sudo{width:min(34rem,calc(100vw - 1.5rem));margin:16vh auto auto;font-family:var(--mono);overflow:hidden}
#adm-sudo .bar{display:flex;gap:.4375rem;align-items:center;padding:.75rem 1rem;border-bottom:1px solid var(--gb);font-size:.6875rem;color:var(--t3)}
#adm-sudo .bar i{width:.625rem;height:.625rem;border-radius:50%;background:#ff5f57}#adm-sudo .bar i+i{background:#febc2e}#adm-sudo .bar i+i+i{background:#28c840}
#adm-sudo .bar span{margin-left:.5rem}
#adm-sudo .tb{padding:1.25rem;font-size:.875rem;line-height:1.9;color:var(--t2)}
#adm-sudo .p{color:var(--g)}
#adm-sudo .row{display:flex;align-items:center;gap:.5rem;flex-wrap:wrap}
#adm-sudo input[type=password]{flex:1;min-width:8rem;background:transparent;border:0;outline:0;color:var(--t);font:inherit;caret-color:var(--g);letter-spacing:.2em}
#adm-sudo .err{color:#ff8a8a}
#adm-sudo .ok{color:var(--g)}
#adm-sudo label.rm{display:flex;align-items:center;gap:.5rem;margin-top:.75rem;font-size:.75rem;color:var(--t3);cursor:pointer}
#adm-sudo .shake{animation:shk .4s}
@keyframes shk{20%,60%{transform:translateX(-6px)}40%,80%{transform:translateX(6px)}}
#adm-main{width:min(46rem,100vw);height:min(52rem,100dvh);max-height:100dvh;margin:auto;display:none;flex-direction:column;overflow:hidden}
#adm-main[open]{display:flex}
@media (max-width:640px){#adm-main{width:100vw;height:100dvh;border-radius:0;border:0}}
.am-h{display:flex;align-items:center;gap:.75rem;padding:1rem 1.25rem;border-bottom:1px solid var(--gb)}
.am-h b{font-family:var(--mono);font-size:.875rem}.am-h b span{color:var(--g)}
.am-h .x{margin-left:auto;width:2.25rem;height:2.25rem;border-radius:.75rem;border:1px solid var(--gb);background:var(--gl);color:var(--t);cursor:pointer}
.am-t{display:flex;gap:.25rem;padding:.75rem 1.25rem 0;border-bottom:1px solid var(--gb);overflow-x:auto;scrollbar-width:none}
.am-t button{font-size:.8125rem;font-weight:600;color:var(--t2);background:none;border:0;border-bottom:2px solid transparent;padding:.5rem .75rem .75rem;cursor:pointer;white-space:nowrap}
.am-t button.on{color:var(--t);border-bottom-color:var(--g)}
.am-b{flex:1;overflow:auto;padding:1.25rem;overscroll-behavior:contain}
.am-s{padding:.75rem 1.25rem;border-top:1px solid var(--gb);font-size:.8125rem;color:var(--t2);min-height:2.75rem}
.am-s.ok{color:var(--g)}.am-s.err{color:#ff8a8a}
.am-list{display:grid;gap:.5rem;margin-top:1rem}
.am-row{display:flex;align-items:center;gap:.75rem;padding:.75rem;border-radius:var(--r-sm);border:1px solid var(--gb);background:var(--gl)}
.am-row .meta{min-width:0;flex:1}
.am-row .meta b{display:block;font-size:.875rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.am-row .meta small{display:block;font-size:.75rem;color:var(--t3)}
.am-row.off{opacity:.5}
.am-row .appic{--s:2.25rem}
.am-btn{font-size:.75rem;font-weight:600;color:var(--t2);background:transparent;border:1px solid var(--gb);border-radius:999px;padding:.375rem .75rem;cursor:pointer;white-space:nowrap}
.am-btn:hover{color:var(--t);border-color:var(--gb2)}
.am-btn.dng:hover{color:#ff8a8a;border-color:rgba(255,138,138,.5)}
.am-f{display:grid;gap:.875rem}
.am-f label{display:grid;gap:.375rem}
.am-f label>span,.am-f .lbl{font-family:var(--mono);font-size:.6875rem;letter-spacing:.06em;text-transform:uppercase;color:var(--t3)}
.am-f input[type=text],.am-f input[type=url],.am-f input[type=password],.am-f textarea,.am-f select{width:100%;font:inherit;font-size:.9375rem;color:var(--t);background:rgba(255,255,255,.035);border:1px solid var(--gb);border-radius:.75rem;padding:.6875rem .8125rem;outline:none;resize:vertical}
.am-f input:focus,.am-f textarea:focus,.am-f select:focus{border-color:rgba(124,255,1,.55);box-shadow:0 0 0 4px rgba(124,255,1,.08)}
.am-f select option{background:#0b1013}
.am-2{display:grid;grid-template-columns:1fr 1fr;gap:.75rem}
@media (max-width:520px){.am-2{grid-template-columns:1fr}}
.am-ck{display:flex!important;grid-template-columns:none;align-items:center;gap:.5rem;font-size:.875rem;color:var(--t2);cursor:pointer}
.am-ck input{accent-color:#7cff01;width:1rem;height:1rem}
.am-ics{display:flex;flex-wrap:wrap;gap:.375rem}
.am-ics button{width:2.5rem;height:2.5rem;border-radius:.75rem;border:1px solid var(--gb);background:var(--gl);color:var(--t);cursor:pointer;display:grid;place-items:center}
.am-ics button svg{width:1.25rem;height:1.25rem}
.am-ics button.on{border-color:var(--g);color:var(--g);background:rgba(124,255,1,.08)}
.am-shots{display:flex;gap:.5rem;flex-wrap:wrap}
.am-shots figure{position:relative;width:4.5rem;aspect-ratio:600/1298;border-radius:.625rem;overflow:hidden;border:1px solid var(--gb)}
.am-shots figure img{width:100%;height:100%;object-fit:cover}
.am-shots figure button{position:absolute;top:.25rem;right:.25rem;width:1.375rem;height:1.375rem;border-radius:50%;border:0;background:rgba(0,0,0,.7);color:#fff;cursor:pointer;font-size:.75rem}
.am-prev{max-width:100%;border-radius:.75rem;border:1px solid var(--gb)}
.am-f details{border:1px solid var(--gb);border-radius:.75rem;padding:.75rem}
.am-f details summary{cursor:pointer;font-size:.8125rem;color:var(--t2)}
.am-f details[open] summary{margin-bottom:.75rem}
.am-acts{display:flex;gap:.625rem;justify-content:flex-end;flex-wrap:wrap;margin-top:.25rem}
.am-help{font-size:.8125rem;color:var(--t2);line-height:1.6}
.am-help ol{padding-left:1.25rem;display:grid;gap:.25rem;margin:.5rem 0}
.am-help a{color:var(--g);text-decoration:underline}
.am-pv{font-size:1rem;max-height:22rem;overflow:auto}
.am-help code{font-family:var(--mono);font-size:.75rem;background:var(--gl2);padding:.0625rem .375rem;border-radius:.375rem}
#adm-bar{position:fixed;left:50%;bottom:clamp(.75rem,2vw,1.5rem);z-index:60;transform:translateX(-50%);display:flex;align-items:center;gap:.25rem;padding:.3125rem;border-radius:999px;
  background:rgba(9,13,16,.92);border:1px solid rgba(124,255,1,.35);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);box-shadow:0 1rem 3rem -1rem rgba(0,0,0,.9);animation:admIn .4s var(--ease);max-width:calc(100vw - 1.5rem);overflow-x:auto;scrollbar-width:none}
#adm-bar .who{display:flex;align-items:center;gap:.4375rem;font-family:var(--mono);font-size:.75rem;color:var(--g);padding:0 .625rem}
#adm-bar .who i{width:.4375rem;height:.4375rem;border-radius:50%;background:var(--g);box-shadow:0 0 .5rem var(--g)}
#adm-bar button{font-size:.8125rem;font-weight:600;color:var(--t2);background:none;border:0;border-radius:999px;padding:.5rem .8125rem;cursor:pointer;white-space:nowrap}
#adm-bar button:hover{color:var(--t);background:var(--gl2)}
body.adm #top-btn{bottom:5rem}
body.adm #live{bottom:5rem}
.adm-tools{position:absolute;top:.625rem;right:.625rem;z-index:5;display:flex;gap:.25rem;opacity:0;transition:opacity .25s}
.tile:hover .adm-tools,.post:hover .adm-tools,.feat:hover .adm-tools,.adm-tools:focus-within{opacity:1}
@media (hover:none){.adm-tools{opacity:1}}
.adm-tools button{width:2rem;height:2rem;border-radius:.625rem;border:1px solid var(--gb2);background:rgba(6,9,12,.85);color:var(--t);cursor:pointer;font-size:.8125rem}
.adm-tools button:hover{border-color:var(--g);color:var(--g)}
.adm-tools button.dng:hover{border-color:#ff8a8a;color:#ff8a8a}
`;
function injectCss(){ if ($('#adm-css')) return; const s = document.createElement('style'); s.id = 'adm-css'; s.textContent = CSS; document.head.appendChild(s); }

/* ---------------- sudo prompt ---------------- */
function sudoDialog(){
  injectCss();
  let d = $('#adm-sudo');
  if (!d) { d = document.createElement('dialog'); d.id = 'adm-sudo'; d.className = 'adm-d'; document.body.appendChild(d); }
  d.innerHTML = `<div class="bar"><i></i><i></i><i></i><span>root@bashlab — sudo</span></div>
    <form class="tb" method="dialog" autocomplete="off">
      <div><span class="p">guest@bashlab:~$</span> sudo su</div>
      <div class="out"></div>
      <div class="row"><span>[sudo] password for basa:</span><input type="password" name="pw" autocomplete="current-password" aria-label="Šifra" spellcheck="false"></div>
      <label class="rm"><input type="checkbox" name="rm"> zapamti ovaj uređaj</label>
    </form>`;
  const f = $('form', d), inp = $('input[type=password]', d), out = $('.out', d);
  let tries = 0, busy = false;
  f.addEventListener('submit', async e => {
    e.preventDefault(); if (busy || !inp.value) return; busy = true; inp.disabled = true;
    const line = document.createElement('div'); line.textContent = '…'; out.appendChild(line);
    try {
      const raw = await deriveRaw(inp.value, unb64(ADM.kdf.salt), ADM.kdf.iter);
      const sec = await unseal(ADM, raw);
      line.className = 'ok'; line.textContent = 'root@bashlab:~# dobrodošao nazad.';
      await unlock(sec, raw, $('input[name=rm]', d).checked);
      setTimeout(() => { d.close(); dashboard('posts'); }, 650);
    } catch(err){
      tries++;
      line.className = 'err';
      line.textContent = tries >= 3 ? 'sudo: 3 incorrect password attempts' : 'Sorry, try again.';
      d.classList.remove('shake'); void d.offsetWidth; d.classList.add('shake');
      inp.value = '';
      if (tries >= 3) { setTimeout(() => d.close(), 1400); busy = false; return; }
    }
    busy = false; inp.disabled = false; inp.focus();
  });
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  d.showModal(); inp.focus();
}

/* ---------------- prvo postavljanje ---------------- */
function setupDialog(){
  injectCss();
  let d = $('#adm-main');
  if (!d) { d = document.createElement('dialog'); d.id = 'adm-main'; d.className = 'adm-d'; document.body.appendChild(d); }
  d.innerHTML = `<div class="am-h"><b><span>#</span> admin · prvo postavljanje</b><button class="x" type="button" aria-label="Zatvori">✕</button></div>
  <div class="am-b"><form class="am-f" id="am-setup" autocomplete="off">
    <div class="am-help">Admin piše izmjene direktno u tvoj GitHub repo, zato mu treba ključ (token) koji smije pisati <b>samo</b> u ovaj repo.
      <ol>
        <li>Otvori <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">GitHub → novi fine-grained token</a>.</li>
        <li><b>Repository access:</b> Only select repositories → <code>basaofficial.github.io</code>.</li>
        <li><b>Permissions → Repository → Contents:</b> Read and write. Ništa drugo.</li>
        <li>Expiration po želji (npr. 1 godina), pa <b>Generate token</b> i zalijepi ga ispod.</li>
      </ol>
      Token se odmah zaključa tvojom šifrom i u repo ide samo zaključan. Šifru niko ne zna osim tebe — ako je zaboraviš, samo ponovo postaviš admin s novim tokenom.</div>
    <label><span>GitHub token</span><input type="password" name="tok" required placeholder="github_pat_…" spellcheck="false"></label>
    <div class="am-2"><label><span>Šifra (min. 10 znakova)</span><input type="password" name="pw" required minlength="10" autocomplete="new-password"></label>
      <label><span>Ponovi šifru</span><input type="password" name="pw2" required autocomplete="new-password"></label></div>
    <div class="am-acts"><button class="btn pri" type="submit">Postavi admin</button></div>
  </form></div><div class="am-s" id="am-st"></div>`;
  $('.x', d).onclick = () => d.close();
  $('#am-setup', d).addEventListener('submit', async e => {
    e.preventDefault();
    const fd = new FormData(e.target), tok = fd.get('tok').trim(), pw = fd.get('pw');
    if (pw !== fd.get('pw2')) return status('Šifre se ne poklapaju.', 'err');
    if (pw.length < 10) return status('Šifra mora imati bar 10 znakova.', 'err');
    try {
      status('Provjeravam token…');
      const repo = await gh('', {}, tok);
      if (!repo.permissions || !repo.permissions.push) throw new Error('Token nema pravo pisanja (Contents: Read and write).');
      S = { token: tok, branch: repo.default_branch };
      status('Pravim ključeve…');
      const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
      const priv = await crypto.subtle.exportKey('jwk', kp.privateKey), pub = await crypto.subtle.exportKey('jwk', kp.publicKey);
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const raw = await deriveRaw(pw, salt, ITER);
      const box = await seal({ token: tok, priv }, raw);
      const adm = Object.assign({ v: 1, kdf: { alg: 'PBKDF2-SHA256', iter: ITER, salt: b64(salt) }, enc: 'AES-256-GCM' }, box, { pub, created: new Date().toISOString() });
      status('Spremam zaključan ključ u repo…');
      const old = await getFile('data/admin.json');
      await putFile('data/admin.json', b64(te.encode(JSON.stringify(adm, null, 2) + '\n')), 'admin: postavljen admin ključ', old && old.sha);
      if (!(await getFile('data/site.json'))) await putFile('data/site.json', b64(te.encode(JSON.stringify({ v: 0, posts: [], apps: [], hidden: [], edits: {} }, null, 2) + '\n')), 'admin: prazan sadržaj');
      ADM = adm;
      await unlock({ token: tok, priv }, raw, false);
      dashboard('posts');
      status('✓ Admin je postavljen. Od sada ukucaš "sudo" i šifru.', 'ok');
    } catch(err){ S = null; status('Greška: ' + err.message, 'err'); }
  });
  d.showModal();
}

/* ---------------- otključavanje / odjava ---------------- */
async function unlock(sec, raw, remember){
  const priv = await crypto.subtle.importKey('jwk', sec.priv, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  let branch = S && S.branch;
  if (!branch) { try { branch = (await gh('', {}, sec.token)).default_branch; } catch(e){ branch = 'main'; } }
  S = { token: sec.token, priv, branch };
  try { (remember ? localStorage : sessionStorage).setItem(KEYNAME, hex(raw)); } catch(e){}
  document.body.classList.add('adm');
  bar(); decorate();
  BL.liveStart();
}
function logout(){
  S = null;
  try { localStorage.removeItem(KEYNAME); sessionStorage.removeItem(KEYNAME); } catch(e){}
  document.body.classList.remove('adm');
  const b = $('#adm-bar'); if (b) b.remove();
  $$('.adm-tools').forEach(n => n.remove());
  const m = $('#adm-main'); if (m && m.open) m.close();
  toast('exit · admin zaključan');
}
async function tryRemembered(){
  let h; try { h = localStorage.getItem(KEYNAME) || sessionStorage.getItem(KEYNAME); } catch(e){}
  if (!h || !ADM) return false;
  try { await unlock(await unseal(ADM, unhex(h)), unhex(h), !!localStorage.getItem(KEYNAME)); return true; }
  catch(e){ try { localStorage.removeItem(KEYNAME); sessionStorage.removeItem(KEYNAME); } catch(_){} return false; }
}

/* ---------------- admin traka + alati na stranici ---------------- */
function bar(){
  if ($('#adm-bar')) return;
  const b = document.createElement('div'); b.id = 'adm-bar'; b.setAttribute('role', 'toolbar'); b.setAttribute('aria-label', 'Admin');
  b.innerHTML = `<span class="who"><i></i>root</span><button data-t="posts">Objave</button><button data-t="apps">Aplikacije</button><button data-t="live">Uživo</button><button data-t="set">Postavke</button><button data-out>Izađi</button>`;
  b.addEventListener('click', e => { const x = e.target.closest('button'); if (!x) return; if (x.dataset.out != null) logout(); else dashboard(x.dataset.t); });
  document.body.appendChild(b);
}
function decorate(){
  if (!S) return;
  $$('.tile[data-id], .feat[data-id]').forEach(n => {
    if ($('.adm-tools', n)) return;
    const id = n.dataset.id, custom = (BL.data.apps || []).some(a => a.id === id);
    const t = document.createElement('div'); t.className = 'adm-tools';
    t.innerHTML = `<button type="button" title="Uredi" data-a="edit">✎</button><button type="button" class="dng" title="${custom ? 'Obriši' : 'Sakrij'}" data-a="del">${custom ? '🗑' : '⦸'}</button>`;
    t.addEventListener('click', e => { e.stopPropagation(); const a = e.target.closest('button'); if (!a) return;
      if (a.dataset.a === 'edit') dashboard('apps', { edit: id }); else removeApp(id); });
    n.appendChild(t);
  });
  $$('.post[data-post]').forEach(n => {
    if ($('.adm-tools', n)) return;
    const id = n.dataset.post, t = document.createElement('div'); t.className = 'adm-tools';
    t.innerHTML = `<button type="button" title="Uredi" data-a="edit">✎</button><button type="button" class="dng" title="Obriši" data-a="del">🗑</button>`;
    t.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); const a = e.target.closest('button'); if (!a) return;
      if (a.dataset.a === 'edit') dashboard('posts', { edit: id }); else removePost(id); });
    n.appendChild(t);
  });
}
document.addEventListener('bl:render', () => decorate());

/* ---------------- glavni panel ---------------- */
let curTab = 'posts';
function status(m, cls){ const s = $('#am-st'); if (s) { s.className = 'am-s' + (cls ? ' ' + cls : ''); s.textContent = m || ''; } }
function dashboard(tab, opt = {}){
  injectCss();
  let d = $('#adm-main');
  if (!d) { d = document.createElement('dialog'); d.id = 'adm-main'; d.className = 'adm-d'; document.body.appendChild(d); }
  curTab = tab || curTab;
  d.innerHTML = `<div class="am-h"><b><span>root@bashlab</span>:~#</b><button class="x" type="button" aria-label="Zatvori">✕</button></div>
    <nav class="am-t">${[['posts', 'Objave'], ['apps', 'Aplikacije'], ['live', 'Poruka uživo'], ['set', 'Postavke']].map(([k, l]) => `<button type="button" data-t="${k}" class="${k === curTab ? 'on' : ''}">${l}</button>`).join('')}</nav>
    <div class="am-b" id="am-b"></div><div class="am-s" id="am-st"></div>`;
  $('.x', d).onclick = () => d.close();
  $$('.am-t button', d).forEach(b => b.onclick = () => dashboard(b.dataset.t));
  ({ posts: postsTab, apps: appsTab, live: liveTab, set: setTab })[curTab](opt);
  if (!d.open) d.showModal();
}
const body = () => $('#am-b');
async function guard(fn){ try { await fn(); } catch(e){ status('Greška: ' + e.message + (e.status === 401 ? ' — token je istekao ili opozvan (Postavke → novi token).' : ''), 'err'); } }

/* ----- objave ----- */
function postsTab(opt){
  const ps = (BL.data.posts || []).slice().sort((a, b) => new Date(b.date) - new Date(a.date));
  if (opt.edit || opt.new) return postForm(ps.find(p => p.id === opt.edit));
  body().innerHTML = `<button class="btn pri" type="button" data-new>+ Nova objava</button>
    <div class="am-list">${ps.map(p => `<div class="am-row"><div class="meta"><b>${p.pinned ? '📌 ' : ''}${esc(p.title)}</b><small>${new Date(p.date).toLocaleString('hr')}${p.edited ? ' · izmijenjeno' : ''}</small></div>
      <button class="am-btn" data-e="${esc(p.id)}">Uredi</button><button class="am-btn dng" data-d="${esc(p.id)}">Obriši</button></div>`).join('') || '<p class="am-help">Još nema objava. Napiši prvu — pojavit će se na početnoj stranici u sekciji „Novosti“.</p>'}</div>`;
  $('[data-new]', body()).onclick = () => postForm();
  $$('[data-e]', body()).forEach(b => b.onclick = () => postForm(ps.find(p => p.id === b.dataset.e)));
  $$('[data-d]', body()).forEach(b => b.onclick = () => removePost(b.dataset.d));
}
function postForm(p){
  let img = p && p.img, newImg = null;
  body().innerHTML = `<form class="am-f" id="pf">
    <label><span>Naslov</span><input type="text" name="title" required maxlength="140" value="${esc(p ? p.title : '')}"></label>
    <label><span>Tekst</span><textarea name="body" rows="10" maxlength="8000" placeholder="Prvi pasus je uvod koji se vidi na početnoj.&#10;&#10;## Podnaslov&#10;- stavka liste&#10;**podebljano**, *kurziv*, [link](https://…)">${esc(p ? p.body : '')}</textarea></label>
    <p class="am-help">Formatiranje: prazan red = novi pasus · <code>## </code> podnaslov · <code>- </code> lista · <code>**bold**</code> · <code>*kurziv*</code> · <code>&gt; </code> citat · <code>[tekst](link)</code>. Prvi pasus je izvod na početnoj.</p>
    <details open><summary>Pregled</summary><div class="am-pv prose" id="pv"></div></details>
    <label><span>Slika (neobavezno)</span><input type="file" name="img" accept="image/*"></label>
    <div id="pimg">${img ? `<img class="am-prev" src="${esc(img)}" alt=""><button class="am-btn dng" type="button" data-rmimg style="margin-top:.5rem">Ukloni sliku</button>` : ''}</div>
    <label class="am-ck"><input type="checkbox" name="pinned" ${p && p.pinned ? 'checked' : ''}> Istakni (uvijek prva)</label>
    <label class="am-ck"><input type="checkbox" name="live"> Pošalji i kao poruku uživo svima koji su sada na sajtu</label>
    <div class="am-acts"><button class="am-btn" type="button" data-back>Nazad</button><button class="btn pri" type="submit">${p ? 'Sačuvaj izmjene' : 'Objavi'}</button></div></form>`;
  const f = $('#pf');
  const pv = () => { $('#pv').innerHTML = `<h4 style="margin-top:0;font-size:1.4em">${esc(f.title.value || 'Naslov')}</h4>` + BL.md(f.body.value || ''); };
  f.title.oninput = f.body.oninput = pv; pv();
  $('[data-back]', f).onclick = () => postsTab({});
  const rm = () => { const b = $('[data-rmimg]', f); if (b) b.onclick = () => { img = null; newImg = null; $('#pimg').innerHTML = ''; }; }; rm();
  f.img.onchange = () => { const file = f.img.files[0]; if (!file) return; newImg = file; $('#pimg').innerHTML = `<img class="am-prev" src="${URL.createObjectURL(file)}" alt=""><button class="am-btn dng" type="button" data-rmimg style="margin-top:.5rem">Ukloni sliku</button>`; rm(); };
  f.addEventListener('submit', e => { e.preventDefault(); guard(async () => {
    const id = p ? p.id : uid(), oldImg = p && p.img;
    if (newImg) { status('Optimizujem i šaljem sliku…'); img = await uploadFile(`uploads/posts/${id}-${Date.now().toString(36)}.webp`, await toWebp(newImg, 1600), 'admin: slika za objavu'); }
    const post = { id, date: p ? p.date : new Date().toISOString(), title: f.title.value.trim(), body: f.body.value.trim(), pinned: f.pinned.checked };
    if (img) post.img = img;
    if (p) post.edited = new Date().toISOString();
    await saveData(d => { d.posts = (d.posts || []).filter(x => x.id !== id); d.posts.push(post); }, (p ? 'izmijenjena objava: ' : 'nova objava: ') + post.title);
    if (oldImg && oldImg !== img && /^uploads\//.test(oldImg)) { try { const fo = await gh(`/contents/${oldImg}?ref=${S.branch}`); await delFile(oldImg, fo.sha, 'admin: stara slika objave'); } catch(e){} }
    if (f.live.checked) await broadcast({ k: 'msg', id: uid(), text: post.title + (post.body ? '\n' + post.body.slice(0, 280) : ''), ts: Date.now() }, true);
    postsTab({});
  }); });
}
function removePost(id){
  const p = (BL.data.posts || []).find(x => x.id === id); if (!p) return;
  if (!confirm(`Obrisati objavu „${p.title}“?`)) return;
  if (!$('#adm-main') || !$('#adm-main').open) dashboard('posts');
  guard(async () => {
    await saveData(d => { d.posts = (d.posts || []).filter(x => x.id !== id); }, 'obrisana objava: ' + p.title);
    if (p.img && /^uploads\//.test(p.img)) { try { const fo = await gh(`/contents/${p.img}?ref=${S.branch}`); await delFile(p.img, fo.sha, 'admin: slika obrisane objave'); } catch(e){} }
    postsTab({});
  });
}

/* ----- aplikacije ----- */
const CATS = { games: 'Igre', health: 'Zdravlje i fitness', social: 'Komunikacija', prod: 'Produktivnost', tools: 'Alati', edu: 'Obrazovanje' };
const icon = (k, c) => `<div class="appic" style="--c1:${c[0]};--c2:${c[1]}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${BL.IC[k] || ''}</svg></div>`;
function allApps(){
  const D = BL.data, hid = new Set(D.hidden || []);
  return BL.base.map(p => ({ p: merged(p), builtin: true, hidden: hid.has(p.id) }))
    .concat((D.apps || []).map(p => ({ p, builtin: false, hidden: hid.has(p.id) })));
}
function merged(p){
  const e = (BL.data.edits || {})[p.id]; if (!e) return p;
  const q = Object.assign({}, p, e.f || {}); q.t = Object.assign({}, p.t);
  for (const l in (e.t || {})) q.t[l] = Object.assign({}, p.t[l] || p.t.bs, e.t[l]);
  return q;
}
function appsTab(opt){
  if (opt.edit || opt.new) { const a = allApps().find(x => x.p.id === opt.edit); return appForm(a); }
  const list = allApps();
  body().innerHTML = `<button class="btn pri" type="button" data-new>+ Nova aplikacija</button>
    <div class="am-list">${list.map(({ p, builtin, hidden }) => `<div class="am-row${hidden ? ' off' : ''}">${icon(p.icon, p.c || ['#333', '#111'])}
      <div class="meta"><b>${esc(p.name)}${BL.data.featured === p.id ? ' · ★' : ''}</b><small>${builtin ? 'ugrađena' : 'dodana'}${hidden ? ' · sakrivena' : ''} · ${esc(CATS[p.cat] || '')}</small></div>
      <button class="am-btn" data-e="${p.id}">Uredi</button>
      ${builtin ? `<button class="am-btn${hidden ? '' : ' dng'}" data-h="${p.id}">${hidden ? 'Vrati' : 'Sakrij'}</button>` : `<button class="am-btn dng" data-d="${p.id}">Obriši</button>`}</div>`).join('')}</div>`;
  $('[data-new]', body()).onclick = () => appForm();
  $$('[data-e]', body()).forEach(b => b.onclick = () => appForm(list.find(x => x.p.id === b.dataset.e)));
  $$('[data-h]', body()).forEach(b => b.onclick = () => toggleHide(b.dataset.h));
  $$('[data-d]', body()).forEach(b => b.onclick = () => removeApp(b.dataset.d));
}
function toggleHide(id){
  const hid = (BL.data.hidden || []).includes(id), p = BL.base.find(x => x.id === id) || {};
  guard(async () => { await saveData(d => { d.hidden = (d.hidden || []).filter(x => x !== id); if (!hid) d.hidden.push(id); }, (hid ? 'vraćena: ' : 'sakrivena: ') + (p.name || id)); appsTab({}); });
}
function removeApp(id){
  const a = allApps().find(x => x.p.id === id); if (!a) return;
  if (!$('#adm-main') || !$('#adm-main').open) dashboard('apps');
  if (a.builtin) { if (confirm(`Sakriti „${a.p.name}“ sa sajta? (Može se vratiti u Admin → Aplikacije.)`)) toggleHide(id); return; }
  if (!confirm(`Obrisati „${a.p.name}“ i sve njene uploadovane fajlove?`)) return;
  guard(async () => {
    await saveData(d => { d.apps = (d.apps || []).filter(x => x.id !== id); if (d.featured === id) delete d.featured; }, 'obrisana aplikacija: ' + a.p.name);
    status('Brišem fajlove…'); await delDir(`uploads/${id}`, 'admin: fajlovi obrisane aplikacije: ' + a.p.name);
    status('✓ Obrisano.', 'ok'); appsTab({});
  });
}
function appForm(a){
  const isNew = !a, builtin = a && a.builtin, p = a ? a.p : { icon: 'bolt', c: ['#7cff01', '#0b3d2a'], group: 'apps', cat: 'tools', status: 'live', platform: 'Web', shots: [], t: { bs: {} } };
  const tl = l => (p.t && p.t[l]) || {};
  let shots = (p.shots || []).slice(), newShots = [], iconSel = p.icon, apkFile = null;
  const langFields = l => `<label><span>Podnaslov (${l.toUpperCase()})</span><input type="text" name="sub_${l}" maxlength="80" value="${esc(tl(l).sub || '')}"></label>
      <label><span>Kratak opis (${l.toUpperCase()})</span><input type="text" name="short_${l}" maxlength="160" value="${esc(tl(l).short || '')}"></label>
      <label><span>Opis (${l.toUpperCase()})</span><textarea name="long_${l}" rows="4">${esc(tl(l).long || '')}</textarea></label>
      <label><span>Šta zna (${l.toUpperCase()}) — jedna stavka po redu</span><textarea name="feats_${l}" rows="4">${esc((tl(l).feats || []).join('\n'))}</textarea></label>`;
  body().innerHTML = `<form class="am-f" id="af">
    <div class="am-2"><label><span>Naziv</span><input type="text" name="name" required maxlength="40" value="${esc(p.name || '')}"></label>
      <label><span>Platforma</span><input type="text" name="platform" maxlength="60" value="${esc(p.platform || '')}" placeholder="Web · Android 8+"></label></div>
    <label><span>Podnaslov</span><input type="text" name="sub_bs" required maxlength="80" value="${esc(tl('bs').sub || '')}"></label>
    <label><span>Kratak opis</span><input type="text" name="short_bs" required maxlength="160" value="${esc(tl('bs').short || '')}"></label>
    <label><span>Opis</span><textarea name="long_bs" rows="5">${esc(tl('bs').long || '')}</textarea></label>
    <label><span>Šta zna — jedna stavka po redu</span><textarea name="feats_bs" rows="5">${esc((tl('bs').feats || []).join('\n'))}</textarea></label>
    <details><summary>Njemački i engleski (neobavezno — inače se prikazuje bosanski)</summary><div class="am-f">${langFields('de')}${langFields('en')}</div></details>
    <div class="am-2"><label><span>Grupa</span><select name="group"><option value="apps">Aplikacije</option><option value="games">Igre</option></select></label>
      <label><span>Kategorija</span><select name="cat">${Object.entries(CATS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label></div>
    <div class="am-2"><label><span>Status</span><select name="status"><option value="live">Objavljena</option><option value="soon">Uskoro / beta</option></select></label>
      <div><span class="lbl">Boje ikone</span><div style="display:flex;gap:.5rem;margin-top:.375rem"><input type="color" name="c1" value="${esc(p.c[0])}"><input type="color" name="c2" value="${esc(p.c[1])}"><span id="icprev"></span></div></div></div>
    <div><span class="lbl">Ikona</span><div class="am-ics" style="margin-top:.375rem">${Object.keys(BL.IC).map(k => `<button type="button" data-ic="${k}" class="${k === iconSel ? 'on' : ''}" aria-label="${k}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${BL.IC[k]}</svg></button>`).join('')}</div></div>
    <label><span>Web link (gdje se otvara)</span><input type="url" name="web" value="${esc(p.web || '')}" placeholder="https://… ili igre/"></label>
    <div class="am-2"><label><span>APK fajl (upload)</span><input type="file" name="apkf" accept=".apk,application/vnd.android.package-archive"></label>
      <label><span>…ili APK link</span><input type="url" name="apk" value="${esc(p.apk || '')}" placeholder="https://github.com/…/releases/latest"></label></div>
    <div><span class="lbl">Screenshotovi (uspravni, kao s telefona)</span><div class="am-shots" id="shs" style="margin-top:.5rem"></div>
      <input type="file" name="shots" accept="image/*" multiple style="margin-top:.5rem"></div>
    <label class="am-ck"><input type="checkbox" name="isNew" ${p.isNew ? 'checked' : ''}> Oznaka „Novo“</label>
    <label class="am-ck"><input type="checkbox" name="featured" ${p.id && (BL.data.featured === p.id || (!BL.data.featured && p.featured)) ? 'checked' : ''}> Istaknuta na vrhu (velika kartica)</label>
    <div class="am-acts"><button class="am-btn" type="button" data-back>Nazad</button><button class="btn pri" type="submit">${isNew ? 'Dodaj aplikaciju' : 'Sačuvaj izmjene'}</button></div></form>`;
  const f = $('#af');
  f.group.value = p.group || 'apps'; f.cat.value = p.cat || 'tools'; f.status.value = p.status || 'live';
  $('[data-back]', f).onclick = () => appsTab({});
  const prevIc = () => { $('#icprev').innerHTML = icon(iconSel, [f.c1.value, f.c2.value]); };
  $$('[data-ic]', f).forEach(b => b.onclick = () => { iconSel = b.dataset.ic; $$('[data-ic]', f).forEach(x => x.classList.toggle('on', x === b)); prevIc(); });
  f.c1.oninput = f.c2.oninput = prevIc; prevIc();
  const drawShots = () => {
    $('#shs').innerHTML = shots.map((s, i) => `<figure><img src="${esc(/[/.]/.test(s) ? s : 'assets/shots/' + s + '.webp')}" alt=""><button type="button" data-rs="${i}" aria-label="Ukloni">✕</button></figure>`).join('')
      + newShots.map((file, i) => `<figure><img src="${URL.createObjectURL(file)}" alt=""><button type="button" data-rn="${i}" aria-label="Ukloni">✕</button></figure>`).join('');
    $$('[data-rs]', f).forEach(b => b.onclick = () => { shots.splice(+b.dataset.rs, 1); drawShots(); });
    $$('[data-rn]', f).forEach(b => b.onclick = () => { newShots.splice(+b.dataset.rn, 1); drawShots(); });
  };
  drawShots();
  f.shots.onchange = () => { newShots.push(...f.shots.files); f.shots.value = ''; drawShots(); };
  f.apkf.onchange = () => { apkFile = f.apkf.files[0] || null; if (apkFile && apkFile.size > 90 * 1048576) { status('APK je veći od 90 MB — za to koristi GitHub Release i zalijepi link.', 'err'); apkFile = null; f.apkf.value = ''; } };
  f.addEventListener('submit', e => { e.preventDefault(); guard(async () => {
    const name = f.name.value.trim();
    let id = p.id;
    if (isNew) { const taken = new Set(allApps().map(x => x.p.id)); id = slug(name); let n = 2; while (taken.has(id)) id = slug(name) + '-' + n++; }
    let apk = f.apk.value.trim() || '';
    if (apkFile) { status(`Šaljem APK (${(apkFile.size / 1048576).toFixed(1)} MB)… može potrajati.`); apk = await uploadFile(`uploads/${id}/${slug(name)}.apk`, new Uint8Array(await apkFile.arrayBuffer()), 'admin: APK za ' + name); }
    const up = [];
    for (let i = 0; i < newShots.length; i++) { status(`Optimizujem i šaljem screenshot ${i + 1}/${newShots.length}…`); up.push(await uploadFile(`uploads/${id}/shot-${Date.now().toString(36)}-${i}.webp`, await toWebp(newShots[i], 900), 'admin: screenshot za ' + name)); }
    const text = {};
    ['bs', 'de', 'en'].forEach(l => {
      const o = { sub: f['sub_' + l].value.trim(), short: f['short_' + l].value.trim(), long: f['long_' + l].value.trim(), feats: f['feats_' + l].value.split('\n').map(x => x.trim()).filter(Boolean) };
      if (l === 'bs' || o.sub || o.short || o.long || o.feats.length) { if (l !== 'bs') { const b = text.bs; ['sub', 'short', 'long'].forEach(k => { if (!o[k]) o[k] = b[k]; }); if (!o.feats.length) o.feats = b.feats; } text[l] = o; }
    });
    const fields = { name, platform: f.platform.value.trim() || 'Web', group: f.group.value, cat: f.cat.value, status: f.status.value, icon: iconSel, c: [f.c1.value, f.c2.value],
      web: f.web.value.trim() || undefined, apk: apk || undefined, shots: shots.concat(up), isNew: f.isNew.checked, tags: [f.group.value === 'games' ? 'game' : 'web'].concat(apk ? ['apk'] : []) };
    Object.keys(fields).forEach(k => fields[k] === undefined && delete fields[k]);
    const feat = f.featured.checked;
    await saveData(d => {
      if (builtin) { d.edits = d.edits || {}; d.edits[id] = { f: fields, t: text }; }
      else { d.apps = (d.apps || []).filter(x => x.id !== id); d.apps.push(Object.assign({ id }, fields, { t: text, added: p.added || new Date().toISOString() })); }
      if (feat) d.featured = id; else if (d.featured === id) delete d.featured;
    }, (isNew ? 'nova aplikacija: ' : 'izmijenjena aplikacija: ') + name);
    // obriši uklonjene uploadovane screenshotove
    for (const s of (p.shots || [])) if (!shots.includes(s) && /^uploads\//.test(s)) { try { const fo = await gh(`/contents/${s}?ref=${S.branch}`); await delFile(s, fo.sha, 'admin: uklonjen screenshot'); } catch(e){} }
    appsTab({});
  }); });
}

/* ----- poruka uživo ----- */
function liveTab(){
  const n = (BL.mq || []).filter(c => c.connected).length;
  body().innerHTML = `<form class="am-f" id="lf">
    <p class="am-help">Poruka odmah iskoči svima koji su <b>sada</b> na sajtu (dole lijevo) i ostaje vidljiva novim posjetiocima dok je ne ukloniš. Potpisana je tvojim ključem, pa niko drugi ne može poslati lažnu.</p>
    <label><span>Poruka</span><textarea name="text" rows="4" maxlength="600" required placeholder="npr. Nova verzija Bash Auto je vani — preuzmi s početne."></textarea></label>
    <label class="am-ck"><input type="checkbox" name="post"> Sačuvaj je i kao objavu u „Novosti“</label>
    <div class="am-acts"><button class="am-btn dng" type="button" data-clear>Ukloni trenutnu poruku</button><button class="btn pri" type="submit">Pošalji svima</button></div>
    <p class="am-help" id="conn">Veza: ${n ? `● ${n} server${n > 1 ? 'a' : ''}` : 'spajam se…'}</p></form>`;
  const f = $('#lf');
  const upd = setInterval(() => { const c = $('#conn'); if (!c) return clearInterval(upd); const k = (BL.mq || []).filter(x => x.connected).length; c.textContent = 'Veza: ' + (k ? `● ${k} server${k > 1 ? 'a' : ''}` : 'spajam se…'); }, 1000);
  f.addEventListener('submit', e => { e.preventDefault(); guard(async () => {
    const text = f.text.value.trim(); if (!text) return;
    status('Šaljem…');
    const k = await broadcast({ k: 'msg', id: uid(), text, ts: Date.now() }, true);
    if (f.post.checked) await saveData(d => { d.posts = d.posts || []; d.posts.push({ id: uid(), date: new Date().toISOString(), title: text.split('\n')[0].slice(0, 120), body: text.split('\n').slice(1).join('\n').trim() }); }, 'objava iz poruke uživo');
    status(k ? `✓ Poslano preko ${k} server${k > 1 ? 'a' : ''}.` : 'Poslano (server se još spaja — stići će čim se spoji).', 'ok');
    f.text.value = '';
  }); });
  $('[data-clear]', f).onclick = () => guard(async () => { await broadcast({ k: 'msg', id: uid(), text: '', ts: Date.now() }, true); const l = $('#live'); if (l) l.classList.remove('on'); status('✓ Poruka uklonjena.', 'ok'); });
}

/* ----- postavke ----- */
function setTab(){
  body().innerHTML = `<div class="am-f">
    <form class="am-f" id="cp"><div class="lbl">Promijeni šifru</div>
      <div class="am-2"><input type="password" name="pw" placeholder="nova šifra (min. 10)" minlength="10" required autocomplete="new-password"><input type="password" name="pw2" placeholder="ponovi" required autocomplete="new-password"></div>
      <div class="am-acts"><button class="am-btn" type="submit">Promijeni šifru</button></div></form>
    <form class="am-f" id="ct"><div class="lbl">Novi GitHub token (kad stari istekne)</div>
      <input type="password" name="tok" placeholder="github_pat_…" required spellcheck="false">
      <input type="password" name="pw" placeholder="tvoja šifra" required autocomplete="current-password">
      <div class="am-acts"><button class="am-btn" type="submit">Zamijeni token</button></div></form>
    <div class="am-acts" style="justify-content:flex-start"><button class="am-btn dng" type="button" data-forget>Zaboravi ovaj uređaj i izađi</button></div>
    <p class="am-help">Repo: <code>${REPO}</code> · grana <code>${esc(S.branch)}</code>. Sav sadržaj je u <code>data/site.json</code>, fajlovi u <code>uploads/</code> — sve ima historiju u GitHubu, pa se svaka izmjena može vratiti.</p></div>`;
  const reseal = async (sec, pw, msg) => {
    const salt = crypto.getRandomValues(new Uint8Array(16)), raw = await deriveRaw(pw, salt, ITER), box = await seal(sec, raw);
    const adm = Object.assign({}, ADM, box, { kdf: { alg: 'PBKDF2-SHA256', iter: ITER, salt: b64(salt) }, updated: new Date().toISOString() });
    const old = await getFile('data/admin.json');
    await putFile('data/admin.json', b64(te.encode(JSON.stringify(adm, null, 2) + '\n')), msg, old && old.sha);
    ADM = adm; try { localStorage.removeItem(KEYNAME); sessionStorage.setItem(KEYNAME, hex(raw)); } catch(e){}
  };
  $('#cp').addEventListener('submit', e => { e.preventDefault(); guard(async () => {
    const f = e.target; if (f.pw.value !== f.pw2.value) return status('Šifre se ne poklapaju.', 'err');
    status('Mijenjam šifru…');
    const cur = await currentSecret(); await reseal(cur, f.pw.value, 'admin: nova šifra');
    status('✓ Šifra promijenjena.', 'ok'); f.reset();
  }); });
  $('#ct').addEventListener('submit', e => { e.preventDefault(); guard(async () => {
    const f = e.target, tok = f.tok.value.trim();
    const raw = await deriveRaw(f.pw.value, unb64(ADM.kdf.salt), ADM.kdf.iter);
    const cur = await unseal(ADM, raw).catch(() => { throw new Error('pogrešna šifra'); });
    status('Provjeravam novi token…');
    const repo = await gh('', {}, tok); if (!repo.permissions || !repo.permissions.push) throw new Error('novi token nema pravo pisanja');
    S.token = tok; await reseal({ token: tok, priv: cur.priv }, f.pw.value, 'admin: novi token');
    status('✓ Token zamijenjen.', 'ok'); f.reset();
  }); });
  $('[data-forget]').onclick = () => { logout(); };
}
async function currentSecret(){
  let h; try { h = sessionStorage.getItem(KEYNAME) || localStorage.getItem(KEYNAME); } catch(e){}
  if (!h) throw new Error('za promjenu šifre ponovo otključaj (sudo)');
  return unseal(ADM, unhex(h));
}

/* ---------------- ulaz ---------------- */
async function open(){
  try {
    if (!window.crypto || !crypto.subtle) { toast('admin radi samo preko https'); return; }
    if (S) { dashboard(curTab); return; }
    ADM = ADM || await publicAdminJson();
    if (BL.autoAdmin) { BL.autoAdmin = false; await tryRemembered(); return; }
    if (!ADM) { setupDialog(); return; }
    if (await tryRemembered()) { dashboard('posts'); return; }
    sudoDialog();
  } catch(e){ toast('admin: ' + e.message); }
}
window.BLAdmin = { open };
})();
