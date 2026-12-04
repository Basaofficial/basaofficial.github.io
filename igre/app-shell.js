'use strict';
// ================= DRAWER =================
function openDrawer(){
 const inRoom=!!App.role,host=App.role==='host'||App.role==='local',inGame=onScreen('sGame')||onScreen('sSketch')||onScreen('sUno')||onScreen('sRemi')||onScreen('sPuz');
 const it=(ic,t,act,cls,href)=>href?`<a class="di ${cls||''}" href="${href}" target="_blank" rel="noopener noreferrer"><span class="ic">${ic}</span>${t}</a>`:`<button class="di ${cls||''}" data-act="${act}"><span class="ic">${ic}</span>${t}</button>`;
 let h=`<div class="logo done" style="width:190px;margin-bottom:12px">${logoSVG()}</div>`;
 if(inRoom){
  if(App.role!=='local')h+=it('📤','Pozovi u sobu','share','g');
  h+=it('⚙️',host?'Postavke igre':'Postavke (pregled)','settings');
  if(inGame&&host)h+=it('🏠','Nazad u sobu','lobby');
  h+=it('📖','Pravila igre','help');
  h+=it('🚪',App.role==='local'?'Izađi iz igre':'Izađi iz sobe','quit','r');
 }else h+=it('📖','Pravila igara','help');
 h+=it('🎨','Tema','theme')+it('📜','Changelog · '+(typeof HUB_VER!=='undefined'?HUB_VER:''),'clog');
 h+=`<div class="dsep"></div>`+it(SFX.on?'🔊':'🔇','Zvuk: '+(SFX.on?'uključen':'isključen'),'snd')+
  it('📸','Instagram @basa.gtm','', '',INSTA)+it('☕','Častiš kafu? (PayPal)','','g',DONATE)+
  it('📡','Stanje veze','net')+`<div class="dfoot">#Bash igre · napravljeno sa 💚<br>sigurna veza (HTTPS/WSS) · ${NET.brokers.length} servera za rezervu<br>verzija ${typeof HUB_VER!=='undefined'?HUB_VER+' · ':''}${APP_VER}</div>`;
 $('#dpanel').innerHTML=h;ovl('drawer',true);
}
$('#dpanel').addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act;
 if(a==='snd'){SFX.on=!SFX.on;LS.set('snd',SFX.on);sndBtns();if(SFX.on)sfx.pop();openDrawer();return}
 ovl('drawer',false);
 if(a==='net'){netReport();return}
 if(a==='share')share();else if(a==='settings')openSettings();else if(a==='lobby')backToLobby();else if(a==='help')openHelp();else if(a==='theme'){if(typeof openTheme==='function')openTheme()}else if(a==='clog'){if(typeof openChangelog==='function')openChangelog()}
 else if(a==='quit'){if(confirm(App.role==='host'?'Zatvoriti sobu za sve?':'Sigurno želiš izaći?'))leave()}});
function netReport(){const i=BUS.info();toast(i.length?'📡 '+i.map(x=>(x.ok?'✅ ':'❌ ')+x.n).join('  '):'📡 Veza još nije pokrenuta',6000)}
window.onNetState=(n,t)=>{App.netN=n;App.netT=t;if(typeof gRender==='function')gRender();const e=$('#lNet');if(e)e.textContent=`📡 ${n}/${t}`};
function sndBtns(){$('#hSnd').textContent=SFX.on?'🔊':'🔇'}

// ================= HOME =================
function renderHomeRoses(){const n=rosesTotal(App.me.roses),e=$('#hRoses');e.style.display=n?'':'none';
 e.innerHTML=`🌹 ${n} ${n===1?'ruža':n<5?'ruže':'ruža'} <span style="opacity:.7">· ${Object.entries(App.me.roses).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([k,v])=>'od '+esc(k)).join(', ')}</span>`}
function renderHome(){
 $('#nick').value=App.me.nick||'';$('#hAv').textContent=App.me.av;renderHomeRoses();
 const sv=LS.get('save',null),b=$('#bResume');
 if(sv&&Date.now()-sv.ts<8*3600e3&&(sv.role==='guest'||sv.game)){b.style.display='';b.textContent=sv.role==='guest'?`↩ Vrati se u sobu ${sv.code}`:sv.role==='local'?'↩ Nastavi lokalnu igru':`↩ Nastavi igru (soba ${sv.code})`}
 else b.style.display='none';
 if(typeof gRender==='function')gRender();
}
function saveNick(){const n=$('#nick').value.trim().slice(0,14);if(!n){toast('Upiši svoj nadimak 🙂');$('#nick').focus();return false}const ch=n!==App.me.nick;App.me.nick=n;LS.set('me',App.me);if(typeof gOnMe==='function')gOnMe(ch);return true}
$('#hAv').onclick=()=>{$('#avList').innerHTML=AVATARS.map(a=>`<button data-av="${a}" style="width:52px;height:52px;font-size:30px;border:1.5px solid ${a===App.me.av?'var(--g)':'#1c1c1c'};border-radius:14px">${a}</button>`).join('');ovl('avP',true)};
$('#avList').addEventListener('click',e=>{const b=e.target.closest('[data-av]');if(!b)return;App.me.av=b.dataset.av;LS.set('me',App.me);$('#hAv').textContent=App.me.av;ovl('avP',false);sfx.click();if(typeof gOnMe==='function')gOnMe(true)});
$('#bHost').onclick=()=>createRoom(false);$('#bLocal').onclick=()=>createRoom(true);
function joinRoom(code){const c=String(code||'').replace(/\D/g,'');if(c.length!==4)return;if(!saveNick())return;
 if(App.role&&App.lobby&&App.lobby.code===c){showScreen(App.pzv?'sPuz':App.game||App.sk||App.un||App.rm?'sGame':'sLobby');return}
 Object.assign(App,{lobby:null,st:null,shown:null,skv:null,joinFails:0,chat:[]});guestJoin(c)}
$('#bResume').onclick=()=>{const sv=LS.get('save',null);if(!sv)return;if(!App.me.nick&&!saveNick())return;
 if(sv.role==='guest'){Object.assign(App,{lobby:null,joinFails:0,chat:[]});guestJoin(sv.code);return}
 Object.assign(App,{role:sv.role,lobby:sv.lobby,game:sv.game,H:{},st:null,shown:null,leaving:false,chat:[]});
 Object.keys(App.lobby.players).forEach(id=>App.lobby.players[id].online=id===App.me.id);
 if(sv.role==='host'){App.resumeTries=5;hostOpen(sv.code||App.lobby.code)}
 if(App.game){wake();afterChange()}else{showScreen('sLobby');renderLobby()}};
$('#nick').addEventListener('change',()=>{if($('#nick').value.trim())saveNick()});
$('#hSnd').onclick=()=>{SFX.on=!SFX.on;LS.set('snd',SFX.on);sndBtns();if(SFX.on)sfx.pop()};
$('#lShare').onclick=share;$('#lSet').onclick=openSettings;
$('#bStart').onclick=()=>startGame(false);$('#bStartBots').onclick=()=>{const lb=App.lobby;if(lb&&lb.game==='uno'&&!(lb.uno&&lb.uno.bots)){openSettings();return}if(lb&&lb.game==='remi'&&!(lb.rm&&lb.rm.bots)){openSettings();return}startGame(true)};
$('#bReady').onclick=()=>{const p=App.lobby&&App.lobby.players[App.me.id];const v=!(p&&p.ready);if(p)p.ready=v;renderLobby();
 if(App.conn&&App.conn.open)App.conn.send({t:'ready',v});else toast('Nema veze s domaćinom…');if(v){sfx.pop();vib(30)}};
function share(){const code=App.lobby&&App.lobby.code;if(!code)return;
 const url=location.href.split('#')[0]+'#'+code,text=`Hajmo igrati #Bash igre! 🎲🎨 Uđi u moju sobu:`;
 if(navigator.share)navigator.share({title:'#Bash igre',text,url}).catch(()=>{});
 else{const s=text+'\n'+url;(navigator.clipboard?navigator.clipboard.writeText(s):Promise.reject()).then(()=>toast('Pozivnica kopirana! 📋')).catch(()=>prompt('Kopiraj i pošalji:',s))}}
function openHelp(){const lb=App.lobby;
 if(lb&&lb.game==='puz'&&typeof pzHelp==='function'){$('#helpBody').innerHTML=pzHelp();ovl('help',true);return}
 if(lb&&lb.game==='uno'&&typeof unHelp==='function'){$('#helpBody').innerHTML=unHelp();ovl('help',true);return}
 if(lb&&lb.game==='remi'&&typeof rmHelp==='function'){$('#helpBody').innerHTML=rmHelp();ovl('help',true);return}
 if(lb&&lb.game==='sketch'){$('#helpBody').innerHTML=`<h4>🎨 Crtaj &amp; pogađaj</h4><ul><li>Svako redom dobije 3 riječi i izabere jednu koju crta.</li><li>Ostali pogađaju pišući u chat – mala/velika slova i č/ć/š/ž/đ nisu bitni.</li><li>Što brže pogodiš, više bodova. Crtač dobija bodove za svakog ko pogodi.</li><li>Kad si blizu, dobiješ poruku „blizu si” 🔥.</li><li>Kad vrijeme ističe, otkrivaju se slova (ako su nagovještaji uključeni).</li><li>Crtač ne smije napisati riječ u chat 😉</li></ul>`;ovl('help',true);return}
 const R=(App.st&&App.st.rules)||(lb&&lb.rules)||DEFAULT_RULES;
 $('#helpBody').innerHTML=`<h4>🎲 Ne ljuti se čovječe</h4><p>Dovedi sve 4 figure iz kućice oko ploče u svoj cilj (obojena polja prema sredini).</p>
 <ul><li>Figura izlazi na <b>${R.exitOn1?'6 ili 1':'6'}</b>.</li><li>Kad staneš tačno na protivnika, vraćaš ga u kućicu.</li><li>U cilj se ulazi tačnim brojem.</li><li>Dodirni avatar igrača: profil, 🌹 ruža, bacanje 🍅.</li></ul>
 <h4>Uključena pravila</h4><ul>${RULES.filter(r=>R[r.k]).map(r=>`<li><b>${r.t}</b> – ${r.d}</li>`).join('')||'<li>Samo osnovna</li>'}${R.turnTime?`<li><b>⏱ ${R.turnTime}s za potez</b></li>`:''}</ul>
 <h4>🎨 Crtaj &amp; pogađaj</h4><p>Izaberi tu igru u sobi – jedan crta, ostali pogađaju. Do 5 igrača.</p><h4>🃏 Jedna!</h4><p>Kartaška igra po UNO pravilima, 2–5 igrača + botovi.</p>`;ovl('help',true)}
async function wake(){try{if('wakeLock' in navigator)App.wl=await navigator.wakeLock.request('screen')}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')return;
 if(App.st||App.skv||App.unv||App.rmv)wake();if(App.peer&&App.peer.disconnected&&!App.peer.destroyed)try{App.peer.reconnect()}catch(e){}
 if(App.role==='guest'&&!(App.conn&&App.conn.open))retryJoin()});

// ================= GAME EVENTS (ludo, chat, profile) =================
$('#dw').onclick=()=>{const st=App.st;if(!st||App.pending>0)return;if(mine(st)&&st.phase==='roll'){ac();act('roll')}
 else if(st.phase==='roll'&&st.seats[st.turn].owner!==App.me.id)toast('Nisi na potezu 🙂',1400)};
$('#layer').addEventListener('click',e=>{const t=e.target.closest('.piece,.target');const st=App.st;if(!t||!st||App.pending>0)return;
 if(!(mine(st)&&st.phase==='move'))return;const p=+t.dataset.p;if(t.classList.contains('piece')&&+t.dataset.s!==st.turn)return;
 if(st.legal.some(m=>m.p===p))act('move',{p});else vib(20)});
$('#sGame').addEventListener('click',e=>{const a=e.target.closest('.avw');if(!a)return;const ch=a.closest('.chip');if(ch)openProfile(null,+ch.dataset.s)});
$('#gHelp').onclick=openHelp;
$('#pfRose').onclick=()=>{const now=Date.now();if(now-App.lastRose<1500)return;App.lastRose=now;if(!App.profId)return;if(App.profSrc==='g'){if(typeof gSend==='function')gSend({t:'g_rose',to:App.profId})}else act('rose',{to:App.profId});ovl('prof',false)};
$('#prof').addEventListener('click',e=>{const b=e.target.closest('#pfThrow button');if(!b)return;const now=Date.now();if(now-App.lastThrow<1200)return;App.lastThrow=now;
 act('throw',{to:+b.dataset.to,item:b.textContent});ovl('prof',false)});
$('#wLobby').onclick=backToLobby;$('#wAgain').onclick=()=>{hideWin();startGame(true)};

// ================= INIT =================
sndBtns();renderHome();
(function(){const h=(location.hash||'').replace(/\D/g,'');if(h.length===4){setTimeout(()=>{if(App.role)return;if(App.me.nick)joinRoom(h);else toast('Upiši nadimak pa klikni "Uđi" na sobi u listi 🎲',5000)},3200)}})();
(function loader(){drawLogo($('#ldLogo'));const t0=Date.now();
 setTimeout(()=>{for(let i=0;i<4;i++)pawnImg(i)},250);
 const done=()=>{const left=Math.max(0,2700-(Date.now()-t0));setTimeout(()=>{if(typeof gStart==='function')gStart();$('#loader').classList.add('hide');showScreen('sHome');drawLogo($('#hLogo'));setTimeout(()=>$('#loader').remove(),700)},left)};
 const fr=document.fonts&&document.fonts.load?Promise.race([document.fonts.load('100px "Kaushan Script"'),sleep(1800)]):Promise.resolve();
 fr.then(()=>{drawLogo($('#ldLogo'));done()},done)})();
if(typeof Peer==='undefined')setTimeout(()=>{if(typeof Peer==='undefined')toast('⚠️ Online dio nije učitan (nema interneta?). Lokalna igra radi.',4000)},3500);

// ================= PIDO I MICO (vatra & voda, co-op za 2) =================
function pmRoleOf(lb,id){const ht=(lb.pm&&lb.pm.hostT)==='w'?'w':'f';return id===lb.host?ht:(ht==='f'?'w':'f')}
function pmStart(){const lb=App.lobby;if(!lb||!lb.code)return;
 const d={t:'pm',code:lb.code,s:Date.now()};bcast(d);pmOpen(d,true)}
function pmOpen(d,host){const lb=App.lobby;if(!lb||!d||!/^\d{3,6}$/.test(String(d.code||'')))return;
 const me=pmRoleOf(lb,App.me.id),f=$('#pmFrame');
 f.src='pidomico.html?v='+APP_VER+'&room='+d.code+'&me='+me+(host?'&host=1':'')+'&nick='+encodeURIComponent(App.me.nick||'')+'&s='+(d.s|0);
 $('#sPM').classList.add('on');App.pmOn=true}
function p3RoleOf(lb,id){const ht=(lb.p3&&lb.p3.hostT)==='b'?'b':'a';return id===lb.host?ht:(ht==='a'?'b':'a')}
function p3Start(){const lb=App.lobby;if(!lb||!lb.code)return;const d={t:'p3',code:lb.code,s:Date.now()};bcast(d);p3Open(d,true)}
function p3Open(d,host){const lb=App.lobby;if(!lb||!d||!/^\d{3,6}$/.test(String(d.code||'')))return;
 const me=p3RoleOf(lb,App.me.id),f=$('#pmFrame');
 f.src='prolaz3d.html?v='+APP_VER+'&room='+d.code+'&me='+me+(host?'&host=1':'')+'&nick='+encodeURIComponent(App.me.nick||'')+'&s='+(d.s|0);
 $('#sPM').classList.add('on');App.pmOn=true}
// ================= BASH-STRIKE (5v5, do 10 igrača) =================
const BS_DEF={map:'dina',diff:1,size:5},BS_MAPN={dina:'Dina',vinograd:'Vinograd',carsija:'Čaršija'};
function bsStart(){const lb=App.lobby;if(!lb||!lb.code)return;const b=Object.assign({},BS_DEF,lb.bs);const d={t:'bs',code:lb.code,map:b.map,diff:b.diff,size:b.size,s:Date.now()};bcast(d);bsOpen(d,true)}
function bsOpen(d,host){const lb=App.lobby;if(!lb||!d||!/^\d{3,6}$/.test(String(d.code||'')))return;const f=$('#pmFrame');
 f.src='bashstrike.html?v='+APP_VER+'&room='+d.code+(host?'&host=1':'')+'&nick='+encodeURIComponent(App.me.nick||'')+'&map='+encodeURIComponent(BS_MAPN[d.map]?d.map:'dina')+'&diff='+((d.diff|0)%3)+'&size='+([1,2,5].includes(+d.size)?+d.size:5)+'&s='+(d.s|0);
 $('#sPM').classList.add('on');App.pmOn=true}
function pmClose(){const p=$('#sPM');if(!p||!App.pmOn)return;App.pmOn=false;p.classList.remove('on');$('#pmFrame').src='about:blank'}
window.addEventListener('message',e=>{if(e.source!==($('#pmFrame')||{}).contentWindow||!e.data||e.data.pm!=='exit')return;
 pmClose();if(App.role==='host')backToLobby();else{showScreen('sLobby');renderLobby()}});

