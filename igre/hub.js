// #Bash igre v3 – game platforma: hub, ikonice, teme, changelog
'use strict';
const HUB_VER='v3.4';

// ================= IKONICE (redizajnirane, SVG) =================
const GI={
 ludo:`<svg viewBox="0 0 48 48" fill="none" stroke-linecap="round" stroke-linejoin="round"><g transform="rotate(-10 17 21)"><rect x="5" y="9" width="24" height="24" rx="6" stroke="var(--g)" stroke-width="2.6" fill="rgba(var(--gr),.08)"/><g fill="var(--g)"><circle cx="11" cy="15" r="2.3"/><circle cx="17" cy="21" r="2.3"/><circle cx="23" cy="27" r="2.3"/></g></g><circle cx="36" cy="24" r="4.6" fill="#ff3b5c"/><path d="M29.5 42c.6-6.5 3-10.5 6.5-11.5 3.5 1 5.9 5 6.5 11.5z" fill="#ff3b5c"/><path d="M28 42.5h16" stroke="#ff3b5c" stroke-width="2.4"/></svg>`,
 sketch:`<svg viewBox="0 0 48 48" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M8 40l2.5-8.5L32 10l6 6-21.5 21.5z" stroke="var(--g)" stroke-width="2.6" fill="rgba(var(--gr),.08)"/><path d="M28 14l6 6M10.5 31.5l6 6" stroke="var(--g)" stroke-width="2.2"/><path d="M24 42c4-3 7 1 10-1.5s5-3 8-1" stroke="#ffd23f" stroke-width="2.4"/><circle cx="40" cy="8" r="3" fill="#ff4fa3"/></svg>`,
 uno:`<svg viewBox="0 0 48 48" fill="none"><rect x="6" y="9" width="20" height="30" rx="4" transform="rotate(-14 16 24)" fill="#0b0b0b" stroke="#3d8bff" stroke-width="2.4"/><rect x="20" y="8" width="20" height="30" rx="4" transform="rotate(10 30 23)" fill="#0b0b0b" stroke="#ff3b5c" stroke-width="2.6"/><text x="30" y="30" transform="rotate(10 30 23)" text-anchor="middle" font-size="17" font-weight="900" font-style="italic" fill="#ff3b5c" font-family="Arial,sans-serif">1</text></svg>`,
 remi:`<svg viewBox="0 0 48 48"><g transform="rotate(-22 24 44)"><rect x="14" y="8" width="20" height="28" rx="3" fill="#e2dccb" stroke="#8f8771"/></g><g><rect x="14" y="7" width="20" height="28" rx="3" fill="#f3efe4" stroke="#8f8771"/><text x="24" y="26" text-anchor="middle" font-size="14" fill="#15171c" font-family="Georgia,serif">♠</text></g><g transform="rotate(22 24 44)"><rect x="14" y="8" width="20" height="28" rx="3" fill="#fff" stroke="#8f8771"/><text x="24" y="26" text-anchor="middle" font-size="14" fill="#c8102e" font-family="Georgia,serif">♥</text></g></svg>`,
 pm:`<svg viewBox="0 0 48 48"><path d="M16 42c-5.5 0-9-4-9-9 0-6 5-8 5-15 4 2.5 6.5 6.5 6.5 10.5 1.5-1 2.5-3 2.5-5 3.5 3.5 4.5 7.5 4.5 10.5 0 4.6-4 8-9.5 8z" fill="#ff5a3c"/><path d="M16 42c-2.6 0-4.5-2-4.5-4.6 0-2.8 2.4-4 3-7.4 2.6 1.6 6 4.4 6 7.6 0 2.6-2 4.4-4.5 4.4z" fill="#ffd23f"/><path d="M34 10c4.5 6.5 9 12 9 17.5a9 9 0 0 1-18 0C25 22 29.5 16.5 34 10z" fill="#2f8bff"/><path d="M29.5 28.5a4.5 4.5 0 0 0 4.5 4.5" stroke="#cfe6ff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`,
 p3:`<svg viewBox="0 0 48 48" fill="none" stroke-linecap="round"><ellipse cx="12" cy="24" rx="3.2" ry="11" fill="#3da5ff" opacity=".22"/><ellipse cx="12" cy="24" rx="7" ry="16" stroke="#3da5ff" stroke-width="3.2" style="filter:drop-shadow(0 0 3px #3da5ff)"/><ellipse cx="36" cy="24" rx="3.2" ry="11" fill="#ff8a1f" opacity=".22"/><ellipse cx="36" cy="24" rx="7" ry="16" stroke="#ff8a1f" stroke-width="3.2" style="filter:drop-shadow(0 0 3px #ff8a1f)"/><path d="M18 24h11" stroke="#fff" stroke-width="2.2" stroke-dasharray="2 3"/><path d="M26.5 20.5l3.5 3.5-3.5 3.5" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/></svg>`,
 puz:`<svg viewBox="0 0 48 48" fill="none" stroke-linejoin="round"><path d="M7 9h11a4 4 0 1 1 7 0h7v9a4 4 0 1 0 0 7v7h-8a4 4 0 1 1-6 0H7z" fill="rgba(var(--gr),.12)" stroke="var(--g)" stroke-width="2.6"/><path d="M32 25a4 4 0 1 1 0 7v9h9V25z" fill="#ff4fa3" stroke="#ff4fa3" stroke-width="2" opacity=".9"/><path d="M35 6h7v8h-3a3 3 0 1 0-4 4z" fill="#36c5ff" opacity=".9"/></svg>`,
 bs:`<svg viewBox="0 0 48 48" fill="none" stroke-linecap="round"><circle cx="24" cy="24" r="14" stroke="#ff5a3c" stroke-width="2.6" style="filter:drop-shadow(0 0 3px #ff5a3c)"/><circle cx="24" cy="24" r="5.5" stroke="#ff5a3c" stroke-width="1.6" opacity=".8"/><path d="M24 3v10M24 35v10M3 24h10M35 24h10" stroke="#ff5a3c" stroke-width="2.6"/><circle cx="24" cy="24" r="1.9" fill="#fff"/></svg>`
};
function gameIcon(g){return GI[g]||GI.ludo}

// ================= IGRE =================
const WN=(()=>{try{return Object.values(WORDS).reduce((a,w)=>a+w.length,0)}catch(e){return 0}})();
const GAMES={
 bs:{n:'BASH-STRIKE',s:'5v5 pucačina · do 10',d:'Taktička 3D pucačina: teroristi protiv specijalaca. 1v1, 2v2 ili 5v5, tri mape (Dina, Vinograd, Čaršija), ekonomija, C4, skinovi, botovi i online sa ekipom.',tags:['🎯 3D','🤖 botovi','🌐 do 10 igrača'],direct:'bashstrike.html',bdg:'HOT',hot:1},
 p3:{n:'Prolaz 3D',s:'portali · co-op za 2',d:'Co-op iz prvog lica s portalima: plavi i narandžasti portal, laseri, prizma i gravitacijski uređaj. 13 nivoa, najbolje na računaru (miš + tastatura).',tags:['🌀 portali','👥 co-op 2','🖱 FPS'],direct:'prolaz3d.html',bdg:'PORTAL'},
 ludo:{n:'Ne ljuti se',s:'2–4 · online ili 1 mobitel',d:'Klasik sa Ludo King pravilima: 3D figurice, kockica kod igrača, bacanje paradajza i ruže. 1v1, 2v2 ili svako za sebe – botovi popune prazna mjesta.',tags:['🌐 online','🤖 botovi','📱 1 mobitel'],local:1},
 sketch:{n:'Crtaj & pogađaj',s:'2–5 · urbani rječnik',d:`Jedan crta, ostali pogađaju u chatu. ${WN}+ urbanih riječi u 9 kategorija – ulica, stan, tech, street food, stil, izlazak, sport, auti i sleng. Sve najviše dvije riječi.`,tags:['🎨 crtanje','🔤 '+WN+' riječi','👥 2–5'],bdg:'NOVO'},
 uno:{n:'Jedna!',s:'UNO pravila · 2–5',d:'Kartaška igra po UNO pravilima: +2/+4, slaganje, JEDNA! dugme koje moraš stisnuti na vrijeme i botovi.',tags:['🃏 karte','🤖 botovi','👥 2–5']},
 remi:{n:'Remi',s:'domaći · 2–5',d:'Domaći remi sa 2 špila i 4 džokera, otvaranje od 41 do 71, runde i botovi. Realne karte na zelenom stolu.',tags:['🂡 karte','🤖 botovi','👥 2–5']},
 puz:{n:'Slagalica',s:'slažete zajedno · 1–5',d:'Co-op puzzle: svi slažete istu sliku u isto vrijeme i vidite uživo ko šta pomjera. '+(typeof PZ_IMGS!=='undefined'?PZ_IMGS.length:30)+' slika ili 📷 tvoja fotografija, od 12 do 150 dijelova, dijelovi se sami lijepe.',tags:['🧩 co-op','🖼 '+(typeof PZ_IMGS!=='undefined'?PZ_IMGS.length:30)+' slika','📷 tvoja slika'],bdg:'NOVO'},
 pm:{n:'Pido i Mico',s:'vatra & voda · co-op za 2',d:'Mico ide kroz lavu, Pido kroz vodu – zelena kiselina ubija oba. 42 ručno dizajnirana nivoa u 7 svjetova (novo: Neonski grad i Nebeski toranj), prepreke i dostignuća.',tags:['🔥💧 co-op','🏆 42 nivoa','👥 2 igrača']}
};
const GORDER=['bs','puz','p3','ludo','sketch','uno','remi','pm'];

// ================= CHANGELOG =================
const CHANGELOG=[
 {v:'v3.4',d:'2026-12-04',t:'SLAGALICA',l:[
  'Nova igra: Slagalica – svi u sobi slažu istu sliku zajedno, uživo',
  (typeof PZ_IMGS!=='undefined'?PZ_IMGS.length:30)+' slika (planine, more, grad, svemir, mačići…) ili tvoja fotografija sa telefona',
  '12 do 150 dijelova, dijelovi se sami lijepe kad pristanu, zum sa dva prsta',
  'Slagalica: uvijek vodoravno i preko cijelog ekrana, sto se ne pomjera, lakše hvatanje dijelova prstom']},
 {v:'v3.3',d:'2026-12-04',t:'SOBE',l:[
  'Popravljeno spajanje: svi igrači sada vide jedni druge i sve otvorene sobe',
  'Nema više kodova – na početnoj odmah vidiš aktivne sobe i klikneš „Uđi”',
  'Crtaj & pogađaj: platno preko cijelog ekrana na telefonu, i uspravno i vodoravno']},
 {v:'v3.2',d:'2026-12-03',t:'RAČUNAR',l:[
  'Početna prilagođena za računar i laptop: bočni meni lijevo, profil i „Nova soba” lijevo, sve igre desno u većim karticama',
  'Chat na računaru: kanal i otvorene sobe jedno pored drugog',
  'Na telefonu sve ostaje isto']},
 {v:'v3.1',d:'2026-12-03',t:'JEDNOSTAVNIJE',l:[
  'Početna pojednostavljena za telefon: tabovi Igre, Chat i Novo umjesto jedne duge stranice',
  'Crtaj & pogađaj: platno preko cijelog ekrana (vodoravno), providan chat, polja za riječ dole na sredini',
  'Kad popuniš sva polja, pokušaj se šalje sam – pogodak odmah završava tvoj red',
  'iPhone: dodaj na početni ekran za crtanje preko cijelog ekrana',
  'BASH-STRIKE: cartoon izgled, oštrija slika u daljini i glatko kretanje drugih igrača',
  'Pido i Mico: popravljeni nivoi (Vjetrovi, Klima, Gejziri) i 12 novih u dva nova svijeta – Neonski grad i Nebeski toranj (ukupno 42)',
  'Kod podijeljen na manje fajlove – brže učitavanje i lakše izmjene']},
 {v:'v3.0',d:'2026-12-02',t:'GAME PLATFORMA',l:[
  'Potpuno novi hub – #Bash igre su sada game platforma: istaknute igre, biblioteka svih igara, donja navigacija i prikaz u dvije kolone na računaru',
  'Nove redizajnirane ikonice za svih 7 igara (na početnoj, u sobi i u listi otvorenih soba)',
  'BASH-STRIKE i Prolaz 3D (portali) istaknuti na vrhu – „Igraj odmah” ili soba sa ekipom',
  'Teme: 7 boja (Monster, Cyber, Neon, Lava, Ultra, Zlato, Arktik) i pozadina AMOLED, Ponoć ili Grafit',
  'Changelog sa verzijama – ovo što upravo čitaš 😄',
  `Crtaj & pogađaj: novi urbani rječnik – ${WN}+ riječi u 9 kategorija, svaka najviše dvije riječi (izbačene seoske i predugačke)`,
  'Chat, kanal #0001 i ulazak u sobe rade isto kao prije']},
 {v:'v2.6',d:'2026-12-01',l:['Crtaj & pogađaj: vodoravno platno 4:3, riječ se upisuje u polja, novi studio izgled','Igra preko cijelog ekrana','Obrisane objave više ne iskaču kao poruka uživo']},
 {v:'v2.5',d:'2026-11-30',l:['Crtaj & pogađaj: bijeli papir ili crna ploča, kantica za bojenje, glatke linije','Bosanski rječnik za crtanje']},
 {v:'v2.4',d:'2026-11-25',l:['Nova igra BASH-STRIKE: 3D taktička pucačina 1v1 / 2v2 / 5v5','3 mape, ekonomija, C4, botovi, online i skinovi']},
 {v:'v2.3',d:'2026-11-24',l:['Nova igra Prolaz za dvoje: co-op s portalima (3D + klasična 2D)','Laseri, prizma i 5 novih nivoa','Realističnija grafika, FPS kontrole, gravitacijski uređaj i lobi']},
 {v:'v2.2',d:'2026-11-24',l:['Pido i Mico: 30 ručno dizajniranih nivoa, prepreke, respawn, tragovi i dostignuća','Bolji dodir na iPhoneu']},
 {v:'v2.1',d:'2026-11-23',l:['Nova igra Remi: domaći remi, realne karte, botovi i runde']},
 {v:'v2.0',d:'2026-11-23',l:['Nova igra Pido i Mico: vatra i voda, co-op za 2 igrača']},
 {v:'v1.4',d:'2026-11-16',l:['Novo povezivanje: više javnih servera istovremeno (5 servera, 2 na portu 443)','Automatsko osvježavanje na novu verziju','Prikaz stanja veze']},
 {v:'v1.3',d:'2026-11-16',l:['Nova kartaška igra Jedna! (UNO pravila), botovi i animacije','Lakše svakodnevne riječi za crtanje, animacija +2/+4','Prikaz grešaka i sigurnije učitavanje']},
 {v:'v1.2',d:'2026-11-16',l:['3D figurice, providan chat','Kanal #0001 sa listom otvorenih soba','Mirnije boje']},
 {v:'v1.1',d:'2026-11-15',l:['#Bash igre: AMOLED redizajn, loader i meni','Ruže na profilu','Nova igra Crtaj & pogađaj (do 5 igrača)']},
 {v:'v1.0',d:'2026-11-15',l:['Ne ljuti se čovječe online (1v1 / 2v2), pravila i nadimci','Čekaonica sa „spreman” potvrdom, odbrojavanje, imena na ploči','Chat, Ludo King stil, bacanje stvari i profil']}
];
const fmtD=d=>{const [y,m,dd]=d.split('-');return `${+dd}. ${+m}. ${y}.`};

// ================= TEME =================
const THEMES=[['monster','Monster','#7cff01'],['cyber','Cyber','#00e5ff'],['neon','Neon','#ff3ea5'],['lava','Lava','#ff7a1a'],['ultra','Ultra','#b26bff'],['zlato','Zlato','#ffd23f'],['arktik','Arktik','#9ecbff']];
const BGS=[['amoled','⬛ AMOLED'],['ponoc','🌌 Ponoć'],['grafit','🩶 Grafit']];
function curTheme(){return LS.get('theme','monster')}
function curBg(){return LS.get('bg','amoled')}
function applyTheme(){const d=document.documentElement,t=curTheme(),b=curBg();
 if(t&&t!=='monster')d.setAttribute('data-theme',t);else d.removeAttribute('data-theme');
 if(b&&b!=='amoled')d.setAttribute('data-bg',b);else d.removeAttribute('data-bg');
 const m=document.querySelector('meta[name=theme-color]');if(m)m.content=b==='ponoc'?'#05070f':b==='grafit'?'#0e0e10':'#000000'}
function renderTheme(){const t=curTheme(),b=curBg();
 $('#thList').innerHTML=THEMES.map(([k,n,c])=>`<button type="button" data-th="${k}" class="${k===t?'on':''}" style="--c:${c}">${n}</button>`).join('');
 $('#bgList').innerHTML=BGS.map(([k,n])=>`<button type="button" data-bgm="${k}" class="${k===b?'on':''}">${n}</button>`).join('');
 $('#thAv').textContent=App.me.av;$('#thName').textContent='Tema: '+((THEMES.find(x=>x[0]===t)||THEMES[0])[1])+' · '+((BGS.find(x=>x[0]===b)||BGS[0])[1]).replace(/^\S+\s/,'')}
function openTheme(){renderTheme();ovl('themeP',true)}
$('#themeP').addEventListener('click',e=>{const a=e.target.closest('[data-th]'),b=e.target.closest('[data-bgm]');
 if(a){LS.set('theme',a.dataset.th);applyTheme();renderTheme();sfx.click();vib(10)}
 else if(b){LS.set('bg',b.dataset.bgm);applyTheme();renderTheme();sfx.click()}});

// ================= CHANGELOG UI =================
function openChangelog(){
 $('#clogBody').innerHTML=CHANGELOG.map((c,i)=>`<div class="clv${i===0?' cur':''}"><div class="vh"><span class="vn">${c.v}</span>${c.t?`<span class="vt">${esc(c.t)}</span>`:''}${i===0?'<span class="vt">TRENUTNA</span>':''}<span class="vd">${fmtD(c.d)}</span></div><ul>${c.l.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`).join('');
 ovl('clog',true);LS.set('seenVer',HUB_VER);$('#hVer').classList.remove('new')}
document.addEventListener('click',e=>{if(e.target.closest('[data-clog]'))openChangelog()});
$('#hVer').onclick=()=>hubTab('novo');
function clogHTML(){return CHANGELOG.map((c,i)=>`<div class="clv${i===0?' cur':''}"><div class="vh"><span class="vn">${c.v}</span>${c.t?`<span class="vt">${esc(c.t)}</span>`:''}<span class="vd">${fmtD(c.d)}</span></div><ul>${c.l.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}
function renderNews(){$('#hNews').innerHTML=clogHTML();
 $('#hVer').textContent=HUB_VER;$('#hVer').insertAdjacentHTML('beforeend','<i class="nb"></i>');
 $('#hVer').classList.toggle('new',LS.get('seenVer','')!==HUB_VER)}

// ================= POČETNA: istaknuto + biblioteka =================
const ART={
 puz:`<svg viewBox="0 0 48 48" fill="none" stroke-linejoin="round"><path d="M7 9h11a4 4 0 1 1 7 0h7v9a4 4 0 1 0 0 7v7h-8a4 4 0 1 1-6 0H7z" fill="rgba(var(--gr),.12)" stroke="var(--g)" stroke-width="2.6"/><path d="M32 25a4 4 0 1 1 0 7v9h9V25z" fill="#ff4fa3" stroke="#ff4fa3" stroke-width="2" opacity=".9"/><path d="M35 6h7v8h-3a3 3 0 1 0-4 4z" fill="#36c5ff" opacity=".9"/></svg>`,
 bs:`<svg viewBox="0 0 320 168" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="sA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a0f07"/><stop offset=".6" stop-color="#0c0605"/><stop offset="1" stop-color="#030303"/></linearGradient><radialGradient id="sB" cx=".68" cy=".42" r=".45"><stop offset="0" stop-color="#ff5a3c" stop-opacity=".45"/><stop offset="1" stop-color="#ff5a3c" stop-opacity="0"/></radialGradient></defs>
 <rect width="320" height="168" fill="url(#sA)"/><rect width="320" height="168" fill="url(#sB)"/>
 <text x="16" y="70" font-size="64" font-weight="900" font-style="italic" fill="#ff5a3c" opacity=".14" font-family="Arial,sans-serif">5v5</text>
 <g fill="#0d0d0d"><rect x="0" y="96" width="34" height="72"/><rect x="30" y="74" width="26" height="94"/><rect x="58" y="104" width="40" height="64"/><rect x="96" y="60" width="22" height="108"/><rect x="118" y="88" width="36" height="80"/><rect x="156" y="110" width="30" height="58"/><rect x="230" y="84" width="30" height="84"/><rect x="258" y="66" width="24" height="102"/><rect x="282" y="98" width="38" height="70"/></g>
 <g fill="#ffb020" opacity=".55"><rect x="36" y="82" width="4" height="4"/><rect x="46" y="96" width="4" height="4"/><rect x="100" y="70" width="4" height="4"/><rect x="108" y="92" width="4" height="4"/><rect x="124" y="98" width="4" height="4"/><rect x="236" y="94" width="4" height="4"/><rect x="264" y="78" width="4" height="4"/><rect x="290" y="110" width="4" height="4"/></g>
 <rect y="150" width="320" height="18" fill="#050505"/>
 <g transform="translate(214 70)" fill="none" stroke="#ff5a3c" stroke-linecap="round" style="filter:drop-shadow(0 0 6px #ff5a3c)"><circle r="34" stroke-width="3"/><circle r="12" stroke-width="1.6" opacity=".8"/><path d="M0-50v26M0 24v26M-50 0h26M24 0h26" stroke-width="3"/><circle r="2.6" fill="#fff" stroke="none"/></g></svg>`,
 p3:`<svg viewBox="0 0 320 168" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="pA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070d1c"/><stop offset="1" stop-color="#020306"/></linearGradient>
 <radialGradient id="pB" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#9fd6ff"/><stop offset=".55" stop-color="#3da5ff" stop-opacity=".55"/><stop offset="1" stop-color="#3da5ff" stop-opacity="0"/></radialGradient>
 <radialGradient id="pC" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd2a1"/><stop offset=".55" stop-color="#ff8a1f" stop-opacity=".55"/><stop offset="1" stop-color="#ff8a1f" stop-opacity="0"/></radialGradient></defs>
 <rect width="320" height="168" fill="url(#pA)"/>
 <g stroke="#1b2a44" stroke-width="1"><path d="M0 128h320M0 140h320M0 154h320"/><path d="M160 118L20 168M160 118L100 168M160 118L220 168M160 118L300 168"/><path d="M0 118h320"/></g>
 <g stroke="#13203a"><path d="M40 0v118M90 0v118M230 0v118M280 0v118M0 30h320M0 70h320"/></g>
 <ellipse cx="78" cy="78" rx="34" ry="58" fill="url(#pB)"/><ellipse cx="78" cy="78" rx="22" ry="46" fill="none" stroke="#3da5ff" stroke-width="4" style="filter:drop-shadow(0 0 8px #3da5ff)"/>
 <ellipse cx="242" cy="78" rx="34" ry="58" fill="url(#pC)"/><ellipse cx="242" cy="78" rx="22" ry="46" fill="none" stroke="#ff8a1f" stroke-width="4" style="filter:drop-shadow(0 0 8px #ff8a1f)"/>
 <path d="M104 92 C 140 60, 180 60, 216 92" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="3 6" opacity=".6"/>
 <g transform="translate(160 88)" fill="#e8eef8"><circle cy="-22" r="6"/><path d="M-6-14h12l2 18h-5l-1 16h-4l-1-16h-5z"/></g></svg>`
};
function renderLib(){
 $('#hLib').innerHTML=GORDER.map(k=>{const g=GAMES[k],big=!!ART[k];return `<button class="ltile${big?' art '+(k==='bs'?'fs':'fp'):''}" type="button" data-g="${k}">${big?`<span class="lart">${ART[k]}</span>`:''}${g.bdg?`<span class="bdg${g.hot?' hot':''}">${g.bdg}</span>`:''}<span class="ic">${gameIcon(k)}</span><b>${esc(g.n)}</b><small>${esc(g.s)}</small></button>`}).join('')}
function renderPst(){}
function pickGame(g){const s=LS.get('settings',{});s.game=g;LS.set('settings',s)}
function makeRoom(g){if(!$('#nick').value.trim()){ovl('gSheet',false);toast('Prvo upiši svoj nadimak 🙂');$('#nick').focus();window.scrollTo({top:0,behavior:'smooth'});return}
 pickGame(g);ovl('gSheet',false);sfx.click();createRoom(false)}
function openGame(k){const g=GAMES[k];if(!g)return;
 $('#gShBody').innerHTML=`<div class="gsh"><span class="ic">${gameIcon(k)}</span><div style="min-width:0"><h2>${esc(g.n)}</h2><div class="muted">${esc(g.s)}</div></div></div>
  <div class="gtags">${g.tags.map(t=>`<span class="tag">${esc(t)}</span>`).join('')}</div><p class="muted" style="font-size:14px;color:#c8c8c8">${esc(g.d)}</p>
  ${g.direct?`<a class="btn fill" href="${g.direct}">▶ Igraj odmah</a><button class="btn" type="button" data-mk="${k}">👥 Napravi sobu za ekipu</button>`:`<button class="btn fill" type="button" data-mk="${k}">👥 Napravi sobu</button>`}
  ${g.local?'<button class="btn ghost" type="button" data-loc>📱 Na jednom mobitelu</button>':''}`;
 ovl('gSheet',true);sfx.click()}
document.addEventListener('click',e=>{
 const mk=e.target.closest('[data-mk]');if(mk){e.stopPropagation();makeRoom(mk.dataset.mk);return}
 if(e.target.closest('[data-loc]')){ovl('gSheet',false);$('#bLocal').click();return}
 if(e.target.closest('a.btn'))return;
 const t=e.target.closest('#hLib [data-g]');if(t)openGame(t.dataset.g)});

// ================= NAVIGACIJA (tabovi) =================
function hubTab(t){if(!['igre','chat','novo'].includes(t))t='igre';$('#sHome').dataset.tab=t;LS.set('hubTab',t);
 $$('#bNav [data-nav]').forEach(b=>b.classList.toggle('on',b.dataset.nav===t));window.scrollTo(0,0);
 if(t==='novo'){LS.set('seenVer',HUB_VER);$('#hVer').classList.remove('new')}
 if(t==='chat'){const f=$('#hFeed');if(f)f.scrollTop=f.scrollHeight}}
$('#bNav').addEventListener('click',e=>{const b=e.target.closest('[data-nav]');if(!b)return;sfx.click();
 if(b.dataset.nav==='theme'){openTheme();return}hubTab(b.dataset.nav)});
// ================= LOBI: nove ikonice =================
$$('#lGames .gcard').forEach(c=>{const i=c.querySelector('.gi');if(i&&GI[c.dataset.game])i.innerHTML=GI[c.dataset.game]});

// ================= START =================
applyTheme();renderLib();renderNews();hubTab('igre');
// tačkica na „Chat” kad stigne nova poruka u kanalu, a ti si na drugom tabu
try{let n0=0;new MutationObserver(()=>{const f=$('#hFeed'),n=f?f.children.length:0;if(n>n0&&n0&&$('#sHome').dataset.tab!=='chat')$('#nChat').classList.add('on');n0=n}).observe($('#hFeed'),{childList:true})}catch(e){}
$('#bNav').addEventListener('click',e=>{if(e.target.closest('[data-nav=chat]'))$('#nChat').classList.remove('on')});
const _rh=typeof renderHome==='function'?renderHome:null;
if(_rh)window.renderHome=renderHome=function(){_rh();try{renderPst()}catch(e){}};
