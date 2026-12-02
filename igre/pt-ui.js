'use strict';
{
const $=id=>document.getElementById(id);
const {World,T,COLS,ROWS,PH}=PT,LV=PT_LEVELS,NLV=LV.length;
const VW=COLS*T,VH=ROWS*T;
const COL={a:['#2ee6ff','#8a63ff'],b:['#ffb020','#ff4d7d']};
const SKIN={a:{main:'#2ee6ff',dark:'#0f7f99',name:'Igrač 1'},b:{main:'#ffb020',dark:'#a8620a',name:'Igrač 2'}};
const cv=$('c'),cx=cv.getContext('2d');
let world=null,lvN=0,state='menu',MODE='local',myR='a',parts=[],beams=[],shake=0,clock=0,lvTime=0,winT=0,run={lv:0,seq:0},deaths0=0;
let staticLayer=null;
/* ---------- spremanje ---------- */
const SKEY='prolaz2:v1';let save={done:[],n1:'',n2:''};
try{const s=JSON.parse(localStorage.getItem(SKEY)||'null');if(s)save=Object.assign(save,s)}catch(e){}
function persist(){try{localStorage.setItem(SKEY,JSON.stringify(save))}catch(e){}}
$('n1').value=save.n1||'';$('n2').value=save.n2||'';
const nm=r=>(r==='a'?($('n1').value.trim()||'Igrač 1'):($('n2').value.trim()||'Igrač 2'));
['n1','n2'].forEach(id=>$(id).addEventListener('input',()=>{save[id]=$(id).value.trim();persist()}));
/* ---------- zvuk ---------- */
let AC=null;
function ac(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(AC&&AC.state==='suspended')AC.resume()}
function tone(f,d,type,vol,slide,delay){if(!AC)return;const t=AC.currentTime+(delay||0),o=AC.createOscillator(),g=AC.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f,t);
 if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,slide),t+d);g.gain.setValueAtTime(vol||.12,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+d+.02)}
function noise(d,vol,hp){if(!AC)return;const t=AC.currentTime,b=AC.createBuffer(1,Math.floor(AC.sampleRate*d),AC.sampleRate),a=b.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*(1-i/a.length);
 const s=AC.createBufferSource(),g=AC.createGain(),f=AC.createBiquadFilter();f.type='bandpass';f.frequency.value=hp||1200;s.buffer=b;g.gain.value=vol||.15;s.connect(f);f.connect(g);g.connect(AC.destination);s.start(t)}
const SFX={
 shoot:k=>{tone(k?520:760,.18,'square',.05,k?260:380);tone(k?1040:1500,.12,'sine',.05,k?500:700)},
 portal:k=>{tone(k?220:300,.35,'sine',.12,k?440:600);noise(.25,.06,k?700:1100)},
 fizz:()=>{tone(180,.15,'sawtooth',.05,90)},
 tp:()=>{tone(900,.22,'sine',.08,250);noise(.18,.05,2400)},
 jump:()=>tone(330,.12,'triangle',.07,520),
 land:()=>noise(.08,.08,300),
 press:()=>{tone(440,.08,'square',.05);tone(660,.1,'square',.05,null,.07)},
 release:()=>tone(300,.1,'square',.04,200),
 door:()=>{tone(140,.3,'sawtooth',.05,260)},
 die:()=>{noise(.4,.18,500);tone(200,.4,'sine',.08,60)},
 pad:()=>{tone(200,.3,'triangle',.12,900)},
 grab:()=>tone(600,.07,'sine',.07,900),
 clear:()=>{tone(1200,.25,'sine',.06,300);noise(.2,.05,3000)},
 win:()=>{[523,659,784,1047].forEach((f,i)=>tone(f,.35,'triangle',.1,null,i*.11))},
};
/* ---------- ulaz ---------- */
const keys=new Set();let mouse={x:0,y:0,t:-99,btn:[false,false]};
const EDGE={a:{},b:{}};
function edge(r,k){EDGE[r][k]=true}
const KMAP={ // lokalno: tipka -> [igrač, akcija]
 KeyA:['a','l'],KeyD:['a','r'],KeyW:['a','j'],KeyS:['a','g'],KeyQ:['a','ccw'],KeyE:['a','cw'],KeyF:['a','f0'],KeyG:['a','f1'],
 ArrowLeft:['b','l'],ArrowRight:['b','r'],ArrowUp:['b','j'],ArrowDown:['b','g'],Comma:['b','ccw'],Period:['b','cw'],KeyK:['b','f0'],KeyL:['b','f1'],
};
const OMAP={KeyA:'l',ArrowLeft:'l',KeyD:'r',ArrowRight:'r',KeyW:'j',ArrowUp:'j',Space:'j',KeyS:'g',ArrowDown:'g',KeyQ:'ccw',KeyE:'cw',Comma:'ccw',Period:'cw',KeyF:'f0',KeyK:'f0',KeyG:'f1',KeyL:'f1'};
function actOf(code){if(MODE==='online'){const a=OMAP[code];return a?[myR,a]:null}return KMAP[code]||null}
addEventListener('keydown',e=>{
 if(e.target&&e.target.tagName==='INPUT')return;ac();
 if(e.code==='Escape'){togglePause();return}
 if(state!=='play')return;
 if(e.code==='KeyH'){showHint(true);return}
 if(e.code==='KeyR'&&!e.repeat){if(MODE==='online')respawnMe(myR);else{respawnMe('a');respawnMe('b')}return}
 const m=actOf(e.code);if(!m)return;e.preventDefault();
 if(!keys.has(e.code)){const[r,a]=m;if(a==='j')edge(r,'jp');if(a==='g')edge(r,'gp');if(a==='f0')edge(r,'f0');if(a==='f1')edge(r,'f1')}
 keys.add(e.code)});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',()=>keys.clear());
function toWorld(ev){const r=cv.getBoundingClientRect();return{x:(ev.clientX-r.left)/r.width*VW,y:(ev.clientY-r.top)/r.height*VH}}
cv.addEventListener('mousemove',e=>{const p=toWorld(e);mouse.x=p.x;mouse.y=p.y;mouse.t=clock});
cv.addEventListener('mousedown',e=>{ac();const p=toWorld(e);mouse.x=p.x;mouse.y=p.y;mouse.t=clock;if(state!=='play')return;
 const r=MODE==='online'?myR:'a';edge(r,e.button===2?'f1':'f0');e.preventDefault()});
cv.addEventListener('contextmenu',e=>e.preventDefault());
// dodir
const touch={l:false,r:false,j:false,g:false};let touchAim=null;
const isTouch='ontouchstart' in window||navigator.maxTouchPoints>0;
document.querySelectorAll('.tb').forEach(b=>{
 const k=b.dataset.k;
 const on=e=>{e.preventDefault();ac();b.classList.add('on');const r=MODE==='online'?myR:'a';
  if(k==='l'||k==='r')touch[k]=true;else if(k==='j'){touch.j=true;edge(r,'jp')}else if(k==='g')edge(r,'gp');else edge(r,k)};
 const off=e=>{e.preventDefault();b.classList.remove('on');if(k in touch)touch[k]=false};
 b.addEventListener('touchstart',on,{passive:false});b.addEventListener('touchend',off,{passive:false});b.addEventListener('touchcancel',off,{passive:false});
});
cv.addEventListener('touchstart',e=>{e.preventDefault();ac();const t=e.changedTouches[0];touchAim=toWorld(t)},{passive:false});
cv.addEventListener('touchmove',e=>{e.preventDefault();const t=e.changedTouches[0];touchAim=toWorld(t)},{passive:false});
// gamepad
function pads(){try{return [...(navigator.getGamepads?navigator.getGamepads():[])].filter(Boolean)}catch(e){return[]}}
const padPrev=new Map();
function readPad(gp,r,inp){
 const b=i=>gp.buttons[i]&&(gp.buttons[i].pressed||gp.buttons[i].value>.5);
 const prev=padPrev.get(gp.index)||[];const now=[];for(let i=0;i<17;i++)now[i]=!!b(i);
 const pe=i=>now[i]&&!prev[i];padPrev.set(gp.index,now);
 const ax=gp.axes[0]||0;if(ax<-.35||now[14])inp.l=true;if(ax>.35||now[15])inp.r=true;
 if(now[0])inp.j=true;if(pe(0))inp.jp=true;if(pe(2)||pe(1))inp.gp=true;
 if(pe(4)||pe(6))inp.f0=true;if(pe(5)||pe(7))inp.f1=true;
 const rx=gp.axes[2]||0,ry=gp.axes[3]||0;if(Math.hypot(rx,ry)>.45)inp.aim=Math.atan2(ry,rx);
 if(pe(9))togglePause();
}
function gather(){
 const I={a:{},b:{}};
 for(const code of keys){const m=actOf(code);if(!m)continue;const[r,a]=m;const o=I[r];
  if(a==='l'||a==='r'||a==='j')o[a]=true;else if(a==='ccw')o.ar=(o.ar||0)-1;else if(a==='cw')o.ar=(o.ar||0)+1}
 const me=MODE==='online'?myR:'a';
 if(touch.l)I[me].l=true;if(touch.r)I[me].r=true;if(touch.j)I[me].j=true;
 // miš nišani za Igrača 1 (lokalno) ili za mene (online)
 if(world&&clock-mouse.t<4&&!isTouchOnly()){const p=world.players[me];const g=world.gunPos(p);I[me].aim=Math.atan2(mouse.y-g.y,mouse.x-g.x)}
 if(world&&touchAim){const p=world.players[me];I[me].aim=Math.atan2(touchAim.y-(p.y-5),touchAim.x-p.x)}
 const ps=pads();
 if(MODE==='online'){if(ps[0])readPad(ps[0],myR,I[myR])}
 else if(ps.length===1)readPad(ps[0],'b',I.b);
 else if(ps.length>=2){readPad(ps[0],'a',I.a);readPad(ps[1],'b',I.b)}
 for(const r of['a','b'])Object.assign(I[r],EDGE[r]);
 return I;
}
function isTouchOnly(){return isTouch&&clock-mouse.t>2&&touchAim}
/* ---------- nivo ---------- */
function load(n,seq){
 lvN=n;world=new World(LV[n-1]);parts=[];beams=[];lvTime=0;winT=0;
 if(MODE==='online'){world.players[myR==='a'?'b':'a'].remote=true;run={lv:n,seq:seq!=null?seq:run.seq+1};
  for(const c of world.cubes){if(myR!=='a'){c.remote=true}} remoteSeen=null}
 buildStatic();state='play';ov(null);$('bLocal').textContent='🎮 Igrajte na istom računaru';
 $('lvTag').textContent=n+'. '+LV[n-1].name;
 showHint(true);forceSend=true;
}
function respawnMe(r){if(!world)return;const p=world.players[r];if(p.remote||p.dead)return;if(p.hold)world.drop(p);world.kill(p,'reset')}
let hintT=0;
function showHint(on){const h=$('hint');if(!world){h.classList.add('off');return}h.textContent=LV[lvN-1].hint;h.classList.toggle('off',!on);hintT=on?9:0}
$('bHint').onclick=()=>{if(state==='play')showHint($('hint').classList.contains('off'))};
$('bReset').onclick=()=>{ac();if(state!=='play')return;if(MODE==='online'){respawnMe(myR);world.clearPortals(myR)}else load(lvN)};
$('bMenu').onclick=()=>togglePause();
/* ---------- overlay ---------- */
function ov(id){document.querySelectorAll('.ov').forEach(o=>o.classList.toggle('show',o.id===id))}
function togglePause(){
 if(state==='play'){state='pause';ov('menu');$('bLocal').textContent='▶ Nastavi';}
 else if(state==='pause'&&$('menu').classList.contains('show')){state='play';ov(null)}
}
$('bLocal').onclick=()=>{ac();if(state==='pause'){state='play';ov(null);return}MODE='local';setTouch();levelsUI()};
$('bLevels').onclick=()=>{ac();levelsUI()};
$('bKeys').onclick=()=>ov('keysOv');$('bKeysBack').onclick=()=>ov('menu');
$('bLvBack').onclick=()=>ov(state==='pause'||state==='play'?'menu':'menu');
function levelsUI(){const g=$('lvGrid');g.innerHTML='';
 LV.forEach((l,i)=>{const b=document.createElement('button');b.className='lv'+(save.done.includes(i+1)?' done':'');b.innerHTML='<b>'+(i+1)+'</b><small>'+l.name+'</small>';
  b.onclick=()=>{ac();if(MODE==='online'&&!netOn){MODE='local'}load(i+1)};g.appendChild(b)});
 ov('levels')}
$('bNext').onclick=()=>{ac();if(lvN<NLV)load(lvN+1);else levelsUI()};
$('bWinLv').onclick=()=>levelsUI();$('bWinAgain').onclick=()=>load(lvN);
function finish(){
 state='win';SFX.win();
 if(!save.done.includes(lvN)){save.done.push(lvN);persist()}
 const d=world.players.a.deaths+world.players.b.deaths;
 $('winH').textContent=lvN<NLV?'Prošli ste! 🎉':'Prošli ste SVE! 💞';
 $('winS').textContent='Vrijeme '+fmt(lvTime)+' · padova u otrov: '+d+(lvN<NLV?'':' · Vi ste najbolji tim.');
 $('bNext').style.display=lvN<NLV?'':'none';
 ov('win');for(let i=0;i<120;i++)burst(VW/2+(Math.random()-.5)*600,VH*.4,['#2ee6ff','#ff4d7d','#ffb020','#8a63ff'][i%4],1,600)
}
const fmt=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
/* ---------- čestice ---------- */
function burst(x,y,c,n,sp,g){for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,v=(.3+Math.random())*(sp||200);parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:.4+Math.random()*.6,L:1,c,s:2+Math.random()*3,g:g==null?600:g})}}
function handleEvents(){
 for(const e of world.ev){
  switch(e.k){
   case 'portal':{const c=COL[e.r][e.kind];beams.push({x0:e.ox,y0:e.oy,x1:e.p.x,y1:e.p.y,c,l:.18});SFX.portal(e.kind);
    for(let i=0;i<26;i++){const t=(Math.random()-.5)*2*PH,tx=-e.p.ny,ty=e.p.nx;parts.push({x:e.p.x+tx*t,y:e.p.y+ty*t,vx:e.p.nx*(60+Math.random()*120),vy:e.p.ny*(60+Math.random()*120),l:.5,L:.5,c,s:2.5,g:0})}break}
   case 'fizz':{const c=COL[e.r][e.kind];beams.push({x0:e.ox,y0:e.oy,x1:e.hx,y1:e.hy,c,l:.14});burst(e.hx,e.hy,'#c9d4e8',10,160);SFX.fizz();break}
   case 'tp':{const c='#ffffff';for(const p of[e.p,e.q])burst(p.x+p.nx*10,p.y+p.ny*10,COL[p.owner][p.kind],8,140,0);SFX.tp();break}
   case 'jump':SFX.jump();break;
   case 'land':SFX.land();shake=Math.max(shake,.12);break;
   case 'press':SFX.press();break;case 'release':SFX.release();break;
   case 'open':case 'close':SFX.door();break;
   case 'die':burst(e.x,e.y,e.why==='goo'?'#8dff4a':'#ffffff',36,320);SFX.die();shake=.3;break;
   case 'dissolve':burst(e.x,e.y,'#9fd8ff',30,220,-100);SFX.clear();break;
   case 'pad':burst(e.cx*T+T/2,e.cy*T+T-6,'#ffd24a',18,260);SFX.pad();break;
   case 'grab':case 'drop':SFX.grab();break;
   case 'clear':{SFX.clear();const p=world.players[e.r];burst(p.x,p.y,COL[e.r][0],12,160,0);burst(p.x,p.y,COL[e.r][1],12,160,0);break}
   case 'spawn':burst(e.b.x,e.b.y,SKIN[e.b.r].main,20,160,0);break;
   case 'cube':burst(e.b.x,e.b.y,'#9fd8ff',14,120,0);break;
  }
 }
 world.ev.length=0;
}
/* ---------- crtanje: statični sloj ---------- */
function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function buildStatic(){
 const s=document.createElement('canvas');s.width=VW;s.height=VH;const c=s.getContext('2d');
 // pozadina: laboratorija u noći
 const bg=c.createLinearGradient(0,0,0,VH);bg.addColorStop(0,'#0e1630');bg.addColorStop(1,'#0a0f1f');c.fillStyle=bg;c.fillRect(0,0,VW,VH);
 c.strokeStyle='rgba(120,160,255,.05)';c.lineWidth=1;
 for(let x=0;x<=VW;x+=T){c.beginPath();c.moveTo(x+.5,0);c.lineTo(x+.5,VH);c.stroke()}
 for(let y=0;y<=VH;y+=T){c.beginPath();c.moveTo(0,y+.5);c.lineTo(VW,y+.5);c.stroke()}
 c.strokeStyle='rgba(120,160,255,.09)';for(let x=0;x<=VW;x+=T*4){c.beginPath();c.moveTo(x+.5,0);c.lineTo(x+.5,VH);c.stroke()}
 // veliki krugovi i brojevi kao na nacrtu
 c.strokeStyle='rgba(120,170,255,.06)';c.lineWidth=2;for(let i=0;i<4;i++){c.beginPath();c.arc(200+i*330,140+((i*97)%300),60+i*20,0,Math.PI*2);c.stroke()}
 c.fillStyle='rgba(140,180,255,.07)';c.font='700 150px Fredoka, sans-serif';c.textAlign='center';c.fillText(String(lvN).padStart(2,'0'),VW/2,250);
 const g=world.g;
 const isS=(x,y)=>{const ch=world.at(x,y);return ch==='#'||ch==='W'};
 for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){
  const ch=g[y][x],X=x*T,Y=y*T;
  if(ch==='#'){
   const gr=c.createLinearGradient(X,Y,X,Y+T);gr.addColorStop(0,'#2a3550');gr.addColorStop(1,'#1d263b');c.fillStyle=gr;c.fillRect(X,Y,T,T);
   c.fillStyle='#ffffff0d';c.fillRect(X+3,Y+3,T-6,2);
   c.fillStyle='#00000040';c.fillRect(X,Y+T-2,T,2);c.fillRect(X+T-2,Y,2,T);
   if(((x*7+y*13)%5)===0){c.fillStyle='#ffffff1a';[[6,6],[T-8,6],[6,T-8],[T-8,T-8]].forEach(([a,b])=>{c.beginPath();c.arc(X+a+1,Y+b+1,1.6,0,7);c.fill()})}
  }else if(ch==='W'){
   const gr=c.createLinearGradient(X,Y,X+T,Y+T);gr.addColorStop(0,'#f2f6fb');gr.addColorStop(1,'#cfd9e6');c.fillStyle=gr;c.fillRect(X,Y,T,T);
   c.strokeStyle='#aebbd0';c.lineWidth=1;c.strokeRect(X+.5,Y+.5,T-1,T-1);
   c.fillStyle='#ffffff';c.fillRect(X+2,Y+2,T-4,1.5);
  }else if(ch==='='){
   c.fillStyle='rgba(150,220,255,.13)';c.fillRect(X,Y,T,T);c.strokeStyle='rgba(170,230,255,.45)';c.lineWidth=1.5;c.strokeRect(X+1,Y+1,T-2,T-2);
   c.strokeStyle='rgba(255,255,255,.25)';c.beginPath();c.moveTo(X+8,Y+T-6);c.lineTo(X+T-12,Y+6);c.moveTo(X+16,Y+T-6);c.lineTo(X+T-6,Y+12);c.stroke();
  }else if(ch==='^'||ch==='<'||ch==='>'){
   c.fillStyle='#3a2a12';rr(c,X+2,Y+T-12,T-4,12,3);c.fill();
   c.fillStyle='#ffc93a';rr(c,X+4,Y+T-12,T-8,6,2);c.fill();
   c.save();c.translate(X+T/2,Y+T-22);c.rotate(ch==='>'?.6:ch==='<'?-.6:0);c.fillStyle='rgba(255,201,58,.55)';c.beginPath();c.moveTo(0,-9);c.lineTo(8,1);c.lineTo(-8,1);c.closePath();c.fill();c.restore();
  }
  // svijetla ivica bijelih ploča prema prostoru
  if(ch==='W'||ch==='#'){c.fillStyle=ch==='W'?'#ffffff':'#4b5b80';
   if(!isS(x,y-1)&&world.at(x,y-1)!=='X'&&world.at(x,y-1)!=='Y'&&world.at(x,y-1)!=='Z')c.fillRect(X,Y,T,2);
   if(!isS(x-1,y))c.fillRect(X,Y,1.5,T);if(!isS(x+1,y))c.fillRect(X+T-1.5,Y,1.5,T)}
 }
 // dozator kocke
 for(const d of world.disp){const X=d.cx*T,Y=d.cy*T;c.fillStyle='#2a3550';rr(c,X+4,Y-T+4,T-8,T-12,6);c.fill();c.fillStyle='#9fd8ff55';c.fillRect(X+10,Y-T+12,T-20,4);
  c.fillStyle='#1b2236';c.fillRect(X+T/2-2,Y-T+4,4,-(Y-T+4))}
 // žice od dugmadi do vrata
 for(const b of world.buttons){const ds=world.doors.filter(d=>d.l===b.l);if(!ds.length)continue;
  const d=ds[Math.floor(ds.length/2)];b.wire={x0:b.cx*T+T/2,y0:b.cy*T+T-4,x1:d.cx*T+T/2,y1:d.cy*T+T/2}}
 staticLayer=s;
}
/* ---------- crtanje: dinamično ---------- */
function portalPath(c,p,open){const tx=-p.ny,ty=p.nx;c.save();c.translate(p.x+p.nx*2,p.y+p.ny*2);c.rotate(Math.atan2(ty,tx));c.beginPath();c.ellipse(0,0,PH*open,9*open+1,0,0,Math.PI*2);c.restore()}
function drawPortal(p){
 const col=COL[p.owner][p.kind],q=world.portals[p.owner][1-p.kind],open=.3+.7*Math.min(1,p.t*1.2);
 c2.save();
 // sjaj na zidu
 const tx=-p.ny,ty=p.nx;
 c2.globalAlpha=.25;c2.fillStyle=col;c2.save();c2.translate(p.x,p.y);c2.rotate(Math.atan2(ty,tx));c2.beginPath();c2.ellipse(0,0,PH*1.15,22,0,0,Math.PI*2);c2.fill();c2.restore();c2.globalAlpha=1;
 portalPath(c2,p,open);
 if(q){const g=c2.createRadialGradient(p.x,p.y,2,p.x,p.y,PH);g.addColorStop(0,'#05070e');g.addColorStop(.6,'#0b1024');g.addColorStop(1,col);c2.fillStyle=g;c2.fill()}
 else{c2.fillStyle=col+'33';c2.fill()}
 c2.lineWidth=4;c2.strokeStyle=col;c2.stroke();c2.lineWidth=1.5;c2.strokeStyle='#ffffffaa';c2.stroke();
 // vrtlog
 if(q){c2.save();portalPath(c2,p,open*.9);c2.clip();c2.strokeStyle=col;c2.globalAlpha=.55;c2.lineWidth=2;
  for(let i=0;i<3;i++){const a=clock*(2+i)+i*2.1,off=Math.sin(a)*PH*.7;c2.beginPath();c2.moveTo(p.x+tx*off-p.nx*2,p.y+ty*off-p.ny*2);c2.lineTo(p.x+tx*(off+10)+p.nx*8,p.y+ty*(off+10)+p.ny*8);c2.stroke()}
  c2.restore()}
 c2.restore();
}
let c2=cx;
function drawChar(p,ghost){
 const sk=SKIN[p.r],c=c2,f=p.face;
 c.save();c.translate(p.x,p.y+17);if(ghost)c.globalAlpha=.5;
 const sp=Math.abs(p.vx)>20&&p.on,ph=p.walk*.08;
 // sjena
 c.fillStyle='rgba(0,0,0,.25)';c.beginPath();c.ellipse(0,0,12,3,0,0,7);c.fill();
 // noge
 c.fillStyle='#2b3650';
 const l1=sp?Math.sin(ph)*5:0,l2=sp?-Math.sin(ph)*5:0;
 rr(c,-8+l1,-9,7,9,3);c.fill();rr(c,1+l2,-9,7,9,3);c.fill();
 // ranac
 c.fillStyle=sk.dark;rr(c,-f*13-5,-28,10,15,3);c.fill();c.fillStyle=sk.main;c.fillRect(-f*13-2,-24,4,2);
 // tijelo
 const bg=c.createLinearGradient(-11,-30,11,-6);bg.addColorStop(0,'#ffffff');bg.addColorStop(1,'#c8d3e3');c.fillStyle=bg;rr(c,-11,-31,22,24,9);c.fill();
 c.fillStyle=sk.main;rr(c,-11,-17,22,4,2);c.fill();
 // glava/kaciga
 c.fillStyle='#eef3fa';c.beginPath();c.arc(0,-38,11,0,7);c.fill();c.strokeStyle='#9aa9c0';c.lineWidth=1;c.stroke();
 const vg=c.createLinearGradient(f*-4,-44,f*10,-32);vg.addColorStop(0,sk.main);vg.addColorStop(1,sk.dark);c.fillStyle=vg;
 c.beginPath();c.ellipse(f*4,-38,7,6,0,0,7);c.fill();
 c.fillStyle='#ffffffcc';c.beginPath();c.ellipse(f*2,-40.5,2.2,1.4,-.4*f,0,7);c.fill();
 // oči kroz vizir
 const bl=(clock+p.r.charCodeAt(0))%3.3<.12;c.fillStyle='#071022';
 if(!bl){c.beginPath();c.arc(f*2.5,-38,1.3,0,7);c.arc(f*6.8,-38,1.3,0,7);c.fill()}else{c.fillRect(f*2.5-1.5,-38,3,1);c.fillRect(f*6.8-1.5,-38,3,1)}
 // antena (plavi: jedna, narandžasti: dvije)
 c.strokeStyle='#9aa9c0';c.lineWidth=1.5;
 if(p.r==='a'){c.beginPath();c.moveTo(-f*3,-48);c.lineTo(-f*5,-55);c.stroke();c.fillStyle=sk.main;c.beginPath();c.arc(-f*5,-56,2.6,0,7);c.fill()}
 else{c.beginPath();c.moveTo(-4,-48);c.quadraticCurveTo(-9,-54,-6,-57);c.moveTo(4,-48);c.quadraticCurveTo(9,-54,6,-57);c.stroke();c.fillStyle=sk.main;c.beginPath();c.arc(-6,-57,2.3,0,7);c.arc(6,-57,2.3,0,7);c.fill()}
 c.restore();
 // uređaj za portale
 if(!ghost){const g=world.gunPos(p);c.save();c.translate(p.x,p.y-5);c.rotate(p.aim);
  c.fillStyle='#dfe6f1';rr(c,-2,-4,20,8,3);c.fill();c.fillStyle='#2b3650';c.fillRect(4,-4,3,8);
  const lc=COL[p.r][p.lastK||0];c.fillStyle=lc;c.beginPath();c.arc(19,0,3.2,0,7);c.fill();c.globalAlpha=.35;c.beginPath();c.arc(19,0,7,0,7);c.fill();c.restore()}
 // ime
 c.font='600 12px Fredoka, sans-serif';c.textAlign='center';c.fillStyle=sk.main;c.globalAlpha=.9;c.fillText(nm(p.r),p.x,p.y-50);c.globalAlpha=1;
}
function drawCube(cb){
 const c=c2;c.save();c.translate(cb.x,cb.y);
 c.fillStyle='rgba(0,0,0,.25)';c.fillRect(-15,13,30,4);
 const g=c.createLinearGradient(-15,-15,15,15);g.addColorStop(0,'#dbe3ee');g.addColorStop(1,'#93a2b8');c.fillStyle=g;rr(c,-15,-15,30,30,5);c.fill();
 c.fillStyle='#5d6c86';[[-15,-15],[7,-15],[-15,7],[7,7]].forEach(([a,b])=>{rr(c,a,b,8,8,2);c.fill()});
 c.strokeStyle='#5d6c86';c.lineWidth=2;c.strokeRect(-9,-9,18,18);
 const on=world.buttons.some(b=>b.on&&Math.abs(b.cx*T+T/2-cb.x)<22&&Math.abs(b.cy*T+T-cb.y)<30);
 c.fillStyle=on?'#3dff8a':'#9fd8ff';c.beginPath();c.arc(0,0,4.5,0,7);c.fill();c.globalAlpha=.35;c.beginPath();c.arc(0,0,9,0,7);c.fill();
 c.restore();
}
function drawAim(p){
 if(p.dead)return;const g=world.gunPos(p),h=world.ray(g.x,g.y,p.aim,1800),fit=world.fitPortal(h,p.r,0)||world.fitPortal(h,p.r,1);
 const c=c2,col=SKIN[p.r].main;c.save();c.strokeStyle=col;c.globalAlpha=.32;c.lineWidth=2;c.setLineDash([3,9]);c.lineDashOffset=-clock*30;
 c.beginPath();c.moveTo(g.x+Math.cos(p.aim)*18,g.y+Math.sin(p.aim)*18);c.lineTo(h.hx,h.hy);c.stroke();c.setLineDash([]);c.globalAlpha=.9;
 if(fit){c.lineWidth=2;c.beginPath();c.arc(h.hx,h.hy,7,0,7);c.stroke()}
 else{c.strokeStyle='#8494b0';c.lineWidth=2;c.beginPath();c.moveTo(h.hx-5,h.hy-5);c.lineTo(h.hx+5,h.hy+5);c.moveTo(h.hx+5,h.hy-5);c.lineTo(h.hx-5,h.hy+5);c.stroke()}
 c.restore();
}
function render(dt){
 const W=cv.width,H=cv.height,s=W/VW;c2=cx;
 cx.setTransform(1,0,0,1,0,0);cx.clearRect(0,0,W,H);
 if(!world||!staticLayer)return;
 const sh=shake>0?shake*10:0;cx.setTransform(s,0,0,s,(Math.random()-.5)*sh*s,(Math.random()-.5)*sh*s);
 cx.drawImage(staticLayer,0,0,VW,VH);
 // žice
 for(const b of world.buttons){if(!b.wire)continue;const w=b.wire;cx.save();cx.strokeStyle=b.on?'#3dff8a':'#ff5a6e';cx.globalAlpha=b.on?.7:.35;cx.lineWidth=2;cx.setLineDash([2,8]);cx.lineDashOffset=b.on?-clock*40:0;
  cx.beginPath();cx.moveTo(w.x0,w.y0);cx.lineTo(w.x0,w.y0+0);cx.lineTo(w.x1,w.y0);cx.lineTo(w.x1,w.y1);cx.stroke();cx.restore()}
 // izlaz
 if(world.exits.length){let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const e of world.exits){x0=Math.min(x0,e.cx*T);x1=Math.max(x1,e.cx*T+T);y0=Math.min(y0,e.cy*T);y1=Math.max(y1,e.cy*T+T)}
  const g=cx.createLinearGradient(0,y0-T,0,y1);g.addColorStop(0,'rgba(61,255,138,0)');g.addColorStop(1,'rgba(61,255,138,.22)');cx.fillStyle=g;cx.fillRect(x0,y0-T,x1-x0,y1-y0+T);
  cx.strokeStyle='#3dff8a';cx.lineWidth=3;cx.globalAlpha=.6+.3*Math.sin(clock*3);cx.beginPath();cx.moveTo(x0+4,y1);cx.lineTo(x0+4,y0-T+10);cx.quadraticCurveTo((x0+x1)/2,y0-T-14,x1-4,y0-T+10);cx.lineTo(x1-4,y1);cx.stroke();cx.globalAlpha=1;
  cx.font='700 13px Fredoka, sans-serif';cx.textAlign='center';cx.fillStyle='#3dff8a';cx.fillText('IZLAZ',(x0+x1)/2,y0-T+22);
  ['a','b'].forEach((r,i)=>{const p=world.players[r];cx.fillStyle=p.inExit?SKIN[r].main:'#22304e';cx.beginPath();cx.arc((x0+x1)/2-9+i*18,y0-T+34,5,0,7);cx.fill()})}
 // otrov
 for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){const ch=world.g[y][x];
  if(ch==='~'){const X=x*T,Y=y*T;const g=cx.createLinearGradient(0,Y+8,0,Y+T);g.addColorStop(0,'#69e83a');g.addColorStop(1,'#1d5e1a');cx.fillStyle=g;
   cx.beginPath();cx.moveTo(X,Y+T);for(let i=0;i<=8;i++){const xx=X+i*5;cx.lineTo(xx,Y+12+Math.sin(clock*3+xx*.08)*3)}cx.lineTo(X+T,Y+T);cx.fill();
   if(Math.random()<dt*.8)parts.push({x:X+Math.random()*T,y:Y+14,vx:0,vy:-30-Math.random()*40,l:.6,L:.6,c:'#9dff6a',s:2+Math.random()*2,g:-20})}
  else if(ch===':'){const X=x*T,Y=y*T;cx.fillStyle='rgba(110,190,255,'+(.12+.06*Math.sin(clock*6+y))+')';cx.fillRect(X+T/2-7,Y,14,T);
   cx.strokeStyle='rgba(170,220,255,.5)';cx.lineWidth=1;for(let i=0;i<3;i++){const yy=Y+((clock*60+i*14+y*7)%T);cx.beginPath();cx.moveTo(X+T/2-6,yy);cx.lineTo(X+T/2+6,yy-3);cx.stroke()}
   if(world.at(x,y-1)!==':'){cx.fillStyle='#3a4a6e';cx.fillRect(X+T/2-10,Y,20,5)}if(world.at(x,y+1)!==':'){cx.fillStyle='#3a4a6e';cx.fillRect(X+T/2-10,Y+T-5,20,5)}}}
 // vrata
 for(const d of world.doors){const X=d.cx*T,Y=d.cy*T,k=d.t;cx.save();cx.beginPath();cx.rect(X,Y,T,T);cx.clip();
  const h=T*(1-k);cx.fillStyle='#3a2f4f';cx.fillRect(X+2,Y,T-4,h);cx.fillStyle='#ffcf4a';for(let i=-1;i<4;i++){cx.save();cx.beginPath();cx.rect(X+2,Y,T-4,h);cx.clip();cx.translate(X+i*14,Y);cx.rotate(.6);cx.fillRect(0,-20,5,80);cx.restore()}
  cx.fillStyle=d.open?'#3dff8a':'#ff5a6e';cx.fillRect(X+2,Y+Math.max(0,h-3),T-4,3);
  cx.globalAlpha=.4*(1-k);cx.strokeStyle='#ffffff';cx.strokeRect(X+2.5,Y+.5,T-5,Math.max(0,h-1));cx.restore()}
 // dugmad
 for(const b of world.buttons){const X=b.cx*T,Y=b.cy*T+T;cx.fillStyle='#232c44';rr(cx,X+2,Y-7,T-4,7,2);cx.fill();
  cx.fillStyle=b.on?'#3dff8a':'#ff5a6e';rr(cx,X+6,Y-12+b.t*5,T-12,6,3);cx.fill();
  if(b.on){cx.globalAlpha=.25;cx.fillRect(X+4,Y-22,T-8,12);cx.globalAlpha=1}}
 // portali
 for(const r of['a','b'])for(const p of world.portals[r])if(p)drawPortal(p);
 // kocke, likovi
 for(const c of world.cubes)if(!c.gone)drawCube(c);
 for(const r of['b','a']){const p=world.players[r];if(!p.dead)drawChar(p)}
 // nišani
 for(const r of['a','b']){const p=world.players[r];if(!p.remote&&(MODE!=='online'||r===myR))drawAim(p)}
 // zrake
 for(const b of beams){cx.save();cx.globalAlpha=Math.max(0,b.l/.18);cx.strokeStyle=b.c;cx.lineWidth=3;cx.beginPath();cx.moveTo(b.x0,b.y0);cx.lineTo(b.x1,b.y1);cx.stroke();cx.lineWidth=1;cx.strokeStyle='#fff';cx.stroke();cx.restore()}
 // čestice
 for(const p of parts){cx.globalAlpha=Math.max(0,p.l/p.L);cx.fillStyle=p.c;cx.fillRect(p.x-p.s/2,p.y-p.s/2,p.s,p.s)}cx.globalAlpha=1;
 // online: oznaka partnera
 if(MODE==='online'){const o=world.players[myR==='a'?'b':'a'];if(!peer){cx.font='600 16px Fredoka, sans-serif';cx.textAlign='center';cx.fillStyle='#ffb020';cx.fillText('Čekam drugog igrača…',VW/2,40)}}
}
/* ---------- petlja ---------- */
let last=performance.now(),acc=0;
function loop(now){
 const dt=Math.min(.05,(now-last)/1000);last=now;clock+=dt;
 if(world&&state==='play'){
  const I=gather();EDGE.a={};EDGE.b={};
  acc+=dt;let first=true;
  while(acc>=1/120){
   const In=first?I:{a:strip(I.a),b:strip(I.b)};first=false;
   for(const r of['a','b']){const p=world.players[r];if(In[r].f0)p.lastK=0;if(In[r].f1)p.lastK=1}
   world.step(1/120,In);acc-=1/120}
  if(first){// nije bilo koraka – vrati jednokratne akcije za sljedeći frame
   for(const r of['a','b'])for(const k of['jp','gp','f0','f1'])if(I[r][k])EDGE[r][k]=true}
  netSmooth(dt);
  handleEvents();lvTime+=dt;
  if(hintT>0){hintT-=dt;if(hintT<=0)$('hint').classList.add('off')}
  const both=world.players.a.inExit&&world.players.b.inExit&&!world.players.a.dead&&!world.players.b.dead;
  if(both){winT+=dt;if(winT>.6)finish()}else winT=0;
 }else if(world&&state!=='play'){acc=0}
 for(const p of parts){p.l-=dt;p.vy+=(p.g||0)*dt;p.x+=p.vx*dt;p.y+=p.vy*dt}
 if(parts.length)parts=parts.filter(p=>p.l>0);if(parts.length>900)parts.splice(0,parts.length-900);
 for(const b of beams)b.l-=dt;if(beams.length)beams=beams.filter(b=>b.l>0);
 shake=Math.max(0,shake-dt);
 render(dt);netSend(now);requestAnimationFrame(loop);
}
function strip(o){const r=Object.assign({},o);delete r.jp;delete r.gp;delete r.f0;delete r.f1;return r}
/* ---------- veličina ---------- */
function resize(){
 const vw=innerWidth,vh=innerHeight,pad=8,top=54;
 let w=vw-pad*2,h=w*VH/VW;const avail=vh-top-pad-(isTouch?84:0);if(h>avail){h=avail;w=h*VW/VH}
 cv.style.width=w+'px';cv.style.height=h+'px';$('stage').style.paddingTop=(top-pad)+'px';if(isTouch)$('stage').style.paddingBottom='84px';
 const dpr=Math.min(2,window.devicePixelRatio||1);cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);
}
addEventListener('resize',resize);
function setTouch(){const on=isTouch&&(MODE==='online'||true);$('tcL').classList.toggle('on',on);$('tcR').classList.toggle('on',on);document.body.classList.toggle('rb',MODE==='online'&&myR==='b')}
/* ---------- online ---------- */
const NETOK=typeof BUS!=='undefined';let netOn=false,netTopic='',peer=null,lastSend=0,forceSend=false,remoteSeen=null;const myId=Math.random().toString(36).slice(2,10);
const r3=v=>Math.round(v*10)/10;
const pk=p=>p?[p.x,p.y,p.nx,p.ny]:0;
function netSend(now){
 if(!netOn||MODE!=='online')return;if(!forceSend&&now-lastSend<70)return;lastSend=now;forceSend=false;
 const st={pk:1,id:myId,r:myR,run,nk:nm(myR)};
 if(world&&state!=='menu'&&run.seq){const p=world.players[myR];
  Object.assign(st,{x:r3(p.x),y:r3(p.y),vx:r3(p.vx),vy:r3(p.vy),f:p.face,a:Math.round(p.aim*100)/100,on:p.on?1:0,w:r3(p.walk),d:p.dead?1:0,ex:p.inExit?1:0,lk:p.lastK||0,
   pt:world.portals[myR].map(pk),
   cb:world.cubes.map((c,i)=>!c.remote?[i,r3(c.x),r3(c.y),c.gone?1:0,c.ot||0,c.held?1:0]:null).filter(Boolean)})}
 try{BUS.pub(netTopic,st)}catch(e){}
}
function netMsg(o){if(!o||o.pk!==1||o.id===myId)return;peer={p:o,at:Date.now()};applyRemote(o);netStatus()}
function applyRemote(o){
 if(MODE!=='online'||o.r===myR||!o.run)return;
 const r=o.run;if(typeof r.seq!=='number'||typeof r.lv!=='number')return;
 if(r.seq>run.seq&&r.lv>=1&&r.lv<=NLV){load(r.lv,r.seq);return}
 if(r.seq!==run.seq||!world||state==='menu')return;
 const num=v=>typeof v==='number'&&isFinite(v);
 const p=world.players[o.r];if(!num(o.x)||!num(o.y))return;
 p.remote=true;p.nx=o.x;p.ny=o.y;if(p.x==null||!isFinite(p.x)){p.x=o.x;p.y=o.y}
 p.vx=num(o.vx)?o.vx:0;p.vy=num(o.vy)?o.vy:0;p.face=o.f<0?-1:1;if(num(o.a))p.aim=o.a;p.on=!!o.on;if(num(o.w))p.walk=o.w;p.inExit=!!o.ex;p.lastK=o.lk?1:0;
 if(o.d&&!p.dead){p.dead=1;burst(p.x,p.y,'#8dff4a',30,300);SFX.die()}else if(!o.d&&p.dead){p.dead=0;p.x=o.x;p.y=o.y}
 if(Array.isArray(o.pt))for(let k=0;k<2;k++){const v=o.pt[k],cur=world.portals[o.r][k];
  if(Array.isArray(v)&&v.every(num)){if(!cur||cur.x!==v[0]||cur.y!==v[1]||cur.nx!==v[2]||cur.ny!==v[3]){world.portals[o.r][k]={x:v[0],y:v[1],nx:v[2],ny:v[3],owner:o.r,kind:k,t:0};SFX.portal(k)}}
  else if(cur)world.portals[o.r][k]=null}
 if(Array.isArray(o.cb))for(const v of o.cb){if(!Array.isArray(v))continue;const c=world.cubes[v[0]];if(!c||!num(v[1])||!num(v[2]))continue;
  if((v[4]||0)>=(c.ot||0)&&!(c.held&&c.held.r===myR)){c.ot=v[4];c.remote=true;c.own=o.r;c.nx=v[1];c.ny=v[2];c.rgone=!!v[3];c.rheld=!!v[5];if(c.x==null){c.x=v[1];c.y=v[2]}}}
}
function netSmooth(dt){
 if(MODE!=='online'||!world)return;
 const o=world.players[myR==='a'?'b':'a'];
 if(o.remote&&o.nx!=null){if(o.on)o.nx+=o.vx*dt*.8;const k=Math.min(1,dt*16);o.x+=(o.nx-o.x)*k;o.y+=(o.ny-o.y)*k;if(Math.hypot(o.nx-o.x,o.ny-o.y)>60){o.x=o.nx;o.y=o.ny}}
 for(const c of world.cubes){if(c.remote&&c.nx!=null){const k=Math.min(1,dt*16);c.x+=(c.nx-c.x)*k;c.y+=(c.ny-c.y)*k;if(Math.hypot(c.nx-c.x,c.ny-c.y)>60){c.x=c.nx;c.y=c.ny}c.gone=c.rgone?1:0;c.vx=c.vy=0}
  // preuzmi kocku kad je ja uzmem
  if(c.held&&c.held.r===myR&&c.remote){c.remote=false}
  if(!c.remote&&c.held&&c.held.r===myR)c.ot=world.time+(run.seq*1000)}
}
// kocku drugi igrač drži: ne smijem je ja uzeti
const _grab=World.prototype.grab;World.prototype.grab=function(p){
 if(MODE==='online'&&!p.hold){let best=null,bd=60;for(const c of this.cubes){if(c.gone||c.held||(c.remote&&c.rheld))continue;const d=Math.hypot(c.x-p.x,c.y-p.y);if(d<bd){bd=d;best=c}}
  if(best){best.remote=false;best.held=p;p.hold=best;best.own=p.r;best.ot=Date.now()/1000;this.emit('grab',{b:p,c:best})}return}
 return _grab.call(this,p)};
function netJoin(code){
 if(!NETOK)return false;try{BUS.init()}catch(e){return false}
 if(netOn&&netTopic)try{BUS.unsub(netTopic,netMsg)}catch(e){}
 netTopic='bashigre/v2/pt1/'+code;BUS.sub(netTopic,netMsg);netOn=true;peer=null;return true;
}
setInterval(()=>{if(peer&&Date.now()-peer.at>6000){peer=null;netStatus()}$('netDot').className='dot'+(MODE==='online'?(peer?' ok':' wait'):'');$('netDot').style.display=MODE==='online'?'':'none'},1000);
function netStatus(){
 const m=$('netMsg');
 if(!netOn){m.textContent='';$('bNetStart').disabled=true;return}
 if(!peer){m.textContent=(BUS.ready()?'U sobi si. ':'Spajam se na server… ')+'Čekam drugog igrača…';$('bNetStart').disabled=true;return}
 if(peer.p.r===myR){m.textContent='Oboje ste izabrali istog lika – neka jedno izabere drugog.';$('bNetStart').disabled=true;return}
 m.textContent='Spojeni ste! '+(peer.p.nk?String(peer.p.nk).slice(0,14):'Partner')+' je u sobi 💞';$('bNetStart').disabled=false;
}
function pick(r){myR=r;$('pickA').classList.toggle('sel',r==='a');$('pickB').classList.toggle('sel',r==='b');netStatus();setTouch()}
$('pickA').onclick=()=>pick('a');$('pickB').onclick=()=>pick('b');
$('bOnline').onclick=()=>{ac();if(state==='pause'){state='menu';world=null}ov('online');if(!$('code').value)$('code').value=String(1000+Math.floor(Math.random()*9000));pick(myR);
 if(!NETOK)$('netMsg').textContent='Online nije dostupan.'};
$('bOnBack').onclick=()=>ov('menu');
$('bJoin').onclick=()=>{ac();const code=$('code').value.replace(/\D/g,'').slice(0,6);if(code.length<3){$('netMsg').textContent='Upiši kod od bar 3 broja.';return}
 if(!netJoin(code)){$('netMsg').textContent='Online nije dostupan.';return}MODE='online';run={lv:0,seq:0};setTouch();netStatus()};
$('bNetStart').onclick=()=>{ac();if(MODE!=='online')return;levelsUI()};
window.onNetState=()=>netStatus();
/* ---------- start ---------- */
const QS=new URLSearchParams(location.search);
resize();setTouch();
// pozadinska scena iza menija
world=new World(LV[0]);lvN=1;buildStatic();
if(QS.get('lv')){const n=+QS.get('lv');if(n>=1&&n<=NLV){MODE='local';load(n)}}
requestAnimationFrame(loop);
window.__pt={get world(){return world},load,get state(){return state},finish};
}
