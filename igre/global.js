// #Bash igre – globalni kanal #0001 + lista otvorenih soba
// Bez "domaćina kanala": svaki uređaj objavljuje sebe (i svoju sobu ako je domaćin) direktno
// preko MQTT servera (net.js BUS). Svi slušaju isti kanal, pa svi vide sve igrače i sve sobe.
'use strict';
const GT=NET.prefix+'g0001';
const G={on:false,users:{},seen:{},chat:[],rooms:{},status:'off',lastAnn:'',annTs:0,presTs:0,histQ:{}};
const G_GAMES=['sketch','uno','remi','pm','p3','bs','ludo','puz'];
function gMe(){return {nick:App.me.nick,av:App.me.av,roses:Object.assign({},App.me.roses),room:App.role==='host'&&App.lobby?App.lobby.code||null:null}}
function gPub(o){if(!G.on||!BUS.ready())return false;o.id=App.me.id;BUS.pub(GT,o);return true}
function gStart(){
 if(G.on||typeof BUS==='undefined')return;G.on=true;BUS.init();G.status='connecting';
 BUS.sub(GT,gRecv);
 BUS.whenReady(()=>{G.status='on';gHello();gRender()});
 gRender();
}
function gStop(){}
// predstavi se + zatraži da se svi (i sve sobe) jave
function gHello(){const q=uid();G.myQ=q;gPub({k:'q',q});gPres(true);gAnnounce(true)}
function gPres(force){if(!App.me.nick)return;const now=Date.now();if(!force&&now-G.presTs<3000)return;G.presTs=now;
 const u=gMe();u.ts=now;G.users[App.me.id]=u;G.seen[App.me.id]=now;gPub({k:'hi',u:gMe()});gRender()}
function gRecv(o){
 if(!o||!o.k)return;const id=String(o.id||'').slice(0,40);if(!id)return;const now=Date.now(),mine=id===App.me.id;
 switch(o.k){
  case 'q':{if(mine)return;
   // odgovori novom igraču: pošalji sebe i svoju sobu (s malim kašnjenjem da ne zatrpamo kanal)
   setTimeout(()=>{gPres(true);gAnnounce(true)},150+Math.random()*900);
   // jedan (bilo koji) pošalje istoriju chata
   if(G.chat.length){const q=String(o.q||'');G.histQ[q]=0;setTimeout(()=>{if(G.histQ[q])return;G.histQ[q]=1;gPub({k:'hist',q,chat:G.chat.slice(-60)})},400+Math.random()*1600)}
   break}
  case 'hist':{const q=String(o.q||'');G.histQ[q]=1;if(mine||q!==G.myQ)return;
   (Array.isArray(o.chat)?o.chat:[]).slice(-60).forEach(m=>{if(m&&m.id&&!G.chat.some(x=>x.id===m.id))G.chat.push(gCleanMsg(m))});
   G.chat.sort((a,b)=>a.ts-b.ts);while(G.chat.length>120)G.chat.shift();gRenderFeed();break}
  case 'hi':{if(mine)return;const u=o.u||{};const isNew=!G.users[id];
   G.users[id]={nick:String(u.nick||'?').slice(0,14),av:String(u.av||'🙂').slice(0,4),roses:cleanRoses(u.roses),room:u.room?String(u.room).replace(/\D/g,'').slice(0,4)||null:null,ts:now};
   G.seen[id]=now;if(isNew){gPres(false)}gRender();break}
  case 'bye':{if(mine)return;delete G.users[id];delete G.seen[id];Object.keys(G.rooms).forEach(k=>{if(G.rooms[k].host===id)delete G.rooms[k]});gRender();break}
  case 'room':{const r=o.r||{};const code=String(r.code||'').replace(/\D/g,'').slice(0,4);if(code.length!==4)return;
   G.rooms[code]={code,host:id,nick:String(r.nick||'?').slice(0,14),av:String(r.av||'🙂').slice(0,4),game:G_GAMES.includes(r.game)?r.game:'ludo',
    n:Math.max(0,Math.min(10,r.n|0)),max:Math.max(1,Math.min(10,r.max|0))||5,playing:!!r.playing,ts:now};
   if(!mine&&G.users[id]){G.users[id].room=code;G.seen[id]=now}gRender();break}
  case 'rdel':{const code=String(o.code||'');const r=G.rooms[code];if(r&&r.host===id){delete G.rooms[code];if(G.users[id])G.users[id].room=null;gRender()}break}
  case 'chat':{const m=gCleanMsg(o.m||{});if(!m.id||!m.text)return;m.from=id;
   const u=G.users[id];if(!mine&&u){if(now-(u._lc||0)<400)return;u._lc=now;G.seen[id]=now}gOnChat(m);break}
  case 'rose':{const to=String(o.to||'');if(!to||to===id)return;const fromNick=String(o.fromNick||'?').slice(0,14);
   const tu=G.users[to];let total=0;
   if(to===App.me.id){App.me.roses[fromNick]=(App.me.roses[fromNick]|0)+1;LS.set('me',App.me);if(typeof renderHomeRoses==='function')renderHomeRoses();total=rosesTotal(App.me.roses);setTimeout(()=>gPres(true),300)}
   else if(tu){tu.roses=tu.roses||{};tu.roses[fromNick]=(tu.roses[fromNick]|0)+1;total=rosesTotal(tu.roses)}
   const toNick=to===App.me.id?App.me.nick:tu?tu.nick:String(o.toNick||'?').slice(0,14);
   gOnRose({t:'g_rose',from:id,to,fromNick,toNick,total});
   gOnChat({id:'r'+String(o.m||uid()),sys:'rose',text:`🌹 ${fromNick} je poklonio/la ružu → ${toNick}${total?` (ukupno ${total})`:''}`,ts:now});gRender();break}
 }
}
function gCleanMsg(m){return {id:String(m.id||'').slice(0,30),from:String(m.from||'').slice(0,40),nick:String(m.nick||'?').slice(0,14),av:String(m.av||'🙂').slice(0,4),
 text:String(m.text||'').replace(/\s+/g,' ').trim().slice(0,140),ts:+m.ts||Date.now(),sys:m.sys?String(m.sys).slice(0,10):undefined}}
// isteknu igrači i sobe koji se dugo nisu javili
setInterval(()=>{const now=Date.now();let ch=false;
 Object.keys(G.users).forEach(id=>{if(id!==App.me.id&&now-(G.seen[id]||0)>40000){delete G.users[id];delete G.seen[id];ch=true}});
 Object.keys(G.rooms).forEach(k=>{if(now-G.rooms[k].ts>20000&&!(App.lobby&&App.lobby.code===k&&App.role==='host')){delete G.rooms[k];ch=true}});
 if(ch)gRender()},4000);
setInterval(()=>{if(G.status==='on')gPres(true)},12000);
// kompatibilno sa ostatkom aplikacije (app-room.js, app-shell.js)
function gSend(m){
 if(!m||!m.t)return;
 if(m.t==='g_room_del'){const code=String(m.code||'');delete G.rooms[code];G.lastAnn='';gPub({k:'rdel',code});gRender();return}
 if(m.t==='g_upd'){gPres(true);return}
 if(G.status!=='on'){if(m.t==='g_chat'||m.t==='g_rose')toast('Kanal se još spaja… 🔄');return}
 if(m.t==='g_chat'){const text=String(m.text||'').replace(/\s+/g,' ').trim().slice(0,140);if(!text)return;
  const msg={id:uid(),from:App.me.id,nick:App.me.nick,av:App.me.av,text,ts:Date.now()};gOnChat(msg);gPub({k:'chat',m:msg})}
 else if(m.t==='g_rose'){const to=String(m.to||''),tu=G.users[to];if(!tu||to===App.me.id)return;gPub({k:'rose',to,fromNick:App.me.nick,toNick:tu.nick})}
}
function gChat(text){if(!App.me.nick){toast('Upiši nadimak 🙂');$('#nick').focus();return}if(G.status==='off')gStart();gSend({t:'g_chat',text})}
function gOnChat(m){if(!m||G.chat.some(x=>x.id===m.id))return;G.chat.push(m);if(G.chat.length>120)G.chat.shift();gRenderFeed();
 if(!m.sys&&m.from!==App.me.id&&onScreen('sHome'))sfx.pop()}
function gOnRose(m){if(onScreen('sHome')||m.to===App.me.id)onRose(m)}
function gOnMe(changed){if(G.status==='off'){gStart();return}if(changed||!G.users[App.me.id])gPres(true);gRender()}
function gAnnounce(force){
 if(G.status!=='on')return;
 if(App.role==='host'&&App.lobby&&App.lobby.code&&App.peer&&App.peer.open&&!App.lobby.local){const lb=App.lobby;const n=Object.values(lb.players).filter(p=>p.online).length;
  const r={code:lb.code,nick:App.me.nick,av:App.me.av,game:lb.game,n,max:lb.game==='ludo'?4:lb.game==='bs'?(typeof maxP==='function'?maxP(lb):10):lb.game==='pm'||lb.game==='p3'?2:5,playing:!!(App.game||App.sk||App.un||App.rm||App.pz)};const key=JSON.stringify(r);
  if(force||key!==G.lastAnn||Date.now()-G.annTs>5000){G.lastAnn=key;G.annTs=Date.now();gPub({k:'room',r});G.rooms[lb.code]=Object.assign({host:App.me.id,ts:Date.now()},r);gRender()}}
}
setInterval(()=>gAnnounce(),5000);
// ---------- UI ----------
function gRenderFeed(){const el=$('#hFeed');if(el)fillFeed(el,G.chat,G.status==='on'?'Tišina u kanalu… javi se prvi! 👋':'Spajam se na kanal…')}
const G_NAMES={sketch:'Crtaj & pogađaj',uno:'Jedna!',remi:'Remi',pm:'Pido i Mico',p3:'Prolaz 3D',bs:'BASH-STRIKE',ludo:'Ne ljuti se',puz:'Slagalica'};
function gRender(){
 const st=$('#gStat');if(!st)return;const users=Object.entries(G.users);
 const nt=App.netT?` · 📡${App.netN||0}/${App.netT}`:'';st.innerHTML=G.status==='on'?`<i></i>${users.length} online${nt}`:G.status==='connecting'?`<span class="spin"></span> spajam se…${nt}`:'offline';
 const me=App.me.id;users.sort((a,b)=>(b[0]===me)-(a[0]===me)||rosesTotal(b[1].roses)-rosesTotal(a[1].roses));
 $('#gUsers').innerHTML=users.map(([id,u])=>{const rz=id===me?rosesTotal(mergeRoses(App.me.roses,u.roses)):rosesTotal(u.roses);
  return `<div class="gu${id===me?' me':''}" data-gid="${esc(id)}"><div class="ga">${esc(u.av)}${rz?`<span class="gr">🌹${rz}</span>`:''}</div><small>${esc(id===me?'ti':u.nick)}</small></div>`}).join('');
 const rooms=Object.values(G.rooms).sort((a,b)=>a.playing-b.playing||(a.n>=a.max)-(b.n>=b.max)||b.ts-a.ts);
 const html=rooms.length?rooms.map(r=>{const mine=App.lobby&&App.lobby.code===r.code,full=r.n>=r.max;
  return `<div class="room-i"><span class="ri">${typeof gameIcon==='function'?gameIcon(r.game):'🎲'}</span><div class="rn"><b>${esc(r.av)} Soba od ${esc(r.nick)}</b>
   <small>${G_NAMES[r.game]||'Igra'} · 👥 ${r.n}/${r.max}${r.playing?' · u igri':''}${full?' · puna':''}</small></div>
   ${mine?'<span class="tag g">tvoja</span>':`<button class="btn${full?'':' fill'}" data-join="${esc(r.code)}">Uđi</button>`}</div>`}).join('')
  :`<p class="muted" style="margin:0">${G.status==='on'?'Trenutno nema otvorenih soba – napravi svoju sa „＋ Nova soba” i svi će je vidjeti ovdje 👆':'<span class="spin"></span> Tražim otvorene sobe…'}</p>`;
 $$('.g-rooms').forEach(el=>el.innerHTML=html);
 gRenderFeed();
}
function openGProfile(id){
 const u=G.users[id];if(!u)return;const me=id===App.me.id;
 App.profId=id;App.profSeat=null;App.profSrc='g';
 $('#prof .panel').style.setProperty('--c','var(--g)');$('#pfAv').textContent=u.av;$('#pfName').textContent=u.nick;
 $('#pfSub').textContent='🌐 kanal #0001'+(u.room?' · u sobi':'')+(me?' · ti':'');
 const r=me?mergeRoses(App.me.roses,u.roses):(u.roses||{}),tot=rosesTotal(r);
 $('#pfRoses').innerHTML=`<div class="rosebox"><b>🌹 ${tot}</b>${tot?Object.entries(r).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`od ${esc(k)} ×${v}`).join(', '):'još nema ruža'}</div>`;
 $('#pfSt').style.display='none';$('#pfThrowW').style.display='none';$('#pfRose').style.display=me?'none':'';ovl('prof',true);
}
$('#gUsers').addEventListener('click',e=>{const u=e.target.closest('[data-gid]');if(u)openGProfile(u.dataset.gid)});
document.addEventListener('click',e=>{const b=e.target.closest('.g-rooms [data-join]');if(!b)return;if(!saveNick())return;joinRoom(b.dataset.join)});
window.addEventListener('pagehide',()=>{if(App.role==='host'&&App.lobby&&App.lobby.code)gPub({k:'rdel',code:App.lobby.code});gPub({k:'bye'})});
// lista soba se vidi i prije nego što igrač upiše nadimak
gStart();
