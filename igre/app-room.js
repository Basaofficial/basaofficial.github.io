'use strict';
// ================= HOST CORE =================
function seatName(lb,i){const sc=lb.seatCfg[i];if(sc.name)return sc.name;if(sc.owner==='bot')return 'Bot '+COLORS[i].name;const p=lb.players[sc.owner];return p?p.nick:'?'}
function seatAv(lb,i){const sc=lb.seatCfg[i];if(sc.owner==='bot')return '🤖';if(!sc.name&&lb.players[sc.owner])return lb.players[sc.owner].av;return DEF_AV[i]}
function autoAssign(lb){
 const M=MODES[lb.mode];lb.seatCfg=[0,1,2,3].map(()=>({owner:'bot',name:''}));
 if(lb.local){M.groups.forEach((g,gi)=>g.forEach(i=>lb.seatCfg[i]={owner:App.me.id,name:gi===0?'':'Igrač '+(gi+1)}));return}
 const people=[lb.host,...Object.keys(lb.players).filter(id=>id!==lb.host&&lb.players[id].online)];
 M.groups.forEach((g,gi)=>{const o=people[gi]||'bot';g.forEach(i=>lb.seatCfg[i]={owner:o,name:''})});
}
function bcast(m,except){App.conns.forEach((c,id)=>{if(id===except)return;try{if(c.open)c.send(m)}catch(e){}})}
function sendTo(id,m){if(id===App.me.id)return false;const c=App.conns.get(id);if(c&&c.open)try{c.send(m);return true}catch(e){}return false}
function bcastLobby(){if(App.role==='host')bcast({t:'lobby',lb:App.lobby});saveGame();if(onScreen('sLobby'))renderLobby();if(typeof gAnnounce==='function')gAnnounce()}
function saveGame(){if(App.role==='host'||App.role==='local')LS.set('save',{role:App.role,lobby:App.lobby,game:App.game,code:App.code,ts:Date.now()})}
function sysAll(text,kind){const m={id:uid(),sys:kind||'all',text,ts:Date.now()};bcast({t:'chat',m});onChat(m)}
function sysTo(id,text,kind){const m={id:uid(),sys:kind||'priv',text,ts:Date.now()};if(id===App.me.id)onChat(m);else sendTo(id,{t:'chat',m})}
function afterChange(){
 const g=App.game,H=App.H;if(!g)return;g.v++;
 if(g.rollId!==H.rollSeen){H.rollSeen=g.rollId;H.busyUntil=Math.max(H.busyUntil||0,Date.now()+1000)}
 if(g.lastMove&&g.lastMove.id!==H.moveSeen){H.moveSeen=g.lastMove.id;const n=g.lastMove.from===-1?1:g.lastMove.to-g.lastMove.from;
  H.busyUntil=Math.max(H.busyUntil||0,Date.now())+n*STEP+(g.lastMove.caps.length?700:0)+250}
 schedule();
 g.turnMs=H.deadline?Math.max(0,H.deadline-Date.now()):0;g.turnTotal=(g.rules.turnTime||0)*1000;
 const snap=JSON.parse(JSON.stringify(g));bcast({t:'state',st:snap});onState(snap);saveGame();
}
function schedule(){
 const H=App.H,g=App.game;clearTimeout(H.timer);H.deadline=0;if(!g||g.phase==='over')return;
 const wait=b=>Math.max(b,(H.busyUntil||0)-Date.now()+b*.6);
 const run=fn=>()=>{if(App.game!==g)return;fn();afterChange()};
 if(g.phase==='pause'){H.timer=setTimeout(run(()=>nextTurn(g)),wait(1150));return}
 const s=g.seats[g.turn],human=s.owner!=='bot';
 const online=human&&(s.owner===App.me.id||(App.lobby.players[s.owner]&&App.lobby.players[s.owner].online));
 const auto=run(()=>{if(g.phase==='roll')doRoll(g,g.turn);else if(g.phase==='move')doMove(g,g.turn,botPick(g,g.turn))});
 if(!human){H.timer=setTimeout(auto,wait(g.phase==='roll'?850:700));return}
 if(!online){H.timer=setTimeout(auto,wait(2500));return}
 if(g.phase==='move'&&g.rules.autoSingle&&uniqMoves(g.legal)===1){H.timer=setTimeout(run(()=>doMove(g,g.turn,g.legal[0].p)),wait(600));return}
 if(g.rules.turnTime>0){const ms=g.rules.turnTime*1000+Math.max(0,(H.busyUntil||0)-Date.now());H.deadline=Date.now()+ms;H.timer=setTimeout(auto,ms)}
}
function hostChat(id,text){
 text=String(text||'').replace(/\s+/g,' ').trim().slice(0,120);if(!text)return;
 if(typeof skGuess==='function'&&App.sk&&skGuess(id,text))return;
 const p=App.lobby.players[id]||{nick:'?',av:'🙂'};const m={id:uid(),from:id,nick:p.nick,av:p.av,text,ts:Date.now()};bcast({t:'chat',m});onChat(m);
}
function hostRose(from,to){
 const lb=App.lobby;if(!lb||from===to||!lb.players[to]||!lb.players[from])return;
 const now=Date.now();App.H.rz=App.H.rz||{};if(now-(App.H.rz[from]||0)<1500)return;App.H.rz[from]=now;
 const fn=lb.players[from].nick,tn=lb.players[to].nick,L=LS.get('ledger',{});
 L[to]=mergeRoses(L[to],lb.players[to].roses);L[to][fn]=(L[to][fn]|0)+1;LS.set('ledger',L);lb.players[to].roses=L[to];
 if(to===App.me.id){App.me.roses=mergeRoses(App.me.roses,L[to]);LS.set('me',App.me);renderHomeRoses()}
 const m={t:'rose',from,to,fromNick:fn,toNick:tn,total:rosesTotal(L[to])};bcast(m);onRose(m);
 sysAll(`🌹 ${fn} je poklonio/la ružu → ${tn} (ukupno ${m.total})`,'rose');bcastLobby();if(App.st)renderHUD(App.st);
}
function hostAction(id,d){
 if(d.t==='chat'||d.t==='react'){hostChat(id,d.text||d.e);return}
 if(d.t==='rose'){hostRose(id,String(d.to||''));return}
 if(d.t==='throw'){const g=App.game;if(!g)return;const to=d.to|0;if(!g.seats[to]||!g.seats[to].active||!THROWS.includes(d.item))return;
  if(!g.seats.some(s=>s.active&&s.owner===id))return;const now=Date.now();App.H.thr=App.H.thr||{};if(now-(App.H.thr[id]||0)<1200)return;App.H.thr[id]=now;
  const m={t:'throw',from:id,to,item:d.item};bcast(m);showThrow(m);return}
 if(String(d.t).startsWith('sk_')){if(typeof skHostAction==='function')skHostAction(id,d);return}
 if(String(d.t).startsWith('un_')){if(typeof unHostAction==='function')unHostAction(id,d);return}
 if(String(d.t).startsWith('rm_')){if(typeof rmHostAction==='function')rmHostAction(id,d);return}
 if(String(d.t).startsWith('pz_')){if(typeof pzHostAction==='function')pzHostAction(id,d);return}
 const g=App.game;if(!g||g.phase==='over')return;if(g.seats[g.turn].owner!==id)return;
 if(d.t==='roll'&&doRoll(g,g.turn))afterChange();
 if(d.t==='move'&&doMove(g,g.turn,d.p|0))afterChange();
}
function hostMsg(c,d){
 if(!d||typeof d!=='object')return;
 if(d.t==='hello'){const id=String(d.id||'').slice(0,40);if(!id)return;const lb=App.lobby;
  const known=!!lb.players[id],online=Object.values(lb.players).filter(p=>p.online).length;
  if(!known&&online>=maxP(lb)){try{c.send({t:'full'})}catch(e){}setTimeout(()=>{try{c.close()}catch(e){}},400);return}
  const old=App.conns.get(id);if(old&&old!==c)try{old.close()}catch(e){}
  c._cid=id;App.conns.set(id,c);
  const nick=String(d.nick||'Gost').slice(0,14),av=String(d.av||'🙂').slice(0,4);
  const L=LS.get('ledger',{});const rz=mergeRoses(L[id],cleanRoses(d.roses));if(rosesTotal(rz)){L[id]=rz;LS.set('ledger',L)}
  lb.players[id]=Object.assign(lb.players[id]||{},{nick,av,online:true,roses:rz});if(!known)lb.players[id].ready=false;
  if(!known&&!App.game&&!App.sk&&!App.un&&!App.rm&&!App.pz)autoAssign(lb);
  if(App.game){const g=App.game;g.seats.forEach(s=>{if(s.active&&s.owner===id){s.name=nick;s.av=av}});
   if(!g.seats.some(s=>s.active&&s.owner===id)&&g.phase!=='over'){const grp=MODES[g.mode].groups.find(gr=>gr.every(i=>g.seats[i].owner==='bot'));
    if(grp){grp.forEach(i=>{g.seats[i].owner=id;g.seats[i].name=nick;g.seats[i].av=av;lb.seatCfg[i]={owner:id,name:''}});
     addLog(g,`👋 ${nick} preuzima ${grp.map(i=>COLORS[i].name).join(' i ')} od bota!`)}}}
  toast(`${av} ${nick} ${known?'se vratio/la':'je u sobi'}`);sfx.join();
  try{c.send({t:'chatlog',list:App.chat.filter(m=>m.sys!=='priv')});c.send({t:'lobby',lb});c.send({t:'state',st:App.game?JSON.parse(JSON.stringify(App.game)):null})}catch(e){}
  if(App.sk&&typeof skOnJoin==='function')skOnJoin(id);
  if(App.un&&typeof unOnJoin==='function')unOnJoin(id);
  if(App.rm&&typeof rmOnJoin==='function')rmOnJoin(id);
  if(App.pz&&typeof pzOnJoin==='function')pzOnJoin(id);
  bcastLobby();if(App.game)afterChange();return}
 if(!c._cid)return;
 if(d.t==='ready'){const p=App.lobby.players[c._cid];if(p){p.ready=!!d.v;if(p.ready){sfx.pop();toast(`✅ ${p.nick} je spreman/na!`)}bcastLobby()}return}
 hostAction(c._cid,d);
}
function hostClosed(c){const id=c._cid;if(!id||App.conns.get(id)!==c)return;App.conns.delete(id);
 const p=App.lobby&&App.lobby.players[id];if(p){p.online=false;p.ready=false;toast(`⚠️ ${p.nick} je izgubio/la vezu…`)}
 if(!App.game&&!App.sk&&!App.un&&!App.rm&&!App.pz&&App.lobby&&!App.lobby.local)autoAssign(App.lobby);
 bcastLobby();if(App.game)afterChange();if(App.sk&&typeof skOnLeave==='function')skOnLeave(id);if(App.un&&typeof unOnLeave==='function')unOnLeave(id);if(App.rm&&typeof rmOnLeave==='function')rmOnLeave(id);if(App.pz&&typeof pzOnLeave==='function')pzOnLeave(id)}
function hostOpen(code){
 if(typeof Peer==='undefined'){toast('Online dio se nije učitao – provjeri internet i osvježi stranicu.',4000);return false}
 App.code=code;const pr=new Peer(PEER_PREFIX+code,{config:ICE,debug:0});App.peer=pr;
 pr.on('open',()=>{if(App.peer!==pr)return;App.lobby.code=code;App.code=code;setNet(true);renderLobby();if(typeof gAnnounce==='function')gAnnounce(true);if(onScreen('sGame'))$('#gRoom').innerHTML=`<span class="net" id="gNet"></span>SOBA <b>${code}</b>`;saveGame()});
 pr.on('connection',c=>{c.on('data',d=>hostMsg(c,d));c.on('close',()=>hostClosed(c));c.on('error',()=>hostClosed(c))});
 pr.on('disconnected',()=>{setNet(false);setTimeout(()=>{if(App.peer===pr&&!pr.destroyed)try{pr.reconnect()}catch(e){}},1500)});
 pr.on('error',e=>{if(App.peer!==pr)return;
  if(e.type==='unavailable-id'){pr.destroy();if((App.resumeTries||0)>0){App.resumeTries--;setTimeout(()=>hostOpen(code),2500)}else hostOpen(rand4())}
  else if(['network','server-error','socket-error','socket-closed'].includes(e.type)){setNet(false);toast('Problem s vezom, pokušavam ponovo…')}});
 return true;
}

// ================= GUEST =================
function guestJoin(code){
 if(typeof Peer==='undefined'){toast('Online dio se nije učitao – provjeri internet i osvježi stranicu.',4000);return}
 App.role='guest';App.code=code;App.leaving=false;LS.set('save',{role:'guest',code,ts:Date.now()});
 if(typeof BUS!=='undefined')BUS.init();
 if(!App.lobby){showScreen('sLobby');$('#lCode').textContent=code;$('#lPlayers').innerHTML=`<p class="muted"><span class="spin"></span> Spajam se na sobu ${esc(code)}…${App.joinFails?' (pokušaj '+(App.joinFails+1)+'/4)':''}<br><span id="lNet">📡 ${App.netN||0}/${NET.brokers.length}</span> servera</p>`;
  ['#bStart','#bReady','#bStartBots'].forEach(s=>$(s).style.display='none');$('#lWait').style.display='none'}
 const go=()=>{const c=App.peer.connect(PEER_PREFIX+code,{reliable:true,serialization:'json'});App.conn=c;let ok=false;
  const t=setTimeout(()=>{if(!ok){try{c.close()}catch(e){}retryJoin()}},11000);
  c.on('open',()=>{ok=true;clearTimeout(t);App.joinFails=0;setNet(true);c.send({t:'hello',id:App.me.id,nick:App.me.nick,av:App.me.av,roses:App.me.roses})});
  c.on('data',guestMsg);
  c.on('close',()=>{if(App.conn===c){setNet(false);if(ok){toast('Veza prekinuta – ponovo se spajam…');retryJoin()}}})};
 if(App.peer&&!App.peer.destroyed&&App.peer.open){go();return}
 if(App.peer)try{App.peer.destroy()}catch(e){}
 const pr=new Peer({config:ICE,debug:0});App.peer=pr;
 pr.on('open',()=>{if(App.peer===pr)go()});
 pr.on('error',e=>{if(App.peer!==pr)return;if(e.type==='peer-unavailable'&&!App.lobby)toast(`Soba ${code} nije pronađena – provjeri kod.`);retryJoin()});
 pr.on('disconnected',()=>{setTimeout(()=>{if(App.peer===pr&&!pr.destroyed)try{pr.reconnect()}catch(e){}},1500)});
}
function retryJoin(){if(App.role!=='guest'||App.leaving)return;App.joinFails=(App.joinFails||0)+1;
 if(!App.lobby&&App.joinFails>=4){toast(App.netN?'Soba nije pronađena. Provjeri kod, i da domaćin ima istu (najnoviju) verziju i da je u sobi.':'Nema veze sa serverima – provjeri internet (probaj i Wi-Fi/mobilne podatke).',6000);leave();return}
 clearTimeout(App.rj);App.rj=setTimeout(()=>{if(App.role==='guest'&&!App.leaving&&!(App.conn&&App.conn.open))guestJoin(App.code)},2500)}
function guestMsg(d){
 if(!d||!d.t)return;
 switch(d.t){
  case 'lobby':{App.lobby=d.lb;const p=d.lb.players[App.me.id];if(p&&p.roses){const before=rosesTotal(App.me.roses);App.me.roses=mergeRoses(App.me.roses,p.roses);if(rosesTotal(App.me.roses)!==before)LS.set('me',App.me)}
   if(!App.st&&!App.skv&&!App.unv&&!App.rmv&&!App.pzv){if(!onScreen('sLobby'))showScreen('sLobby');renderLobby()}else if(App.st)renderHUD(App.st);
   if($('#settings').classList.contains('on'))renderSettings();break}
  case 'state':if(d.st)onState(d.st);break;
  case 'back':toLobbyView();break;
  case 'chat':if(d.m)onChat(d.m);break;
  case 'chatlog':if(Array.isArray(d.list)){App.chat=d.list.slice(-100);renderChat()}break;
  case 'throw':showThrow(d);break;
  case 'rose':onRose(d);break;
  case 'count':countdown();break;
  case 'pm':pmOpen(d);break;
  case 'p3':p3Open(d);break;
  case 'bs':bsOpen(d);break;
  case 'full':toast('Soba je puna.',3500);leave();break;
  case 'bye':toast('Domaćin je zatvorio sobu.');leave();break;
  default:if(String(d.t).startsWith('pz')&&typeof pzOnMsg==='function')pzOnMsg(d);else if(String(d.t).startsWith('rm')&&typeof rmOnMsg==='function')rmOnMsg(d);else if(String(d.t).startsWith('sk')&&typeof skOnMsg==='function')skOnMsg(d);else if(String(d.t).startsWith('un')&&typeof unOnMsg==='function')unOnMsg(d);
 }
}
function act(t,extra){
 if((t==='roll'||t==='move')&&App.pending>0)return;const m=Object.assign({t},extra||{});
 if(App.role==='guest'){if(App.conn&&App.conn.open)App.conn.send(m);else toast('Nema veze s domaćinom…')}
 else hostAction(App.me.id,m);
}

// ================= LOBBY =================
function settings(){const s=LS.get('settings',{});return {game:s.game||'ludo',mode:MODES[s.mode]?s.mode:'1v1',rules:Object.assign({},DEFAULT_RULES,s.rules||{}),sk:(()=>{const k=Object.assign({},SK_DEF,s.sk||{});if(!s.sk||(s.sk.cv|0)<3){k.cats=Object.keys(WORDS);k.cv=3}k.bg=k.bg?1:0;k.cats=(k.cats||[]).filter(c=>WORDS[c]);if(!k.cats.length)k.cats=Object.keys(WORDS);return k})(),uno:Object.assign({},UN_DEF,s.uno||{}),rm:Object.assign({},RM_DEF,s.rm||{}),bs:Object.assign({map:'dina',diff:1},s.bs||{}),pz:Object.assign({},typeof PZ_DEF!=='undefined'?PZ_DEF:{},s.pz||{},{img:s.pz&&s.pz.img==='p'?-1:(s.pz&&s.pz.img!=null?s.pz.img:-1)})}}
function createRoom(local){
 if(!saveNick())return;const s=settings();
 App.role=local?'local':'host';App.leaving=false;App.game=null;App.st=null;App.shown=null;App.sk=null;App.skv=null;App.H={};App.chat=[];
 const L=LS.get('ledger',{});
 App.lobby={code:'',host:App.me.id,local,game:local?'ludo':s.game,mode:s.mode,rules:s.rules,sk:s.sk,uno:s.uno,rm:s.rm,bs:s.bs,pz:s.pz,
  players:{[App.me.id]:{nick:App.me.nick,av:App.me.av,online:true,ready:true,roses:mergeRoses(L[App.me.id],App.me.roses)}},seatCfg:[]};
 autoAssign(App.lobby);showScreen('sLobby');renderLobby();
 if(!local&&!hostOpen(rand4())){App.role=null;showScreen('sHome')}
}
function readyState(lb){
 let ids;if(lb.game==='sketch'||lb.game==='uno'||lb.game==='pm'||lb.game==='p3'||lb.game==='remi'||lb.game==='bs'||lb.game==='puz')ids=Object.keys(lb.players).filter(id=>id!==lb.host&&lb.players[id].online);
 else{const M=MODES[lb.mode];ids=[...new Set(M.seats.map(i=>lb.seatCfg[i].owner))].filter(o=>o!=='bot'&&o!==lb.host)}
 return {guests:ids,ready:ids.filter(id=>lb.players[id]&&lb.players[id].online&&lb.players[id].ready).length}}
function lobbySummary(lb){
 if(lb.game==='puz'){const p=Object.assign({},PZ_DEF,lb.pz);return `🧩 Slagalica · ${p.n} dijelova · ${p.img==='p'?'📷 slika domaćina':p.img===-1?'🎲 nasumična slika':(PZ_IMGS[p.img]?PZ_IMGS[p.img].e+' '+PZ_IMGS[p.img].n:'')} · svi slažu zajedno`}
 if(lb.game==='remi'){const r=Object.assign({},RM_DEF,lb.rm);return `🂡 Remi · otvaranje ${r.open} · ${r.rounds} ${r.rounds===1?'runda':r.rounds<5?'runde':'rundi'} · ⏱ ${r.time?r.time+'s':'bez limita'}${r.bots?' · 🤖 '+r.bots+' bot'+(r.bots>1?'a':''):''}`}
 if(lb.game==='pm'){const ht=(lb.pm&&lb.pm.hostT)==='w'?'w':'f';return `🔥💧 Pido i Mico · 42 nivoa · domaćin je ${ht==='f'?'🔴 Mico':'🔵 Pido'}`}
 if(lb.game==='bs'){const b=Object.assign({},BS_DEF,lb.bs);return `🎯 BASH-STRIKE · ${b.size}v${b.size} · mapa ${BS_MAPN[b.map]||'Dina'} · botovi: ${['lako','normalno','teško'][b.diff]} · do ${2*b.size} igrača`}
 if(lb.game==='p3'){return `🌀 Prolaz za dvoje 3D · 13 nivoa · domaćin je ${p3RoleOf(lb,lb.host)==='a'?'🔵 Plavi':'🟠 Narandžasti'}`}
 if(lb.game==='uno'){const u=Object.assign({},UN_DEF,lb.uno);return `🃏 ${u.start} karata · ⏱ ${u.time?u.time+'s':'bez limita'}${u.bots?' · 🤖 '+u.bots+' bot'+(u.bots>1?'a':''):''}${u.stack?' · slaganje +2/+4':''}${u.drawMatch?' · vuci dok ne možeš':''}`}
 if(lb.game==='sketch'){const s=lb.sk;return `🎨 ${s.rounds} ${s.rounds<5?'runde':'rundi'} · ⏱ ${s.time}s po crtanju · ${s.hints?'💡 nagovještaji':'bez nagovještaja'} · ${s.bg?'⬛ crna ploča':'📄 papir'} · ${s.cats.length===Object.keys(WORD_CATS).length?'sve kategorije':s.cats.length+' kategorija'}`}
 const R=lb.rules,king=Object.keys(PRESETS.king).every(k=>k==='turnTime'||R[k]===PRESETS.king[k]);
 return `🎲 ${MODES[lb.mode].label} · ${king?'👑 Ludo King pravila':'klasična pravila'}${R.turnTime?' · ⏱ '+R.turnTime+'s':''}`;
}
function renderLobby(){
 const lb=App.lobby;if(!lb)return;const isHost=App.role!=='guest',local=App.role==='local',M=MODES[lb.mode];
 $('#lLbl').textContent=local?'Lokalna igra':'Kod sobe';
 $('#lCode').innerHTML=local?'📱':(lb.code?esc(lb.code):'<span class="spin"></span>');
 $('#lShare').style.visibility=local?'hidden':'visible';$('#lChatC').style.display=local?'none':'';renderChat();
 const ps=Object.entries(lb.players);const onl=ps.filter(([,p])=>p.online).length;
 $('#lPh').textContent=local?'Igrači':`Igrači ${onl}/${maxP(lb)}`;
 const seatsOf=id=>lb.game==='ludo'?M.seats.filter(i=>lb.seatCfg[i].owner===id):[];
 if(local)$('#lPlayers').innerHTML='<p class="muted" style="margin:0">Igrate na ovom mobitelu i dodajete ga jedno drugom. Imena i botove podesi u ⚙️ Postavke igre.</p>';
 else{
  $('#lPlayers').innerHTML=ps.sort((a,b)=>(b[0]===lb.host)-(a[0]===lb.host)).map(([id,p])=>{const cs=seatsOf(id),rz=rosesTotal(id===App.me.id?mergeRoses(App.me.roses,p.roses):p.roses);
   const watch=lb.game==='ludo'&&!cs.length&&id!==lb.host;
   return `<div class="pl${p.online?'':' offp'}" data-pid="${esc(id)}"><div class="pav">${esc(p.av)}<span class="od${p.online?' y':''}"></span></div>
   <div class="pn"><b>${esc(p.nick)}${id===App.me.id?' <span class="tag g">ti</span>':''}<span class="cds">${cs.map(i=>`<i style="background:${COLORS[i].hex}"></i>`).join('')}</span></b>
   <small>${[rz?'🌹 '+rz:'',id===lb.host?'👑 domaćin':!p.online?'offline':watch?'👀 gleda':''].filter(Boolean).join(' · ')}</small></div>
   ${id===lb.host?'':!p.online?'':watch?'':p.ready?'<span class="rdy y">✓ spreman/na</span>':'<span class="rdy">čeka…</span>'}</div>`}).join('')+
   Array.from({length:Math.max(0,Math.min(5,maxP(lb))-onl)}).map((_,i)=>`<div class="slot"><div class="pav"></div><span class="muted">${i===0&&onl<2?'<span class="spin"></span> Čekam igrača… pošalji kod <b style="color:var(--g)">'+esc(lb.code||'…')+'</b>':'slobodno mjesto'}</span></div>`).join('');
 }
 $$('#lGames .gcard').forEach(g=>{g.classList.toggle('sel',g.dataset.game===lb.game);g.classList.toggle('dis',local&&g.dataset.game!=='ludo')});
 $('#lSum').textContent=lobbySummary(lb);$('#lSet').textContent=isHost?'⚙️ Postavke igre':'👁 Pogledaj postavke';
 const rs=readyState(lb),bs=$('#bStart'),bb=$('#bStartBots'),br=$('#bReady'),w=$('#lWait');
 bs.style.display=isHost?'':'none';br.style.display=isHost?'none':'';bb.style.display='none';w.style.display=isHost?'none':'';
 if(isHost){
  if(local){bs.disabled=false;bs.textContent='▶ Počni igru'}
  else if(!rs.guests.length){bs.disabled=true;bs.textContent='⏳ Čekam igrače…';if(lb.game==='ludo'){bb.style.display='';bb.textContent='🤖 Počni odmah (botovi)'}else if(lb.game==='uno'){bb.style.display='';bb.textContent=(lb.uno&&lb.uno.bots)?'🤖 Igraj sa botovima':'🤖 Dodaj bota u ⚙️ postavkama'}else if(lb.game==='bs'){bb.style.display='';bb.textContent='🤖 Igraj sa botovima'}else if(lb.game==='puz'){bb.style.display='';bb.textContent='🧩 Slaži sam/a (drugi mogu ući kasnije)'}else if(lb.game==='remi'){bb.style.display='';bb.textContent=(lb.rm&&lb.rm.bots)?'🤖 Igraj sa botovima':'🤖 Dodaj bota u ⚙️ postavkama'}}
  else if(rs.ready<rs.guests.length){bs.disabled=true;bs.textContent=`⏳ Spremni ${rs.ready}/${rs.guests.length}`;bb.style.display='';bb.textContent='▶ Počni svejedno'}
  else{bs.disabled=false;bs.textContent='▶ Svi su spremni – kreni!'}
 }else{
  const me=lb.players[App.me.id],mySeats=lb.game==='ludo'?M.seats.filter(i=>lb.seatCfg[i].owner===App.me.id):[1];
  if(!mySeats.length){br.style.display='none';w.innerHTML='👀 Domaćin ti još nije dao boju – možeš gledati.'}
  else{br.className=me&&me.ready?'btn ghost':'btn fill';br.textContent=me&&me.ready?'✕ Ipak nisam spreman/na':'✓ Spreman/na sam!';
   w.innerHTML=me&&me.ready?'<span class="spin"></span> Čekamo da domaćin pokrene igru…':(lb.game==='ludo'?'Tvoja boja: '+mySeats.map(i=>COLORS[i].name).join(' + '):lb.game==='uno'?'Igra: Jedna! 🃏':lb.game==='remi'?'Igra: Remi 🂡':lb.game==='pm'?'Igra: Pido i Mico 🔥💧 – ti si '+(pmRoleOf(lb,App.me.id)==='w'?'🔵 Pido':'🔴 Mico'):lb.game==='puz'?'Igra: Slagalica 🧩 – slažete zajedno':lb.game==='bs'?'Igra: BASH-STRIKE 🎯 – tim dobijaš u igri':lb.game==='p3'?'Igra: Prolaz za dvoje 3D 🌀 – ti si '+(p3RoleOf(lb,App.me.id)==='a'?'🔵 Plavi':'🟠 Narandžasti'):'Igra: Crtaj & pogađaj')}
 }
}
function lobbyChanged(){if(!App.lobby)return;LS.set('settings',{game:App.lobby.game,mode:App.lobby.mode,rules:App.lobby.rules,sk:App.lobby.sk,uno:App.lobby.uno,rm:App.lobby.rm,bs:App.lobby.bs,pz:App.lobby.pz});bcastLobby();if($('#settings').classList.contains('on'))renderSettings()}
$('#lGames').addEventListener('click',e=>{const g=e.target.closest('.gcard');if(!g||App.role==='guest'||!App.lobby)return;
 if(App.role==='local'&&g.dataset.game!=='ludo'){toast('Ova igra se igra online – napravi sobu 🙂');return}
 App.lobby.game=g.dataset.game;Object.values(App.lobby.players).forEach(p=>{if(p!==App.lobby.players[App.lobby.host])p.ready=false});sfx.click();lobbyChanged()});
$('#lPlayers').addEventListener('click',e=>{const p=e.target.closest('[data-pid]');if(p)openProfile(p.dataset.pid)});
// settings sheet
function renderSettings(){
 const lb=App.lobby;if(!lb)return;const ro=App.role==='guest',dis=ro?' disabled':'';const local=App.role==='local';
 $('#setT').textContent=lb.game==='puz'?'🧩 Slagalica':lb.game==='bs'?'🎯 BASH-STRIKE':lb.game==='remi'?'🂡 Remi':lb.game==='pm'?'🔥💧 Pido i Mico':lb.game==='p3'?'🌀 Prolaz za dvoje 3D':lb.game==='sketch'?'🎨 Crtaj & pogađaj':lb.game==='uno'?'🃏 Jedna!':'🎲 Ne ljuti se';
 let h='';
 if(lb.game==='puz'){h+=pzSettingsHTML(lb,dis)}
 else if(lb.game==='remi'){const r=lb.rm=Object.assign({},RM_DEF,lb.rm);
  h+=`<label class="l">🤖 Botovi</label><div class="seg" data-rmv="bots">${[0,1,2,3].map(v=>`<button${r.bots===v?' class="on"':''} data-v="${v}"${dis}>${v||'bez'}</button>`).join('')}</div>`;
  h+=`<label class="l">Otvaranje (min. bodova)</label><div class="seg" data-rmv="open">${[41,51,61,71].map(v=>`<button${r.open===v?' class="on"':''} data-v="${v}"${dis}>${v}</button>`).join('')}</div>`;
  h+=`<label class="l">Broj rundi</label><div class="seg" data-rmv="rounds">${[1,3,5,7].map(v=>`<button${r.rounds===v?' class="on"':''} data-v="${v}"${dis}>${v}</button>`).join('')}</div>`;
  h+=`<label class="l">⏱ Vrijeme za potez</label><div class="seg" data-rmv="time">${[0,45,60,90,120].map(v=>`<button${r.time===v?' class="on"':''} data-v="${v}"${dis}>${v?v+'s':'∞'}</button>`).join('')}</div>`;
  h+=`<p class="muted">2 špila + 4 džokera, 14 karata (prvi 15). Neotvoren +100, pobjednik runde −40, remi iz ruke duplo.</p>`;
 }else if(lb.game==='pm'){const ht=(lb.pm&&lb.pm.hostT)==='w'?1:0;
  h+=`<label class="l">Domaćin igra kao</label><div class="seg" data-pm="hostT">${[[0,'🔴 Mico (vatra)'],[1,'🔵 Pido (voda)']].map(([v,l])=>`<button${ht===v?' class="on"':''} data-v="${v}"${dis}>${l}</button>`).join('')}</div>`;
  h+=`<p class="muted">Co-op za tačno 2 igrača. Mico ide kroz lavu, Pido kroz vodu, zelena kiselina ubija oba. Nivo birate u igri.</p>`;
 }else if(lb.game==='bs'){const b=lb.bs=Object.assign({},BS_DEF,lb.bs);
  h+=`<label class="l">🗺 Mapa</label><div class="seg" data-bsk="map">${Object.keys(BS_MAPN).map((k,i)=>`<button${b.map===k?' class="on"':''} data-v="${i}"${dis}>${BS_MAPN[k]}</button>`).join('')}</div>`;
  h+=`<label class="l">👥 Format</label><div class="seg" data-bsk="size">${[1,2,5].map((v,i)=>`<button${b.size===v?' class="on"':''} data-v="${i}"${dis}>${v} na ${v}</button>`).join('')}</div>`;
  h+=`<label class="l">🤖 Težina botova</label><div class="seg" data-bsk="diff">${['Lako','Normalno','Teško'].map((l,i)=>`<button${b.diff===i?' class="on"':''} data-v="${i}"${dis}>${l}</button>`).join('')}</div>`;
  h+=`<p class="muted">Taktička 5v5 pucačina: Teroristi protiv anti-terorističke jedinice. Prazna mjesta popunjavaju botovi. MR12, ekonomija, C4. Do 10 igrača – i prijatelji koji uđu kasnije mogu ući preko koda sobe.</p>`;
 }else if(lb.game==='p3'){const ht=(lb.p3&&lb.p3.hostT)==='b'?1:0;
  h+=`<label class="l">Domaćin igra kao</label><div class="seg" data-p3="hostT">${[[0,'🔵 Plavi'],[1,'🟠 Narandžasti']].map(([v,l])=>`<button${ht===v?' class="on"':''} data-v="${v}"${dis}>${l}</button>`).join('')}</div>`;
  h+=`<p class="muted">Co-op s portalima iz prvog lica za tačno 2 igrača. Najbolje na računaru (miš + tastatura). Domaćin bira nivo u igri.</p>`;
 }else if(lb.game==='uno'){const u=lb.uno=Object.assign({},UN_DEF,lb.uno);
  h+=`<label class="l">🤖 Botovi (popune sto)</label><div class="seg" data-un="bots">${[0,1,2,3].map(v=>`<button${u.bots===v?' class="on"':''} data-v="${v}"${dis}>${v||'bez'}</button>`).join('')}</div>`;
  h+=`<label class="l">Karata na početku</label><div class="seg" data-un="start">${[5,7,10].map(v=>`<button${u.start===v?' class="on"':''} data-v="${v}"${dis}>${v}</button>`).join('')}</div>`;
  h+=`<label class="l">⏱ Vrijeme za potez</label><div class="seg" data-un="time">${[0,15,20,30,45].map(v=>`<button${u.time===v?' class="on"':''} data-v="${v}"${dis}>${v?v+'s':'∞'}</button>`).join('')}</div>`;
  h+=`<label class="rule" style="margin-top:8px"><input type="checkbox" data-unc="stack"${u.stack?' checked':''}${dis}><span class="sw"></span><span class="rt"><b>Slaganje +2 / +4</b><small>Na +2 možeš staviti +2 (ili +4), pa sljedeći vuče sve.</small></span></label>`;
  h+=`<label class="rule"><input type="checkbox" data-unc="jedna"${u.jedna?' checked':''}${dis}><span class="sw"></span><span class="rt"><b>JEDNA! dugme (teže)</b><small>Moraš sam stisnuti JEDNA! kad ti ostanu 2 karte – ako zaboraviš, drugi te uhvate i vučeš +2.</small></span></label>`;
  h+=`<label class="rule"><input type="checkbox" data-unc="drawMatch"${u.drawMatch?' checked':''}${dis}><span class="sw"></span><span class="rt"><b>Vuci dok ne možeš igrati</b><small>Umjesto jedne karte, vučeš dok ne dobiješ kartu koja odgovara.</small></span></label>`;
 }else if(lb.game==='sketch'){const s=lb.sk;
  h+=`<label class="l">Broj rundi (svako crta po jednom u rundi)</label><div class="seg" data-sk="rounds">${[2,3,4,5,6].map(v=>`<button${s.rounds===v?' class="on"':''} data-v="${v}"${dis}>${v}</button>`).join('')}</div>`;
  h+=`<label class="l">Vrijeme za crtanje</label><div class="seg" data-sk="time">${[45,60,80,100,120].map(v=>`<button${s.time===v?' class="on"':''} data-v="${v}"${dis}>${v}s</button>`).join('')}</div>`;
  h+=`<label class="l">Pozadina za crtanje (crtač je može promijeniti)</label><div class="seg" data-sk="bg">${[['📄 Bijeli papir',0],['⬛ Crna ploča',1]].map(([l,v])=>`<button${(s.bg?1:0)===v?' class="on"':''} data-v="${v}"${dis}>${l}</button>`).join('')}</div>`;
  h+=`<label class="rule" style="margin-top:8px"><input type="checkbox" data-skc="hints"${s.hints?' checked':''}${dis}><span class="sw"></span><span class="rt"><b>💡 Nagovještaji</b><small>Kako vrijeme ističe, otkrivaju se slova.</small></span></label>`;
  h+=`<label class="l">Kategorije riječi</label><div class="chk">${Object.entries(WORD_CATS).map(([k,l])=>`<label><input type="checkbox" data-cat="${k}"${s.cats.includes(k)?' checked':''}${dis}>${l}</label>`).join('')}</div>`;
 }else{const M=MODES[lb.mode];
  h+=`<label class="l">Način igre</label><select id="sMode"${dis}>${Object.entries(MODES).map(([k,m])=>`<option value="${k}"${k===lb.mode?' selected':''}>${m.label}</option>`).join('')}</select>`;
  const opts=local?[[App.me.id,'👤 Čovjek'],['bot','🤖 Bot']]:[...Object.entries(lb.players).filter(([,p])=>p.online).map(([id,p])=>[id,p.av+' '+p.nick]),['bot','🤖 Bot']];
  h+=M.seats.map(i=>{const sc=lb.seatCfg[i];const tm=M.teams?`<small>${M.groups.length===2?'Strana':'Tim'} ${M.sides[i]===0?'A':'B'}</small>`:'';
   return `<div class="seat" style="--c:${COLORS[i].hex}"><span class="cdot"></span><span class="cn">${COLORS[i].name}${tm}</span>
   <select data-seat="${i}"${dis}>${opts.map(([v,l])=>`<option value="${esc(v)}"${v===sc.owner?' selected':''}>${esc(l)}</option>`).join('')}${opts.some(o=>o[0]===sc.owner)?'':`<option selected>${esc(seatName(lb,i))}</option>`}</select>
   ${local&&sc.owner!=='bot'?`<input data-sname="${i}" maxlength="14" value="${esc(sc.name)}" placeholder="${esc(App.me.nick)}">`:''}</div>`}).join('');
  h+=`<label class="l">Brzi izbor pravila</label><div class="row">${ro?'':`<button class="btn ghost" data-preset="classic" style="margin:0">🎲 Klasična</button><button class="btn ghost" data-preset="king" style="margin:0">👑 Ludo King</button>`}</div>`;
  h+=`<label class="l">Pravila</label>`+RULES.map(r=>`<label class="rule"><input type="checkbox" data-rule="${r.k}"${lb.rules[r.k]?' checked':''}${dis}><span class="sw"></span><span class="rt"><b>${r.t}</b><small>${r.d}</small></span></label>`).join('');
  h+=`<label class="l">⏱ Vrijeme za potez</label><div class="seg" data-time="1">${[0,15,20,30,45,60].map(v=>`<button${(lb.rules.turnTime||0)===v?' class="on"':''} data-v="${v}"${dis}>${v?v+'s':'∞'}</button>`).join('')}</div>`;
 }
 if(ro)h=`<p class="muted" style="margin-top:0">Postavke mijenja domaćin.</p>`+h;
 $('#setBody').innerHTML=h;if(lb.game==='puz')pzThumbs();
}
function openSettings(){if(!App.lobby)return;renderSettings();ovl('settings',true)}
$('#setBody').addEventListener('change',e=>{
 if(App.role==='guest'||!App.lobby)return;const t=e.target,lb=App.lobby;
 if(t.id==='sMode'){lb.mode=t.value;autoAssign(lb)}
 else if(t.dataset.seat){lb.seatCfg[+t.dataset.seat].owner=t.value;if(t.value==='bot')lb.seatCfg[+t.dataset.seat].name=''}
 else if(t.dataset.rule){lb.rules[t.dataset.rule]=t.checked}
 else if(t.dataset.skc){lb.sk[t.dataset.skc]=t.checked}
 else if(t.dataset.unc){lb.uno[t.dataset.unc]=t.checked}
 else if(t.dataset.cat){const c=t.dataset.cat;lb.sk.cats=t.checked?[...new Set([...lb.sk.cats,c])]:lb.sk.cats.filter(x=>x!==c);if(!lb.sk.cats.length){lb.sk.cats=[c];t.checked=true;toast('Bar jedna kategorija 🙂')}}
 else if(t.dataset.sname!==undefined){lb.seatCfg[+t.dataset.sname].name=t.value.trim().slice(0,14);LS.set('settings',{game:lb.game,mode:lb.mode,rules:lb.rules,sk:lb.sk});bcastLobby();return}
 lobbyChanged();
});
$('#setBody').addEventListener('input',e=>{const t=e.target;if(t.dataset.sname!==undefined&&App.lobby)App.lobby.seatCfg[+t.dataset.sname].name=t.value.trim().slice(0,14)});
$('#setBody').addEventListener('click',e=>{if(App.role==='guest'||!App.lobby)return;const lb=App.lobby;
 if(typeof pzSettingsClick==='function'&&pzSettingsClick(e))return;
 const pr=e.target.closest('[data-preset]');if(pr){Object.assign(lb.rules,PRESETS[pr.dataset.preset]);if(pr.dataset.preset==='classic')lb.rules.turnTime=0;toast(pr.dataset.preset==='king'?'👑 Ludo King pravila':'🎲 Klasična pravila');lobbyChanged();return}
 const b=e.target.closest('.seg button');if(!b)return;const seg=b.parentNode,v=+b.dataset.v;
 if(seg.dataset.pzn){lb.pz=Object.assign({},PZ_DEF,lb.pz,{n:v})}else if(seg.dataset.bsk){lb.bs=Object.assign({},BS_DEF,lb.bs,{[seg.dataset.bsk]:seg.dataset.bsk==='map'?Object.keys(BS_MAPN)[v]:seg.dataset.bsk==='size'?[1,2,5][v]:v})}else if(seg.dataset.rmv){lb.rm=Object.assign({},RM_DEF,lb.rm,{[seg.dataset.rmv]:v})}else if(seg.dataset.pm){lb.pm=Object.assign({},lb.pm,{hostT:v?'w':'f'})}else if(seg.dataset.p3){lb.p3=Object.assign({},lb.p3,{hostT:v?'b':'a'})}else if(seg.dataset.sk)lb.sk[seg.dataset.sk]=v;else if(seg.dataset.un)lb.uno[seg.dataset.un]=v;else if(seg.dataset.time)lb.rules.turnTime=v;sfx.click();lobbyChanged()});
// start / countdown / back
function startGame(force){
 const lb=App.lobby;if(!lb||App.starting)return;
 if(App.role==='host'&&!lb.code){toast('Soba se još otvara…');return}
 if(App.role==='host'&&!force){const rs=readyState(lb);if(!(lb.game==='uno'&&!rs.guests.length&&(lb.uno&&lb.uno.bots))&&!(lb.game==='remi'&&!rs.guests.length&&(lb.rm&&lb.rm.bots))&&(!rs.guests.length||rs.ready<rs.guests.length)){toast('Čekamo da svi budu spremni');return}}
 if(lb.game==='remi'&&Object.values(lb.players).filter(p=>p.online).length+((lb.rm&&lb.rm.bots)|0)<2){toast('Treba bar 2 igrača – ili dodaj bota u ⚙️ postavkama 🂡');return}
 if(lb.game==='pm'&&Object.values(lb.players).filter(p=>p.online).length!==2){toast('Pido i Mico je za tačno 2 igrača 🔥💧');return}
 if(lb.game==='p3'&&Object.values(lb.players).filter(p=>p.online).length!==2){toast('Prolaz za dvoje je za tačno 2 igrača 🌀');return}
 if(lb.game==='sketch'&&Object.values(lb.players).filter(p=>p.online).length<2){toast('Za crtanje trebaju bar 2 igrača 🎨');return}
 if(lb.game==='uno'&&Object.values(lb.players).filter(p=>p.online).length+((lb.uno&&lb.uno.bots)|0)<2){toast('Treba bar 2 igrača – ili dodaj bota u ⚙️ postavkama 🃏');return}
 App.starting=true;bcast({t:'count'});ovl('settings',false);
 countdown(()=>{App.starting=false;if(App.lobby!==lb||!App.role)return;
  if(typeof gAnnounce==='function')setTimeout(gAnnounce,300);
  if(lb.game==='sketch'){skStart();return}
  if(lb.game==='uno'){unStart();return}
  if(lb.game==='pm'){pmStart();return}
  if(lb.game==='p3'){p3Start();return}
  if(lb.game==='bs'){bsStart();return}
  if(lb.game==='remi'){rmStart();return}
  if(lb.game==='puz'){pzStart();return}
  const seatCfg=[0,1,2,3].map(i=>({owner:lb.seatCfg[i].owner,name:seatName(lb,i),av:seatAv(lb,i)}));
  clearTimeout(App.H.timer);App.H={};App.game=mkState({mode:lb.mode,rules:lb.rules,seatCfg});wake();afterChange()});
}
function countdown(cb){hideWin();ovl('count',true);const n=$('#cnum');let k=3;
 const tick=()=>{n.textContent=k>0?k:'kreni!';n.style.animation='none';void n.offsetWidth;n.style.animation='';
  if(k>0){tone(660,.15,'sine',.15);vib(30)}else{tone(990,.3,'triangle',.18);vib(80)}
  if(k-->0)setTimeout(tick,850);else setTimeout(()=>{ovl('count',false);cb&&cb()},650)};tick()}
function toLobbyView(){pmClose();if(typeof rmResetUI==='function')rmResetUI();App.st=null;App.shown=null;App.skv=null;if(typeof skResetUI==='function')skResetUI();if(typeof unResetUI==='function')unResetUI();if(typeof pzResetUI==='function')pzResetUI();hideWin();showScreen('sLobby');renderLobby()}
function backToLobby(){if(App.role==='guest'||!App.lobby)return;clearTimeout(App.H.timer);if(typeof skStop==='function')skStop();if(typeof unStop==='function')unStop();if(typeof rmStop==='function')rmStop();
 App.game=null;App.sk=null;App.un=null;App.rm=null;App.pz=null;App.H={};Object.entries(App.lobby.players).forEach(([id,p])=>{if(id!==App.lobby.host)p.ready=false});
 bcast({t:'back'});bcastLobby();toLobbyView();saveGame()}
function leave(){
 if(App.role==='host'&&App.lobby&&App.lobby.code&&typeof gSend==='function')gSend({t:'g_room_del',code:App.lobby.code});
 App.leaving=true;clearTimeout(App.H.timer);clearTimeout(App.rj);if(typeof skStop==='function')skStop();if(typeof unStop==='function')unStop();if(typeof unResetUI==='function')unResetUI();if(typeof rmStop==='function')rmStop();if(typeof rmResetUI==='function')rmResetUI();if(typeof pzResetUI==='function')pzResetUI();
 if(App.role==='host')bcast({t:'bye'});
 const pr=App.peer;setTimeout(()=>{try{App.conns.forEach(c=>c.close())}catch(e){}App.conns.clear();try{pr&&pr.destroy()}catch(e){}},300);
 Object.assign(App,{peer:null,conn:null,role:null,game:null,st:null,shown:null,sk:null,skv:null,un:null,unv:null,rm:null,rmv:null,pz:null,pzv:null,lobby:null,H:{},code:'',chat:[],unread:0});
 ['prof','settings','win','drawer'].forEach(i=>ovl(i,false));pmClose();
 LS.del('save');showScreen('sHome');renderHome();
}

