/* bashlab v3 – App Store izgled, staklo, animacije, router, i18n, GitHub podaci, QR, ⌘K, PWA */
(() => {
'use strict';
const BASE = window.PROJECTS;
let P = BASE.slice();
let DATA = { v: 0, posts: [], apps: [], hidden: [], edits: {} };
const shotSrc = s => /[/.]/.test(s) ? s : `assets/shots/${s}.webp`;
function normApp(p){
  return Object.assign({ tags: [], shots: [], c: ['#7cff01', '#0b3d2a'], icon: 'bolt', platform: 'Web', status: 'live', group: 'apps', cat: 'tools', t: { bs: { sub: '', short: '', long: '', feats: [] } } }, p);
}
function applyData(d){
  DATA = Object.assign({ v: 0, posts: [], apps: [], hidden: [], edits: {} }, d || {});
  const hid = new Set(DATA.hidden || []);
  const merged = BASE.filter(p => !hid.has(p.id)).map(p => {
    const e = DATA.edits && DATA.edits[p.id]; if (!e) return p;
    const q = Object.assign({}, p, e.f || {}); q.t = Object.assign({}, p.t);
    for (const l in (e.t || {})) q.t[l] = Object.assign({}, p.t[l] || p.t.bs, e.t[l]);
    return q;
  });
  P = merged.concat((DATA.apps || []).filter(a => a && a.id && !hid.has(a.id)).map(normApp));
  if (DATA.featured && P.some(p => p.id === DATA.featured)) P = P.map(p => (p.featured || p.id === DATA.featured) ? Object.assign({}, p, { featured: p.id === DATA.featured }) : p);
  if (!P.some(p => p.featured) && P[0]) P[0] = Object.assign({}, P[0], { featured: true });
  window.BL_DATA = DATA;
}
window.BL = { get data(){ return DATA; }, get base(){ return BASE; }, apply: d => { applyData(d); rerender(); }, rerender: () => rerender() };
function rerender(){ const y = scrollY; render(false); if (route().v === 'home') scrollTo(0, y); }
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer:fine)').matches;
const SITE = 'https://basaofficial.github.io/';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------------- jezici ---------------- */
const UI = {
  bs: { search:'traži', projects:'Projekti', about:'O meni', contact:'Kontakt', all:'sve', web:'web', apk:'apk', game:'igre',
    lead:'Pravim aplikacije koje stvarno koristim — za telefon, za igru i za posao.', nproj:'aplikacija', napk:'APK-a', updated:'ažurirano',
    featured:'Istaknuto', newL:'Novo',
    apps:'Aplikacije', appsSub:'Alati za posao, zdravlje i komunikaciju.', games:'Igre', gamesSub:'Za ekipu, za raid i za zabavu.', soonH:'Uskoro', soonSub:'U izradi u labu.',
    open:'Otvori', play:'Igraj', get:'Preuzmi', details:'Detalji', code:'Kod', soon:'uskoro', live:'live', back:'Sve aplikacije', apkSoon:'APK uskoro', tellMe:'Javi mi',
    desc:'Opis', more:'više', features:'Šta zna', install:'Instaliraj', qrT:'Skeniraj telefonom', qrApk:'Sa PC-a na telefon: skeniraj i APK se odmah skida.', qrWeb:'Sa PC-a na telefon: skeniraj i otvori.',
    news:'Šta je novo', newsNone:'Changelog trenutno nije dostupan.', size:'Veličina', version:'Verzija', platform:'Radi na',
    infoH:'Informacije', dev:'Developer', cat:'Kategorija', compat:'Kompatibilnost', price:'Cijena', free:'Besplatno', source:'Izvorni kod', shots:'Pregled',
    cats:{ games:'Igre', health:'Zdravlje i fitness', social:'Komunikacija', prod:'Produktivnost', tools:'Alati', edu:'Obrazovanje' },
    fH:'Prijedlozi i greške', fP:'Imaš ideju šta da dodam, našao si grešku ili imaš pitanje o nekoj od mojih aplikacija? Napiši mi.',
    fName:'Ime', fContact:'Mail ili Instagram', fContactPh:'tvoj@mail.com ili @instagram', fType:'O čemu se radi?',
    fTypes:['Prijedlog','Greška','Pitanje','Nešto drugo'], fAbout:'Odnosi se na', fNew:'Nova ideja',
    fMsg:'Poruka', fMsgPh:'Npr. u aplikaciji … bi bilo super da … / Greška se desi kad …', fSend:'Pošalji', fSending:'Šaljem…', fPriv:'Poruka se šalje na moj email preko servisa FormSubmit..',
    fOk:'✓ Poslano! Hvala.', fErr:'Nije uspjelo slanje. Pošalji mi direktno na mail:', fReq:'Upiši kontakt i poruku.', fAsk:'Prijedlog / greška',
    contactH:'Javi <span>se</span>', contactP:'Prijedlog, greška ili pitanje o nekoj aplikaciji? Piši mi na Instagram ili mail.',
    mailCopied:'✓ Mail kopiran: ', palhint:'↑↓ biraj · Enter otvori · Esc zatvori', palPh:'upiši projekat ili komandu…',
    cLang:'Jezik', cTop:'Na početak', cInst:'Instaliraj bashlab kao aplikaciju', cMail:'Kopiraj mail', cCoffee:'Buy me a coffee',
    installApp:'⤓ Instaliraj bashlab', installed:'✓ bashlab je instaliran', offline:'Offline si — prikazujem sačuvanu verziju.',
    activeP:'aktivnih projekata', firstLine:'prva linija koda', coffee:'kafa', inLab:'u labu', unknown:'nije poznato',
    typed:['ls ./projekti → armory  igre  metar  zvucnik  tonal  electro  bashtalk  fit  deutsch  auto','./build --apk --web','echo "dobrodošli u bashlab"'] },
  de: { search:'suchen', projects:'Projekte', about:'Über mich', contact:'Kontakt', all:'alle', web:'web', apk:'apk', game:'spiele',
    lead:'Ich baue Apps, die ich selbst benutze — fürs Handy, fürs Gaming und für die Arbeit.', nproj:'Apps', napk:'APKs', updated:'aktualisiert',
    featured:'Empfohlen', newL:'Neu',
    apps:'Apps', appsSub:'Tools für Arbeit, Gesundheit und Kommunikation.', games:'Spiele', gamesSub:'Für Freunde, für den Raid und zum Spaß.', soonH:'Demnächst', soonSub:'Gerade im Lab in Arbeit.',
    open:'Öffnen', play:'Spielen', get:'Laden', details:'Details', code:'Code', soon:'bald', live:'live', back:'Alle Apps', apkSoon:'APK bald', tellMe:'Bescheid geben',
    desc:'Beschreibung', more:'mehr', features:'Funktionen', install:'Installieren', qrT:'Mit dem Handy scannen', qrApk:'Vom PC aufs Handy: scannen und die APK lädt sofort.', qrWeb:'Vom PC aufs Handy: scannen und öffnen.',
    news:'Neuigkeiten', newsNone:'Changelog gerade nicht verfügbar.', size:'Größe', version:'Version', platform:'Läuft auf',
    infoH:'Informationen', dev:'Entwickler', cat:'Kategorie', compat:'Kompatibilität', price:'Preis', free:'Gratis', source:'Quellcode', shots:'Vorschau',
    cats:{ games:'Spiele', health:'Gesundheit & Fitness', social:'Kommunikation', prod:'Produktivität', tools:'Dienstprogramme', edu:'Bildung' },
    fH:'Vorschläge und Fehler', fP:'Du hast eine Idee, was ich hinzufügen soll, einen Fehler gefunden oder eine Frage zu einer meiner Apps? Schreib mir.',
    fName:'Name', fContact:'Mail oder Instagram', fContactPh:'deine@mail.de oder @instagram', fType:'Worum geht es?',
    fTypes:['Vorschlag','Fehler','Frage','Etwas anderes'], fAbout:'Bezieht sich auf', fNew:'Neue Idee',
    fMsg:'Nachricht', fMsgPh:'Z. B. in der App … wäre es super, wenn … / Der Fehler passiert, wenn …', fSend:'Senden', fSending:'Sende…', fPriv:'Die Nachricht wird über den Dienst FormSubmit per E-Mail an mich gesendet..',
    fOk:'✓ Gesendet! Danke.', fErr:'Senden fehlgeschlagen. Schreib mir direkt per Mail:', fReq:'Bitte Kontakt und Nachricht angeben.', fAsk:'Vorschlag / Fehler',
    contactH:'Schreib <span>mir</span>', contactP:'Vorschlag, Fehler oder Frage zu einer App? Schreib mir auf Instagram oder per Mail.',
    mailCopied:'✓ Mail kopiert: ', palhint:'↑↓ wählen · Enter öffnen · Esc schließen', palPh:'Projekt oder Befehl eingeben…',
    cLang:'Sprache', cTop:'Nach oben', cInst:'bashlab als App installieren', cMail:'Mail kopieren', cCoffee:'Buy me a coffee',
    installApp:'⤓ bashlab installieren', installed:'✓ bashlab ist installiert', offline:'Du bist offline — zeige gespeicherte Version.',
    activeP:'aktive Projekte', firstLine:'erste Codezeile', coffee:'Kaffee', inLab:'im Lab', unknown:'unbekannt',
    typed:['ls ./projekte → armory  igre  metar  zvucnik  tonal  electro  bashtalk  fit  deutsch  auto','./build --apk --web','echo "willkommen im bashlab"'] },
  en: { search:'search', projects:'Projects', about:'About', contact:'Contact', all:'all', web:'web', apk:'apk', game:'games',
    lead:'I build apps I actually use — for my phone, for gaming and for work.', nproj:'apps', napk:'APKs', updated:'updated',
    featured:'Featured', newL:'New',
    apps:'Apps', appsSub:'Tools for work, health and staying in touch.', games:'Games', gamesSub:'For friends, for the raid and for fun.', soonH:'Coming soon', soonSub:'Being built in the lab.',
    open:'Open', play:'Play', get:'Get', details:'Details', code:'Code', soon:'soon', live:'live', back:'All apps', apkSoon:'APK soon', tellMe:'Tell me',
    desc:'Description', more:'more', features:'What it does', install:'Install', qrT:'Scan with your phone', qrApk:'From PC to phone: scan and the APK downloads right away.', qrWeb:'From PC to phone: scan and open.',
    news:"What's new", newsNone:'Changelog not available right now.', size:'Size', version:'Version', platform:'Runs on',
    infoH:'Information', dev:'Developer', cat:'Category', compat:'Compatibility', price:'Price', free:'Free', source:'Source code', shots:'Preview',
    cats:{ games:'Games', health:'Health & Fitness', social:'Communication', prod:'Productivity', tools:'Utilities', edu:'Education' },
    fH:'Suggestions and bugs', fP:'Got an idea for something I should add, found a bug or have a question about one of my apps? Let me know.',
    fName:'Name', fContact:'Email or Instagram', fContactPh:'you@mail.com or @instagram', fType:'What is it about?',
    fTypes:['Suggestion','Bug','Question','Something else'], fAbout:'About', fNew:'New idea',
    fMsg:'Message', fMsgPh:'E.g. in the app … it would be great if … / The bug happens when …', fSend:'Send', fSending:'Sending…', fPriv:'Your message is sent to my email via FormSubmit..',
    fOk:'✓ Sent! Thanks.', fErr:'Sending failed. Email me directly:', fReq:'Please add your contact and a message.', fAsk:'Suggestion / bug',
    contactH:'Get in <span>touch</span>', contactP:'Suggestion, bug or question about an app? Message me on Instagram or by mail.',
    mailCopied:'✓ Mail copied: ', palhint:'↑↓ choose · Enter open · Esc close', palPh:'type a project or command…',
    cLang:'Language', cTop:'Back to top', cInst:'Install bashlab as an app', cMail:'Copy mail', cCoffee:'Buy me a coffee',
    installApp:'⤓ Install bashlab', installed:'✓ bashlab is installed', offline:"You're offline — showing the saved version.",
    activeP:'active projects', firstLine:'first line of code', coffee:'coffee', inLab:'in the lab', unknown:'unknown',
    typed:['ls ./projects → armory  igre  metar  zvucnik  tonal  electro  bashtalk  fit  deutsch  auto','./build --apk --web','echo "welcome to bashlab"'] }
};
Object.assign(UI.bs, { newsEy:'Novosti', newsH:'Iz laba', pinned:'Istaknuto', editedL:'izmijenjeno', allPosts:'Sve objave', liveL:'Uživo', liveFrom:'Poruka od basaofficial', updatedC:'Sadržaj je ažuriran', navBiz:'Za biznis', heroEy:'Web · Android · Igre', seeProj:'Pogledaj projekte', bizBtn:'Aplikacija za tvoju radnju',
  projSub:'Sve što sam napravio, složeno po vrsti. Otvori u pregledniku ili instaliraj na telefon.', fAllT:'Sve',
  bizEy:'Za biznis', bizH:'Aplikacije za radnje i restorane', bizP:'Pravim aplikacije po mjeri za auto servise, restorane i male radnje — od zakazivanja termina do narudžbi za stolom. Rade i bez interneta.',
  bizItems:[['Auto servis','Termini, narudžba dijelova i tablet za radionicu.'],['Restoran','QR i NFC meni, naručivanje za stolom i ekran za kuhinju.'],['Kiosk','Samoposluga na tabletu za brže narudžbe.'],['Offline','Radi i kad nestane interneta, sve se sinhronizuje.']],
  bizCta:'Pogledaj ponudu', bizAsk:'Pošalji upit',
  aboutEy:'O meni', aboutSub:'Ko stoji iza bashlaba i kako je sve počelo.', contactEy:'Kontakt',
  chIg:'Najbrži odgovor', chMail:'Klikni da kopiraš', chGh:'Izvorni kod projekata',
  footTag:'Besplatne web aplikacije, online igre i Android alati. Napravljeno u Njemačkoj, s ljubavlju iz Bosne.', footLinks:'Linkovi', footLegal:'Pravno', menu:'Meni' });
Object.assign(UI.de, { newsEy:'Neuigkeiten', newsH:'Aus dem Lab', pinned:'Angepinnt', editedL:'bearbeitet', allPosts:'Alle Beiträge', liveL:'Live', liveFrom:'Nachricht von basaofficial', updatedC:'Inhalt wurde aktualisiert', navBiz:'Für Firmen', heroEy:'Web · Android · Spiele', seeProj:'Projekte ansehen', bizBtn:'App für dein Geschäft',
  projSub:'Alles, was ich gebaut habe, nach Art sortiert. Im Browser öffnen oder aufs Handy installieren.', fAllT:'Alle',
  bizEy:'Für Firmen', bizH:'Apps für Werkstätten und Restaurants', bizP:'Ich baue maßgeschneiderte Apps für Kfz-Werkstätten, Restaurants und kleine Läden — von der Terminbuchung bis zur Bestellung am Tisch. Funktionieren auch ohne Internet.',
  bizItems:[['Werkstatt','Termine, Teilebestellung und Tablet für die Werkstatt.'],['Restaurant','QR- und NFC-Menü, Bestellung am Tisch und Küchendisplay.'],['Kiosk','Selbstbedienung am Tablet für schnellere Bestellungen.'],['Offline','Läuft auch ohne Internet und synchronisiert später.']],
  bizCta:'Angebot ansehen', bizAsk:'Anfrage senden',
  aboutEy:'Über mich', aboutSub:'Wer hinter bashlab steckt und wie alles begann.', contactEy:'Kontakt',
  chIg:'Schnellste Antwort', chMail:'Klicken zum Kopieren', chGh:'Quellcode der Projekte',
  footTag:'Kostenlose Web-Apps, Online-Spiele und Android-Tools. Gebaut in Deutschland, mit Liebe aus Bosnien.', footLinks:'Links', footLegal:'Rechtliches', menu:'Menü' });
Object.assign(UI.en, { newsEy:'News', newsH:'From the lab', pinned:'Pinned', editedL:'edited', allPosts:'All posts', liveL:'Live', liveFrom:'Message from basaofficial', updatedC:'Content updated', navBiz:'For business', heroEy:'Web · Android · Games', seeProj:'View projects', bizBtn:'Apps for your business',
  projSub:'Everything I have built, sorted by type. Open it in your browser or install it on your phone.', fAllT:'All',
  bizEy:'For business', bizH:'Apps for workshops and restaurants', bizP:'I build custom apps for car workshops, restaurants and small shops — from booking appointments to ordering at the table. They work offline too.',
  bizItems:[['Car workshop','Bookings, parts orders and a tablet for the workshop.'],['Restaurant','QR and NFC menu, ordering at the table and a kitchen screen.'],['Kiosk','Self-service on a tablet for faster orders.'],['Offline','Works without internet and syncs later.']],
  bizCta:'See the offer', bizAsk:'Send an inquiry',
  aboutEy:'About', aboutSub:'Who is behind bashlab and how it all started.', contactEy:'Contact',
  chIg:'Fastest reply', chMail:'Click to copy', chGh:'Source code of the projects',
  footTag:'Free web apps, online games and Android tools. Built in Germany, with love from Bosnia.', footLinks:'Links', footLegal:'Legal', menu:'Menu' });
/* Apple tema: novi tekstovi */
Object.assign(UI.bs, { aSub:'Aplikacije koje jednostavno rade.', aEy:'basaofficial dev', aboutH2:'Anel. Poznat kao Basa.', langsL:'jezika',
  manif:'Svaka aplikacija počinje stvarnim problemom. Učenje njemačkog. Planiranje instalacije. Igra sa društvom. Rezultat je alat koji otvoriš jednim klikom i koji radi na svakom telefonu.' });
Object.assign(UI.de, { aSub:'Apps, die einfach funktionieren.', aEy:'basaofficial dev', aboutH2:'Anel. Bekannt als Basa.', langsL:'Sprachen',
  manif:'Jede App beginnt mit einem echten Problem. Deutsch lernen. Eine Installation planen. Ein Spieleabend. Das Ergebnis ist ein Werkzeug, das du mit einem Klick öffnest und das auf jedem Handy läuft.' });
Object.assign(UI.en, { aSub:'Apps that just work.', aEy:'basaofficial dev', aboutH2:'Anel. Known as Basa.', langsL:'languages',
  manif:'Every app starts with a real problem. Learning German. Planning an installation. A game night with friends. The result is a tool you open in one click that runs on any phone.' });
const qLang = new URLSearchParams(location.search).get('lang');
let L = (qLang && UI[qLang] && qLang) || localStorage.getItem('bl_lang') || ((navigator.language || '').toLowerCase().startsWith('de') ? 'de' : 'bs');
if (!UI[L]) L = 'bs';
const t = k => (UI[L] && UI[L][k]) ?? UI.bs[k] ?? k;
/* zaključani projekti (p.lock = sha256 šifre malim slovima) */
const LOCK_TXT = {
  bs: { sub: 'Zaključano', short: 'Privatna aplikacija. Otključaj šifrom.', h: 'Zaključana aplikacija', p: 'Upiši šifru da vidiš aplikaciju i preuzimanje.', ph: 'Šifra', go: 'Otključaj', bad: 'Pogrešna šifra' },
  de: { sub: 'Gesperrt', short: 'Private App. Mit Passwort entsperren.', h: 'Gesperrte App', p: 'Gib das Passwort ein, um die App und den Download zu sehen.', ph: 'Passwort', go: 'Entsperren', bad: 'Falsches Passwort' },
  en: { sub: 'Locked', short: 'Private app. Unlock with a password.', h: 'Locked app', p: 'Enter the password to see the app and the download.', ph: 'Password', go: 'Unlock', bad: 'Wrong password' } };
const lt = k => (LOCK_TXT[L] || LOCK_TXT.bs)[k];
const unlocked = id => { try { return localStorage.getItem('bl_unlock_' + id) === '1'; } catch(e) { return false; } };
const isLocked = p => !!p.lock && !unlocked(p.id);
async function sha256(txt){ const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
async function tryUnlock(id, pass){
  const p = P.find(x => x.id === id); if (!p) return false;
  if (await sha256(pass.trim().toLowerCase()) !== p.lock) return false;
  try { localStorage.setItem('bl_unlock_' + id, '1'); } catch(e){}
  return true;
}
const pt = p => isLocked(p) ? { sub: lt('sub'), short: lt('short'), long: '', more: '', feats: [] } : (p.t[L] || p.t.bs);
const catName = p => t('cats')[p.cat] || '';
function setLang(l){
  L = l; try { localStorage.setItem('bl_lang', l); } catch(e){}
  document.documentElement.lang = l;
  $$('.lang button').forEach(b => b.classList.toggle('on', b.dataset.l === l));
  $$('[data-i]').forEach(n => n.textContent = t(n.dataset.i));
  $('#palq').placeholder = t('palPh');
  render(false);
}

/* ---------------- ikone ---------------- */
const IC = {
  pad:'<path d="M6.5 8h11a4 4 0 0 1 3.9 4.8l-.8 4a2.6 2.6 0 0 1-4.6 1l-1.5-2H9.5l-1.5 2a2.6 2.6 0 0 1-4.6-1l-.8-4A4 4 0 0 1 6.5 8z"/><path d="M8 11v3M6.5 12.5h3"/><circle cx="15.5" cy="11.5" r=".8" fill="currentColor"/><circle cx="17.2" cy="13.6" r=".8" fill="currentColor"/>',
  shield:'<path d="M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5z"/><path d="M9.5 15l2.5-7 2.5 7M10.4 12.6h3.2"/>',
  dice:'<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.3" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.3" fill="currentColor"/><circle cx="15.5" cy="8.5" r="1.3" fill="currentColor"/><circle cx="8.5" cy="15.5" r="1.3" fill="currentColor"/>',
  apple:'<path d="M12 7c-2-3-7-2-7 3 0 6 4 11 7 11s7-5 7-11c0-5-5-6-7-3z"/><path d="M12 7c0-2 1-4 3-4"/>',
  radio:'<rect x="7" y="2" width="10" height="20" rx="3"/><path d="M12 6v3M10 13h4M10 16h4"/><path d="M3 9a6 6 0 0 0 0 6M21 9a6 6 0 0 1 0 6"/>',
  bolt:'<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  battery:'<rect x="2" y="7" width="17" height="10" rx="2.5"/><path d="M22 11v2"/><path d="M6 10v4M9.5 10v4M13 10v4"/>',
  hand:'<path d="M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.4l-3.6-3.6a2 2 0 0 1 2.8-2.8L7 15"/>',
  ruler:'<path d="M3 16.5L16.5 3 21 7.5 7.5 21z"/><path d="M7 12.5l2 2M9.8 9.7l1.4 1.4M12.5 7l2 2M15.3 4.2l1.4 1.4"/>',
  book:'<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5A2.5 2.5 0 0 1 6.5 19H20M9 7h7M9 11h5"/>',
  car:'<path d="M5 17h14v-5l-2-5H7l-2 5z"/><path d="M5 12h14"/><circle cx="8" cy="15" r="1.2" fill="currentColor"/><circle cx="16" cy="15" r="1.2" fill="currentColor"/><path d="M6 17v2M18 17v2"/>',
  speaker:'<path d="M4 9h3l5-4v14l-5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18.5 6a8 8 0 0 1 0 12"/>',
  drone:'<circle cx="5.5" cy="5.5" r="2.5"/><circle cx="18.5" cy="5.5" r="2.5"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/><path d="M7.5 7.5l2.5 2.5M16.5 7.5L14 10M7.5 16.5l2.5-2.5M16.5 16.5L14 14"/><rect x="9.5" y="9.5" width="5" height="5" rx="1.2"/>',
  music:'<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'
};
Object.assign(IC, {
  watch:'<rect x="6.5" y="6" width="11" height="12" rx="3.5"/><path d="M9 6l.6-3.5h4.8L15 6M9 18l.6 3.5h4.8L15 18"/><path d="M10.4 9.6l4 1.6-1.7.8-.8 1.7z"/>',
  frame:'<rect x="2.5" y="4" width="19" height="13" rx="2.5"/><path d="M5.5 14l4-4.5 3 3 2-2 4 3.5M8.5 20.5h7"/><circle cx="16" cy="7.8" r="1"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  wrench:'<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
  food:'<path d="M7 2v9M4 2v5a3 3 0 0 0 6 0V2M7 11v11M17 22V2c-2.5 1.5-4 4-4 8h4"/>',
  tablet:'<rect x="4" y="2" width="16" height="20" rx="3"/><path d="M11 18h2"/>',
  pen:'<path d="M15.5 4.5l4 4L9 19l-5 1 1-5z"/><path d="M13.5 6.5l4 4"/>',
  cloud:'<path d="M7 18a5 5 0 0 1-.6-10A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z"/><path d="M3 3l18 18"/>' });
const svg = (k, sw = 1.8) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${IC[k] || ''}</svg>`;
const appIc = (p, cls = '') => `<div class="appic ${cls}" style="--c1:${p.c[0]};--c2:${p.c[1]}">${svg(p.icon, 1.9)}</div>`;
const I_DL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>';
const I_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
const I_ARR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7M9 7h8v8"/></svg>';
const I_IG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6" fill="currentColor"/></svg>';
const I_GH = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.2-3.4-1.2-.4-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.3-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.8 1a9.6 9.6 0 0 1 5 0c1.9-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.3 4.7-4.6 5 .4.3.7.9.7 1.9V21c0 .3.2.6.7.5A10 10 0 0 0 12 2z"/></svg>';
const I_MAIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 7l9 6 9-6"/></svg>';

/* ---------------- GitHub (verzije, changelog, "ažurirano") ---------------- */
const TTL = 30 * 60 * 1000, FRESH = 60 * 1000, mem = {};   // početna: do 30 min staro (limit 60 poziva/h), stranica aplikacije: do 1 min
async function gh(path, ttl = TTL){
  const k = 'bl_gh:' + path;
  if (mem[k] && Date.now() - mem[k].t < ttl) return mem[k].d;
  try { const c = JSON.parse(localStorage.getItem(k) || 'null'); if (c && Date.now() - c.t < ttl) { mem[k] = { t: c.t, d: c.d }; return c.d; } } catch(e){}
  const d = (async () => {
    try {
      const r = await fetch('https://api.github.com/' + path, { headers: { Accept: 'application/vnd.github+json' } });
      if (!r.ok) throw new Error(r.status);
      const d = await r.json();
      try { localStorage.setItem(k, JSON.stringify({ t: Date.now(), d })); } catch(e){}
      return d;
    } catch(e) {   // offline / limit: stari keš je bolji nego ništa
      try { const c = JSON.parse(localStorage.getItem(k) || 'null'); if (c) return c.d; } catch(_){}
      return null;
    }
  })();
  mem[k] = { t: Date.now(), d };
  return d;
}
/* verzija iz fajla na samom sajtu (p.gh.ver): radi i kad je GitHub limit potrošen */
async function fileVer(u){ try { const r = await fetch(u, { cache: 'no-cache' }); return r.ok ? ((await r.text()).match(/VERSION = "(.+?)"/) || [])[1] : null; } catch(e){ return null; } }
async function info(p, ttl){
  if (!p.gh) return null;
  const { repo, path, release } = p.gh;
  const [commits, rels, fv] = await Promise.all([
    gh(`repos/${repo}/commits?per_page=6${path ? '&path=' + encodeURIComponent(path) : ''}`, ttl),
    release ? gh(`repos/${repo}/releases?per_page=${p.gh.tag ? 20 : 1}`, ttl) : null,
    p.gh.ver ? fileVer(p.gh.ver) : null
  ]);
  const out = { log: [], updated: null, version: null, size: null };
  if (Array.isArray(commits)) {
    out.log = commits.map(c => ({ m: (c.commit.message || '').split('\n')[0], d: c.commit.author && c.commit.author.date, sha: c.sha.slice(0, 7) }))
      .filter(c => !/^merge /i.test(c.m));
    out.updated = out.log[0] && out.log[0].d;
  }
  const rel = Array.isArray(rels) && (p.gh.tag ? rels.find(r => r.tag_name.startsWith(p.gh.tag)) : rels[0]);
  if (rel) {
    const r = rel, a = (r.assets || []).find(x => /\.(apk|exe)$/i.test(x.name));
    out.version = r.name && /\d/.test(r.name) ? r.name : r.tag_name;
    if (a) { out.size = a.size; out.apkUrl = a.browser_download_url; }
    if (!out.updated || new Date(r.published_at) > new Date(out.updated)) out.updated = r.published_at;
  }
  // verzija iz poruke commita (npr. "v1.5.4: …") je ljudskija od build broja
  const vm = out.log.map(c => (c.m.match(/^v?(\d+\.\d+(?:\.\d+)?)\b/) || [])[1]).find(Boolean);
  if (vm) out.version = 'v' + vm;
  if (fv) out.version = 'v' + fv;
  return out;
}
function ago(iso){
  if (!iso) return t('unknown');
  const s = (new Date(iso) - Date.now()) / 1000, rtf = new Intl.RelativeTimeFormat(L === 'bs' ? 'hr' : L, { numeric: 'auto' });
  const U = [['year', 31536e3], ['month', 2592e3], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]];
  for (const [u, n] of U) if (Math.abs(s) >= n || u === 'minute') return rtf.format(Math.round(s / n), u);
}
const mb = b => b ? (b / 1048576 >= 1 ? (b / 1048576).toFixed(1) + ' MB' : Math.round(b / 1024) + ' KB') : '';
const abs = u => /^https?:/.test(u) ? u : SITE + u.replace(/^\.?\//, '');
const isFile = u => /\.apk$/i.test(u);
/* APK s GitHub Releasesa: na sajtu se ne vidi GitHub link, klik odmah skida najnoviji .apk */
const ghApk = u => /github\.com\/.+\/releases\//i.test(u || '');
/* link /releases/latest/ uvijek vodi na najnoviji .exe; keširani podaci s API-ja znaju biti stari */
const latestExe = p => /\/releases\/latest\/download\//i.test(p.exe || '') ? p.exe : null;
async function goExe(p){ if (window.blDownload) window.blDownload((p.exe || '').split('/').pop()); const u = latestExe(p); if (u) { location.href = u; return; } const d = await info(p); location.href = (d && d.apkUrl) || p.exe; }
/* aplikacije sa svojom stranicom (/rok/, /auto/ …) imaju čist link bez #/p/ */
const pHref = p => p.page || '#/p/' + p.id;
/* direktan link na najnoviji APK iz izdanja: klik odmah skida fajl, bez čekanja i bez otvaranja GitHuba */
const directApk = p => ghApk(p.apk) && p.gh && p.gh.asset ? `https://github.com/${p.gh.repo}/releases/latest/download/${p.gh.asset}` : null;
const dlName = p => (p.gh && p.gh.asset) || (p.apk || '').split('/').pop();
const apkHref = p => directApk(p) || (isFile(p.apk) ? p.apk : ghApk(p.apk) ? pHref(p) : p.apk);
const apkAttrs = p => isFile(p.apk) ? `download type="application/vnd.android.package-archive" data-dl="${esc(dlName(p))}"` : directApk(p) ? `data-dl="${esc(dlName(p))}" rel="noopener"` : ghApk(p.apk) ? 'data-gh-apk' : 'target="_blank" rel="noopener"';
async function goApk(p){ if (window.blDownload) window.blDownload(dlName(p)); const u = directApk(p); if (u) { location.href = u; return; } const d = ghApk(p.apk) ? await info(p) : null; location.href = (d && d.apkUrl) || p.apk; }
const exeBtn = (p, cls, label) => ghApk(p.exe)
  ? `<a class="btn ${cls}" href="${esc(pHref(p))}" data-gh-exe data-apk="${p.id}">${label}</a>`
  : `<a class="btn ${cls}" href="${esc(p.exe)}" download data-exe="${p.id}" data-apk="${p.id}">${label}</a>`;
/* .exe link uvijek pokazuje na najnoviji build iz GitHub Releasesa */
async function fillExe(p){ if (!p.exe || !p.gh) return; const d = await info(p); if (d && d.apkUrl) $$(`[data-exe="${p.id}"]`).forEach(a => a.href = d.apkUrl); }

/* ---------------- statistika (GoatCounter, bez kolačića) ---------------- */
function count(path, title, event){
  try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path, title: title || path, event: !!event }); } catch(e){}
}

/* ---------------- render: početna ---------------- */
function webLabel(p){ return p.id === 'igre' ? t('play') : t('open'); }
function mainAct(p){
  if (isLocked(p)) return `<a class="btn sm" href="#/p/${p.id}">🔒 ${lt('go')}</a>`;
  if (p.status === 'soon' && !p.web && !p.apk && !p.exe) return `<span class="btn sm dis">${t('soon')}</span>`;
  if (p.web) return `<a class="btn sm pri" href="${esc(p.web)}" ${/^https?:/.test(p.web) ? 'target="_blank" rel="noopener"' : ''}>${webLabel(p)}</a>`;
  if (p.exe && !p.apk) return exeBtn(p, 'sm pri', t('get'));
  return `<a class="btn sm pri" href="${esc(apkHref(p))}" ${apkAttrs(p)} data-apk="${p.id}">${t('get')}</a>`;
}
function actions(p, small){
  const a = [];
  if (isLocked(p)) return '';
  if (p.apk) a.push(`<a class="btn pri" href="${esc(apkHref(p))}" ${apkAttrs(p)} data-apk="${p.id}">${I_DL}${t('get')} APK</a>`);
  if (p.exe) a.push(exeBtn(p, p.apk ? '' : 'pri', `${I_DL}${t('get')} .exe`));
  if (p.web) a.push(`<a class="btn ${p.apk || p.exe ? '' : 'pri'}" href="${esc(p.web)}" ${/^https?:/.test(p.web) ? 'target="_blank" rel="noopener"' : ''}>${p.apk ? I_ARR : I_PLAY}${webLabel(p)}${p.apk && p.id === 'armory' ? ' (demo)' : ''}</a>`);
  if (!p.apk && !p.web && !p.exe) a.push(`<span class="btn dis">${t('apkSoon')}</span>`, `<a class="btn" href="#/kontakt">${t('tellMe')}</a>`);
  if (small) a.push(`<a class="btn" href="${esc(pHref(p))}">${t('details')}</a>`);
  else {
    if (p.alt) a.push(`<a class="btn" href="${esc(p.alt.href)}">${esc(p.alt.label[L] || p.alt.label.bs)}</a>`);
    a.push(`<button class="btn" type="button" data-ask="${esc(p.name)}">${I_MAIL}${t('fAsk')}</button>`);
  }
  return a.join('');
}
function tileHtml(p, i){
  const x = pt(p), soon = p.status === 'soon';
  return `<div class="tile rv" data-id="${p.id}" tabindex="0" role="link" aria-label="${esc(p.name)}" style="--i:${i % 8};--c1:${p.c[0]};--c2:${p.c[1]}">
    <div class="tile-top">${appIc(p)}<div class="tt"><h3${p.featured ? '' : ` style="view-transition-name:title-${p.id}"`}>${esc(p.name)}</h3><div class="tsub">${esc(x.sub)}</div></div>${soon ? `<span class="badge soon">beta</span>` : p.isNew ? `<span class="badge new">${t('newL')}</span>` : ''}</div>
    <p>${esc(x.short)}</p>
    <div class="tile-bot"><span class="tcat">${esc(catName(p))}${p.apk ? ' · APK' : p.exe ? ' · Windows' : ''}</span>${mainAct(p)}</div>
  </div>`;
}
function groupHtml(key, list, sub){
  if (!list.length) return '';
  return `<div class="grp" data-grp="${key}">
    <div class="gh rv"><h3>${t(key)}</h3><p>${esc(sub)}</p><span class="ln"></span></div>
    <div class="tiles">${list.map(tileHtml).join('')}</div></div>`;
}
function homeHtml(){
  const f = P.find(p => p.featured), fx = pt(f);
  const napk = P.filter(p => p.apk).length, live = P.filter(p => p.status === 'live');
  const games = live.filter(p => p.group === 'games'), apps = live.filter(p => p.group === 'apps'), soon = P.filter(p => p.status === 'soon');
  const tabs = [['all', t('fAllT'), live.length + soon.length], ['games', t('games'), games.length], ['apps', t('apps'), apps.length], ['soonH', t('soonH'), soon.length]].filter(x => x[2]);
  const ls = live.map((p, k) => `<a href="${esc(pHref(p))}" style="--k:${k};--c1:${p.c[0]};--c2:${p.c[1]}"><i></i>${esc(p.id)}</a>`).join('');
  const tk1 = live.map(p => `<a href="${esc(pHref(p))}">${appIc(p, 'sm')}${esc(p.name)}</a>`).join('');
  const tk2 = ['HTML', 'CSS', 'JavaScript', 'Android', 'Kotlin', 'Firebase', 'WebGL', 'Three.js', 'PWA', 'Android Auto', 'GitHub Actions', 'Offline-first'].map(x => `<span><b>$</b>${x}</span>`).join('');
  const BI = ['wrench', 'food', 'tablet', 'cloud'];
  return `
  <section class="hero ahero" id="top">
    <div class="ah-in">
      <svg class="ah-logo" viewBox="0 0 64 64" aria-hidden="true"><rect class="s" x="4" y="4" width="56" height="56" rx="15" fill="#000"/><path class="s" d="M29 20v9L19.5 46.5Q17.6 52 23 52H41Q46.4 52 44.5 46.5L35 29v-9M26.5 20H37.5"/><path class="s g" d="M25.5 39.5l4 3-4 3"/><rect class="cr" x="31" y="44.2" width="7" height="2.2" rx="1"/></svg>
      <p class="ah-ey">${esc(t('aEy'))}</p>
      <h1 class="ah-t" aria-label="bashlab">bashlab<span class="dot">.</span></h1>
      <p class="ah-sub"><span class="gt">${esc(t('aSub'))}</span></p>
      <p class="ah-lead">${esc(t('lead'))}</p>
      <div class="cta">
        <a class="btn pri" href="#/projekti" data-go="projekti">${t('seeProj')}</a>
        <a class="btn" href="#/biznis" data-go="biznis" data-admin-only>${t('bizBtn')}</a>
      </div>
    </div>
    <div class="ah-hint" aria-hidden="true"></div>
  </section>

  <section class="sec amanif"><div class="container">
    <p class="am-t" id="manif">${esc(t('manif'))}</p>
    <dl class="kpis am-k">
      <div><dt>${t('nproj')}</dt><dd data-c="${live.length}">${live.length}</dd></div>
      <div><dt>${t('napk')}</dt><dd data-c="${napk}">${napk}</dd></div>
      <div><dt>${t('updated')}</dt><dd id="lastUpd"><small>…</small></dd></div>
    </dl>
  </div></section>

  ${postsHtml()}


  <section class="sec" id="projekti"><div class="container">
    <div class="sh rv"><div><span class="eyebrow">${t('heroEy')}</span><h2><span class="mk"><span>${t('projects')}</span></span></h2><p>${esc(t('projSub'))}</p></div>
      <div class="tabs" role="tablist" aria-label="${t('projects')}"><i class="ind" aria-hidden="true"></i>${tabs.map((x, i) => `<button type="button" role="tab" data-f="${x[0]}" aria-selected="${i === 0}" class="${i === 0 ? 'on' : ''}">${esc(x[1])}<span>${x[2]}</span></button>`).join('')}</div></div>
    <div class="feat rv" data-id="${f.id}" data-grp-f="${f.group}" tabindex="0" role="link" aria-label="${esc(f.name)}" style="--c1:${f.c[0]};--c2:${f.c[1]}">
      <div class="feat-txt">
        <span class="eyebrow">${f.isNew ? '✨ ' + t('newL') : t('featured')} · <span data-ver="${f.id}">live</span></span>
        <h3 style="view-transition-name:title-${f.id}">${esc(f.name)}</h3>
        <div class="fsub">${esc(fx.sub)}</div>
        <p>${esc(fx.long)}</p>
        <div class="feat-app">${appIc(f)}<div><b>${esc(f.name)}</b><small>${esc(catName(f))} · ${esc(f.platform)}</small></div></div>
        <div class="cta">${actions(f, true)}</div>
      </div>
      <div class="feat-shots" data-loop>${f.shots.slice(0, 2).map((s, i) => `<img src="${esc(shotSrc(s))}" alt="${esc(f.name)}" width="600" height="1298" ${i === 0 ? `style="view-transition-name:shot-${f.id}"` : ''} loading="lazy">`).join('')}</div>
    </div>
    ${groupHtml('games', games, t('gamesSub'))}
    ${groupHtml('apps', apps, t('appsSub'))}
    ${groupHtml('soonH', soon, t('soonSub'))}
  </div></section>

  <section class="sec" id="biznis" data-admin-only><div class="container">
    <div class="biz rv">
      <div><span class="eyebrow">${t('bizEy')}</span><h2><span class="mk"><span>${t('bizH')}</span></span></h2><p>${esc(t('bizP'))}</p>
        <div class="cta"><a class="btn pri" href="ponuda/">${t('bizCta')}${I_ARR}</a><button class="btn" type="button" data-ask="Ponuda">${I_MAIL}${t('bizAsk')}</button></div></div>
      <div class="bizg" data-loop>${t('bizItems').map((x, i) => `<div class="bizc" style="--i:${i}"><span class="ic">${svg(BI[i], 2)}</span><b>${esc(x[0])}</b><span>${esc(x[1])}</span></div>`).join('')}</div>
    </div>
  </div></section>

  <section class="sec" id="o-meni"><div class="container">
    <div class="aabout">
      <div class="rv"><span class="eyebrow">${t('aboutEy')}</span><h2 class="aa-h">${esc(t('aboutH2'))}</h2></div>
      <p class="aa-p" id="aboutTxt">${L === 'de' ? 'Alles begann 2016 mit WoW auf dem Warmane-Server. Die Truppe brauchte eine Addon-Datenbank, also habe ich eine gebaut. Heute baue ich Web-Apps, Spiele und Android-Tools, die ich selbst jeden Tag benutze.'
 : L === 'en' ? 'It all started in 2016 with WoW on the Warmane server. The crew needed an addon database, so I built one. Today I build web apps, games and Android tools that I use myself every day.'
 : 'Sve je počelo 2016. s WoW-om na Warmane serveru. Ekipi je trebala baza za addone, pa sam je napravio. Danas pravim web aplikacije, igre i Android alate koje i sam koristim svaki dan.'}</p>
    </div>
    <div class="stats astats">
      <div class="stat rv"><b data-c="${live.length}">0</b><span>${t('activeP')}</span></div>
      <div class="stat rv" style="--i:1"><b data-c="2016">0</b><span>${t('firstLine')}</span></div>
      <div class="stat rv" style="--i:2"><b data-c="${napk}">0</b><span>${t('napk')}</span></div>
      <div class="stat rv" style="--i:3"><b data-c="3">0</b><span>${t('langsL')}</span></div>
    </div>
  </div></section>
  ${contactHtml('')}`;
}
function contactHtml(n){
  return `<section class="sec" id="kontakt"><div class="container"><div class="contact">
    <div class="intro rv"><span class="eyebrow">${t('contactEy')}</span><h2><span class="mk"><span>${t('contactH')}</span></span></h2>
      <p>${esc(t('contactP'))}</p>
      <div class="chans">
        <a class="chan" href="https://instagram.com/basa.gtm" target="_blank" rel="noopener"><span class="ic">${I_IG}</span><span><b>Instagram · @basa.gtm</b><small>${t('chIg')}</small></span><span class="arr">↗</span></a>
        <button class="chan" data-mail type="button"><span class="ic">${I_MAIL}</span><span><b>wbash.dev@gmail.com</b><small>${t('chMail')}</small></span><span class="arr">⧉</span></button>
      </div></div>
    <form class="req rv" id="req" novalidate style="--i:1">
      <div class="req-h">${esc(t('fH'))}</div>
      <p class="req-p">${esc(t('fP'))}</p>
      <div class="req-row">
        <label><span>${esc(t('fName'))}</span><input name="ime" autocomplete="name" maxlength="80"></label>
        <label><span>${esc(t('fContact'))} *</span><input name="kontakt" required maxlength="120" placeholder="${esc(t('fContactPh'))}"></label>
      </div>
      <div class="req-l">${esc(t('fType'))}</div>
      <div class="req-chips">${t('fTypes').map((x, i) => `<label class="chip"><input type="radio" name="vrsta" value="${esc(x)}" ${i === 0 ? 'checked' : ''}><span>${esc(x)}</span></label>`).join('')}</div>
      <label><span>${esc(t('fAbout'))}</span><select name="app"><option value="">${esc(t('fNew'))}</option><option value="Ponuda" data-admin-only>Ponuda · ${esc(t('bizEy'))}</option>${P.map(p => `<option value="${esc(p.name)}">${esc(p.name)}</option>`).join('')}</select></label>
      <label><span>${esc(t('fMsg'))} *</span><textarea name="poruka" required rows="5" maxlength="3000" placeholder="${esc(t('fMsgPh'))}"></textarea></label>
      <input type="text" name="_honey" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
      <div class="req-st" role="status" aria-live="polite"></div>
      <div class="req-foot"><p>${esc(t('fPriv'))}</p>
        <button class="btn pri req-send" type="submit">${I_MAIL}<span>${esc(t('fSend'))}</span></button></div>
    </form></div></div></section>`;
}
function fmtDate(iso){ try { return new Date(iso).toLocaleDateString(L === 'bs' ? 'hr' : L, { day: 'numeric', month: 'long', year: 'numeric' }); } catch(e){ return ''; } }
function richText(s){ return esc(s).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/\n/g, '<br>'); }
function postsHtml(){
  const ps = (DATA.posts || []).slice().sort((a, b) => (b.pinned - a.pinned) || (new Date(b.date) - new Date(a.date)));
  if (!ps.length) return '';
  return `<section class="sec news" id="novosti"><div class="container">
    <div class="sh rv"><div><span class="eyebrow ln">${t('newsEy')}</span><h2><span class="mk"><span>${t('newsH')}</span></span></h2></div></div>
    <div class="posts">${ps.map((p, i) => `<article class="post rv${p.pinned ? ' pin' : ''}${i > 2 ? ' more' : ''}" data-post="${esc(p.id)}" style="--i:${i % 3}">
      ${p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy" decoding="async">` : ''}
      <div class="pm">${p.pinned ? `<span class="badge new">${t('pinned')}</span>` : ''}<time datetime="${esc(p.date)}">${esc(fmtDate(p.date))}</time>${p.edited ? `<span class="ed">· ${t('editedL')}</span>` : ''}</div>
      <h3>${esc(p.title)}</h3><div class="pb">${richText(p.body || '')}</div></article>`).join('')}</div>
    ${ps.length > 3 ? `<button class="btn ghost more-btn" type="button" data-more>${t('allPosts')} (${ps.length})</button>` : ''}
  </div></section>`;
}
function footHtml(){
  const live = P.filter(p => p.status === 'live');
  return `<div class="container">
    <div class="foot">
      <div class="about-f"><a href="#/" class="logo" aria-label="bashlab"><svg class="lg" viewBox="0 0 64 64" aria-hidden="true"><rect x="4" y="4" width="56" height="56" rx="15"/><path d="M29 20v9L19.5 46.5Q17.6 52 23 52H41Q46.4 52 44.5 46.5L35 29v-9M26.5 20H37.5"/><path class="g" d="M25.5 39.5l4 3-4 3M31 45.3h7"/></svg><span>bashlab</span></a><p>${esc(t('footTag'))}</p>
        <button class="btn install${deferredInstall ? ' on' : ''}" id="inst" type="button">${t('installApp')}</button></div>
      <div><h2>${t('projects')}</h2><ul>${live.map(p => `<li><a href="${esc(pHref(p))}">${esc(p.name)}</a></li>`).join('')}</ul></div>
      <div><h2>${t('footLinks')}</h2><ul>
        <li data-admin-only><a href="ponuda/">${t('bizEy')}</a></li>
        <li><a href="#/kontakt" data-go="kontakt">${t('contact')}</a></li>
        <li><a href="https://instagram.com/basa.gtm" target="_blank" rel="noopener">Instagram</a></li>
        <li><button type="button" data-pal>${t('search')} · ⌘K</button></li></ul></div>
      
    </div>
    <div class="foot-b"><span>© ${new Date().getFullYear()} <b>bashlab</b> · basaofficial dev</span><span>made with &lt;/&gt; &amp; ☕</span></div>
  </div>`;
}
/* Slanje upita: Web3Forms ako je upisan ključ, inače FormSubmit */
const W3F_KEY = '';
async function sendMail(body){
  if (W3F_KEY) {
    const data = { access_key: W3F_KEY, subject: body._subject, from_name: 'bashlab sajt', botcheck: '' };
    if (body._replyto) data.replyto = body._replyto;
    for (const k in body) if (k[0] !== '_') data[k] = body[k];
    const r = await fetch('https://api.web3forms.com/submit', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(data) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.success !== true) throw new Error(j.message || r.status);
    return;
  }
  const r = await fetch('https://formsubmit.co/ajax/wbash.dev@gmail.com', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || String(j.success) !== 'true') throw new Error(j.message || r.status);
}
async function sendReq(e){
  e.preventDefault();
  const f = e.currentTarget, st = f.querySelector('.req-st'), btn = f.querySelector('.req-send');
  const d = Object.fromEntries(new FormData(f));
  if (d._honey) return;
  if (!d.kontakt.trim() || !d.poruka.trim()) { st.className = 'req-st err'; st.textContent = t('fReq'); return; }
  btn.disabled = true; btn.querySelector('span').textContent = t('fSending'); st.className = 'req-st'; st.textContent = '';
  const body = { 'Ime': d.ime || '-', 'Kontakt': d.kontakt, 'Vrsta': d.vrsta, 'Aplikacija': d.app || 'Nova ideja', 'Poruka': d.poruka, 'Jezik': L,
    _subject: `bashlab upit: ${d.vrsta}${d.app ? ' – ' + d.app : ''}`, _template: 'table', _captcha: 'false' };
  if (/^\S+@\S+\.\S+$/.test(d.kontakt.trim())) body._replyto = d.kontakt.trim();
  try {
    await sendMail(body);
    f.reset(); st.className = 'req-st ok'; st.textContent = t('fOk'); count('upit', 'Upit poslan', true);
  } catch (err) {
    st.className = 'req-st err';
    st.innerHTML = `${esc(t('fErr'))} <a href="mailto:wbash.dev@gmail.com?subject=${encodeURIComponent('bashlab upit')}&body=${encodeURIComponent(d.poruka)}">wbash.dev@gmail.com</a>`;
  } finally { btn.disabled = false; btn.querySelector('span').textContent = t('fSend'); }
}
/* glatko skrolovanje do elementa ili pozicije (assets/js/smooth.js, kao Lenis) */
function glide(n){ if (n == null) return; if (window.BLScroll) return window.BLScroll.to(n); typeof n === 'number' ? scrollTo({ top: n, behavior: reduce ? 'auto' : 'smooth' }) : n.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); }
function askFor(name){
  const f = $('#req'); if (!f) return;
  const sel = f.querySelector('select[name=app]'); if (sel) sel.value = name;
  glide(f);
  setTimeout(() => f.querySelector('textarea').focus({ preventScroll: true }), 600);
}

/* ---------------- render: stranica projekta (App Store) ---------------- */
function lockHtml(p){
  return `<section class="pp container">
    <a class="back" href="#/">← ${t('back')}</a>
    <div class="lockbox">${appIc(p, 'xl')}
      <h1>${esc(p.name)}</h1>
      <p>🔒 ${lt('p')}</p>
      <form id="unlockF" data-lockid="${p.id}"><input type="password" id="unlockP" placeholder="${lt('ph')}" autocomplete="current-password" required>
      <button class="btn pri" type="submit">${lt('go')}</button></form>
      <div class="lockerr" id="unlockE" hidden>${lt('bad')}</div>
    </div></section>`;
}
function projectHtml(p){
  if (isLocked(p)) return lockHtml(p);
  const x = pt(p), target = p.apk || p.web; p.platform = p.platform || 'Web';
  const gal = p.shots.length ? `<div class="gal${p.wide ? ' wide' : ''}" role="list">${p.shots.map((s, i) =>
      `<button type="button" role="listitem" data-lb="${i}" aria-label="${esc(p.name)} ${i + 1}"><img src="${esc(shotSrc(s))}" alt="${esc(p.name)} ${i + 1}" ${i === 0 ? `style="view-transition-name:shot-${p.id}" fetchpriority="high"` : 'loading="lazy"'} ${p.wide ? 'width="1920" height="1200"' : 'width="600" height="1298"'} decoding="async"></button>`).join('')}</div>`
    : `<div class="gal"><div class="ghost" style="--c1:${p.c[0]};--c2:${p.c[1]};view-transition-name:shot-${p.id}">${svg(p.icon, 1.2)}</div></div>`;
  const cell = (lbl, val, sub, attr = '') => `<div class="cell"><small>${lbl}</small><b ${attr}>${val}</b><span>${sub}</span></div>`;
  const row = (lbl, val, attr = '') => `<div class="irow"><dt>${lbl}</dt><dd ${attr}>${val}</dd></div>`;
  return `<section class="pp container">
    <a class="back" href="#/">← ${t('back')}</a>
    <div class="apphead">${appIc(p, 'xl')}
      <div class="ah"><h1 style="view-transition-name:title-${p.id}">${esc(p.name)}</h1>
        <div class="asub">${esc(x.sub)}</div>
        <div class="adev">basaofficial dev</div>
        <div class="acts2">${actions(p, false)}</div></div></div>
    <div class="istrip">
      ${cell(t('cat'), `<span class="mini">${svg(p.icon, 2)}</span>`, esc(catName(p)))}
      ${p.gh ? cell(t('version'), '…', p.status === 'soon' ? 'beta' : 'live', `data-ver="${p.id}"`) : p.version ? cell(t('version'), esc(p.version), t('live')) : cell(t('version'), '—', t('soon'))}
      ${p.gh && p.gh.release ? cell(t('size'), '…', p.exe && !p.apk ? '.exe' : 'APK', `data-size="${p.id}"`) : ''}
      ${cell(t('platform'), esc(p.platform.split(' · ')[0]), (esc(p.platform.split(' · ').slice(1).join(' · ')) || '&nbsp;'))}
      ${cell(t('price'), t('free'), p.code ? 'open source' : 'bashlab')}
      ${p.gh ? cell(t('updated'), '…', 'bashlab', `data-upd2="${p.id}"`) : ''}
    </div>
    <h2 class="h2 rv">${t('shots')}</h2>
    ${gal}
    <div class="pgrid">
      <div class="col">
        <div class="box rv"><h2>${t('desc')}</h2><p>${esc(x.long)}</p>${x.more ? `<p>${esc(x.more)}</p>` : ''}</div>
        <div class="box rv"><h2>${t('features')}</h2><ul class="feats">${x.feats.map((f, i) => `<li style="--i:${i}">${esc(f)}</li>`).join('')}</ul></div>
        ${p.gh ? `<div class="box rv"><h2>${t('news')}</h2><ul class="log" id="log">${'<li><span class="skel" style="width:46px"></span><span class="skel"></span></li>'.repeat(3)}</ul></div>` : ''}
      </div>
      <div class="col">
        ${target ? `<div class="box qr rv"><div class="code" id="qr" aria-label="QR"></div><p><b>${t('qrT')}</b>${p.apk ? t('qrApk') : t('qrWeb')}</p></div>` : ''}
        <div class="box rv"><h2>${t('infoH')}</h2><dl class="info">
          ${row(t('dev'), 'basaofficial dev')}
          ${row(t('cat'), esc(catName(p)))}
          ${row(t('compat'), esc(p.platform))}
          ${p.gh ? row(t('version'), '…', `data-ver="${p.id}"`) : ''}
          ${p.gh && p.gh.release ? row(t('size'), '…', `data-size="${p.id}"`) : ''}
          ${row(t('price'), t('free'))}
        </dl></div>
      </div>
    </div>
  </section>
  ${contactHtml()}`;
}

/* ---------------- navigacija: meni, sidra, aktivna sekcija, filter ---------------- */
const hdr = $('#hdr'), menuBtn = $('#menu');
function menu(open){ hdr.classList.toggle('open', open); menuBtn.setAttribute('aria-expanded', open); }
menuBtn.addEventListener('click', () => menu(!hdr.classList.contains('open')));
addEventListener('keydown', e => { if (e.key === 'Escape') menu(false); });
function goTo(id){
  const n = document.getElementById(id);
  if (!n) { location.hash = '#/' + id; return; }          // na stranici projekta: idi na početnu pa skroluj
  glide(n);
  history.replaceState(null, '', '#/' + id);
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-nav],a[data-go]'); if (!a) return;
  e.preventDefault(); menu(false); goTo(a.dataset.nav || a.dataset.go);
});
let spyIO;
function navSpy(){
  spyIO && spyIO.disconnect();
  const links = $$('.nav a'); links.forEach(a => a.classList.toggle('on', false));
  if (route().v !== 'home') return;
  spyIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) links.forEach(a => a.classList.toggle('on', a.dataset.nav === e.target.id)); }), { rootMargin: '-45% 0px -50% 0px' });
  ['projekti', 'biznis', 'o-meni', 'kontakt'].forEach(id => { const n = document.getElementById(id); n && spyIO.observe(n); });
}
function filterTo(f){
  $$('.tabs button').forEach(b => { const on = b.dataset.f === f; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
  $$('#projekti .grp').forEach(g => g.hidden = f !== 'all' && g.dataset.grp !== f);
  const ft = $('#projekti .feat'); if (ft) ft.hidden = !(f === 'all' || (f === 'games' && ft.dataset.grpF === 'games') || (f === 'apps' && ft.dataset.grpF === 'apps'));
  $$('#projekti .rv').forEach(n => n.classList.add('in'));
  if (!reduce) $$('#projekti .grp:not([hidden]) .tile').forEach(n => { n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); });
  tabInd();
}
function tabInd(){
  const tb = $('.tabs'), on = tb && tb.querySelector('button.on'), ind = tb && tb.querySelector('.ind'); if (!on || !ind) return;
  ind.style.width = on.offsetWidth + 'px'; ind.style.height = on.offsetHeight + 'px';
  ind.style.transform = `translate(${on.offsetLeft}px,${on.offsetTop}px)`;
}
addEventListener('resize', () => requestAnimationFrame(tabInd));

/* ---------------- router + View Transitions ---------------- */
let firstPaint = true, lastHomeScroll = 0;
const route = () => { const m = location.hash.match(/^#\/p\/([\w-]+)/); return m ? { v: 'p', id: m[1] } : { v: 'home', anchor: (location.hash.match(/^#\/?(projekti|biznis|o-meni|kontakt)$/) || [])[1] }; };
function render(animate = true){
  const r = route();
  const go = () => {
    const app = $('#app');
    if (r.v === 'p') {
      const p = P.find(x => x.id === r.id);
      if (!p) { location.hash = '#/'; return; }
      app.innerHTML = projectHtml(p);
      document.title = `${p.name} — bashlab · basaofficial`;
      setMeta(pt(p).short);
      scrollTo(0, 0);
      fillProject(p);
      count('/p/' + p.id, p.name);
    } else {
      app.innerHTML = homeHtml();
      document.title = 'basaofficial · bashlab — web aplikacije, igre i Android APK';
      setMeta(t('lead'));
      fillHome();
      if (r.anchor) setTimeout(() => { const n = document.getElementById(r.anchor); n && n.scrollIntoView(); }, 0);
      else if (!firstPaint) scrollTo(0, lastHomeScroll);
      count('/', 'bashlab');
    }
    $('#foot').innerHTML = footHtml();
    bind();
    navSpy();
    firstPaint = false;
    document.dispatchEvent(new CustomEvent('bl:render', { detail: r }));
  };
  if (animate && document.startViewTransition && !reduce) { const vt = document.startViewTransition(go); [vt.ready, vt.finished, vt.updateCallbackDone].forEach(x => x && x.catch(() => {})); }
  else go();
}
function setMeta(d){ const m = document.querySelector('meta[name=description]'); if (m) m.content = d; }
addEventListener('hashchange', () => {
  if (/^#(projekti|biznis|o-meni|kontakt)$/.test(location.hash)) return; // obična sidra
  render(true);
});
function openProject(id){ const p = P.find(x => x.id === id); if (p && p.page) { location.href = p.page; return; } lastHomeScroll = scrollY; location.hash = '#/p/' + id; }

/* ---------------- punjenje podacima ---------------- */
// GitHub pozivi (~20 zahtjeva) tek kad je stranica učitana i mirna
const whenIdle = () => new Promise(res => {
  const go = () => (window.requestIdleCallback ? requestIdleCallback(() => res(), { timeout: 2500 }) : setTimeout(res, 300));
  if (document.readyState === 'complete') go(); else addEventListener('load', () => setTimeout(go, 400), { once: true });
});
async function fillHome(){
  await whenIdle();
  P.forEach(async p => {
    fillExe(p);
    const d = await info(p);
    $$(`[data-ver="${p.id}"]`).forEach(v => { if (d && d.version) v.textContent = d.version; });
  });
  const all = (await Promise.all(P.map(p => info(p)))).filter(Boolean).map(d => d.updated).filter(Boolean).sort().reverse();
  const n = $('#lastUpd'); if (n) { if (all[0]) n.textContent = ago(all[0]); else n.parentElement.hidden = true; }
  typeStart();
}
async function fillProject(p){
  if (isLocked(p)) { const f = $('#unlockF'); if (f) setTimeout(() => $('#unlockP').focus(), 50); return; }
  const target = ghApk(p.apk) ? SITE + pHref(p) : (p.apk || p.web);
  if (target) qr(abs(target));
  if (!p.gh) return;
  const d = await info(p, FRESH);
  if (route().id !== p.id) return;
  const put = (attr, v) => $$(`[${attr}="${p.id}"]`).forEach(n => { if (v) n.textContent = v; else (n.closest('.cell,.irow') || n).remove(); });
  put('data-ver', d && d.version);
  put('data-upd2', d && d.updated && ago(d.updated));
  put('data-size', d && d.size && mb(d.size));
  if (d && d.apkUrl && p.exe) $$(`[data-exe="${p.id}"]`).forEach(a => a.href = d.apkUrl);
  const log = $('#log');
  if (log) log.innerHTML = d && d.log.length ? d.log.slice(0, 5).map(c => {
      const vm = c.m.match(/^(v?\d+\.\d+(?:\.\d+)?)[:\s–-]+(.*)$/);
      return `<li><span class="v">${esc(vm ? (vm[1][0] === 'v' ? vm[1] : 'v' + vm[1]) : c.sha)}</span><span class="m">${esc(vm ? vm[2] : c.m)}</span><span class="d">${esc(ago(c.d))}</span></li>`;
    }).join('') : `<li><span></span><span class="m" style="color:var(--t2)">${t('newsNone')}</span></li>`;
}

/* ---------------- QR kod (učita se tek kad treba) ---------------- */
let qrLib;
function qr(url){
  qrLib = qrLib || new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'assets/vendor/qrcode.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  qrLib.then(() => {
    const box = $('#qr'); if (!box) return;
    const q = window.qrcode(0, 'M'); q.addData(url); q.make();
    box.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    box.title = url;
  }).catch(() => { const b = $('#qr'); if (b) b.closest('.box').remove(); });
}

/* ---------------- događaji + animacije ---------------- */
let revIO, loopIO;
function bind(){
  $$('[data-id]').forEach(c => {
    c.addEventListener('click', e => { if (e.target.closest('a,button')) return; openProject(c.dataset.id); });
    c.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target === c) openProject(c.dataset.id); });
    c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      c.style.setProperty('--mx', x + 'px'); c.style.setProperty('--my', y + 'px');
 });
  });
  $$('a[href^="#/p/"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); openProject(a.getAttribute('href').split('/').pop()); }));
  $$('[data-scroll]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); glide(document.getElementById(a.dataset.scroll)); }));
  $$('a[href="#/kontakt"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); glide($('#kontakt')); }));
  $$('[data-apk]').forEach(a => a.addEventListener('click', () => count('apk/' + a.dataset.apk, 'APK ' + a.dataset.apk, true)));
  $$('[data-gh-apk]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); const p = P.find(x => x.id === a.dataset.apk); if (p) goApk(p); }));
  $$('[data-gh-exe]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); const p = P.find(x => x.id === a.dataset.apk); if (p) goExe(p); }));
  $$('[data-mail]').forEach(b => b.addEventListener('click', copyMail));
  $$('[data-ask]').forEach(b => b.addEventListener('click', () => askFor(b.dataset.ask)));
  const rq = $('#req'); if (rq) rq.addEventListener('submit', sendReq);
  const uf = $('#unlockF'); if (uf) uf.addEventListener('submit', async e => {
    e.preventDefault();
    if (await tryUnlock(uf.dataset.lockid, $('#unlockP').value)) render(false);
    else { $('#unlockE').hidden = false; $('#unlockP').select(); }
  });
  $$('.tabs button').forEach(b => b.addEventListener('click', () => filterTo(b.dataset.f)));
  $$('[data-more]').forEach(b => b.addEventListener('click', () => { $$('.post.more').forEach(n => { n.classList.remove('more'); n.classList.add('in'); }); b.remove(); }));
  $$('[data-lb]').forEach(b => b.addEventListener('click', () => lightbox(+b.dataset.lb)));
  // magnetni dugmići (samo miš)
  if (fine && !reduce) $$('.btn:not(.dis)').forEach(b => {
    b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect();
      b.style.setProperty('--tx', ((e.clientX - r.left) / r.width - .5) * 8 + 'px'); b.style.setProperty('--ty', ((e.clientY - r.top) / r.height - .5) * 6 + 'px');
      b.style.setProperty('--bx', (e.clientX - r.left) + 'px'); b.style.setProperty('--by', (e.clientY - r.top) + 'px'); });
    b.addEventListener('pointerleave', () => { b.style.setProperty('--tx', '0px'); b.style.setProperty('--ty', '0px'); });
  });
  // reveal sa stepenastim kašnjenjem
  revIO && revIO.disconnect();
  revIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); revIO.unobserve(e.target); } }), { threshold: .1, rootMargin: '0px 0px -6% 0px' });
  $$('.rv').forEach(n => revIO.observe(n));
  const cio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.querySelectorAll('[data-c]').forEach(countUp); cio.unobserve(e.target); } }), { threshold: .3 });
  $$('.stats,.kpis').forEach(n => cio.observe(n));
  // beskonačne animacije rade samo dok su na ekranu
  loopIO && loopIO.disconnect();
  loopIO = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('paused', !e.isIntersecting)), { rootMargin: '80px' });
  $$('[data-loop]').forEach(n => loopIO.observe(n));
  requestAnimationFrame(tabInd);
  $$('.sh h2, .gh h3').forEach(h => h.addEventListener('mouseenter', () => scramble(h)));
}
function countUp(b){ if (reduce) return; const tg = +b.dataset.c, st = tg > 100 ? tg - 30 : 0, t0 = performance.now();
  const step = now => { const k = Math.min(1, (now - t0) / 1200); b.textContent = Math.round(st + (tg - st) * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step); }
const CH = '!<>-_\\/[]{}—=+*^?#01';
function scramble(node){ if (reduce) return; const final = node.dataset.txt || (node.dataset.txt = node.textContent); let f = 0;
  const run = () => { node.textContent = final.split('').map((c, i) => i < f / 2 || c === ' ' ? c : CH[(Math.random() * CH.length) | 0]).join('');
    if (f++ < final.length * 2) requestAnimationFrame(run); else node.textContent = final; };
  run(); }
const toast = m => { const tt = $('#toast'); tt.textContent = m; tt.classList.add('on'); clearTimeout(tt._h); tt._h = setTimeout(() => tt.classList.remove('on'), 2400); };
async function copyMail(){ const m = 'wbash.dev@gmail.com'; try { await navigator.clipboard.writeText(m); toast(t('mailCopied') + m); } catch(e){ location.href = 'mailto:' + m; } }

/* traka napretka skrola + header kad se skrola */
const prog = $('#prog');
let lastY = 0, ticking = false;
const topBtn = $('#top-btn'), ring = topBtn && topBtn.querySelector('circle');
function onScroll(){
  ticking = false;
  const y = scrollY, h = document.documentElement.scrollHeight - innerHeight, k = h > 0 ? y / h : 0;
  if (prog) prog.style.transform = `scaleX(${k})`;
  document.body.classList.toggle('scrolled', y > 24);
  if (Math.abs(y - lastY) > 6) { document.body.classList.toggle('hdr-hide', y > lastY && y > 480 && !hdr.classList.contains('open')); lastY = y; }
  if (topBtn) { topBtn.classList.toggle('on', y > 700); ring.style.strokeDashoffset = 100 - k * 100; }
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
if (topBtn) topBtn.addEventListener('click', () => glide(0));

/* lightbox */
function lightbox(i){
  const p = P.find(x => x.id === route().id); if (!p) return;
  const lb = $('#lb'), inn = $('#lbin');
  inn.innerHTML = p.shots.map(s => `<div><img src="${esc(shotSrc(s))}" alt="${esc(p.name)}"></div>`).join('');
  lb.showModal(); requestAnimationFrame(() => inn.scrollTo({ left: i * innerWidth }));
}
$('#lb').addEventListener('click', e => { if (e.target.tagName === 'DIV') $('#lb').close(); });

/* terminal kucanje */
let typeT;
function typeStart(){
  clearTimeout(typeT);
  const el = $('#typed'); if (!el) return;
  const lines = t('typed'); let li = 0, ci = 0, del = false;
  if (reduce) { el.textContent = lines[lines.length - 1]; return; }
  const step = () => {
    if (!document.body.contains(el)) return;
    const s = lines[li];
    if (!del) { el.textContent = s.slice(0, ++ci); if (ci === s.length) { del = true; typeT = setTimeout(step, 1900); return; } }
    else { el.textContent = s.slice(0, --ci); if (ci === 0) { del = false; li = (li + 1) % lines.length; } }
    typeT = setTimeout(step, del ? 22 : 45 + Math.random() * 60);
  };
  typeT = setTimeout(step, firstPaint ? 1500 : 300);
}

/* ---------------- ⌘K komandna paleta ---------------- */
let palSel = 0, palItems = [];
function palAll(){
  const A = P.map(p => ({ i: '▸', l: p.name, s: pt(p).short, k: p.id + ' ' + p.tags.join(' '), run: () => openProject(p.id) }));
  A.push(
    { i: '⌂', l: t('cTop'), k: 'home top pocetna', run: () => { location.hash = '#/'; scrollTo({ top: 0 }); } },
    ...['bs', 'de', 'en'].map(l => ({ i: '◐', l: `${t('cLang')}: ${l.toUpperCase()}`, k: 'lang jezik sprache language ' + l, run: () => setLang(l) })),
    { i: '@', l: 'Instagram · @basa.gtm', k: 'instagram ig kontakt', run: () => open('https://instagram.com/basa.gtm', '_blank') },
    { i: '✉', l: t('cMail'), k: 'mail email kontakt', run: copyMail });
  if (deferredInstall) A.push({ i: '⤓', l: t('cInst'), k: 'install pwa app instaliraj', run: doInstall });
  A.push({ i: '#', l: 'sudo su', s: 'admin', k: 'sudo admin root', secret: true, run: () => openAdmin() });
  P.filter(p => p.apk).forEach(p => A.push({ i: '⤓', l: `${p.name} APK`, k: 'apk download ' + p.id, run: () => { count('apk/' + p.id, 'APK ' + p.id, true); goApk(p); } }));
  return A;
}
const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
function palRender(){
  const q = norm($('#palq').value.trim());
  palItems = palAll().filter(a => (!a.secret || /^(sudo|admin)/.test(q)) && (!q || q.split(' ').every(w => norm(a.l + ' ' + (a.k || '') + ' ' + (a.s || '')).includes(w))));
  palSel = Math.min(palSel, Math.max(0, palItems.length - 1));
  $('#pall').innerHTML = palItems.map((a, i) => `<li role="option" class="${i === palSel ? 'on' : ''}" data-i="${i}"><i>${a.i}</i>${esc(a.l)}${a.s ? `<small>${esc(a.s.slice(0, 38))}${a.s.length > 38 ? '…' : ''}</small>` : ''}</li>`).join('')
    || `<li>∅</li>`;
  $$('#pall li[data-i]').forEach(li => { li.addEventListener('click', () => palRun(+li.dataset.i)); li.addEventListener('pointermove', () => { if (palSel !== +li.dataset.i) { palSel = +li.dataset.i; palRender(); } }); });
}
function palRun(i){ const a = palItems[i]; if (!a) return; $('#pal').close(); a.run(); }
function palOpen(){ const d = $('#pal'); if (d.open) return; $('#palq').value = ''; palSel = 0; palRender(); d.showModal(); $('#palq').focus(); }
$('#kbtn').addEventListener('click', palOpen);
$('#palq').addEventListener('input', () => { palSel = 0; palRender(); });
$('#palq').addEventListener('keydown', e => {
  if (e.key === 'ArrowDown') { palSel = (palSel + 1) % Math.max(1, palItems.length); palRender(); e.preventDefault(); }
  else if (e.key === 'ArrowUp') { palSel = (palSel - 1 + palItems.length) % Math.max(1, palItems.length); palRender(); e.preventDefault(); }
  else if (e.key === 'Enter') { palRun(palSel); e.preventDefault(); }
});
$('#pal').addEventListener('click', e => { if (e.target === $('#pal')) $('#pal').close(); });
addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); palOpen(); }
  else if (e.key === '/' && !/input|textarea/i.test(document.activeElement.tagName)) { e.preventDefault(); palOpen(); }
});
if (!/Mac|iPhone|iPad/.test(navigator.platform)) $('#kbtn kbd').textContent = 'Ctrl K';

/* ---------------- PWA ---------------- */
let deferredInstall = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; const b = $('#inst'); if (b) { b.textContent = t('installApp'); b.classList.add('on'); } });
async function doInstall(){ if (!deferredInstall) return; deferredInstall.prompt(); const r = await deferredInstall.userChoice; if (r.outcome === 'accepted') { const b = $('#inst'); if (b) b.classList.toggle('on', false); count('pwa-install', 'PWA install', true); } deferredInstall = null; }
document.addEventListener('click', e => { if (e.target.closest('#inst')) doInstall(); else if (e.target.closest('[data-pal]')) palOpen(); });
addEventListener('appinstalled', () => toast(t('installed')));
if ('serviceWorker' in navigator && location.protocol === 'https:') addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
addEventListener('offline', () => toast(t('offline')));

/* ---------------- pametne čestice: prilagode se telefonu i bateriji ---------------- */
const cv = $('#fx'), ctx = cv.getContext('2d');
let W, H, DPR, pts = [], drops = [], mouse = { x: -9999, y: -9999 }, Q = 2; // Q: 2 puno, 1 lagano, 0 isključeno
const G = '124,255,1', glyphs = '01アイウエオカキクケコｱｲｳｴｵ<>/{}#$_=+*;:[]';
(function quality(){
  const c = navigator.connection, mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8;
  Q = 0; // minimalistički: bez čestica
  if (navigator.getBattery) navigator.getBattery().then(b => {
    const chk = () => { if (!b.charging && b.level <= .2) setQ(0); };
    chk(); b.addEventListener('levelchange', chk); b.addEventListener('chargingchange', chk);
  }).catch(() => {});
})();
function setQ(q){ if (q >= Q) return; Q = q; size(); if (Q === 0) ctx.clearRect(0, 0, W, H); }
function size(){
  DPR = Math.min(devicePixelRatio || 1, Q === 2 ? 2 : 1);
  W = innerWidth; H = innerHeight;
  cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const n = Q === 0 ? 0 : Math.round(Math.min(Q === 2 ? 110 : 45, W * H / (Q === 2 ? 14000 : 22000)));
  pts = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .35, vy: (Math.random() - .5) * .35, r: Math.random() * 1.6 + .5 }));
  drops = [];
}
size(); addEventListener('resize', size);
const glowEl = $('#glow'); let glowRaf = 0;
addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY;
  if (!glowRaf && fine) glowRaf = requestAnimationFrame(() => { glowRaf = 0; glowEl.style.transform = `translate3d(calc(${mouse.x}px - 50%),calc(${mouse.y}px - 50%),0)`; }); }, { passive: true });
addEventListener('pointerleave', () => { mouse.x = mouse.y = -9999; });
addEventListener('click', e => { if (Q) for (let i = 0; i < 6; i++) pts.push({ x: e.clientX, y: e.clientY, vx: (Math.random() - .5) * 3, vy: (Math.random() - .5) * 3, r: Math.random() * 1.8 + .6, life: 220 }); });
let lastT = 0, slow = 0, frames = 0, running = false;
function frame(now){
  running = false;
  if (Q === 0 || document.hidden) return;
  // FPS čuvar: ako telefon ne stiže, smanji efekte
  if (lastT) { const dt = now - lastT; frames++; if (dt > 24) slow++; if (frames === 120) { if (slow > 50) setQ(Q - 1); frames = slow = 0; } }
  lastT = now;
  ctx.clearRect(0, 0, W, H);
  if (drops.length) {
    ctx.font = '14px JetBrains Mono, monospace';
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i]; if (!d.on) { if (Math.random() < .0008) d.on = true; continue; }
      const x = i * 18 + 4;
      for (let k = 0; k < 8; k++) { const yy = d.y - k * 18; if (yy < 0 || yy > H) continue;
        ctx.fillStyle = k === 0 ? 'rgba(200,255,170,.55)' : `rgba(${G},${.22 - k * .026})`; ctx.fillText(glyphs[(Math.random() * glyphs.length) | 0], x, yy); }
      d.y += d.s * 3.2;
      if (d.y - 160 > H) { d.y = Math.random() * -200; d.on = Math.random() < .35; d.s = Math.random() * 1.2 + .6; }
    }
  }
  const par = scrollY * .08, LD = Q === 2 ? 130 : 110;
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i], dx = p.x - mouse.x, dy = p.y - mouse.y, dm = Math.hypot(dx, dy);
    if (dm < 140 && dm > 0) { p.vx += dx / dm * .06; p.vy += dy / dm * .06; }
    p.vx *= .985; p.vy *= .985;
    if (Math.abs(p.vx) < .08) p.vx += (Math.random() - .5) * .05;
    if (Math.abs(p.vy) < .08) p.vy += (Math.random() - .5) * .05;
    p.x += p.vx; p.y += p.vy;
    if (p.x < 0 || p.x > W) p.vx *= -1, p.x = Math.max(0, Math.min(W, p.x));
    if (p.y < 0 || p.y > H) p.vy *= -1, p.y = Math.max(0, Math.min(H, p.y));
    if (p.life !== undefined && --p.life <= 0) pts.splice(i, 1);
  }
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], ay = (a.y - par + H * 10) % H;
    for (let j = i + 1; j < pts.length; j++) { const b = pts[j], by = (b.y - par + H * 10) % H, d = Math.hypot(a.x - b.x, ay - by);
      if (d < LD) { ctx.strokeStyle = `rgba(${G},${(1 - d / LD) * .28})`; ctx.lineWidth = .7; ctx.beginPath(); ctx.moveTo(a.x, ay); ctx.lineTo(b.x, by); ctx.stroke(); } }
    const md = Math.hypot(a.x - mouse.x, ay - mouse.y);
    if (md < 180) { ctx.strokeStyle = `rgba(${G},${(1 - md / 180) * .55})`; ctx.lineWidth = .9; ctx.beginPath(); ctx.moveTo(a.x, ay); ctx.lineTo(mouse.x, mouse.y); ctx.stroke(); }
    ctx.fillStyle = `rgba(${G},.85)`;
    if (Q === 2) { ctx.shadowColor = `rgb(${G})`; ctx.shadowBlur = 8; }
    ctx.beginPath(); ctx.arc(a.x, ay, a.r, 0, 6.283); ctx.fill(); ctx.shadowBlur = 0;
  }
  loop();
}
function loop(){ if (!running && Q > 0 && !document.hidden) { running = true; requestAnimationFrame(frame); } }
document.addEventListener('visibilitychange', () => { lastT = 0; loop(); });

/* ---------------- start ---------------- */
$$('.lang button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.l)));
document.documentElement.lang = L;
$$('.lang button').forEach(b => b.classList.toggle('on', b.dataset.l === L));
$$('[data-i]').forEach(n => n.textContent = t(n.dataset.i));
$('#palq').placeholder = t('palPh');
/* ---------------- sadržaj: keš → svježe s GitHub Pagesa → crtaj ---------------- */
const DKEY = 'bl_data';
let DATA_CACHED = false;
try { const c = JSON.parse(localStorage.getItem(DKEY) || 'null'); if (c) { applyData(c); DATA_CACHED = true; } } catch(e){}
async function fetchData(){
  if (window.__sj) { const pre = window.__sj; window.__sj = null; return pre; }   // već krenulo iz <head>
  const r = await fetch('data/site.json?t=' + Date.now(), { cache: 'no-store' });
  if (!r.ok) throw new Error(r.status);
  return r.json();
}
function done(){ onScroll(); loop(); if (window.__ldr) window.__ldr(); }
const first = fetchData().then(d => { if ((d.v || 0) < (DATA.v || 0)) return false; const changed = (d.v || 0) !== (DATA.v || 0); applyData(d); try { localStorage.setItem(DKEY, JSON.stringify(d)); } catch(e){} return changed; }).catch(() => false);
Promise.race([first, new Promise(r => setTimeout(() => r('late'), DATA_CACHED ? 0 : 400))]).then(res => {
  render(false); done();
  if (res === 'late') first.then(ch => { if (ch) { rerender(); liveCheck(); } });
});
/* tajni ulaz: ukucaj "sudo" (ili #/admin, ili 5× tapni logo) */
let keyBuf = '';
addEventListener('keydown', e => {
  if (/input|textarea|select/i.test(document.activeElement.tagName) || e.key.length !== 1) return;
  keyBuf = (keyBuf + e.key.toLowerCase()).slice(-4); if (keyBuf === 'sudo') { keyBuf = ''; openAdmin(); }
});
let taps = [];
document.addEventListener('click', e => { if (!e.target.closest('header .logo')) return; const n = Date.now(); taps = taps.filter(x => n - x < 1600); taps.push(n); if (taps.length >= 5) { taps = []; e.preventDefault(); openAdmin(); } });
let adminLib;
function openAdmin(){
  adminLib = adminLib || new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'assets/admin.js?v=2'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  adminLib.then(() => window.BLAdmin && window.BLAdmin.open()).catch(() => toast('admin: offline'));
}
window.BL.openAdmin = openAdmin; window.BL.toast = m => toast(m); window.BL.t = k => t(k); window.BL.esc = esc; window.BL.IC = IC;
if (/^#\/admin/.test(location.hash)) { history.replaceState(null, '', '#/'); setTimeout(openAdmin, 400); }
try { if (localStorage.getItem('bl_admin_k') || sessionStorage.getItem('bl_admin_k')) setTimeout(() => { window.BL.autoAdmin = true; openAdmin(); }, 600); } catch(e){}

/* ---------------- poruke uživo: potpisane, svi koji su na sajtu ih vide odmah ---------------- */
const LIVE_T = 'bashlab/live/v1/';
let pubKey;
async function getPub(){
  if (pubKey !== undefined) return pubKey;
  try { const r = await fetch('data/admin.json?t=' + Date.now(), { cache: 'no-store' }); const j = await r.json();
    pubKey = await crypto.subtle.importKey('jwk', j.pub, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']); }
  catch(e){ pubKey = null; }
  return pubKey;
}
const b64u = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const seenLive = new Set();
async function onLive(raw){
  let m; try { m = JSON.parse(raw); } catch(e){ return; }
  if (!m || typeof m.p !== 'string' || typeof m.s !== 'string' || seenLive.has(m.s)) return;
  seenLive.add(m.s);
  const k = await getPub(); if (!k) return;
  let ok = false; try { ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, b64u(m.s), new TextEncoder().encode(m.p)); } catch(e){}
  if (!ok) return;
  const d = JSON.parse(m.p), age = Date.now() - (d.ts || 0);
  if (d.k === 'msg' && age < 12 * 3600e3) { await first; liveMsg(d); }
  else if (d.k === 'data' && age < 15 * 60e3 && d.d && (d.d.v || 0) > (DATA.v || 0)) { applyData(d.d); try { localStorage.setItem(DKEY, JSON.stringify(d.d)); } catch(e){} rerender(); liveCheck(); toast(t('updatedC')); }
}
let liveShown = null;
// poruka uživo obrisane objave (ili starija od admin-ovog brisanja) se ne prikazuje nikome
const liveDead = d => (d.ts || 0) <= (DATA.liveClear || 0) || (d.post && (DATA.deadPosts || []).includes(d.post));
function liveCheck(){ const n = $('#live'); if (n && liveShown && liveDead(liveShown)) { n.classList.remove('on'); liveShown = null; } }
function liveMsg(d){
  if (d.text && liveDead(d)) return;
  try { if (sessionStorage.getItem('bl_live_x') === String(d.id)) return; } catch(e){}
  let n = $('#live'); if (!n) { n = document.createElement('aside'); n.id = 'live'; n.setAttribute('role', 'status'); document.body.appendChild(n); }
  if (!d.text) { n.classList.remove('on'); liveShown = null; return; }
  liveShown = d;
  n.innerHTML = `<div class="lh"><span class="dot"></span>${t('liveL')} · ${esc(t('liveFrom'))}<button type="button" aria-label="✕">✕</button></div><p>${richText(d.text)}</p><time>${new Date(d.ts).toLocaleTimeString(L === 'bs' ? 'hr' : L, { hour: '2-digit', minute: '2-digit' })}</time>`;
  n.querySelector('button').onclick = () => { n.classList.remove('on'); try { sessionStorage.setItem('bl_live_x', String(d.id)); } catch(e){} };
  requestAnimationFrame(() => n.classList.add('on'));
}
window.BL.onLive = onLive; window.BL.liveCheck = () => liveCheck();
window.BL.resetPub = () => { pubKey = undefined; };
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
function liveStart(){
  if (window.BL.mq) return;
  const s = document.createElement('script'); s.src = 'assets/js/mqtt-mini.js';
  s.onload = () => { window.BL.mq = BROKERS.map(u => { const c = window.mqtt.connect(u, { keepalive: 45, reconnectPeriod: 8000 });
    c.on('connect', () => c.subscribe(LIVE_T + '#')); c.on('message', (tp, u8) => onLive(u8.toString())); return c; }); };
  document.head.appendChild(s);
}
window.BL.liveStart = liveStart;
// tek kad je stranica mirna, i samo ako admin uopšte postoji
setTimeout(() => (window.requestIdleCallback || (f => setTimeout(f, 1)))(() => getPub().then(k => { if (k) liveStart(); })), 2500);
})();
