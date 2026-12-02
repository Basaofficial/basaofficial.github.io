{
const {W,H,CW,CH}=PM,LV=PM_LEVELS,WORLDS=PM_WORLDS,NLV=LV.length,NW=WORLDS.length;
const GC={a:'#ffd166',b:'#c77dff',c:'#7cf2c9',d:'#ff6fae'};
const cv=document.getElementById('c'),ctx=cv.getContext('2d');
const stat=document.createElement('canvas'),sctx=stat.getContext('2d');
const $=id=>document.getElementById(id);
let T=20,DPR=1;

/* ---------- snimanje ---------- */
const SKEY='pidomico2';
let save={u:1,s:{},t:{},ach:{},st:{},snd:1};
try{const j=JSON.parse(localStorage.getItem(SKEY));if(j&&j.s)save=Object.assign(save,j)}catch(e){}
save.st=Object.assign({deaths:0,gems:0,box:0,ride:0,fan:0,lev:0,cr:0,clean:0,online:0,wins:0},save.st);
function persist(){try{localStorage.setItem(SKEY,JSON.stringify(save))}catch(e){}}
const totStars=()=>Object.values(save.s).reduce((a,b)=>a+b,0);

/* ---------- dostignuća ---------- */
const ACH=[
 {id:'first',ic:'👣',n:'Prvi koraci',d:'Pređite prvi nivo.'},
 {id:'gems',ic:'💎',n:'Sakupljači',d:'Skupite sve dragulje u jednom nivou.'},
 {id:'star3',ic:'⭐',n:'Savršenstvo',d:'Osvojite 3 zvjezdice na nivou.'},
 {id:'fast',ic:'⚡',n:'Munja',d:'Pređite nivo za manje od 20 sekundi.'},
 {id:'nogem',ic:'🙈',n:'Asketi',d:'Pređite nivo (od 3. nadalje) bez ijednog dragulja.'},
 {id:'nodie',ic:'🛡️',n:'Neranjivi',d:'Pređite 10 nivoa bez ijedne smrti.',c:'clean',m:10},
 {id:'w0',ic:'🏛️',n:'Čuvari hrama',d:'Pređite sve nivoe Starog hrama.'},
 {id:'w1',ic:'💎',n:'Kristalni ključ',d:'Pređite sve nivoe Kristalne pećine.'},
 {id:'w2',ic:'🌿',n:'Kraljevi džungle',d:'Pređite sve nivoe Džungle.'},
 {id:'w3',ic:'❄️',n:'Ledeno srce',d:'Pređite sve nivoe Ledenog dvora.'},
 {id:'w4',ic:'🌋',n:'Ukrotitelji vulkana',d:'Pređite sve nivoe Vulkana.'},
 {id:'w5',ic:'🌃',n:'Gradski heroji',d:'Pređite sve nivoe Neonskog grada.'},
 {id:'w6',ic:'☁️',n:'Iznad oblaka',d:'Pređite sve nivoe Nebeskog tornja.'},
 {id:'box',ic:'📦',n:'Kutijaši',d:'Pogurajte kutije ukupno 100 polja.',c:'box',m:100},
 {id:'lift',ic:'🛗',n:'Gore-dole',d:'Provozajte se liftovima i splavovima 150 polja.',c:'ride',m:150},
 {id:'fan',ic:'🌬️',n:'Na krilima vjetra',d:'Lebdite na vjetru ukupno 30 sekundi.',c:'fan',m:30},
 {id:'lever',ic:'🕹️',n:'Mehaničari',d:'Prebacite poluge 30 puta.',c:'lev',m:30},
 {id:'crumble',ic:'🧱',n:'Rušitelji',d:'Srušite 50 trošnih blokova.',c:'cr',m:50},
 {id:'die1',ic:'💀',n:'Ups!',d:'Poginite prvi put.',c:'deaths',m:1},
 {id:'die50',ic:'☄️',n:'Nesalomljivi',d:'Poginite 50 puta i ne odustanite.',c:'deaths',m:50},
 {id:'gem100',ic:'💰',n:'Lovci na blago',d:'Skupite 100 dragulja.',c:'gems',m:100},
 {id:'stars45',ic:'🌟',n:'Zvjezdani put',d:'Skupite 45 zvjezdica.',f:()=>[totStars(),45]},
 {id:'stars90',ic:'👑',n:'Sve zvijezde',d:'Skupite svih '+NLV*3+' zvjezdica.',f:()=>[totStars(),NLV*3]},
 {id:'online',ic:'🤝',n:'Timski rad',d:'Pređite nivo online, svako na svom telefonu.'},
 {id:'all',ic:'🏆',n:'Legende hrama',d:'Pređite svih '+NLV+' nivoa.'},
];
let newAch=[],toastQ=[],toastOn=false;
function unlock(id){if(save.ach[id])return;save.ach[id]=Date.now();persist();const a=ACH.find(x=>x.id===id);if(!a)return;newAch.push(a);toastQ.push(a);nextToast();sfx('ach')}
function nextToast(){if(toastOn||!toastQ.length)return;const a=toastQ.shift(),t=$('toast');toastOn=true;t.querySelector('.i').textContent=a.ic;t.querySelector('b').textContent=a.n;t.classList.add('show');
 setTimeout(()=>{t.classList.remove('show');setTimeout(()=>{toastOn=false;nextToast()},400)},2600)}
function achCounters(){for(const a of ACH){if(a.c&&save.st[a.c]>=a.m)unlock(a.id);if(a.f){const[v,m]=a.f();if(v>=m)unlock(a.id)}}}
function achUI(){
 const n=ACH.filter(a=>save.ach[a.id]).length;$('achSum').textContent='Otključano '+n+' od '+ACH.length;
 $('achList').innerHTML=ACH.map(a=>{const on=!!save.ach[a.id];let pr='';
  const pv=a.c?[save.st[a.c],a.m]:a.f?a.f():null;if(pv&&!on)pr='<div class="pb"><i style="width:'+Math.min(100,pv[0]/pv[1]*100).toFixed(0)+'%"></i></div>';
  return '<div class="ac'+(on?' on':'')+'"><span class="i">'+a.ic+'</span><div><b>'+a.n+'</b><small>'+a.d+'</small>'+pr+'</div></div>'}).join('');
 ov('achOv');
}

/* ---------- stanje ---------- */
let world=null,lvN=1,state='menu',parts=[],shake=0,winT=0,demo=true;
const tIn={f:{l:0,r:0,j:0},w:{l:0,r:0,j:0}},kIn={f:{l:0,r:0,j:0},w:{l:0,r:0,j:0}},input={f:{},w:{}};
let MODE='local',myT='f',run={lv:0,seq:0},lastSeq=0,peer=null;
function nextSeq(){lastSeq=Math.max(Date.now(),lastSeq+1);return lastSeq}
function load(n,seq){
 n=Math.max(1,Math.min(NLV,n|0));
 run={lv:n,seq:seq||nextSeq()};forceSend=true;lastSeq=Math.max(lastSeq,run.seq);
 lvN=n;world=new PM.World(LV[n-1]);parts=[];winT=0;demo=false;newAch=[];
 if(MODE==='online')for(const c of world.chars)if(c.t!==myT){c.remote=true;c.nx=null}
 buildStatic();state='play';showHint(n);
}
function showHint(n){const h=$('hint'),d=LV[n-1];h.innerHTML='<small>NIVO '+n+' · '+WORLDS[d.world].n.toUpperCase()+'</small>'+d.name+(d.hint?'<br><span style="font-weight:700;font-size:13.5px;opacity:.9">'+d.hint+'</span>':'');
 h.style.display='block';clearTimeout(h._t);h._t=setTimeout(()=>h.style.display='none',d.hint?5200:2200)}

/* ---------- crtanje ---------- */
function resize(){
 const vw=innerWidth,vh=innerHeight;DPR=Math.min(2,devicePixelRatio||1);
 T=Math.max(8,Math.floor(Math.min(vw*.74/W,(vh-8)/H)));
 cv.width=W*T*DPR;cv.height=H*T*DPR;cv.style.width=W*T+'px';cv.style.height=H*T+'px';
 const side=(vw-W*T)/2;for(const id of ['sideL','sideR'])$(id).style.width=Math.max(150,side)+'px';
 const bs=Math.max(48,Math.min(74,side/2-10));document.querySelectorAll('.btn').forEach(b=>{const j=b.classList.contains('jump');b.style.width=b.style.height=(j?bs*1.18:bs)+'px'});
 document.querySelectorAll('.side').forEach(s=>s.style.opacity=side<90?.55:1);
 if(world)buildStatic();
}
function hash(x,y){let h=x*374761393+y*668265263;h=(h^(h>>13))*1274126177;return((h^(h>>16))>>>0)/4294967296}
const WS=()=>WORLDS[LV[lvN-1].world];
function buildStatic(){
 stat.width=cv.width;stat.height=cv.height;const c=sctx,w=WS(),g=world.grid;
 c.setTransform(T*DPR,0,0,T*DPR,0,0);
 const bg=c.createLinearGradient(0,0,0,H);bg.addColorStop(0,w.b2);bg.addColorStop(1,w.b1);c.fillStyle=bg;c.fillRect(0,0,W,H);
 // pozadinski zid od cigli
 c.globalAlpha=.1;c.strokeStyle=w.ed;c.lineWidth=.04;
 for(let y=0;y<H;y+=1){for(let x=(y%2)*1.5;x<W;x+=3){c.strokeRect(x,y,3,1)}}c.globalAlpha=1;
 const vg=c.createRadialGradient(W/2,H/2,4,W/2,H/2,W*.62);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.45)');c.fillStyle=vg;c.fillRect(0,0,W,H);
 for(let i=0;i<40;i++){c.fillStyle='rgba(255,255,255,'+(.04+hash(i,9)*.18)+')';c.beginPath();c.arc(hash(i,7)*W,hash(i,8)*H,.03+hash(i,6)*.05,0,7);c.fill()}
 const isS=(x,y)=>y<0||y>=H||x<0||x>=W||g[y][x]!==' ';
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const t=g[y][x];if(t===' '||t==='C')continue;
  if(t==='I'){const gr=c.createLinearGradient(0,y,0,y+1);gr.addColorStop(0,'#e9f8ff');gr.addColorStop(.25,'#9fd6f5');gr.addColorStop(1,'#4f86b4');c.fillStyle=gr;c.fillRect(x,y,1,1);
   c.fillStyle='rgba(255,255,255,.55)';c.fillRect(x+.1+hash(x,y)*.3,y+.3,.35,.05);
   if(!isS(x,y+1)){c.fillStyle='#bfe8ff';for(let i=0;i<2;i++){const ix=x+.2+hash(x+i,y)*.6;c.beginPath();c.moveTo(ix-.07,y+1);c.lineTo(ix,y+1.2+hash(i,x)*.2);c.lineTo(ix+.07,y+1);c.fill()}}
   continue}
  if(t==='^'){c.fillStyle='#262a31';c.fillRect(x,y,1,1);c.fillStyle='#8a93a3';c.fillRect(x,y,1,.12);c.fillStyle='#0d0f12';for(let i=0;i<4;i++)c.fillRect(x+.1+i*.22,y+.2,.1,.7);continue}
  c.fillStyle=w.st;c.fillRect(x,y,1,1);
  c.fillStyle=w.dk;c.globalAlpha=.55;c.fillRect(x,y+.96,1,.04);c.fillRect(x+((y%2)?.5:0),y,.04,1);c.globalAlpha=1;
  for(let i=0;i<3;i++){c.globalAlpha=.22;c.fillRect(x+hash(x+i,y)*0.85,y+hash(x,y+i)*.85,.12,.08)}c.globalAlpha=1;
  if(!isS(x,y-1)){const gr=c.createLinearGradient(0,y,0,y+.3);gr.addColorStop(0,w.ed);gr.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=gr;c.fillRect(x,y,1,.3);
   if(w.moss&&hash(x,y)<.45&&t==='#'){c.fillStyle=w.moss;for(let i=0;i<4;i++){const mx=x+hash(x,y+i+5);c.beginPath();c.moveTo(mx-.06,y+.02);c.lineTo(mx,y-.12-hash(i,x)*.12);c.lineTo(mx+.06,y+.02);c.fill()}}}
  if(!isS(x,y+1)){c.fillStyle='rgba(0,0,0,.35)';c.fillRect(x,y+.82,1,.18)}
  if(!isS(x-1,y)){c.fillStyle='rgba(255,255,255,.06)';c.fillRect(x,y,.08,1)}
  if(!isS(x+1,y)){c.fillStyle='rgba(0,0,0,.25)';c.fillRect(x+.92,y,.08,1)}
  if(t==='L'||t==='V'||t==='A'){c.fillStyle='#120d0a';c.fillRect(x,y,1,.55)}
 }
 for(const k of ['f','w']){const[dx,dy]=world.doors[k],y=dy-1;c.fillStyle=w.dk;c.beginPath();c.moveTo(dx-.15,y+2);c.lineTo(dx-.15,y+.35);c.arc(dx+.5,y+.35,.65,Math.PI,0);c.lineTo(dx+1.15,y+2);c.fill();c.strokeStyle=w.ed;c.lineWidth=.07;c.stroke()}
 // tragovi pokretnih platformi
 c.setLineDash([.15,.15]);c.lineWidth=.06;
 for(const m of world.movers){if(m.w===1&&m.h>1)continue;c.strokeStyle=m.auto?'rgba(140,220,120,.35)':'rgba(255,255,255,.18)';c.beginPath();c.moveTo(m.x0+m.w/2,m.y0+m.h/2);c.lineTo(m.x0+m.dx+m.w/2,m.y0+m.dy+m.h/2);c.stroke()}
 c.setLineDash([]);
}
const LIQ={L:['#ffde59','#ff7b00','#c42a00','rgba(255,110,20,'],V:['#c9f7ff','#2fa8ff','#0b3fbf','rgba(40,150,255,'],A:['#e9ff9a','#5fe03a','#1f7a12','rgba(110,240,60,']};
let clock=0;
function drawLiquids(c){const g=world.grid;
 for(let y=0;y<H;y++){let x=0;while(x<W){const t=g[y][x];if(LIQ[t]){let e=x;while(e+1<W&&g[y][e+1]===t)e++;liquid(c,x,e+1,y,t);x=e+1}else x++}}}
function liquid(c,x0,x1,y,t){
 const col=LIQ[t];
 const gl=c.createLinearGradient(0,y-1.2,0,y+.2);gl.addColorStop(0,col[3]+'0)');gl.addColorStop(1,col[3]+(.28+.08*Math.sin(clock*3+x0))+')');
 c.fillStyle=gl;c.fillRect(x0,y-1.2,x1-x0,1.4);
 c.beginPath();c.moveTo(x0,y+.6);
 for(let x=x0;x<=x1+.001;x+=.25){c.lineTo(x,y+.12+Math.sin(clock*(t==='V'?3.2:2)+x*2.3)*.05+Math.sin(clock*1.3+x*5)*.02)}
 c.lineTo(x1,y+.6);c.closePath();
 const g=c.createLinearGradient(0,y,0,y+.6);g.addColorStop(0,col[0]);g.addColorStop(.25,col[1]);g.addColorStop(1,col[2]);c.fillStyle=g;c.fill();
 if(Math.random()<.06*(x1-x0)){const px=x0+Math.random()*(x1-x0);parts.push({x:px,y:y+.1,vx:0,vy:t==='V'?-1:-2.5,l:.5,m:.5,c:col[0],s:.05,g:t==='V'?6:-1,add:1})}
}
function drawWind(c){
 for(const f of world.fans){if(f.g&&!world.sig(f.g))continue;const h=f.y-f.top;
  const gl=c.createLinearGradient(0,f.y,0,f.top);gl.addColorStop(0,'rgba(200,240,255,.16)');gl.addColorStop(1,'rgba(200,240,255,0)');c.fillStyle=gl;c.fillRect(f.x+.05,f.top,.9,h);
  c.strokeStyle='rgba(225,248,255,.5)';c.lineWidth=.04;
  for(let i=0;i<3;i++){const ph=((clock*1.6+i/3+hash(f.x,i))%1),yy=f.y-ph*h,xx=f.x+.2+hash(f.x,i+3)*.6+Math.sin(clock*5+i)*.06;c.globalAlpha=Math.sin(ph*Math.PI);c.beginPath();c.moveTo(xx,yy);c.lineTo(xx,yy-.5);c.stroke()}
  c.globalAlpha=1;
  if(f.dir){c.strokeStyle='rgba(225,248,255,.55)';c.lineWidth=.06;const yy=f.tgt-1.4,ph=(clock*1.5)%1;for(let i=0;i<2;i++){const xx=f.x+.3+((ph+i*.5)%1)*.5*f.dir;c.beginPath();c.moveTo(xx,yy-.15);c.lineTo(xx+.15*f.dir,yy);c.lineTo(xx,yy+.15);c.stroke()}}
  // elisa
  c.save();c.translate(f.x+.5,f.y+.1);c.scale(1,.25);c.rotate(clock*18);c.fillStyle='#c7ced9';for(let i=0;i<3;i++){c.rotate(2.094);c.beginPath();c.ellipse(.22,0,.22,.07,0,0,7);c.fill()}c.restore();
 }
 for(const f of world.fans)if(f.g&&!world.sig(f.g)){c.fillStyle=GC[f.g]||'#fff';c.globalAlpha=.6;c.fillRect(f.x+.1,f.y+.02,.8,.08);c.globalAlpha=1}
}
function drawCrumble(c){const w=WS();
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){if(world.grid[y][x]!=='C')continue;
  const s=world.cr.get(y*W+x);
  if(s&&s.gone){if(s.rt<1.2){c.globalAlpha=.25*(1-s.rt/1.2)+.05;c.strokeStyle=w.ed;c.lineWidth=.05;c.strokeRect(x+.05,y+.05,.9,.9);c.globalAlpha=1}continue}
  const sh=s?(Math.random()-.5)*.08:0;c.save();c.translate(x+sh,y+(s?.02:0));
  c.fillStyle=w.st;c.fillRect(0,0,1,1);c.fillStyle='rgba(255,230,190,.12)';c.fillRect(0,0,1,1);
  c.fillStyle=w.ed;c.globalAlpha=.6;c.fillRect(0,0,1,.12);c.globalAlpha=1;
  c.strokeStyle='rgba(0,0,0,.55)';c.lineWidth=.05;c.beginPath();c.moveTo(.2,0);c.lineTo(.35,.4);c.lineTo(.25,.7);c.lineTo(.4,1);c.moveTo(.35,.4);c.lineTo(.7,.5);c.lineTo(.8,.85);c.moveTo(.7,.5);c.lineTo(.9,.2);c.stroke();
  c.restore()}
}
function drawMover(c,m){
 if(m.w===1&&m.h>1){// vrata
  let top=Math.floor(m.y)-1;while(top>0&&world.tile(m.x,top)===' ')top--;
  c.strokeStyle='rgba(180,180,190,.5)';c.lineWidth=.05;for(const ox of [.3,.7]){c.beginPath();c.moveTo(m.x+ox,top+1);c.lineTo(m.x+ox,m.y);c.stroke()}
  for(let i=0;i<3;i++){const bx=m.x+.17+i*.27;const g=c.createLinearGradient(bx,0,bx+.14,0);g.addColorStop(0,'#eef1f6');g.addColorStop(1,'#59606e');c.fillStyle=g;c.fillRect(bx,m.y,.14,m.h)}
  c.fillStyle='#3a3f4a';c.fillRect(m.x+.05,m.y,.9,.16);c.fillRect(m.x+.05,m.y+m.h-.18,.9,.18);
  c.fillStyle=GC[m.g]||'#fff';c.fillRect(m.x+.12,m.y+m.h-.15,.76,.1);return}
 const w=WS();
 if(m.auto){const g=c.createLinearGradient(0,m.y,0,m.y+m.h);g.addColorStop(0,'#9fd86a');g.addColorStop(.2,'#4f8a33');g.addColorStop(1,'#2a4a1c');c.fillStyle=g;c.fillRect(m.x,m.y,m.w,m.h);
  c.fillStyle='#1d3313';for(let i=0;i<m.w*3;i++)c.fillRect(m.x+i/3+.08,m.y+.35,.18,.08);
  c.strokeStyle='#6bbd3f';c.lineWidth=.05;c.beginPath();for(let i=0;i<=m.w*4;i++){const xx=m.x+i/4;c.lineTo(xx,m.y+m.h+.1+Math.sin(i*1.7+clock*2)*.06)}c.stroke();return}
 const g=c.createLinearGradient(0,m.y,0,m.y+m.h);g.addColorStop(0,'#d7dce4');g.addColorStop(.18,'#8a919e');g.addColorStop(1,'#4a505c');c.fillStyle=g;c.fillRect(m.x,m.y,m.w,m.h);
 c.fillStyle='#2b2f37';c.fillRect(m.x,m.y+m.h-.1,m.w,.1);for(let i=0;i<m.w;i++){c.fillStyle='#3b404b';c.beginPath();c.arc(m.x+i+.5,m.y+m.h*.55,.07,0,7);c.fill()}
 c.fillStyle=GC[m.g]||w.ed;c.globalAlpha=.85;c.fillRect(m.x+.15,m.y+.12,m.w-.3,.08);c.globalAlpha=1;
}
function drawBox(c,b){
 c.save();c.translate(b.x,b.y);
 const g=c.createLinearGradient(0,0,0,1);g.addColorStop(0,'#c98d4c');g.addColorStop(1,'#7a4b22');c.fillStyle=g;c.fillRect(0,0,b.w,b.h);
 c.strokeStyle='#4a2a10';c.lineWidth=.07;c.strokeRect(.04,.04,b.w-.08,b.h-.08);
 c.beginPath();c.moveTo(.1,.1);c.lineTo(b.w-.1,b.h-.1);c.moveTo(b.w-.1,.1);c.lineTo(.1,b.h-.1);c.stroke();
 c.fillStyle='rgba(255,230,180,.25)';c.fillRect(.06,.06,b.w-.12,.08);
 c.restore();
}
function drawBar(c,b){const col=b.el==='f'?'255,120,30':'50,170,255';
 c.fillStyle='rgba('+col+','+(.25+.08*Math.sin(clock*4))+')';c.fillRect(b.x+.12,b.y,.76,b.h);
 c.strokeStyle='rgba('+col+',.85)';c.lineWidth=.05;
 for(let i=0;i<b.h*2;i++){const yy=b.y+((clock*1.2+i/(b.h*2))%1)*b.h;c.beginPath();c.moveTo(b.x+.12,yy);c.lineTo(b.x+.88,yy-.3);c.stroke()}
 c.fillStyle='rgba('+col+',1)';c.fillRect(b.x+.08,b.y,.06,b.h);c.fillRect(b.x+.86,b.y,.06,b.h);
}
function drawDoor(c,k){
 const[dx,dy]=world.doors[k],y=dy-1,f=k==='f',occ=world.chars.find(ch=>ch.t===k&&ch.door);
 c.save();c.beginPath();c.moveTo(dx,y+2);c.lineTo(dx,y+.35);c.arc(dx+.5,y+.35,.5,Math.PI,0);c.lineTo(dx+1,y+2);c.closePath();c.clip();
 const g=c.createRadialGradient(dx+.5,y+1.1,.05,dx+.5,y+1.1,1.2);g.addColorStop(0,f?'#ffe7a0':'#d8f7ff');g.addColorStop(.4,f?'#ff7a1a':'#2b9bff');g.addColorStop(1,f?'#4a0f00':'#04164a');
 c.fillStyle=g;c.fillRect(dx,y-.3,1,2.4);
 c.strokeStyle=f?'rgba(255,230,160,.5)':'rgba(200,240,255,.5)';c.lineWidth=.05;
 for(let i=0;i<3;i++){c.beginPath();c.arc(dx+.5,y+1.1,.15+i*.15+((clock*.6)%0.15),clock*(f?2:-2)+i,clock*(f?2:-2)+i+3.5);c.stroke()}
 c.restore();
 c.fillStyle=f?'#ffb347':'#7fd8ff';c.save();c.translate(dx+.5,y-.45);c.beginPath();
 if(f){c.moveTo(0,-.22);c.quadraticCurveTo(.2,0,.12,.15);c.quadraticCurveTo(0,.24,-.12,.15);c.quadraticCurveTo(-.2,0,0,-.22)}else{c.moveTo(0,-.22);c.bezierCurveTo(.06,-.1,.17,0,.15,.08);c.arc(0,.08,.15,0,Math.PI);c.bezierCurveTo(-.17,0,-.06,-.1,0,-.22)}
 c.fill();c.restore();
 if(occ){c.globalCompositeOperation='lighter';const g2=c.createRadialGradient(dx+.5,y+1,0,dx+.5,y+1,1.6);g2.addColorStop(0,f?'rgba(255,170,60,.5)':'rgba(80,190,255,.5)');g2.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g2;c.fillRect(dx-1.2,y-.7,3.4,3.4);c.globalCompositeOperation='source-over'}
}
function drawGem(c,gm){
 if(gm.got)return;const y=gm.y+Math.sin(clock*3+gm.x)*.08,f=gm.t==='f';
 const gl=c.createRadialGradient(gm.x,y,0,gm.x,y,.7);gl.addColorStop(0,f?'rgba(255,120,40,.45)':'rgba(60,170,255,.45)');gl.addColorStop(1,'rgba(0,0,0,0)');
 c.globalCompositeOperation='lighter';c.fillStyle=gl;c.fillRect(gm.x-.7,y-.7,1.4,1.4);c.globalCompositeOperation='source-over';
 c.save();c.translate(gm.x,y);
 const g=c.createLinearGradient(-.2,-.25,.2,.25);g.addColorStop(0,f?'#fff0b0':'#e8fbff');g.addColorStop(.5,f?'#ff5a2a':'#3aa8ff');g.addColorStop(1,f?'#9c1300':'#0b2f9c');
 c.fillStyle=g;c.beginPath();c.moveTo(0,-.28);c.lineTo(.22,-.06);c.lineTo(0,.28);c.lineTo(-.22,-.06);c.closePath();c.fill();
 c.fillStyle='rgba(255,255,255,.55)';c.beginPath();c.moveTo(0,-.28);c.lineTo(.22,-.06);c.lineTo(0,-.02);c.closePath();c.fill();
 const tw=Math.max(0,Math.sin(clock*4+gm.x*3));c.strokeStyle='rgba(255,255,255,'+tw+')';c.lineWidth=.03;c.beginPath();c.moveTo(.18,-.3);c.lineTo(.18,-.1);c.moveTo(.08,-.2);c.lineTo(.28,-.2);c.stroke();
 c.restore();
}
function charBody(c,t,face,sq,blink,vy,tm){
 const sx=1/Math.sqrt(sq),f=t==='f';c.save();c.scale(sx,sq);
 if(f){
  for(let i=0;i<3;i++){const ox=(i-1)*.17,hh=.45+.15*Math.sin(tm*14+i*2)+(i===1?.15:0);c.fillStyle=i===1?'#ffd36b':'#ff6a1a';c.beginPath();c.moveTo(ox-.15,-.5);c.quadraticCurveTo(ox-.12+Math.sin(tm*9+i)*.08,-.5-hh*.7,ox+Math.sin(tm*7+i)*.1,-.5-hh-.25);c.quadraticCurveTo(ox+.14,-.5-hh*.5,ox+.15,-.5);c.fill()}
  const g=c.createRadialGradient(-.08,-.48,.02,0,-.38,.42);g.addColorStop(0,'#fff6c8');g.addColorStop(.45,'#ffa62b');g.addColorStop(1,'#d8360a');c.fillStyle=g;c.beginPath();c.ellipse(0,-.38,.37,.38,0,0,7);c.fill();
 }else{
  const wb=Math.sin(tm*6)*.025;
  const g=c.createRadialGradient(-.1,-.42,.02,0,-.35,.5);g.addColorStop(0,'#f0fdff');g.addColorStop(.4,'#4cc3ff');g.addColorStop(1,'#1446c9');c.fillStyle=g;
  c.beginPath();c.moveTo(0,-1.02);c.bezierCurveTo(.1-wb,-.8,.4,-.6,.38+wb,-.33);c.bezierCurveTo(.36,-.04,.18,0,0,0);c.bezierCurveTo(-.18,0,-.36,-.04,-.38-wb,-.33);c.bezierCurveTo(-.4,-.6,-.1+wb,-.8,0,-1.02);c.fill();
  c.fillStyle='rgba(255,255,255,.7)';c.beginPath();c.ellipse(-.17,-.5,.06,.13,.4,0,7);c.fill();
 }
 const bl=blink<0?.15:1,ey=-.4,lx=face*.05,ly=Math.max(-.04,Math.min(.04,vy*.004));
 for(const s of [-1,1]){c.fillStyle='#fff';c.beginPath();c.ellipse(s*.13+lx*.5,ey,.085,.11*bl,0,0,7);c.fill();c.fillStyle='#1a0c05';c.beginPath();c.ellipse(s*.13+lx,ey+ly,.045,.06*bl,0,0,7);c.fill()}
 c.strokeStyle=f?'#6b1a00':'#062a6b';c.lineWidth=.035;c.beginPath();c.arc(lx*.5,-.26,.07,.2,Math.PI-.2);c.stroke();
 c.restore();
}
function drawChar(c,ch){
 const cx=ch.x+CW/2;let base=ch.y+CH;
 if(ch.on){const fy=Math.floor(ch.y+CH+.02);for(let x=Math.floor(ch.x+.15);x<=Math.floor(ch.x+CW-.15);x++){const t=world.tile(x,fy);if(t==='L'||t==='V'){base+=.13;break}}}
 const f=ch.t==='f';
 const gl=c.createRadialGradient(cx,base-.45,0,cx,base-.45,1.4);gl.addColorStop(0,f?'rgba(255,140,30,.38)':'rgba(40,170,255,.32)');gl.addColorStop(1,'rgba(0,0,0,0)');
 c.globalCompositeOperation='lighter';c.fillStyle=gl;c.fillRect(cx-1.5,base-2,3,3);c.globalCompositeOperation='source-over';
 c.save();c.translate(cx,base);charBody(c,ch.t,ch.face,ch.sq,ch.blink,ch.vy,clock);c.restore();
}
function drawTrail(c,ch){
 const tr=ch.trail;if(tr.length<2)return;const f=ch.t==='f';
 c.globalCompositeOperation='lighter';c.lineCap='round';
 for(let i=1;i<tr.length;i++){const a=i/tr.length;c.strokeStyle=f?'rgba(255,'+(90+a*90|0)+',30,'+(a*.5)+')':'rgba(70,'+(150+a*70|0)+',255,'+(a*.45)+')';
  c.lineWidth=.08+a*.32;c.beginPath();c.moveTo(tr[i-1].x,tr[i-1].y);c.lineTo(tr[i].x,tr[i].y);c.stroke()}
 c.globalCompositeOperation='source-over';
}
function emitTrails(dt){
 for(const ch of world.chars){if(ch.dead){ch.trail.length=0;continue}
  const cx=ch.x+CW/2,cy=ch.y+CH*.55,sp=Math.hypot(ch.vx,ch.vy),tr=ch.trail;
  const lp=tr[tr.length-1];if(!lp||Math.hypot(lp.x-cx,lp.y-cy)>.06)tr.push({x:cx,y:cy,t:clock});
  while(tr.length&&clock-tr[0].t>.28)tr.shift();if(tr.length>40)tr.shift();
  const rate=(ch.t==='f'?7:5)+sp*(ch.t==='f'?3.2:2.6);
  if(Math.random()<rate*dt){const r=Math.random();
   if(ch.t==='f')parts.push({k:'smoke',x:cx-ch.face*.15+(r-.5)*.2,y:ch.y+.05,vx:-ch.vx*.12+(r-.5)*.4,vy:-.9-r*.6,l:1.3,m:1.3,s:.08+r*.05,gs:.34});
   else parts.push({k:'mist',x:cx+(r-.5)*.3,y:ch.y+CH*.5,vx:-ch.vx*.1+(r-.5)*.3,vy:-.25-r*.3,l:1,m:1,s:.08,gs:.26})}
  if(ch.t==='f'&&Math.random()<dt*14)parts.push({x:cx+(Math.random()-.5)*.4,y:ch.y+.1,vx:(Math.random()-.5),vy:-2-Math.random()*2,l:.6,m:.6,c:Math.random()<.5?'#ffd27a':'#ff6a1a',s:.04+Math.random()*.05,g:-2,add:1});
  if(ch.t==='w'&&sp>3&&Math.random()<dt*16)parts.push({x:cx-ch.face*.2,y:ch.y+CH*.6,vx:-ch.vx*.15+(Math.random()-.5),vy:-1.5-Math.random(),l:.6,m:.6,c:Math.random()<.5?'#bdf1ff':'#4cc3ff',s:.05,g:16,drop:1});
 }
}
function drawParts(c){
 for(const p of parts){const a=Math.max(0,p.l/p.m);
  if(p.k==='smoke'){c.fillStyle='rgba(60,54,52,'+(.42*a)+')';c.beginPath();c.arc(p.x,p.y,p.s,0,7);c.fill();continue}
  if(p.k==='mist'){c.globalCompositeOperation='lighter';c.fillStyle='rgba(110,195,255,'+(.2*a)+')';c.beginPath();c.arc(p.x,p.y,p.s,0,7);c.fill();c.globalCompositeOperation='source-over';continue}
  c.globalAlpha=a;if(p.add)c.globalCompositeOperation='lighter';c.fillStyle=p.c;
  if(p.drop){c.beginPath();c.arc(p.x,p.y,p.s,0,7);c.fill()}else c.fillRect(p.x-p.s/2,p.y-p.s/2,p.s,p.s);
  c.globalCompositeOperation='source-over'}c.globalAlpha=1;
}
function render(dt){
 const c=ctx;c.setTransform(DPR,0,0,DPR,0,0);c.clearRect(0,0,W*T,H*T);
 if(!world)return;
 const sh=shake>0?(Math.random()-.5)*shake*14:0;
 c.drawImage(stat,sh,sh*.6,W*T,H*T);
 c.setTransform(T*DPR,0,0,T*DPR,sh*DPR,sh*.6*DPR);
 drawWind(c);
 drawDoor(c,'f');drawDoor(c,'w');
 drawCrumble(c);
 for(const b of world.bars)drawBar(c,b);
 for(const b of world.btns){c.fillStyle='#2a2a2a';c.fillRect(b.x+.05,b.y+.92,.9,.08);c.fillStyle=GC[b.g]||'#fff';c.fillRect(b.x+.12,b.y+.8+b.d*.12,.76,.14);if(b.p){c.globalCompositeOperation='lighter';c.fillStyle=(GC[b.g]||'#fff')+'55';c.fillRect(b.x,b.y+.4,1,.6);c.globalCompositeOperation='source-over'}}
 for(const lv of world.levers){c.save();c.translate(lv.x+.5,lv.y+.88);c.strokeStyle='#d9d4c7';c.lineWidth=.09;c.lineCap='round';const a=lv.on?.75:-.75;c.beginPath();c.moveTo(0,0);c.lineTo(Math.sin(a)*.6,-Math.cos(a)*.6);c.stroke();c.fillStyle=GC[lv.g]||'#fff';c.beginPath();c.arc(Math.sin(a)*.6,-Math.cos(a)*.6,.13,0,7);c.fill();c.fillStyle='#3b3530';c.beginPath();c.ellipse(0,.12,.32,.16,0,Math.PI,0);c.fill();c.restore()}
 for(const gm of world.gems)drawGem(c,gm);
 for(const m of world.movers)drawMover(c,m);
 for(const b of world.boxes)drawBox(c,b);
 for(const ch of world.chars)if(!ch.dead)drawTrail(c,ch);
 drawParts(c);
 for(const ch of world.chars)if(!ch.dead)drawChar(c,ch);
 drawLiquids(c);
 // HUD
 c.setTransform(DPR,0,0,DPR,0,0);
 if(demo)return;
 const gf=world.gems.filter(g=>g.t==='f'),gw=world.gems.filter(g=>g.t==='w');
 c.font='800 '+Math.max(11,T*.6)+'px Nunito,sans-serif';c.textBaseline='middle';c.fillStyle='rgba(0,0,0,.5)';c.fillRect(T*1,0,T*34,T*.95);
 c.fillStyle='#ffe9c4';c.textAlign='left';c.fillText(lvN+'. '+LV[lvN-1].name,T*1.4,T*.5);
 c.textAlign='center';c.fillStyle='#ffb347';c.fillText('◆ '+gf.filter(g=>g.got).length+'/'+gf.length,T*17,T*.5);c.fillStyle='#7fd8ff';c.fillText('◆ '+gw.filter(g=>g.got).length+'/'+gw.length,T*21,T*.5);
 const s=Math.floor(world.time),par=LV[lvN-1].par;c.textAlign='right';c.fillStyle=s<=par?'#fff':'#ff9b8a';c.fillText('⏱ '+Math.floor(s/60)+':'+String(s%60).padStart(2,'0'),T*34.6,T*.5);
}

/* ---------- zvuk ---------- */
let AC=null;function ac(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(AC&&AC.state==='suspended')AC.resume().catch(()=>{});return AC}
function tone(f1,f2,d,type,v,delay){const a=AC;if(!a||!save.snd)return;try{const t0=a.currentTime+(delay||0),o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.setValueAtTime(f1,t0);o.frequency.exponentialRampToValueAtTime(f2,t0+d);g.gain.setValueAtTime(v,t0);g.gain.exponentialRampToValueAtTime(.001,t0+d);o.connect(g).connect(a.destination);o.start(t0);o.stop(t0+d)}catch(e){}}
function sfx(k,t){if(!AC)return;
 if(k==='jump')tone(t==='f'?320:420,t==='f'?620:760,.14,'triangle',.07);
 else if(k==='gem'){tone(880,1320,.12,'sine',.1);tone(1320,1760,.12,'sine',.08,.07)}
 else if(k==='die')tone(300,60,.5,'sawtooth',.12);
 else if(k==='click')tone(200,140,.06,'square',.06);
 else if(k==='press')tone(150,110,.08,'square',.05);
 else if(k==='thud')tone(120,60,.12,'triangle',.12);
 else if(k==='crumble')tone(180,50,.25,'sawtooth',.06);
 else if(k==='spawn')tone(500,900,.18,'sine',.06);
 else if(k==='ach'){[784,988,1175,1568].forEach((f,i)=>tone(f,f,.16,'triangle',.08,i*.09))}
 else if(k==='win'){[523,659,784,1046].forEach((f,i)=>tone(f,f*1.01,.25,'triangle',.1,i*.12))}}

/* ---------- događaji iz fizike ---------- */
function burst(x,y,cols,n,sp){for(let i=0;i<n;i++){const a=Math.random()*6.28,s=(sp||2)+Math.random()*7;parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-4,l:.9+Math.random()*.6,m:1.5,c:cols[i%cols.length],s:.06+Math.random()*.1,g:14})}}
function handleEvents(){
 for(const e of world.ev){const c=e.c;
  switch(e.k){
   case'jump':sfx('jump',c.t);break;
   case'die':sfx('die');shake=.35;forceSend=true;burst(c.x+CW/2,c.y+CH/2,c.t==='f'?['#ffd27a','#ff7a1a','#ff3d00','#555']:['#c9f3ff','#33b6ff','#1a5cff','#fff'],50);
    if(c.t==='f')for(let i=0;i<14;i++)parts.push({k:'smoke',x:c.x+CW/2+(Math.random()-.5)*.6,y:c.y+.4,vx:(Math.random()-.5)*1.5,vy:-1-Math.random(),l:1.6,m:1.6,s:.12,gs:.4});
    if(!demo){save.st.deaths++;achCounters();persist()}break;
   case'spawn':sfx('spawn');for(let i=0;i<20;i++){const a=i/20*6.28;parts.push({x:c.x+CW/2,y:c.y+CH/2,vx:Math.cos(a)*3,vy:Math.sin(a)*3,l:.5,m:.5,c:c.t==='f'?'#ffcf5a':'#8fe6ff',s:.07,g:0,add:1})}forceSend=true;break;
   case'gem':sfx('gem');for(let i=0;i<14;i++){const a=i/14*6.28;parts.push({x:e.g.x,y:e.g.y,vx:Math.cos(a)*4,vy:Math.sin(a)*4,l:.5,m:.5,c:c.t==='f'?'#ffcf5a':'#8fe6ff',s:.07,g:0})}if(!demo){save.st.gems++;achCounters()}forceSend=true;break;
   case'lever':sfx('click');if(!demo){save.st.lev++;achCounters()}forceSend=true;break;
   case'press':sfx('press');break;
   case'thud':sfx('thud');break;
   case'crumble':sfx('crumble');if(!demo){save.st.cr++;achCounters()}burst(e.x+.5,e.y+.5,['#8a7a68','#5a4d40','#c2b29c'],12,1);break;
  }
 }
 world.ev.length=0;
}

/* ---------- tok igre ---------- */
function ov(id){for(const o of ['menu','map','pause','win','online','achOv','helpOv'])$(o).classList.toggle('show',o===id)}
function fmt(s){s=Math.floor(s);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
function finish(){
 state='win';sfx('win');
 const d=LV[lvN-1],allG=world.gems.every(g=>g.got),anyG=world.gems.some(g=>g.got),tm=world.time,deaths=world.chars.reduce((a,c)=>a+c.deaths,0);
 const st=1+(allG?1:0)+(tm<=d.par?1:0);
 save.s[lvN]=Math.max(save.s[lvN]||0,st);save.t[lvN]=Math.min(save.t[lvN]||1e9,Math.round(tm*10)/10);save.u=Math.max(save.u,Math.min(NLV,lvN+1));
 save.st.wins++;if(!deaths)save.st.clean++;if(MODE==='online')save.st.online++;
 for(const c of world.chars)if(!c.remote){save.st.ride+=Math.round(c.ride||0);c.ride=0}
 save.st.box+=Math.round(world.boxes.reduce((a,b)=>a+b.moved,0));
 persist();
 if(lvN===1)unlock('first');if(allG)unlock('gems');if(st===3)unlock('star3');if(tm<20)unlock('fast');if(lvN>=3&&!anyG)unlock('nogem');if(MODE==='online')unlock('online');
 for(let w=0;w<NW;w++){const lvls=LV.map((l,i)=>i+1).filter(n=>LV[n-1].world===w);if(lvls.every(n=>save.s[n]))unlock('w'+w)}
 if(LV.every((l,i)=>save.s[i+1]))unlock('all');
 achCounters();
 $('winS').innerHTML=[0,1,2].map(i=>'<span class="'+(i<st?'y':'')+'" style="animation-delay:'+(i*.25+.15)+'s">★</span>').join('');
 const gf=world.gems.filter(g=>g.t==='f'),gw=world.gems.filter(g=>g.t==='w');
 $('winRes').innerHTML='<span>⏱ Vrijeme</span><span>'+fmt(tm)+' <small style="opacity:.6">(cilj '+fmt(d.par)+')</small></span>'+
  '<span style="color:#ffb347">◆ Mico</span><span>'+gf.filter(g=>g.got).length+' / '+gf.length+'</span>'+
  '<span style="color:#7fd8ff">◆ Pido</span><span>'+gw.filter(g=>g.got).length+' / '+gw.length+'</span>'+
  '<span>💀 Smrti</span><span>'+deaths+'</span>';
 $('winT').textContent=lvN===NLV?'Sve ste prešli! 🏆':lvN+'. '+d.name+' ✔';$('bNext').style.display=lvN<NLV?'':'none';
 $('newAch').innerHTML=newAch.map(a=>'<span>'+a.ic+' '+a.n+'</span>').join('');
 ov('win');
}
let mapW=0;
function mapUI(w){
 if(w==null){w=LV[Math.min(save.u,NLV)-1].world}mapW=w;
 const ws=WORLDS[w],lvls=LV.map((l,i)=>i+1).filter(n=>LV[n-1].world===w);
 $('mapT').textContent=ws.ic+' '+ws.n;
 $('wtabs').innerHTML=WORLDS.map((x,i)=>{const first=LV.findIndex(l=>l.world===i)+1,st=LV.reduce((a,l,j)=>a+(l.world===i?(save.s[j+1]||0):0),0),mx=LV.filter(l=>l.world===i).length*3;
  return '<button class="wt'+(i===w?' on':'')+'" data-w="'+i+'"'+(first>save.u?' disabled':'')+'>'+x.ic+' '+st+'/'+mx+'</button>'}).join('');
 const n=lvls.length,pts=lvls.map((_,i)=>[8+i*(84/(n-1)),i%2?66:30+((i/2|0)%2)*8]);
 let path='M'+pts[0][0]+' '+pts[0][1];for(let i=1;i<n;i++){const[a,b]=pts[i-1],[c,d]=pts[i];path+=' C'+(a+6)+' '+b+','+(c-6)+' '+d+','+c+' '+d}
 const bx=$('mapbox');
 bx.style.background='radial-gradient(ellipse at 50% 120%,'+ws.ed+'33,transparent 60%),linear-gradient(180deg,'+ws.b2+','+ws.b1+')';
 bx.innerHTML='<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="'+path+'" fill="none" stroke="#00000080" stroke-width="3.2" vector-effect="non-scaling-stroke" style="stroke-width:12px"/><path d="'+path+'" fill="none" stroke="'+ws.ed+'" stroke-dasharray="2 2" vector-effect="non-scaling-stroke" style="stroke-width:4px;opacity:.8"/></svg>'+
  lvls.map((lv,i)=>{const s=save.s[lv]||0,lock=lv>save.u,cur=lv===Math.min(save.u,NLV)&&!save.s[lv];
   return '<button class="node'+(lock?' lock':'')+(cur?' cur':'')+'" data-n="'+lv+'" style="left:'+pts[i][0]+'%;top:'+pts[i][1]+'%"'+(lock?' disabled':'')+'>'+(lock?'🔒':lv)+'<small>'+(lock?'':'<span>'+'★'.repeat(s)+'</span><span class="e">'+'★'.repeat(3-s)+'</span>')+'</small></button>'}).join('');
 $('mapInfo').innerHTML='Ukupno ⭐ '+totStars()+' / '+NLV*3+' · Dostignuća '+ACH.filter(a=>save.ach[a.id]).length+'/'+ACH.length;
 state='menu';ov('map');
}
$('mapbox').addEventListener('click',e=>{const b=e.target.closest('.node');if(!b||b.disabled)return;ac();const n=+b.dataset.n;
 const d=LV[n-1];$('mapInfo').innerHTML='<b>'+n+'. '+d.name+'</b> · cilj '+fmt(d.par)+(save.t[n]?' · najbolje '+fmt(save.t[n]):'');load(n);ov(null)});
$('wtabs').addEventListener('click',e=>{const b=e.target.closest('.wt');if(b&&!b.disabled)mapUI(+b.dataset.w)});
$('bPlay').onclick=()=>{ac();if(MODE==='online'&&!netOn)setMode('local');mapUI()};
$('bAch').onclick=()=>{achUI();$('bAchBack').onclick=()=>ov('menu')};
$('bMapAch').onclick=()=>{achUI();$('bAchBack').onclick=()=>mapUI(mapW)};
$('bHelp').onclick=()=>ov('helpOv');$('bHelpBack').onclick=()=>ov('menu');
$('bMapBack').onclick=()=>{ov('menu');toDemo()};
$('bPause').onclick=()=>{if(state==='play'){state='pause';$('pauseInfo').textContent=lvN+'. '+LV[lvN-1].name;ov('pause')}};
$('bResume').onclick=()=>{state='play';ov(null)};
$('bRestart').onclick=$('bRe2').onclick=$('bRe3').onclick=()=>{if(demo)return;load(lvN);ov(null)};
$('bLv2').onclick=$('bLv3').onclick=()=>mapUI(LV[lvN-1].world);
$('bNext').onclick=()=>{load(lvN+1);ov(null)};
$('bSnd').onclick=()=>{save.snd=save.snd?0:1;persist();$('bSnd').textContent=save.snd?'🔊':'🔇'};$('bSnd').textContent=save.snd?'🔊':'🔇';
$('bFull').onclick=()=>{try{const d=document.documentElement;if(!document.fullscreenElement&&!document.webkitFullscreenElement){const r=(d.requestFullscreen||d.webkitRequestFullscreen).call(d);if(r&&r.then)r.then(()=>screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape').catch(()=>{})).catch(()=>{})}else(document.exitFullscreen||document.webkitExitFullscreen).call(document)}catch(e){}};

/* ---------- unos: dodir (iOS-sigurno), miš, tastatura ---------- */
const touchSide=new Map();
function overlayOpen(){return!!document.querySelector('.ov.show')}
function nearestBtn(side,x,y){let best=null,bd=1e9;
 for(const b of side.querySelectorAll('.btn')){if(b.style.display==='none')continue;const r=b.getBoundingClientRect();
  const dx=Math.max(r.left-x,0,x-r.right),dy=Math.max(r.top-y,0,y-r.bottom),d=Math.hypot(dx,dy);if(d<bd){bd=d;best=b}}
 return bd<70?best:null}
function applyTouch(active){
 for(const p of ['f','w'])for(const k of ['l','r','j'])tIn[p][k]=0;
 document.querySelectorAll('.btn').forEach(b=>b.classList.toggle('on',active.has(b)));
 for(const b of active)tIn[b.dataset.p][b.dataset.k]=1;
}
function onTouch(e){
 let mine=false;
 if(e.type==='touchstart')for(const t of e.changedTouches){const s=t.target&&t.target.closest&&t.target.closest('.side');if(s&&!overlayOpen()){touchSide.set(t.identifier,s);mine=true}}
 const ids=new Set();for(const t of e.touches)ids.add(t.identifier);
 for(const id of [...touchSide.keys()])if(!ids.has(id)){touchSide.delete(id);mine=true}
 const act=new Set();
 for(const t of e.touches){const s=touchSide.get(t.identifier);if(!s)continue;mine=true;const b=nearestBtn(s,t.clientX,t.clientY);if(b)act.add(b)}
 applyTouch(act);ac();
 if(mine&&e.cancelable)e.preventDefault();
}
for(const ev of ['touchstart','touchmove','touchend','touchcancel'])document.addEventListener(ev,onTouch,{passive:false});
document.addEventListener('gesturestart',e=>e.preventDefault());
// miš (računar)
let mouseBtn=null;
addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse')return;ac();const b=e.target.closest&&e.target.closest('.btn');if(b){mouseBtn=b;applyTouch(new Set([b]));e.preventDefault()}});
addEventListener('pointerup',e=>{if(e.pointerType==='mouse'&&mouseBtn){mouseBtn=null;applyTouch(new Set())}});
function clearInput(){touchSide.clear();applyTouch(new Set());keys.clear();for(const p of ['f','w'])for(const k of ['l','r','j'])kIn[p][k]=0}
addEventListener('blur',clearInput);document.addEventListener('visibilitychange',()=>{if(document.hidden){clearInput();if(state==='play'&&MODE!=='online'){state='pause';ov('pause')}}});
const keys=new Set(),KM={KeyA:['f','l'],KeyD:['f','r'],KeyW:['f','j'],ArrowLeft:['w','l'],ArrowRight:['w','r'],ArrowUp:['w','j']};
function keysApply(){for(const p of ['f','w'])for(const k of ['l','r','j'])kIn[p][k]=0;for(const k of keys){const m=KM[k];if(m)kIn[MODE==='online'?myT:m[0]][m[1]]=1}}
addEventListener('keydown',e=>{ac();if(KM[e.code]){keys.add(e.code);keysApply();e.preventDefault()}
 if(e.code==='KeyR'&&state==='play'&&!demo)load(lvN);if(e.code==='Escape'){if(state==='play'){state='pause';ov('pause')}else if(state==='pause'){state='play';ov(null)}}});
addEventListener('keyup',e=>{if(KM[e.code]){keys.delete(e.code);keysApply()}});
addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('resize',resize);
function mergeInput(){for(const p of ['f','w']){input[p].l=tIn[p].l||kIn[p].l;input[p].r=tIn[p].r||kIn[p].r;input[p].j=tIn[p].j||kIn[p].j}}

/* ---------- glavna petlja ---------- */
let last=performance.now(),acc=0;
function simStep(dt){
 const at=MODE==='online'&&run.seq?(Date.now()-run.seq)/1000:null;
 world.step(dt,demo?demoInput():input,at);
 for(const ch of world.chars){if(ch.remote)netChar(ch,dt);else if(ch.fan&&!demo){fanAcc+=dt}}
 for(const b of world.boxes)if(b.remote&&b.nx!=null){const k=Math.min(1,dt*14);b.x+=(b.nx-b.x)*k;b.y+=(b.ny-b.y)*k}
 if(MODE==='online')for(const b of world.boxes)if(b.by===myT&&b.pt===world.time&&b.own!==myT){b.own=myT;b.ot=Date.now();b.remote=false;forceSend=true}
}
let fanAcc=0;
function loop(now){
 let dt=Math.min(.05,(now-last)/1000);last=now;clock+=dt;
 mergeInput();
 if(world&&(state==='play'||state==='win'||demo)){acc+=dt;while(acc>=1/120){simStep(1/120);acc-=1/120}
  handleEvents();emitTrails(dt);
  if(fanAcc>=1){save.st.fan+=Math.floor(fanAcc);fanAcc%=1;achCounters()}
  if(state==='play'&&!demo){if(world.chars.every(c=>c.door&&!c.dead)){winT+=dt;if(winT>.35)finish()}else winT=0}}
 for(const p of parts){p.l-=dt;p.vy+=(p.g||0)*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.gs)p.s+=p.gs*dt}
 if(parts.length)parts=parts.filter(p=>p.l>0);if(parts.length>700)parts.splice(0,parts.length-700);
 shake=Math.max(0,shake-dt);
 render(dt);drawTitleChars();netSend(now);requestAnimationFrame(loop);
}
// pozadinska demonstracija iza menija
function demoInput(){const t=world.time%8;return{f:{r:t<3.2,l:t>4.2&&t<6.8,j:t%2.4<.1},w:{r:t>.6&&t<3.6,l:t>4.6&&t<7.4,j:(t+1.1)%2.6<.1}}}
function toDemo(){demo=true;lvN=1;world=new PM.World(LV[0]);parts=[];buildStatic();state='menu'}
function drawTitleChars(){if(!$('menu').classList.contains('show'))return;
 for(const[id,t]of [['tcF','f'],['tcW','w']]){const c=$(id).getContext('2d');c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,90,90);
  const g=c.createRadialGradient(45,52,2,45,52,44);g.addColorStop(0,t==='f'?'rgba(255,140,30,.45)':'rgba(40,170,255,.4)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,90,90);
  c.setTransform(58,0,0,58,45,80+Math.sin(clock*3+(t==='f'?0:1.5))*3);charBody(c,t,Math.sin(clock*.7+(t==='f'?0:2))>0?1:-1,1+Math.sin(clock*6)*.03,((clock+(t==='f'?0:1.3))%3.2)-.12,0,clock)}}

/* ---------- online ---------- */
const NAME={f:'Mico',w:'Pido'};
function setMode(m){MODE=m;
 const sL=$('sideL'),sR=$('sideR'),on=m==='online';
 sL.className='side '+(on?(myT==='f'?'fire':'water'):'fire');sR.className='side '+(on?(myT==='f'?'fire':'water'):'water');
 $('tagL').textContent=on?NAME[myT].toUpperCase():'MICO';$('tagR').textContent=on?'':'PIDO';
 sL.querySelector('.jump').style.display=on?'none':'';sR.querySelector('.row').style.display=on?'none':'';
 sL.querySelectorAll('.btn').forEach(b=>b.dataset.p=on?myT:'f');sR.querySelectorAll('.btn').forEach(b=>b.dataset.p=on?myT:'w');
 clearInput();
}
function netChar(ch,dt){
 if(ch.nx==null)return;
 if(ch.on&&!ch.dead)ch.nx+=ch.vx*dt*.85;
 const k=Math.min(1,dt*16);ch.x+=(ch.nx-ch.x)*k;ch.y+=(ch.ny-ch.y)*k;
 if(Math.abs(ch.nx-ch.x)>3||Math.abs(ch.ny-ch.y)>3){ch.x=ch.nx;ch.y=ch.ny;ch.trail.length=0}
 ch.sq+=(1-ch.sq)*Math.min(1,dt*12);ch.blink-=dt;if(ch.blink<-.12)ch.blink=2.5+Math.random()*3;
}
function applyRemote(pr){
 const p=pr.presence;if(!p||!p.pk||!p.run||p.t===myT||MODE!=='online')return;
 const r=p.run;if(typeof r.seq!=='number'||typeof r.lv!=='number')return;
 if(r.seq>run.seq&&r.lv>=1&&r.lv<=NLV){load(r.lv,r.seq);ov(null)}
 if(r.seq!==run.seq||!world||demo)return;
 const ch=world.chars.find(c=>c.t===p.t);if(!ch)return;
 const num=v=>typeof v==='number'&&isFinite(v)?v:null;
 if(num(p.x)!=null&&num(p.y)!=null){ch.nx=p.x;ch.ny=p.y;if(ch.x==null||!isFinite(ch.x)){ch.x=p.x;ch.y=p.y}}
 ch.vx=num(p.vx)||0;ch.vy=num(p.vy)||0;ch.face=p.f<0?-1:1;
 if(p.on&&!ch.on&&ch.vy>=0)ch.sq=Math.min(ch.sq,.85);ch.on=!!p.on;ch.door=!!p.door;
 if(p.d&&!ch.dead){ch.x=ch.nx;ch.y=ch.ny;ch.dead=true;world.ev.push({k:'die',c:ch});ch.deaths++}
 else if(!p.d&&ch.dead){ch.dead=false;ch.x=ch.nx;ch.y=ch.ny;ch.trail.length=0}
 if(Array.isArray(p.g))for(const i of p.g){const gm=world.gems[i];if(gm&&!gm.got&&gm.t===p.t){gm.got=true;sfx('gem')}}
 if(Array.isArray(p.lv))p.lv.forEach((v,i)=>{const l=world.levers[i];if(!l||!Array.isArray(v))return;if(num(v[1])>l.ts){l.ts=v[1];if(l.on!==!!v[0]){l.on=!!v[0];sfx('click')}}});
 if(Array.isArray(p.bx))for(const v of p.bx){if(!Array.isArray(v))continue;const b=world.boxes[v[0]];if(!b||num(v[1])==null||num(v[2])==null)continue;
  if((num(v[3])||0)>=(b.ot||0)){b.ot=v[3];b.own=p.t;b.remote=true;b.vy=0;b.nx=v[1];b.ny=v[2];if(b.x==null){b.x=v[1];b.y=v[2]}}}
}
let lastSend=0,netOn=false,netTopic='',forceSend=false;const myId=Math.random().toString(36).slice(2,10);
const NETOK=typeof BUS!=='undefined';
function netSend(now){
 if(!netOn||MODE!=='online')return;if(!forceSend&&now-lastSend<80)return;lastSend=now;forceSend=false;
 const r3=v=>Math.round(v*1000)/1000;
 const st={pk:2,id:myId,t:myT,run,nk:NICK};
 const me=world&&!demo&&world.chars.find(c=>c.t===myT);
 if(me&&run.seq){Object.assign(st,{x:r3(me.x),y:r3(me.y),vx:r3(me.vx),vy:r3(me.vy),on:me.on,f:me.face,d:me.dead,door:me.door,
  g:world.gems.map((g,i)=>g.got&&g.t===myT?i:-1).filter(i=>i>=0),lv:world.levers.map(l=>[l.on?1:0,l.ts]),
  bx:world.boxes.map((b,i)=>b.own===myT?[i,r3(b.x),r3(b.y),b.ot]:null).filter(Boolean)})}
 try{BUS.pub(netTopic,st)}catch(e){}
}
function netMsg(o){if(!o||!o.pk||o.id===myId)return;peer={presence:o,at:Date.now()};applyRemote(peer);netStatus()}
function netJoin(code){
 if(!NETOK)return false;
 try{BUS.init()}catch(e){return false}
 if(netOn&&netTopic)try{BUS.unsub(netTopic,netMsg)}catch(e){}
 netTopic='bashigre/v2/pm2/'+code;BUS.sub(netTopic,netMsg);netOn=true;peer=null;return true;
}
setInterval(()=>{if(peer&&Date.now()-peer.at>6000){peer=null;netStatus()}$('netDot').className=MODE==='online'?(peer?'ok':'wait'):''},1000);
function netStatus(){
 const m=$('netMsg');
 if(!netOn){m.textContent='';$('bNetStart').disabled=true;return}
 if(!peer){m.textContent=(BUS.ready()?'U sobi si. ':'Spajam se na server… ')+'Čekam drugog igrača…';$('bNetStart').disabled=true;return}
 const pt=peer.presence.t;
 if(pt===myT){m.textContent='Oboje ste izabrali '+NAME[myT]+'. Neka jedno izabere drugog lika.';$('bNetStart').disabled=true;return}
 m.textContent='Spojeni! '+NAME[pt]+(peer.presence.nk?' ('+String(peer.presence.nk).slice(0,14)+')':'')+' je u sobi.';$('bNetStart').disabled=false;
}
function pick(t){myT=t;$('pickF').classList.toggle('sel',t==='f');$('pickW').classList.toggle('sel',t==='w');if(MODE==='online')setMode('online');netStatus()}
$('pickF').onclick=()=>pick('f');$('pickW').onclick=()=>pick('w');
$('bOnline').onclick=()=>{ac();ov('online');if(!$('code').value)$('code').value=String(1000+Math.floor(Math.random()*9000));pick(myT);
 if(!NETOK)$('netMsg').textContent='Online nije dostupan na ovoj stranici.'};
$('bBack2').onclick=()=>ov('menu');
$('bJoin').onclick=()=>{
 const code=$('code').value.replace(/\D/g,'').slice(0,6);if(code.length<3){$('netMsg').textContent='Upiši kod od bar 3 broja.';return}
 if(!netJoin(code)){$('netMsg').textContent='Online nije dostupan na ovoj stranici.';return}
 setMode('online');run={lv:0,seq:0};netStatus();
};
$('bNetStart').onclick=()=>{ac();if(MODE!=='online')return;mapUI()};
// pokretanje iz #Bash igre sobe: pidomico.html?room=KOD&me=f|w&host=1
const QS=new URLSearchParams(location.search),EMB=window.parent!==window;
const NICK=String(QS.get('nick')||'').slice(0,14);
if(EMB){document.querySelectorAll('.exitB').forEach(b=>b.style.display='')}
document.querySelectorAll('.exitB').forEach(b=>b.onclick=()=>{try{parent.postMessage({pm:'exit'},'*')}catch(e){}});
resize();toDemo();
if(QS.get('room')&&/^\d{3,6}$/.test(QS.get('room'))&&netJoin('r'+QS.get('room'))){
 myT=QS.get('me')==='w'?'w':'f';pick(myT);setMode('online');run={lv:0,seq:0};
 if(QS.get('host')==='1'){mapUI()}
 else{ov('online');$('onlineH').textContent='Spajam se sa sobom…';document.querySelectorAll('.manual').forEach(e=>e.style.display='none');$('netMsg').textContent='Domaćin bira nivo…'}
}
requestAnimationFrame(loop);
window.__pm={load,get world(){return world},get state(){return state},set state(v){state=v},input:kIn,tIn,finish,mapUI,achUI,save,unlock,get demo(){return demo}};
}
