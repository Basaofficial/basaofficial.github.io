'use strict';
// ================= LUDO BOARD =================
(function defs(){let s='';COLORS.forEach((c,i)=>{
 s+=`<linearGradient id="lg${i}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${c.dark}"/><stop offset=".3" stop-color="${c.light}"/><stop offset=".55" stop-color="${c.hex}"/><stop offset="1" stop-color="${c.dark}"/></linearGradient>
 <radialGradient id="rg${i}" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".18" stop-color="${c.light}"/><stop offset=".6" stop-color="${c.hex}"/><stop offset="1" stop-color="${c.dark}"/></radialGradient>`});
 $('#pawnDefs').innerHTML=s})();
const PAWN_IMG={};
function mute(hex,k){const n=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));const g=(n[0]+n[1]+n[2])/3;return '#'+n.map(v=>Math.round(v*(1-k)+g*k*.85).toString(16).padStart(2,'0')).join('')}
function pawnImg(i){if(!PAWN_IMG[i])PAWN_IMG[i]=PAWN3D.render(mute(COLORS[i].hex,.14),128);return PAWN_IMG[i]}
function pawnHTML(i){return `<div class="pr"><div class="pawn"><img src="${pawnImg(i)}" alt="" draggable="false"></div></div>`}
(function pawnVars(){const pw=1.1/.88*.86,ph=pw*PAWN3D.ASPECT,L=$('#layer');
 L.style.setProperty('--pw',(pw*100)+'%');L.style.setProperty('--ph',(ph*100)+'%');L.style.setProperty('--pl',((1-pw)/2*100)+'%');
 L.style.setProperty('--pt',((.5-PAWN3D.ANCHOR*ph)*100)+'%');L.style.setProperty('--pa',(PAWN3D.ANCHOR*100)+'%')})();
function boardSVG(R){
 const C=v=>v*10+5;let o=`<svg viewBox="0 0 110 110" xmlns="http://www.w3.org/2000/svg"><defs>
 <radialGradient id="bgg" cx=".5" cy=".5" r=".75"><stop offset="0" stop-color="#101010"/><stop offset="1" stop-color="#030303"/></radialGradient>
 <radialGradient id="fld" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#262626"/><stop offset=".7" stop-color="#121212"/><stop offset="1" stop-color="#070707"/></radialGradient>
 ${COLORS.map((c,i)=>`<radialGradient id="cf${i}" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="${mute(c.hex,.25)}"/><stop offset="1" stop-color="${c.dark}"/></radialGradient>`).join('')}
 <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.1"/></filter>
 </defs><rect width="110" height="110" fill="url(#bgg)"/>`;
 [[0,0],[9,0],[9,9],[0,9]].forEach(([qx,qy],i)=>{o+=`<rect x="${qx*10+1}" y="${qy*10+1}" width="18" height="18" rx="4.5" fill="#0c0c0c" stroke="#232323" stroke-width=".5"/>
  <rect x="${qx*10+1}" y="${qy*10+1}" width="18" height="18" rx="4.5" fill="none" stroke="${COLORS[i].hex}" stroke-width=".35" opacity=".45"/>`});
 o+=`<polygon points="${TRACK.map(c=>C(c[0])+','+C(c[1])).join(' ')}" fill="none" stroke="#fff" stroke-opacity=".08" stroke-width=".8" stroke-linejoin="round"/>`;
 for(let i=0;i<4;i++){const a=TRACK[(START[i]+39)%40],b=FINISH[i][3];o+=`<line x1="${C(a[0])}" y1="${C(a[1])}" x2="${C(b[0])}" y2="${C(b[1])}" stroke="${COLORS[i].hex}" stroke-width=".9" opacity=".5"/>`}
 const field=(x,y,fill,stroke,sw)=>`<circle cx="${C(x)}" cy="${C(y)}" r="4.1" fill="${fill}" stroke="${stroke||'#2c2c2c'}" stroke-width="${sw||.5}"/>`;
 const star=(x,y)=>{let p='';for(let k=0;k<10;k++){const r=k%2?1.1:2.6,a=-Math.PI/2+k*Math.PI/5;p+=(C(x)+r*Math.cos(a)).toFixed(2)+','+(C(y)+r*Math.sin(a)).toFixed(2)+' '}return `<polygon points="${p}" style="fill:var(--g)" opacity=".55"/>`};
 TRACK.forEach((c,idx)=>{const si=START.indexOf(idx);o+=field(c[0],c[1],si>=0?`url(#cf${si})`:'url(#fld)',si>=0?COLORS[si].light:null);
  if(si>=0)o+=`<circle cx="${C(c[0])}" cy="${C(c[1])}" r="2.5" fill="none" stroke="#fff" stroke-width=".6" opacity=".7"/>`;
  if(R.safeFields&&SAFE.has(idx)&&si<0)o+=star(c[0],c[1]);
  if(R.safeFields&&si>=0)o+=`<circle cx="${C(c[0])}" cy="${C(c[1])}" r="1" fill="#fff" opacity=".85"/>`});
 for(let i=0;i<4;i++){FINISH[i].forEach(c=>{o+=field(c[0],c[1],'url(#fld)',COLORS[i].hex,.7)+`<circle cx="${C(c[0])}" cy="${C(c[1])}" r="1.5" fill="${COLORS[i].hex}" opacity=".55"/>`});
  HOME[i].forEach(c=>{o+=field(c[0],c[1],'#070707','#2a2a2a',.6)})}
 o+=`<rect x="50.3" y="50.3" width="9.4" height="9.4" rx="1.2" fill="#000" style="stroke:var(--g)" stroke-opacity=".35" stroke-width=".4"/>
  <g opacity=".6"><polygon points="55,55 50.9,50.9 50.9,59.1" fill="${COLORS[0].hex}"/><polygon points="55,55 50.9,50.9 59.1,50.9" fill="${COLORS[1].hex}"/>
  <polygon points="55,55 59.1,50.9 59.1,59.1" fill="${COLORS[2].hex}"/><polygon points="55,55 50.9,59.1 59.1,59.1" fill="${COLORS[3].hex}"/></g>
  <circle cx="55" cy="55" r="1.5" fill="#000" style="stroke:var(--g)" stroke-width=".5"/>`;
 return o+'</svg>';
}
const PIPS={1:[5],2:[1,9],3:[1,5,9],4:[1,3,7,9],5:[1,3,5,7,9],6:[1,3,4,6,7,9]};
const DFACE={1:[0,0],6:[0,180],3:[0,-90],4:[0,90],5:[-90,0],2:[90,0]};
$('#dice').innerHTML=[1,2,3,4,5,6].map(v=>`<div class="face f${v}">${PIPS[v].map(n=>`<i style="grid-row:${Math.ceil(n/3)};grid-column:${(n-1)%3+1}"></i>`).join('')}</div>`).join('');
let diceN=0;
function setDice(v,anim){if(!v)v=1;diceN++;const b=DFACE[v],sp=720*diceN,d=$('#dice');
 d.style.transition=anim?'transform .9s cubic-bezier(.15,.75,.25,1)':'none';d.style.transform=`rotateX(${b[0]+sp}deg) rotateY(${b[1]+sp}deg)`}
async function rollAnim(v){sfx.dice();vib(20);const w=$('#dw');w.classList.remove('throw');void w.offsetWidth;w.classList.add('throw');setDice(v,true);await sleep(950)}

// ================= LUDO PIECES / RENDER =================
function scrY(x,y){const k=App.rot||0;return k===0?y:k===1?x:k===2?10-y:10-x}
function pos(el,x,y){el.style.left=((x+.5)/11*100)+'%';el.style.top=((y+.5)/11*100)+'%';el.style.zIndex=Math.round(20+(scrY(x,y)+.5)*10)}
function chipFor(s){return $(`.chip[data-c="${(s+App.rot)%4}"]`)}
function buildGame(st){
 const my=st.seats.find(s=>s.active&&s.owner===App.me.id);
 App.rot=(App.role==='local'||!my)?0:(3-my.i+4)%4;
 const R=$('#rot');R.style.transform=`rotate(${App.rot*90}deg)`;R.style.setProperty('--ra',`${-App.rot*90}deg`);
 $('#boardSvg').innerHTML=boardSVG(st.rules);const L=$('#layer');L.innerHTML='';App.pel={};
 st.seats.forEach(s=>{if(!s.active)return;s.pieces.forEach((r,p)=>{const d=document.createElement('div');d.className='piece';d.dataset.s=s.i;d.dataset.p=p;
  d.innerHTML=pawnHTML(s.i);L.appendChild(d);App.pel[s.i+'-'+p]=d})});
 $('#diceHome').appendChild($('#dw'));
 $$('.chip').forEach(ch=>{const c=+ch.dataset.c,s=(c-App.rot+4)%4;ch.dataset.s=s;
  ch.innerHTML=`<div class="avw"><svg viewBox="0 0 48 48"><circle class="trk" cx="24" cy="24" r="22"/><circle class="tmr" cx="24" cy="24" r="22"/></svg><div class="av"></div></div>
   <div class="info"><div class="nm"></div><div class="sub"></div></div><div class="dslot"></div>`});
 setDice(st.die||1,false);hideWin();showScreen('sGame');
 $('#gRoom').innerHTML=App.role==='local'?'📱 Lokalna igra':`<span class="net${App.netOk===false?' bad':''}" id="gNet"></span>SOBA <b>${esc(App.code||'')}</b>`;
 $('.gchat').style.display=App.role==='local'?'none':'';renderChat();
}
function layout(st){
 const g={};st.seats.forEach(s=>{if(!s.active)return;s.pieces.forEach((r,p)=>{const c=cellOf(s.i,r,p),k=c[0]+','+c[1];(g[k]=g[k]||[]).push({s:s.i,p,c})})});
 const OFF=[[-.2,-.1],[.2,.12],[.2,-.14],[-.2,.15]];
 for(const k in g){const a=g[k];a.forEach((it,j)=>{const o=a.length>1?OFF[j%4]:[0,0];const el=App.pel[it.s+'-'+it.p];if(el)pos(el,it.c[0]+o[0],it.c[1]+o[1])})}
}
async function animMove(st){
 const lm=st.lastMove,el=App.pel[lm.seat+'-'+lm.p];if(!el)return;
 const path=[];if(lm.from===-1)path.push(cellOf(lm.seat,0,lm.p));else for(let r=lm.from+1;r<=lm.to;r++)path.push(cellOf(lm.seat,r,lm.p));
 el.classList.remove('can');el.classList.add('step');if(lm.from===-1)sfx.exit();
 for(let k=0;k<path.length;k++){pos(el,path[k][0],path[k][1]);el.classList.remove('hop');void el.offsetWidth;el.classList.add('hop');sfx.step(k);await sleep(STEP)}
 el.classList.remove('step','hop');
 for(const c of lm.caps||[]){const e2=App.pel[c.seat+'-'+c.p];if(!e2)continue;await sleep(90);sfx.cap();vib([40,40,80]);
  e2.classList.add('fly');const h=HOME[c.seat][c.p];pos(e2,h[0],h[1]);await sleep(560);e2.classList.remove('fly')}
 if(lm.from<40&&lm.to>=40){sfx.home();vib(30)}
}
function onState(st){
 st._recv=Date.now();App.st=st;App.pending++;
 App.q=App.q.then(()=>transition(App.shown,st)).catch(e=>console.error(e)).then(()=>{App.shown=st;App.pending--;if(App.pending===0&&App.st)renderHUD(App.st)});
}
async function transition(prev,st){
 if(!prev||prev.started!==st.started){buildGame(st);layout(st);renderHUD(st);if(st.phase==='over')setTimeout(()=>showWin(st),300);return}
 if(!onScreen('sGame'))showScreen('sGame');
 const fast=App.pending>3||document.hidden;
 if(st.rollId!==prev.rollId){if(fast)setDice(st.die,false);else await rollAnim(st.die)}
 if(st.lastMove&&st.lastMove.id!==(prev.lastMove&&prev.lastMove.id)&&!fast)await animMove(st);
 layout(st);renderHUD(st);
 const cur=st.seats[st.turn];
 if(App.role!=='local'&&cur.owner===App.me.id&&st.phase==='roll'&&(prev.turn!==st.turn||prev.phase!=='roll')){sfx.turn();vib(60)}
 if(st.phase==='over'&&prev.phase!=='over'){await sleep(500);showWin(st)}
}
function mine(st){return st&&st.seats[st.turn].owner===App.me.id&&st.phase!=='over'}
function renderHUD(st){
 if(!st)return;const me=App.me.id,M=MODES[st.mode];
 $$('.chip').forEach(ch=>{const i=+ch.dataset.s,s=st.seats[i];if(!s)return;const side=ch.classList.contains('R')?'R':'L';
  if(!s.active){ch.className='chip off '+side;return}
  const home=s.pieces.filter(r=>r===-1).length,fin=s.pieces.filter(r=>r>=40).length;
  const pl=App.lobby&&App.lobby.players&&App.lobby.players[s.owner];const off=s.owner!=='bot'&&App.role!=='local'&&pl&&!pl.online;
  const team=M.teams?`<span class="tm">${s.side===0?'A':'B'}</span>`:'';const act=st.turn===i&&st.phase!=='over';
  ch.className='chip '+side+(act?' act':'')+(s.fin?' done':'');ch.style.setProperty('--c',COLORS[i].hex);
  ch.querySelector('.av').textContent=s.av;
  ch.querySelector('.nm').innerHTML=`${esc(s.name)}${s.owner===me&&App.role!=='local'?' <em>(ti)</em>':''}${team}`;
  const rz=pl?rosesTotal(pl.roses):0;
  ch.querySelector('.sub').innerHTML=s.fin?`🏆 ${s.fin}. u cilju`:`🏠${home} 🏁${fin}/4${rz?' 🌹'+rz:''}${s.owner==='bot'?' 🤖':''}${off?' <b class="offl">offline</b>':''}`;
  const t=ch.querySelector('.tmr');t.style.transition='none';
  if(act&&st.turnMs>0&&st.turnTotal>0&&(st.phase==='roll'||st.phase==='move')){const rem=st.turnMs-(Date.now()-st._recv);
   if(rem>0){t.style.strokeDashoffset=(139*(1-Math.min(1,rem/st.turnTotal)))+'';void t.getBoundingClientRect();t.style.transition=`stroke-dashoffset ${rem}ms linear`;t.style.strokeDashoffset='139'}}
  else t.style.strokeDashoffset=act?'0':'139';
 });
 $$('.prow').forEach(r=>r.classList.toggle('solo',r.querySelectorAll('.chip:not(.off)').length===1));
 const tc=chipFor(st.turn),ds=tc&&tc.querySelector('.dslot');if(ds&&$('#dw').parentNode!==ds)ds.appendChild($('#dw'));
 $('#names').innerHTML=st.seats.filter(s=>s.active).map(s=>{const c=(s.i+App.rot)%4,L=c===0||c===3,T=c<2;
  const p2=(L?'left':'right')+':1.4%;'+(T?'top:19%':'bottom:25%');
  return `<div class="nlab${st.turn===s.i&&st.phase!=='over'?' act':''}${s.owner===me&&App.role!=='local'?' me':''}" style="--c:${COLORS[s.i].hex};${p2}">${esc(s.av)} ${esc(s.name)}${s.fin?' 🏆':''}</div>`}).join('');
 const cur=st.seats[st.turn],my=mine(st)&&App.pending<=1,canRoll=my&&st.phase==='roll',canMove=my&&st.phase==='move';
 let main,sub=st.msg||'';
 if(st.phase==='over')main='🏁 Kraj igre';
 else if(cur.owner===me){main=canRoll?(App.role==='local'?`${cur.name}, baci kockicu! 🎲`:'Ti si na potezu – baci! 🎲'):canMove?`${App.role==='local'?cur.name+': i':'I'}zaberi figuru (${st.die})`:(st.phase==='pause'?`${cur.name} – ${st.die}`:'…')}
 else main='';
 if(canMove&&!sub)sub='Dodirni figuru koja svijetli';if(canRoll&&!sub)sub='Dodirni kockicu';
 $('#stMain').textContent=main;$('#stSub').textContent=sub;$('#sGame .ctrl').style.visibility=main||sub?'visible':'hidden';
 $('#dw').classList.toggle('can',canRoll);
 Object.values(App.pel).forEach(e=>e.classList.remove('can'));$$('#layer .target').forEach(e=>e.remove());
 if(canMove){const L=$('#layer');st.legal.forEach(m=>{const e=App.pel[st.turn+'-'+m.p];if(e)e.classList.add('can');
  const c=cellOf(st.turn,m.to,m.p),t=document.createElement('div');t.className='target';t.dataset.p=m.p;
  t.style.left=((c[0]+.5)/11*100)+'%';t.style.top=((c[1]+.5)/11*100)+'%';L.appendChild(t)})}
}
function showWin(st){
 const rk=st.ranking||computeRanking(st),w=rk[0],mySeats=st.seats.filter(s=>s.active&&s.owner===App.me.id).map(s=>s.i);
 const iWon=App.role!=='local'&&w&&w.seats.some(i=>mySeats.includes(i));const iLost=App.role!=='local'&&!iWon&&mySeats.length;
 $('#wTro').textContent=iLost?'😤':'🏆';
 $('#wTitle').textContent=iWon?'Pobjeda! 🎉':iLost?'Ne ljuti se! 😄':`${w?w.label:''} pobjeđuje!`;
 $('#wRank').innerHTML=rk.map(r=>`<div class="rk"><span class="pn">${['🥇','🥈','🥉'][r.place-1]||r.place+'.'}</span>${r.seats.map(i=>`<span class="cd" style="background:${COLORS[i].hex}"></span>`).join('')}
  <b>${esc(r.label)}</b><small>💥${r.caps} · 😵${r.lost} · 6️⃣×${r.sixes}</small></div>`).join('')+`<p class="muted" style="margin-top:8px">💥 izbacio · 😵 izbačen · 6️⃣ broj šestica</p>`;
 winButtons();ovl('win',true);sfx.win();vib([80,60,80,60,200]);confetti();
}
function winButtons(){const host=App.role!=='guest';$('#win .btn.ghost').textContent=App.unv||App.rmv?'Pogledaj sto':App.skv?'Pogledaj crtež':'Pogledaj ploču';$('#wAgain').style.display=host?'':'none';$('#wLobby').style.display=host?'':'none';$('#wWait').style.display=host?'none':''}
function hideWin(){ovl('win',false)}
function confetti(){const c=$('#confetti'),x=c.getContext('2d');c.width=innerWidth*devicePixelRatio;c.height=innerHeight*devicePixelRatio;x.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);
 const cols=['#7cff01','#ffffff','#a6ff5c','#d0d0d0','#5fcf00'];
 const P=[];for(let i=0;i<170;i++)P.push({x:innerWidth/2+(Math.random()-.5)*80,y:innerHeight*.35,vx:(Math.random()-.5)*12,vy:-Math.random()*13-4,r:Math.random()*6+3,c:cols[i%5],a:Math.random()*6,va:(Math.random()-.5)*.4});
 const t0=performance.now();(function f(t){x.clearRect(0,0,innerWidth,innerHeight);P.forEach(p=>{p.vy+=.32;p.vx*=.99;p.x+=p.vx;p.y+=p.vy;p.a+=p.va;x.save();x.translate(p.x,p.y);x.rotate(p.a);x.fillStyle=p.c;x.fillRect(-p.r/2,-p.r/4,p.r,p.r/2);x.restore()});
  if(t-t0<4500)requestAnimationFrame(f);else x.clearRect(0,0,innerWidth,innerHeight)})(t0)}

// ================= CHAT / REACTIONS / THROWS / ROSES =================
function seatOfPlayer(st,id){if(!st)return null;const a=st.seats.filter(s=>s.active&&s.owner===id);return a.find(s=>s.i===st.turn)||a[0]||null}
function pName(id){const p=App.lobby&&App.lobby.players[id];return p?p.nick:'?'}
function showReact(m){
 const st=App.st;let el=null;
 if(st&&onScreen('sGame')){const s=seatOfPlayer(st,m.from);if(s)el=chipFor(s.i)}
 if(!el)return false;
 const r=el.querySelector('.avw').getBoundingClientRect(),b=document.createElement('div');
 const below=r.top<130;b.className='bub'+(isEmoji(m.e)?' big':'')+(below?' below':'');b.textContent=m.e;
 b.style.left=Math.max(120,Math.min(innerWidth-120,r.left+r.width/2))+'px';b.style.top=(below?r.bottom+4:r.top-2)+'px';document.body.appendChild(b);
 setTimeout(()=>b.remove(),2900);return true;
}
function onChat(m){
 if(App.chat.some(x=>x.id===m.id))return;App.chat.push(m);if(App.chat.length>100)App.chat.shift();renderChat();
 if(!m.sys&&m.from!==App.me.id){showReact({from:m.from,e:m.text});sfx.pop();vib(15)}
}
function updBadge(){}
function feedHTML(list){const me=App.me.id;return list.slice(-60).map(m=>m.sys?`<div class="fm sys ${m.sys}">${esc(m.text)}</div>`:
 `<div class="fm${m.from===me?' me':''}${isEmoji(m.text)?' big':''}"><span class="fa">${esc(m.av)}</span><b>${esc(m.nick)}</b><span class="ft">${esc(m.text)}</span></div>`).join('')}
function fillFeed(el,list,empty){const atBottom=el.scrollHeight-el.scrollTop-el.clientHeight<60;el.innerHTML=feedHTML(list)||`<div class="fm sys">${empty}</div>`;if(atBottom||!el._init){el.scrollTop=el.scrollHeight;el._init=1}}
function renderChat(){
 if(onScreen('sLobby'))fillFeed($('#lFeed'),App.chat,'Pozdravi ekipu u sobi 👋');
 if(onScreen('sGame'))fillFeed($('#gFeed'),App.chat,'Chat sobe – piši ovdje 💬');
 if(onScreen('sSketch')&&typeof skFeed==='function')skFeed();
 if(onScreen('sPuz')&&typeof pzFeed==='function')pzFeed();
 if(onScreen('sUno'))fillFeed($('#unFeed'),App.chat,'Chat stola 💬');
 if(onScreen('sRemi'))fillFeed($('#rmFeed'),App.chat,'Chat stola 💬');
}
function sendChat(t){t=String(t||'').trim();if(!t)return;act('chat',{text:t})}
$('#emoE').innerHTML=EMOJIS.map(e=>`<button>${e}</button>`).join('');$('#emoP').innerHTML=PHRASES.map(e=>`<button>${esc(e)}</button>`).join('');
function chatSend(bar,text){text=String(text||'').trim();if(!text)return;if(bar.dataset.chat==='global'){if(typeof gChat==='function')gChat(text)}else sendChat(text)}
document.addEventListener('click',e=>{
 const eb=e.target.closest('.cbar .eb');const pop=$('#emoPop');
 if(eb){const bar=eb.closest('.cbar');if(pop.parentNode!==bar||!pop.classList.contains('on')){bar.appendChild(pop);pop.classList.add('on')}else pop.classList.remove('on');return}
 const pb=e.target.closest('#emoPop button');if(pb){chatSend(pop.parentNode,pb.textContent);pop.classList.remove('on');return}
 const sb=e.target.closest('.cbar .sb');if(sb){const bar=sb.closest('.cbar'),inp=bar.querySelector('input');chatSend(bar,inp.value);inp.value='';pop.classList.remove('on');return}
 if(!e.target.closest('#emoPop'))pop.classList.remove('on')});
document.addEventListener('keydown',e=>{if(e.key!=='Enter')return;const inp=e.target.closest&&e.target.closest('.cbar input');if(!inp)return;e.preventDefault();chatSend(inp.closest('.cbar'),inp.value);inp.value=''});
function rosesTotal(r){let n=0;for(const k in (r||{}))n+=(r[k]|0);return n}
function mergeRoses(a,b){const o=Object.assign({},a||{});for(const k in (b||{}))o[k]=Math.max(o[k]|0,b[k]|0);return o}
function cleanRoses(r){const o={};if(!r||typeof r!=='object')return o;Object.keys(r).slice(0,40).forEach(k=>{const v=Math.min(99999,Math.max(0,r[k]|0));if(v)o[String(k).slice(0,14)]=v});return o}
function onRose(m){
 sfx.rose();if(m.to===App.me.id)vib([60,40,60,40,120]);
 const fx=document.createElement('div');fx.className='rosefx';
 let hs='';for(let i=0;i<14;i++)hs+=`<span class="h" style="--dx:${(Math.random()-.5)*300}px;--dy:${-80-Math.random()*260}px;animation-delay:${.3+Math.random()*.8}s">${Math.random()<.5?'❤️':'💖'}</span>`;
 fx.innerHTML=`<div class="r">🌹</div><div class="t">${esc(m.fromNick)} ➜ ${esc(m.toNick)}${m.to===App.me.id?'<br><small style="font-size:20px">Imaš '+m.total+' 🌹</small>':''}</div>${hs}`;
 document.body.appendChild(fx);setTimeout(()=>fx.remove(),3000);
}
function openProfile(id,seat){
 const lb=App.lobby;let name,av,color='#7cff01',st=App.st;
 if(seat!=null&&st){const s=st.seats[seat];name=s.name;av=s.av;color=COLORS[seat].hex;id=s.owner!=='bot'?s.owner:null}
 const p=id&&lb&&lb.players[id];if(!p&&seat==null)return;
 if(seat==null){name=p.nick;av=p.av}
 App.profId=id;App.profSeat=seat;App.profSrc='room';
 $('#prof .panel').style.setProperty('--c',color);$('#pfAv').textContent=av;$('#pfName').textContent=name;
 const parts=[];if(seat!=null)parts.push(COLORS[seat].name);if(id===lb.host&&App.role!=='local')parts.push('👑 domaćin');if(id===App.me.id&&App.role!=='local')parts.push('ti');if(seat!=null&&st.seats[seat].owner==='bot')parts.push('🤖 bot');
 if(p&&!p.online)parts.push('offline');$('#pfSub').textContent=parts.join(' · ');
 const r=id===App.me.id?mergeRoses(App.me.roses,p&&p.roses):(p&&p.roses)||{};const tot=rosesTotal(r);
 $('#pfRoses').innerHTML=id&&App.role!=='local'?`<div class="rosebox"><b>🌹 ${tot}</b>${tot?'ruž'+(tot===1?'a':tot<5?'e':'a')+' · '+Object.entries(r).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`od ${esc(k)} ×${v}`).join(', '):'još nema ruža'}</div>`:'';
 let stats='';
 if(seat!=null&&st){const s=st.seats[seat],fin=s.pieces.filter(x=>x>=40).length,trk=s.pieces.filter(x=>x>=0&&x<40).length;
  stats=[[s.stats.caps,'💥 izbacio'],[s.stats.lost,'😵 izbačen'],[s.stats.sixes,'🎲 šestica'],[s.stats.rolls,'bacanja'],[trk,'na stazi'],[fin+'/4','🏁 u cilju']].map(([v,l])=>`<div><b>${v}</b><span>${l}</span></div>`).join('')}
 else if(App.skv&&id&&App.skv.scores&&App.skv.scores[id]!=null){stats=`<div><b>${App.skv.scores[id]}</b><span>🎨 bodova</span></div>`}
 $('#pfSt').innerHTML=stats;$('#pfSt').style.display=stats?'':'none';
 $('#pfRose').style.display=id&&id!==App.me.id&&App.role!=='local'&&p?'':'none';
 const canThrow=seat!=null&&App.role!=='local'&&st&&st.seats[seat].owner!==App.me.id&&seatOfPlayer(st,App.me.id)&&onScreen('sGame');
 $('#pfThrowW').style.display=canThrow?'':'none';$('#pfThrow').innerHTML=THROWS.map(t=>`<button data-to="${seat}">${t}</button>`).join('');
 ovl('prof',true);
}
function showThrow(m){
 const st=App.st;if(!st||!onScreen('sGame'))return;
 const fs=seatOfPlayer(st,m.from),tc=chipFor(m.to);if(!tc)return;
 const tr=tc.querySelector('.avw').getBoundingClientRect();
 let fr;if(fs)fr=chipFor(fs.i).querySelector('.avw').getBoundingClientRect();else fr={left:innerWidth/2-20,top:innerHeight-80,width:40,height:40};
 const x0=fr.left+fr.width/2-20,y0=fr.top+fr.height/2-20,x1=tr.left+tr.width/2-20,y1=tr.top+tr.height/2-20;
 const e=document.createElement('div');e.className='flyi';e.textContent=m.item;document.body.appendChild(e);tone(300,.5,'sine',.06,0,900);
 const a=e.animate([{transform:`translate(${x0}px,${y0}px) scale(.7) rotate(0)`},{transform:`translate(${(x0+x1)/2}px,${Math.min(y0,y1)-110}px) scale(1.5) rotate(360deg)`},{transform:`translate(${x1}px,${y1}px) scale(1.1) rotate(720deg)`}],{duration:850,easing:'cubic-bezier(.4,0,.6,1)'});
 a.onfinish=()=>{e.style.transform=`translate(${x1}px,${y1}px)`;noise(.18,.9,0,500,1);tone(160,.2,'square',.07);
  tc.classList.remove('hit');void tc.offsetWidth;tc.classList.add('hit');if(st.seats[m.to].owner===App.me.id)vib([60,40,60]);
  e.animate([{transform:`translate(${x1}px,${y1}px) scale(1.1)`,opacity:1},{transform:`translate(${x1}px,${y1+6}px) scale(2.6)`,opacity:.9,offset:.3},{transform:`translate(${x1}px,${y1+30}px) scale(2.2)`,opacity:0}],{duration:1300,easing:'ease-out'}).onfinish=()=>e.remove()};
}

